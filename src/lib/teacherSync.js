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
      full_name: displayName,
      school_name: localFallback.profile.schoolName || 'Ghana Basic / Senior High School',
      district: localFallback.profile.district || 'Accra Metro Education Directorate',
      default_level: localFallback.profile.defaultLevel || 'jhs',
      default_class: localFallback.profile.defaultClass || 'Basic 7 (JHS 1)',
      class_size: Math.min(250, Math.max(5, Number(localFallback.profile.classSize) || 40)),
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

  // Parallel fetches: cloud docs, referral count, admin status
  const [docsRes, refsRes, adminRes] = await Promise.all([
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
      schoolName: profileRow.school_name || localFallback.profile.schoolName,
      teacherName: profileRow.full_name || localFallback.profile.teacherName,
      district: profileRow.district || localFallback.profile.district,
      defaultLevel: profileRow.default_level || 'jhs',
      defaultClass: profileRow.default_class || 'Basic 7 (JHS 1)',
      classSize: String(profileRow.class_size || 40),
      email: user.email || profileRow.email || localFallback.profile.email || '',
    },
    credits: Number(profileRow.credits_balance ?? 2),
    hasPaid: Boolean(profileRow.is_paid_member),
    referralCode: profileRow.referral_code || '',
    referralCount: Number(refsRes.count || 0),
    referralClaimedBonus,
    isAdmin: Boolean(adminRes.data),
    library: cloudDocs,
  };
}

export async function saveTeacherProfileCloud(user, profile) {
  if (!isSupabaseConfigured || !supabase || !user) return;
  await supabase
    .from('teacher_profiles')
    .update({
      full_name: profile.teacherName || '',
      school_name: profile.schoolName || '',
      district: profile.district || '',
      default_level: profile.defaultLevel || 'jhs',
      default_class: profile.defaultClass || 'Basic 7 (JHS 1)',
      class_size: Math.min(250, Math.max(5, Number(profile.classSize) || 40)),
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
