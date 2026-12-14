import { supabase, isSupabaseConfigured } from './supabase';

/**
 * Auth & Cloud Sync helpers for LearningPad GH.
 * Syncs teacher profile, credit balance, saved documents (including click-to-edit updates),
 * and Paystack MoMo credit receipts across phone & printing-cafe PCs.
 */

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
 * Loads (or initializes) the signed-in teacher's cloud profile & saved library.
 */
export async function loadTeacherCloudState(user, localFallback) {
  if (!isSupabaseConfigured || !supabase || !user) return null;

  // 1. Fetch or create teacher_profiles row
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
  }

  // 2. Fetch saved cloud documents
  const { data: docRows } = await supabase
    .from('generated_documents')
    .select('id, payload, created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(40);

  const cloudDocs = (docRows || [])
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
      email: user.email || localFallback.profile.email || '',
    },
    credits: Number(profileRow.credits_balance ?? 2),
    hasPaid: Boolean(profileRow.is_paid_member),
    referralCode: profileRow.referral_code || '',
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
