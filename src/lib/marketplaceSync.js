import { supabase, isSupabaseConfigured } from './supabase';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';

async function getAccessToken() {
  if (!supabase) return '';
  const { data } = await supabase.auth.getSession();
  return data?.session?.access_token || '';
}

async function callEdgeFunction(fnName, payload, requireAuth = true) {
  if (!SUPABASE_URL) {
    throw new Error('Cloud backend is not configured.');
  }
  const token = await getAccessToken();
  if (requireAuth && !token) {
    throw new Error('Please sign in first to continue.');
  }
  const res = await fetch(`${SUPABASE_URL}/functions/v1/${fnName}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_KEY,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`);
    err.code = data?.code || '';
    throw err;
  }
  return data;
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read file for preview.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Uploads a PDF (auto-rasterizes Page 1!) or sample image to Cloudinary via our signed Edge Function.
 * Stores ONLY a watermarked, bottom-blurred Page-1 JPG on Cloudinary CDN so buyers can inspect
 * real formatting without ever accessing Page 2+ or an unwatermarked copy.
 * Returns null gracefully if Cloudinary secrets are not configured yet.
 */
export async function uploadPreviewToCloudinary({ file = null, dataUrl = '', alreadyBaked = false }) {
  try {
    let payloadDataUrl = dataUrl;
    let isPdf = /^data:application\/pdf/i.test(dataUrl);

    if (!payloadDataUrl && file) {
      isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
      if (file.size > 10 * 1024 * 1024) return null;
      payloadDataUrl = await readFileAsDataUrl(file);
    }

    if (!payloadDataUrl) return null;

    const res = await callEdgeFunction(
      'cloudinary-preview',
      {
        fileDataUrl: payloadDataUrl,
        isPdf,
        alreadyBaked,
      },
      true
    );

    if (res?.previewUrl) {
      return {
        previewImageUrl: res.previewUrl,
        previewThumbUrl: res.thumbUrl || res.previewUrl,
        pageCount: Number(res.pages || 1),
      };
    }
    return null;
  } catch (err) {
    console.warn('Cloudinary preview fallback:', err?.message || err);
    return null;
  }
}

/**
 * Generates a strict 25% free preview object from a LearningPad document
 * so buyers can inspect structure & quality WITHOUT leaking the full paid document.
 */
export function buildSafePreviewFromDoc(doc) {
  if (!doc) return { highlights: [], sampleSnippet: '' };
  const m = doc.meta || {};

  if (doc.docType === 'exam') {
    const mcqs = Array.isArray(doc.objectives)
      ? doc.objectives
      : Array.isArray(doc.sectionA)
        ? doc.sectionA
        : [];
    const theory = Array.isArray(doc.theory)
      ? doc.theory
      : Array.isArray(doc.sectionB)
        ? doc.sectionB
        : [];
    const hasDiagrams =
      theory.some((q) => Boolean(q?.diagram)) || mcqs.some((q) => Boolean(q?.diagram));
    const hasTos = Boolean(doc.tableOfSpecification?.rows?.length);
    const sampleMcqs = mcqs.slice(0, 2).map((q, i) => ({
      num: i + 1,
      question: q.question,
      options: (q.options || []).slice(0, 4),
    }));
    return {
      term: m.term || 'End of Term',
      duration: m.duration || '',
      mcqCount: mcqs.length,
      theoryCount: theory.length,
      hasMarkingScheme: true,
      hasDiagrams,
      highlights: [
        `${mcqs.length} WAEC/BECE-style Objective Questions`,
        `${theory.length} Structured Theory Questions with mark breakdowns`,
        'Complete separate-page Official Marking Scheme included',
        ...(hasTos ? ['Includes NaCCA DoK 1–4 Table of Specification (Test Blueprint)'] : []),
        ...(hasDiagrams ? ['Includes crisp mathematical vector diagrams'] : []),
      ],
      sampleMcqs,
      sampleTheoryPrompt: theory[0]?.prompt ? String(theory[0].prompt).slice(0, 200) : '',
    };
  }

  if (doc.docType === 'scheme') {
    const weeks = Array.isArray(doc.weeks) ? doc.weeks : [];
    return {
      term: m.term || 'Term 1',
      weeksCount: weeks.length,
      hasMarkingScheme: false,
      hasDiagrams: false,
      highlights: [
        `${weeks.length}-Week GES/NaCCA Termly Scheme of Learning`,
        'Mapped Strands, Sub-Strands, Content Standards & Indicators',
        'Ready to edit & print in Microsoft Word (.docx)',
      ],
      sampleWeeks: weeks.slice(0, 3).map((w) => ({
        week: w.week,
        strand: w.strand,
        subStrand: w.subStrand,
      })),
    };
  }

  // Lesson Plan (Basic/JHS 3-Phase or SHS Learning Planner)
  const days = Array.isArray(doc.days) ? doc.days : [];
  return {
    term: m.term || 'Term 1',
    weekNumber: m.weekNumber || '',
    strand: m.strand || '',
    subStrand: m.subStrand || m.topic || '',
    daysCount: days.length,
    hasMarkingScheme: false,
    hasDiagrams: false,
    highlights: [
      doc.formatType === 'shs'
        ? 'New NaCCA SHS Learning Planner Format'
        : `${days.length || 5}-Day GES 3-Phase Weekly Lesson Plan`,
      m.strand ? `Strand: ${m.strand}` : 'Official NaCCA Content Standards & Indicators',
      'Includes worked examples, GESI & class assessment exercises',
    ],
    sampleDay: days[0]
      ? {
          day: days[0].day || 'Monday',
          starter: String(days[0].phase1Starter || '').slice(0, 180),
        }
      : null,
  };
}

export async function fetchGhanaPayoutChannels() {
  try {
    return await callEdgeFunction('paystack-subaccount', { action: 'list_banks' }, false);
  } catch {
    return {
      mobileMoney: [
        { name: 'MTN Mobile Money', code: 'MTN' },
        { name: 'Telecel Cash (Vodafone)', code: 'VOD' },
        { name: 'AT Money (AirtelTigo)', code: 'ATL' },
      ],
      banks: [
        { name: 'GCB Bank PLC', code: 'GH040100' },
        { name: 'Ecobank Ghana', code: 'GH130100' },
        { name: 'Fidelity Bank Ghana', code: 'GH240100' },
        { name: 'Stanbic Bank Ghana', code: 'GH190100' },
        { name: 'Absa Bank Ghana', code: 'GH030100' },
        { name: 'CalBank PLC', code: 'GH140100' },
      ],
      configured: false,
    };
  }
}

export async function resolveGhanaAccountName({ bankCode, accountNumber }) {
  try {
    return await callEdgeFunction(
      'paystack-subaccount',
      {
        action: 'resolve_account',
        bankCode,
        accountNumber,
      },
      true
    );
  } catch {
    return { resolved: false };
  }
}

export async function registerSellerPaystackSubaccount({
  channel,
  bankCode,
  accountNumber,
  businessName,
}) {
  return callEdgeFunction(
    'paystack-subaccount',
    {
      action: 'register',
      channel,
      bankCode,
      accountNumber,
      businessName,
    },
    true
  );
}

export async function fetchMarketplaceListings() {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from('marketplace_listings')
    .select('*')
    .order('sales_count', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(120);

  if (error) {
    console.warn('Could not load marketplace listings:', error.message);
    return [];
  }
  return data || [];
}

export async function fetchSingleMarketplaceListing(listingId) {
  if (!isSupabaseConfigured || !supabase || !listingId) return null;
  const { data, error } = await supabase
    .from('marketplace_listings')
    .select('*')
    .eq('id', listingId)
    .maybeSingle();
  if (error) return null;
  return data || null;
}

const PENDING_PAYSTACK_KEY = 'learningpad_gh_pending_paystack_v1';

export function savePendingPaymentRecovery(payload) {
  try {
    sessionStorage.setItem(
      PENDING_PAYSTACK_KEY,
      JSON.stringify({ ...payload, savedAt: Date.now() })
    );
  } catch {
    /* ignore */
  }
}

export function peekPendingPaymentRecovery() {
  try {
    const raw = sessionStorage.getItem(PENDING_PAYSTACK_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    // Expire recovery attempts older than 45 minutes
    if (!parsed?.reference || Date.now() - Number(parsed.savedAt || 0) > 45 * 60 * 1000) {
      sessionStorage.removeItem(PENDING_PAYSTACK_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearPendingPaymentRecovery() {
  try {
    sessionStorage.removeItem(PENDING_PAYSTACK_KEY);
  } catch {
    /* ignore */
  }
}

export async function fetchMyMarketplaceActivity(userId) {
  if (!isSupabaseConfigured || !supabase || !userId) {
    return { purchases: [], sales: [], totalEarningsGHS: 0 };
  }

  const [purchasesRes, salesRes] = await Promise.all([
    supabase
      .from('marketplace_purchases')
      .select('*, listing:marketplace_listings(*)')
      .eq('buyer_user_id', userId)
      .eq('status', 'completed')
      .order('created_at', { ascending: false }),
    supabase
      .from('marketplace_purchases')
      .select('*, listing:marketplace_listings(title, subject, class_name)')
      .eq('seller_user_id', userId)
      .eq('status', 'completed')
      .order('created_at', { ascending: false }),
  ]);

  const purchases = purchasesRes.data || [];
  const sales = salesRes.data || [];
  const totalEarningsGHS = sales.reduce(
    (sum, s) => sum + Number(s.seller_earnings_ghs || 0),
    0
  );

  return { purchases, sales, totalEarningsGHS };
}

export async function publishLearningPadDocToMarket({
  user,
  profile,
  isAdmin = false,
  doc,
  title,
  description,
  priceGHS,
}) {
  if (!isSupabaseConfigured || !supabase || !user) {
    throw new Error('Please sign in first to sell on the Staffroom Market.');
  }
  if (!profile?.paystackSubaccountCode) {
    throw new Error(
      'Connect your Mobile Money or Bank payout wallet first so Paystack can pay your 80% earnings automatically.'
    );
  }
  if (!doc || doc.isSample) {
    throw new Error('Built-in sample documents cannot be listed. Draft or edit your own sheet first.');
  }

  const preview = buildSafePreviewFromDoc(doc);
  const m = doc.meta || {};
  const levelKey =
    doc.formatType === 'shs' || /shs/i.test(m.className || '')
      ? 'shs'
      : /kg/i.test(m.className || '')
        ? 'kg'
        : /basic\s+[1-6]\b/i.test(m.className || '')
          ? 'primary'
          : 'jhs';

  const sellerDisplayName = [profile.title, profile.teacherName].filter(Boolean).join(' ').trim() || 'Educator';
  const initialStatus = isAdmin || profile.isVerifiedSeller ? 'approved' : 'pending';

  const { data: listing, error: listErr } = await supabase
    .from('marketplace_listings')
    .insert({
      seller_user_id: user.id,
      seller_name: sellerDisplayName,
      seller_school: profile.schoolName || '',
      seller_region: profile.region || 'Greater Accra',
      title: title.trim(),
      description: description.trim(),
      doc_type: doc.docType || 'lesson_plan',
      level_key: levelKey,
      class_name: m.className || profile.defaultClass || 'Basic 7 (JHS 1)',
      subject: m.subject || 'General',
      price_ghs: Number(priceGHS),
      source_type: 'learningpad_doc',
      preview_data: preview,
      has_marking_scheme: Boolean(preview.hasMarkingScheme),
      has_diagrams: Boolean(preview.hasDiagrams),
      status: initialStatus,
    })
    .select('*')
    .single();

  if (listErr) throw listErr;

  // Strip seller's private letterhead/staffId from the cloned payload so buyers get a clean editable template
  const cleanDocForBuyer = {
    ...doc,
    isSample: false,
    meta: {
      ...(doc.meta || {}),
      staffId: '',
    },
  };

  const { error: assetErr } = await supabase.from('marketplace_listing_assets').insert({
    listing_id: listing.id,
    seller_user_id: user.id,
    full_doc_payload: cleanDocForBuyer,
  });

  if (assetErr) {
    await supabase.from('marketplace_listings').delete().eq('id', listing.id);
    throw assetErr;
  }

  return listing;
}

export async function publishUploadedFileToMarket({
  user,
  profile,
  isAdmin = false,
  file,
  levelKey,
  className,
  subject,
  docType,
  title,
  description,
  previewNotes,
  previewImageDataUrl = '',
  hasMarkingScheme,
  hasDiagrams,
  priceGHS,
}) {
  if (!isSupabaseConfigured || !supabase || !user) {
    throw new Error('Please sign in first to upload resources.');
  }
  if (!profile?.paystackSubaccountCode) {
    throw new Error(
      'Connect your Mobile Money or Bank payout wallet first so Paystack can pay your 80% earnings automatically.'
    );
  }
  if (!file) throw new Error('Please choose a PDF or Word (.docx) file to upload.');
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('File must be under 15 MB.');
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `${user.id}/${Date.now()}_${safeName}`;

  const { error: uploadErr } = await supabase.storage
    .from('marketplace-files')
    .upload(storagePath, file, {
      cacheControl: '3600',
      upsert: false,
    });

  if (uploadErr) throw uploadErr;

  const sellerDisplayName = [profile.title, profile.teacherName].filter(Boolean).join(' ').trim() || 'Educator';
  const initialStatus = isAdmin || profile.isVerifiedSeller ? 'approved' : 'pending';

  // Generate/host fast watermarked Page-1 preview on Cloudinary CDN:
  // 1) If teacher uploaded a sample screenshot, host it cleanly on Cloudinary CDN (instead of storing bulky base64 in Postgres).
  // 2) If teacher uploaded a PDF without a screenshot, Cloudinary automatically extracts Page 1 + bakes watermark & bottom blur!
  let cloudPreview = null;
  const isPdfFile = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
  if (previewImageDataUrl) {
    cloudPreview = await uploadPreviewToCloudinary({
      dataUrl: previewImageDataUrl,
      alreadyBaked: true,
    });
  } else if (isPdfFile && file.size <= 10 * 1024 * 1024) {
    cloudPreview = await uploadPreviewToCloudinary({
      file,
      alreadyBaked: false,
    });
  }

  const highlights = [
    `Original Educator File (${file.name.split('.').pop()?.toUpperCase() || 'DOC'})`,
    ...(cloudPreview?.pageCount > 1 ? [`${cloudPreview.pageCount} Pages · Watermarked Page 1 Preview`] : []),
    ...(hasMarkingScheme ? ['Includes Official Marking Scheme'] : []),
    ...(hasDiagrams ? ['Includes Diagrams / Illustrations'] : []),
    ...(previewNotes
      ? previewNotes
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean)
          .slice(0, 4)
      : []),
  ];

  const { data: listing, error: listErr } = await supabase
    .from('marketplace_listings')
    .insert({
      seller_user_id: user.id,
      seller_name: sellerDisplayName,
      seller_school: profile.schoolName || '',
      seller_region: profile.region || 'Greater Accra',
      title: title.trim(),
      description: description.trim(),
      doc_type: docType || 'exam',
      level_key: levelKey || 'jhs',
      class_name: className || 'Basic 9 (JHS 3)',
      subject: subject.trim(),
      price_ghs: Number(priceGHS),
      source_type: 'uploaded_file',
      preview_data: {
        fileName: file.name,
        fileSizeKB: Math.max(1, Math.round(file.size / 1024)),
        highlights,
        sampleNotes: (previewNotes || '').trim().slice(0, 400),
        previewImageUrl: cloudPreview?.previewImageUrl || '',
        previewThumbUrl: cloudPreview?.previewThumbUrl || '',
        pageCount: cloudPreview?.pageCount || null,
        previewImageDataUrl: cloudPreview?.previewImageUrl ? '' : previewImageDataUrl || '',
      },
      has_marking_scheme: Boolean(hasMarkingScheme),
      has_diagrams: Boolean(hasDiagrams),
      status: initialStatus,
    })
    .select('*')
    .single();

  if (listErr) {
    await supabase.storage.from('marketplace-files').remove([storagePath]);
    throw listErr;
  }

  const { error: assetErr } = await supabase.from('marketplace_listing_assets').insert({
    listing_id: listing.id,
    seller_user_id: user.id,
    storage_file_path: storagePath,
    file_name: file.name,
    mime_type: file.type || 'application/octet-stream',
  });

  if (assetErr) {
    await supabase.from('marketplace_listings').delete().eq('id', listing.id);
    await supabase.storage.from('marketplace-files').remove([storagePath]);
    throw assetErr;
  }

  return listing;
}

export async function initializeMarketplaceCheckout(listingId) {
  return callEdgeFunction(
    'paystack-checkout',
    {
      action: 'initialize_marketplace',
      listingId,
      callbackUrl: window.location.origin,
    },
    true
  );
}

export async function verifyPaystackPaymentServer({ reference, mode, planId, listingId }) {
  return callEdgeFunction(
    'paystack-checkout',
    {
      action: 'verify',
      reference,
      mode,
      planId,
      listingId,
    },
    true
  );
}

export async function openUnlockedListingAsset(listingId) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Cloud backend is not configured.');
  }
  const { data: asset, error } = await supabase
    .from('marketplace_listing_assets')
    .select('*')
    .eq('listing_id', listingId)
    .maybeSingle();

  if (error || !asset) {
    throw new Error('Purchase required before opening this resource.');
  }

  if (asset.storage_file_path) {
    const { data: signed, error: signErr } = await supabase.storage
      .from('marketplace-files')
      .createSignedUrl(asset.storage_file_path, 3600, {
        download: asset.file_name || true,
      });
    if (signErr || !signed?.signedUrl) {
      throw new Error('Could not generate secure download link.');
    }
    return { type: 'file', url: signed.signedUrl, fileName: asset.file_name };
  }

  return { type: 'doc', payload: asset.full_doc_payload };
}

export async function rateMarketplaceListing({ listingId, rating, review }) {
  if (!isSupabaseConfigured || !supabase) throw new Error('Not connected.');
  const { data, error } = await supabase.rpc('rate_marketplace_purchase', {
    p_listing_id: listingId,
    p_rating: Number(rating),
    p_review: review || '',
  });
  if (error) throw error;
  return data;
}

export async function deleteOwnListing(listingId) {
  if (!isSupabaseConfigured || !supabase) return;
  await supabase.from('marketplace_listings').delete().eq('id', listingId);
}

/* ============ ADMIN MARKETPLACE QUEUE HELPERS ============ */

export async function adminFetchMarketplaceQueue() {
  if (!isSupabaseConfigured || !supabase) return { listings: [], purchases: [] };
  const [listingsRes, purchasesRes] = await Promise.all([
    supabase
      .from('marketplace_listings')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(150),
    supabase
      .from('marketplace_purchases')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(150),
  ]);
  return {
    listings: listingsRes.data || [],
    purchases: purchasesRes.data || [],
  };
}

export async function adminModerateMarketplaceListing({
  listingId,
  status,
  verifySeller = false,
}) {
  if (!isSupabaseConfigured || !supabase) throw new Error('Not connected.');
  const { data, error } = await supabase.rpc('admin_moderate_listing', {
    p_listing_id: listingId,
    p_status: status,
    p_verify_seller: Boolean(verifySeller),
  });
  if (error) throw error;
  return data;
}
