import { supabase, isSupabaseConfigured } from './supabase';

const PENDING_REF_KEY = 'learningpad_gh_pending_ref_v1';

/**
 * Capture ?ref=CODE from the landing URL before OAuth/Magic-Link redirects
 */
export function captureReferralCodeFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const ref = (params.get('ref') || '').trim();
    if (ref && /^[a-zA-Z0-9_-]{4,24}$/.test(ref)) {
      localStorage.setItem(PENDING_REF_KEY, ref.toLowerCase());
      // Clean URL subtly without reloading
      params.delete('ref');
      const cleanSearch = params.toString();
      const nextUrl = `${window.location.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
      return ref.toLowerCase();
    }
    return localStorage.getItem(PENDING_REF_KEY) || '';
  } catch {
    return '';
  }
}

export function getPendingReferralCode() {
  try {
    return localStorage.getItem(PENDING_REF_KEY) || '';
  } catch {
    return '';
  }
}

export async function signInWithGoogle() {
  if (!isSupabaseConfigured || !supabase) {
    return { error: new Error('Cloud sign-in is not configured yet.') };
  }
  return supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
    },
  });
}

export async function signInWithMagicLink(email) {
  if (!isSupabaseConfigured || !supabase) {
    return { error: new Error('Cloud sign-in is not configured yet.') };
  }
  return supabase.auth.signInWithOtp({
    email: email.trim().toLowerCase(),
    options: {
      emailRedirectTo: window.location.origin,
    },
  });
}

export async function signOutTeacher() {
  if (!isSupabaseConfigured || !supabase) return;
  await supabase.auth.signOut();
}

/**
 * Loads (or initializes) the signed-in teacher's cloud profile, claims any pending ?ref=CODE bonus,
 * checks founder admin status, and fetches saved library + referral count.
 */
export async function loadTeacherCloudState(user, localFallback) {
  if (!isSupabaseConfigured || !supabase || !user) return null;

  let { data: profileRow, error: profileErr } = await supabase
    .from('teacher_profiles')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();

  if (profileErr) {
    console.warn('Could not fetch teacher profile:', profileErr.message);
    return null;
  }

  if (!profileRow) {
    const displayName =
      user.user_metadata?.full_name ||
      user.user_metadata?.name ||
      localFallback.profile.teacherName ||
      'Class Teacher';

    const insertPayload = {
      user_id: user.id,
      email: (user.email || '').toLowerCase(),
      title: localFallback.profile.title || '',
      full_name: displayName,
      staff_id: localFallback.profile.staffId || '',
      phone: localFallback.profile.phone || '',
      school_name: localFallback.profile.schoolName || 'Ghana Basic / Senior High School',
      school_crest_url: localFallback.profile.schoolCrestUrl || '',
      region: localFallback.profile.region || 'Greater Accra',
      district: localFallback.profile.district || 'Accra Metro Education Directorate',
      circuit: localFallback.profile.circuit || '',
      headteacher_name: localFallback.profile.headteacherName || '',
      default_level: localFallback.profile.defaultLevel || 'jhs',
      default_class: localFallback.profile.defaultClass || 'Basic 7 (JHS 1)',
      default_subject: localFallback.profile.defaultSubject || 'Integrated Science',
      class_size: Math.min(250, Math.max(5, Number(localFallback.profile.classSize) || 40)),
      academic_year: localFallback.profile.academicYear || '2026 / 2027',
      current_term: localFallback.profile.currentTerm || 'Term 1',
      show_school_publicly:
        localFallback.profile.showSchoolPublicly !== undefined
          ? Boolean(localFallback.profile.showSchoolPublicly)
          : true,
      school_code: localFallback.profile.schoolCode || '',
      teaching_subjects: Array.isArray(localFallback.profile.teachingSubjects)
        ? localFallback.profile.teachingSubjects
        : [],
      custom_subjects: Array.isArray(localFallback.profile.customSubjects)
        ? localFallback.profile.customSubjects
        : [],
      credits_balance: Math.max(2, Number(localFallback.credits) || 2),
      is_paid_member: Boolean(localFallback.hasPaid),
    };

    const { data: created, error: createErr } = await supabase
      .from('teacher_profiles')
      .insert(insertPayload)
      .select()
      .single();

    if (createErr) {
      console.warn('Could not initialize teacher profile:', createErr.message);
      return null;
    }
    profileRow = created;
  } else if (!profileRow.email && user.email) {
    // Backfill email cleanly for older profiles
    await supabase
      .from('teacher_profiles')
      .update({ email: user.email.toLowerCase() })
      .eq('user_id', user.id);
    profileRow.email = user.email.toLowerCase();
  }

  // Claim any pending ?ref=CODE referral bonus safely via RPC
  let referralClaimedBonus = 0;
  const pendingRef = getPendingReferralCode();
  if (pendingRef) {
    try {
      const { data: claimRes } = await supabase.rpc('claim_referral_bonus', {
        p_code: pendingRef,
      });
      if (claimRes?.claimed) {
        referralClaimedBonus = Number(claimRes.friend_bonus) || 2;
        profileRow.credits_balance = Number(profileRow.credits_balance || 0) + referralClaimedBonus;
      }
      // Clear pending ref once processed (whether claimed, self, or already claimed)
      if (claimRes && claimRes.reason !== 'missing_user_or_code') {
        localStorage.removeItem(PENDING_REF_KEY);
      }
    } catch (err) {
      console.warn('Referral claim skipped:', err);
    }
  }

  // Parallel fetches: cloud docs, referral count, admin status, personal transactions
  const [docsRes, refsRes, adminRes, txRes] = await Promise.all([
    supabase
      .from('generated_documents')
      .select('id, payload, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(40),
    supabase
      .from('referrals')
      .select('id', { count: 'exact', head: true })
      .eq('referrer_user_id', user.id),
    supabase.rpc('is_learningpad_admin'),
    supabase
      .from('credit_transactions')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(20),
  ]);

  const cloudDocs = (docsRes.data || [])
    .filter((r) => r?.payload)
    .map((r) => ({
      ...r.payload,
      id: r.id,
      cloudId: r.id,
      createdAt: r.created_at || r.payload.createdAt,
    }));

  return {
    profile: {
      title: profileRow.title || '',
      teacherName: profileRow.full_name || localFallback.profile.teacherName,
      staffId: profileRow.staff_id || '',
      phone: profileRow.phone || '',
      schoolName: profileRow.school_name || localFallback.profile.schoolName,
      schoolCrestUrl: profileRow.school_crest_url || '',
      region: profileRow.region || 'Greater Accra',
      district: profileRow.district || localFallback.profile.district,
      circuit: profileRow.circuit || '',
      headteacherName: profileRow.headteacher_name || '',
      defaultLevel: profileRow.default_level || 'jhs',
      defaultClass: profileRow.default_class || 'Basic 7 (JHS 1)',
      defaultSubject: profileRow.default_subject || 'Integrated Science',
      classSize: String(profileRow.class_size || 40),
      academicYear: profileRow.academic_year || '2026 / 2027',
      currentTerm: profileRow.current_term || 'Term 1',
      showSchoolPublicly:
        profileRow.show_school_publicly !== undefined
          ? Boolean(profileRow.show_school_publicly)
          : true,
      schoolCode: profileRow.school_code || '',
      teachingSubjects: Array.isArray(profileRow.teaching_subjects)
        ? profileRow.teaching_subjects
        : [],
      customSubjects: Array.isArray(profileRow.custom_subjects)
        ? profileRow.custom_subjects
        : [],
      paystackSubaccountCode: profileRow.paystack_subaccount_code || '',
      payoutChannel: profileRow.payout_channel || '',
      payoutBankCode: profileRow.payout_bank_code || '',
      payoutAccountNumber: profileRow.payout_account_number || '',
      payoutAccountName: profileRow.payout_account_name || '',
      isVerifiedSeller: Boolean(profileRow.is_verified_seller),
      email: user.email || profileRow.email || localFallback.profile.email || '',
    },
    credits: Number(profileRow.credits_balance ?? 2),
    hasPaid: Boolean(profileRow.is_paid_member),
    referralCode: profileRow.referral_code || '',
    referralCount: Number(refsRes.count || 0),
    referralClaimedBonus,
    isAdmin: Boolean(adminRes.data),
    transactions: txRes.data || [],
    library: cloudDocs,
  };
}

export async function saveTeacherProfileCloud(user, profile) {
  if (!isSupabaseConfigured || !supabase || !user) return;
  await supabase
    .from('teacher_profiles')
    .update({
      title: profile.title || '',
      full_name: profile.teacherName || '',
      staff_id: profile.staffId || '',
      phone: profile.phone || '',
      school_name: profile.schoolName || '',
      school_crest_url: profile.schoolCrestUrl || '',
      region: profile.region || 'Greater Accra',
      district: profile.district || '',
      circuit: profile.circuit || '',
      headteacher_name: profile.headteacherName || '',
      default_level: profile.defaultLevel || 'jhs',
      default_class: profile.defaultClass || 'Basic 7 (JHS 1)',
      default_subject: profile.defaultSubject || 'Integrated Science',
      class_size: Math.min(250, Math.max(5, Number(profile.classSize) || 40)),
      academic_year: profile.academicYear || '2026 / 2027',
      current_term: profile.currentTerm || 'Term 1',
      show_school_publicly:
        profile.showSchoolPublicly !== undefined ? Boolean(profile.showSchoolPublicly) : true,
      school_code: profile.schoolCode || '',
      teaching_subjects: Array.isArray(profile.teachingSubjects) ? profile.teachingSubjects : [],
      custom_subjects: Array.isArray(profile.customSubjects) ? profile.customSubjects : [],
    })
    .eq('user_id', user.id);
}

export async function syncTeacherCreditsCloud(user, credits, hasPaid) {
  if (!isSupabaseConfigured || !supabase || !user) return;
  await supabase
    .from('teacher_profiles')
    .update({
      credits_balance: Math.max(0, Number(credits) || 0),
      is_paid_member: Boolean(hasPaid),
    })
    .eq('user_id', user.id);
}

export async function saveDocumentCloud(user, doc) {
  if (!isSupabaseConfigured || !supabase || !user || !doc || doc.isSample) return null;

  const title =
    doc.docType === 'scheme'
      ? `${doc.meta?.subject || 'Subject'} — ${doc.meta?.term || 'Term'} Scheme`
      : doc.docType === 'exam'
        ? `${doc.meta?.subject || 'Subject'} — ${doc.meta?.term || 'Exam'}`
        : `${doc.meta?.subject || 'Subject'} (${doc.meta?.weekNumber || 'Week'}): ${doc.meta?.topic || 'Lesson'}`;

  const { data, error } = await supabase
    .from('generated_documents')
    .insert({
      user_id: user.id,
      doc_type: doc.docType || 'lesson_plan',
      format_type: doc.formatType || 'basic_jhs',
      class_name: doc.meta?.className || 'Basic 7',
      subject: doc.meta?.subject || 'General',
      title,
      payload: doc,
    })
    .select('id')
    .single();

  if (error) {
    console.warn('Could not save document to cloud:', error.message);
    return null;
  }
  return data?.id || null;
}

export async function updateDocumentCloud(user, doc) {
  if (!isSupabaseConfigured || !supabase || !user || !doc?.cloudId || doc.isSample) return;
  await supabase
    .from('generated_documents')
    .update({ payload: doc })
    .eq('id', doc.cloudId)
    .eq('user_id', user.id);
}

export async function deleteDocumentCloud(user, cloudId) {
  if (!isSupabaseConfigured || !supabase || !user || !cloudId) return;
  await supabase
    .from('generated_documents')
    .delete()
    .eq('id', cloudId)
    .eq('user_id', user.id);
}

export async function recordMoMoTransactionCloud(user, { plan, reference }) {
  if (!isSupabaseConfigured || !supabase || !user || !plan || !reference) return;
  await supabase.from('credit_transactions').insert({
    user_id: user.id,
    paystack_reference: reference,
    plan_id: plan.id,
    amount_ghs: plan.priceGHS,
    credits_added: plan.credits,
    status: 'completed',
  });
}

/* ================= FOUNDER ADMIN HELPERS ================= */

export async function fetchAdminOverview() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase is not configured.');
  }

  const [teachersRes, docsRes, txRes, refsRes] = await Promise.all([
    supabase
      .from('teacher_profiles')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200),
    supabase
      .from('generated_documents')
      .select('id, user_id, doc_type, format_type, class_name, subject, title, created_at')
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('credit_transactions')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('referrals')
      .select('id', { count: 'exact', head: true }),
  ]);

  if (teachersRes.error) throw teachersRes.error;

  const teachers = teachersRes.data || [];
  const documents = docsRes.data || [];
  const transactions = txRes.data || [];
  const totalRevenueGHS = transactions
    .filter((t) => t.status === 'completed')
    .reduce((sum, t) => sum + Number(t.amount_ghs || 0), 0);

  return {
    teachers,
    documents,
    transactions,
    stats: {
      totalTeachers: teachers.length,
      paidTeachers: teachers.filter((t) => t.is_paid_member).length,
      totalDocuments: documents.length,
      totalRevenueGHS,
      totalReferrals: Number(refsRes.count || 0),
    },
  };
}

export async function adminGrantTeacherCredits({ targetUserId, creditsToAdd, markPaid, planLabel }) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase is not configured.');
  }
  const { data, error } = await supabase.rpc('admin_grant_credits', {
    target_user_id: targetUserId,
    credits_to_add: Number(creditsToAdd),
    mark_paid: Boolean(markPaid),
    plan_label: planLabel || 'school-pack-grant',
  });
  if (error) throw error;
  return data;
}

/* ============ COMMUNITY CURRICULUM & SCHOOLS NETWORK HELPERS ============ */

export async function fetchCommunityCurriculum() {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from('community_curriculum')
    .select('id, level_key, subject_name, subject_slug, strand, sub_strand, topic_slug, status, usage_count, created_at')
    .in('status', ['approved', 'community_verified'])
    .order('usage_count', { ascending: false })
    .limit(500);
  if (error) {
    console.warn('Could not load community curriculum:', error.message);
    return [];
  }
  return data || [];
}

export async function submitCommunityCurriculumItem({
  levelKey,
  subjectName,
  strand = '',
  subStrand = '',
}) {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data, error } = await supabase.rpc('submit_curriculum_item', {
    p_level_key: levelKey,
    p_subject_name: subjectName,
    p_strand: strand,
    p_sub_strand: subStrand,
  });
  if (error) {
    console.warn('Curriculum submission note:', error.message);
    return null;
  }
  return data;
}

export async function fetchPublicSchoolsDirectory() {
  if (!isSupabaseConfigured || !supabase) {
    return { schools: [], regionsCount: 0, districtsCount: 0, teachersCount: 0 };
  }
  const { data, error } = await supabase.rpc('get_public_schools_directory');
  if (error || !data) {
    return { schools: [], regionsCount: 0, districtsCount: 0, teachersCount: 0 };
  }
  return {
    schools: Array.isArray(data.schools) ? data.schools : [],
    regionsCount: Number(data.regionsCount || 0),
    districtsCount: Number(data.districtsCount || 0),
    teachersCount: Number(data.teachersCount || 0),
  };
}

export async function joinOrCreateSchoolStaffroom(code = '') {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Sign in first to connect your School Staffroom.');
  }
  const { data, error } = await supabase.rpc('join_or_create_school_staffroom', {
    p_code: code || null,
  });
  if (error) throw error;
  return data;
}

export async function fetchSchoolColleagues() {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase.rpc('get_school_colleagues');
  if (error || !Array.isArray(data)) return [];
  return data;
}

export async function adminFetchCurriculumQueue() {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from('community_curriculum')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  return data || [];
}

export async function adminModerateCurriculumItem({
  itemId,
  status,
  subjectName = null,
  strand = null,
  subStrand = null,
}) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase is not configured.');
  }
  const { data, error } = await supabase.rpc('admin_moderate_curriculum', {
    p_item_id: itemId,
    p_status: status,
    p_subject_name: subjectName,
    p_strand: strand,
    p_sub_strand: subStrand,
  });
  if (error) throw error;
  return data;
}
