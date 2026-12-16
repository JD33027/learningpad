import { supabase, isSupabaseConfigured } from './supabase';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';

export const SCHOOL_POOL_PACKS = [
  {
    id: 'school-dept-150',
    name: 'Department Pool',
    credits: 150,
    priceGHS: 120,
    desc: 'Ideal for 1 department (e.g. Math or Science · 4–6 teachers)',
  },
  {
    id: 'school-pack-500',
    name: 'School Staff Pack',
    credits: 500,
    priceGHS: 350,
    badge: 'Most Popular',
    desc: 'Shared by all staff for the full term + clean watermark-free exports',
  },
  {
    id: 'school-pack-1500',
    name: 'Full School Term',
    credits: 1500,
    priceGHS: 850,
    desc: 'Built for large SHS / Basic schools (25–60+ teachers)',
  },
];

export async function fetchStaffroomDashboard() {
  if (!isSupabaseConfigured || !supabase) {
    return { connected: false, staffroom: null, colleagues: [], vaultDocs: [], notices: [] };
  }
  const { data, error } = await supabase.rpc('get_staffroom_dashboard');
  if (error || !data) {
    return { connected: false, staffroom: null, colleagues: [], vaultDocs: [], notices: [] };
  }
  return {
    connected: Boolean(data.connected),
    staffroom: data.staffroom || null,
    colleagues: Array.isArray(data.colleagues) ? data.colleagues : [],
    vaultDocs: Array.isArray(data.vaultDocs) ? data.vaultDocs : [],
    notices: Array.isArray(data.notices) ? data.notices : [],
  };
}

export async function shareOrSubmitDocToStaffroom(doc, submitForVetting = false) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Please sign in first.');
  }
  if (!doc || doc.isSample) {
    throw new Error('Sample sheets cannot be shared. Draft your own sheet first.');
  }

  const m = doc.meta || {};
  const title =
    doc.docType === 'scheme'
      ? `${m.className || ''} ${m.subject || ''} — ${m.term || ''} Scheme`.trim()
      : doc.docType === 'exam'
        ? `${m.className || ''} ${m.subject || ''} — ${m.term || 'Exam'}`.trim()
        : `${m.className || ''} ${m.subject || ''} (${m.weekNumber || 'Week'}): ${m.topic || m.subStrand || 'Lesson Plan'}`.trim();

  const { data, error } = await supabase.rpc('share_or_submit_staffroom_doc', {
    p_title: title,
    p_doc_type: doc.docType || 'lesson_plan',
    p_format_type: doc.formatType || 'jhs',
    p_class_name: m.className || '',
    p_subject: m.subject || '',
    p_week_label: m.weekNumber || m.term || '',
    p_payload: doc,
    p_submit_for_vetting: Boolean(submitForVetting),
  });

  if (error) throw error;
  return data;
}

export async function vetStaffroomDocument({ docId, decision, remarks = '' }) {
  if (!isSupabaseConfigured || !supabase) throw new Error('Not connected.');
  const { data, error } = await supabase.rpc('vet_staffroom_doc', {
    p_doc_id: docId,
    p_decision: decision,
    p_remarks: remarks,
  });
  if (error) throw error;
  return data;
}

export async function deleteStaffroomVaultDoc(docId) {
  if (!isSupabaseConfigured || !supabase || !docId) return;
  await supabase.from('staffroom_vault_docs').delete().eq('id', docId);
}

export async function postStaffroomNotice({ title, body = '', pinned = false }) {
  if (!isSupabaseConfigured || !supabase) throw new Error('Not connected.');
  const { data, error } = await supabase.rpc('post_staffroom_notice', {
    p_title: title,
    p_body: body,
    p_pinned: Boolean(pinned),
  });
  if (error) throw error;
  return data;
}

export async function deleteStaffroomNotice(noticeId) {
  if (!isSupabaseConfigured || !supabase || !noticeId) return;
  await supabase.from('staffroom_notices').delete().eq('id', noticeId);
}

export async function setColleagueStaffroomRole({ targetUserId, role }) {
  if (!isSupabaseConfigured || !supabase) throw new Error('Not connected.');
  const { data, error } = await supabase.rpc('set_colleague_staffroom_role', {
    p_target_user_id: targetUserId,
    p_role: role,
  });
  if (error) throw error;
  return data;
}

export async function consumeSchoolPoolCredit() {
  if (!isSupabaseConfigured || !supabase) return { usedSchoolPool: false };
  const { data, error } = await supabase.rpc('consume_school_pool_credit');
  if (error || !data) return { usedSchoolPool: false };
  return data;
}

export async function verifySchoolPoolPaymentServer({ reference, planId, schoolCode }) {
  if (!SUPABASE_URL || !supabase) throw new Error('Cloud backend is not configured.');
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData?.session?.access_token || '';
  if (!token) throw new Error('Please sign in first.');

  const res = await fetch(`${SUPABASE_URL}/functions/v1/paystack-checkout`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      action: 'verify',
      mode: 'school_pack',
      reference,
      planId,
      schoolCode,
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.error || `Verification failed (${res.status})`);
  }
  return json;
}

/* ============ FOUNDER ADMIN SCHOOL POOL HELPERS ============ */

export async function adminFetchSchoolStaffrooms() {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase.rpc('admin_list_school_staffrooms');
  if (error || !Array.isArray(data)) return [];
  return data;
}

export async function adminGrantSchoolPoolCredits({ schoolCode, creditsToAdd }) {
  if (!isSupabaseConfigured || !supabase) throw new Error('Not connected.');
  const { data, error } = await supabase.rpc('admin_grant_school_pool_credits', {
    p_school_code: schoolCode,
    p_credits_to_add: Number(creditsToAdd),
  });
  if (error) throw error;
  return data;
}
