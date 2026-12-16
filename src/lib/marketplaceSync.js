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
 * Renders a crisp, watermarked, bottom-blurred A4 Page-1 visual preview PNG/JPEG of ANY
 * LearningPad-generated document (Lesson Plan, SHS 2024+ Planner, KG Play Plan, 12-Wk Scheme, or DoK Exam)
 * so generated files sold directly from the app automatically display real visual sheet previews on Cloudinary CDN!
 */
export function renderDocumentPage1PreviewDataUrl(doc) {
  try {
    if (!doc || typeof document === 'undefined') return '';
    const m = doc.meta || {};
    const w = 720;
    const h = 960;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    const wrapLines = (text, maxWidth, maxLines = 4) => {
      const words = String(text || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
      const lines = [];
      let current = '';
      for (const word of words) {
        const test = current ? `${current} ${word}` : word;
        if (ctx.measureText(test).width > maxWidth && current) {
          lines.push(current);
          current = word;
          if (lines.length >= maxLines) break;
        } else {
          current = test;
        }
      }
      if (current && lines.length < maxLines) lines.push(current);
      return lines;
    };

    // Crisp off-white A4 paper background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);

    // Top institutional emerald bar
    ctx.fillStyle = '#0F5132';
    ctx.fillRect(0, 0, w, 14);

    // Subtle page border
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 26, w - 36, h - 44);

    // Header Title Block
    ctx.textAlign = 'center';
    ctx.fillStyle = '#475569';
    ctx.font = '700 13px sans-serif';
    ctx.fillText('GHANA EDUCATION SERVICE (GES / NaCCA) — OFFICIAL TEMPLATE', w / 2, 64);

    const docHeading =
      doc.docType === 'exam'
        ? String(m.term || 'END OF TERM EXAMINATION').toUpperCase()
        : doc.docType === 'scheme'
          ? 'TERMLY SCHEME OF LEARNING'
          : doc.formatType === 'shs'
            ? 'NEW SHS WEEKLY LEARNING PLANNER (2024+)'
            : doc.formatType === 'kg'
              ? 'KINDERGARTEN PLAY-BASED WEEKLY PLAN'
              : 'WEEKLY LESSON PLAN (3-PHASE MATRIX)';

    ctx.fillStyle = '#0F172A';
    ctx.font = '800 22px sans-serif';
    ctx.fillText(docHeading.slice(0, 48), w / 2, 96);

    ctx.fillStyle = '#0F766E';
    ctx.font = '700 15px sans-serif';
    ctx.fillText(`${m.subject || 'Subject'}  ·  ${m.className || 'Class'}`, w / 2, 122);

    // Double institutional rule
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(46, 140);
    ctx.lineTo(w - 46, 140);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(46, 145);
    ctx.lineTo(w - 46, 145);
    ctx.stroke();

    // Metadata box
    ctx.textAlign = 'left';
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(46, 160, w - 92, 64);
    ctx.strokeStyle = '#CBD5E1';
    ctx.strokeRect(46, 160, w - 92, 64);

    ctx.fillStyle = '#334155';
    ctx.font = '700 13px sans-serif';
    ctx.fillText(`Term / Schedule: ${m.term || 'Term 1'}${m.weekNumber ? ` · ${m.weekNumber}` : ''}`, 60, 186);
    ctx.fillText(`Duration: ${m.duration || '60 mins'}`, 400, 186);
    ctx.font = '600 12px sans-serif';
    ctx.fillStyle = '#475569';
    const subMeta =
      doc.docType === 'exam'
        ? `Total Marks: ${m.totalMarks || 70} · Includes Separate Official Marking Scheme${doc.tableOfSpecification ? ' & DoK Blueprint' : ''}`
        : `Strand / Topic: ${String(m.strand || m.topic || m.subStrand || 'Official NaCCA Aligned').slice(0, 72)}`;
    ctx.fillText(subMeta, 60, 210);

    // Body Preview Content (Authentic top ~60%, then softly blurred bottom)
    let y = 256;
    const drawSectionHeading = (label) => {
      ctx.fillStyle = '#EAF2EE';
      ctx.fillRect(46, y - 18, w - 92, 28);
      ctx.fillStyle = '#0F3D31';
      ctx.font = '700 13px sans-serif';
      ctx.fillText(label, 58, y);
      y += 28;
    };

    if (doc.docType === 'exam') {
      const mcqs = Array.isArray(doc.objectives) ? doc.objectives : Array.isArray(doc.sectionA) ? doc.sectionA : [];
      const theory = Array.isArray(doc.theory) ? doc.theory : Array.isArray(doc.sectionB) ? doc.sectionB : [];
      drawSectionHeading(`SECTION A — OBJECTIVE TEST (${mcqs.length} Questions · 1 Mark Each)`);
      ctx.font = '600 13px sans-serif';
      mcqs.slice(0, 4).forEach((q, idx) => {
        ctx.fillStyle = '#0F172A';
        const qLines = wrapLines(`${q.number || idx + 1}. ${q.question || ''}`, w - 116, 2);
        qLines.forEach((ln) => {
          ctx.fillText(ln, 54, y);
          y += 19;
        });
        ctx.fillStyle = '#475569';
        ctx.font = '500 12px sans-serif';
        const opts = (q.options || []).slice(0, 4);
        const row1 = `A. ${String(opts[0] || '').slice(0, 32)}    B. ${String(opts[1] || '').slice(0, 32)}`;
        const row2 = `C. ${String(opts[2] || '').slice(0, 32)}    D. ${String(opts[3] || '').slice(0, 32)}`;
        ctx.fillText(row1, 70, y);
        y += 17;
        ctx.fillText(row2, 70, y);
        y += 24;
        ctx.font = '600 13px sans-serif';
      });
      if (y < 740 && theory.length > 0) {
        drawSectionHeading(`SECTION B — THEORY (${theory.length} Questions + Separate Marking Scheme)`);
        ctx.fillStyle = '#0F172A';
        const tLines = wrapLines(`Question 1 (${theory[0].marks || 15} Marks): ${theory[0].prompt || ''}`, w - 116, 3);
        tLines.forEach((ln) => {
          ctx.fillText(ln, 54, y);
          y += 19;
        });
      }
    } else if (doc.docType === 'scheme') {
      const weeks = Array.isArray(doc.weeks) ? doc.weeks : [];
      drawSectionHeading(`TERMLY SCHEME MATRIX (${weeks.length} WEEKS MAPPED)`);
      weeks.slice(0, 7).forEach((wk) => {
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(46, y - 14, w - 92, 66);
        ctx.strokeStyle = '#E2E8F0';
        ctx.strokeRect(46, y - 14, w - 92, 66);
        ctx.fillStyle = '#0F766E';
        ctx.font = '700 13px sans-serif';
        ctx.fillText(`${wk.week || ''} (${wk.weekEnding || ''}) — ${String(wk.strand || '').slice(0, 42)}`, 58, y + 4);
        ctx.fillStyle = '#334155';
        ctx.font = '500 12px sans-serif';
        ctx.fillText(String(wk.subStrand || '').slice(0, 76), 58, y + 24);
        ctx.fillStyle = '#64748B';
        ctx.font = '500 11px sans-serif';
        ctx.fillText(`Std: ${wk.contentStandard || ''}  ·  Ind: ${wk.indicator || ''}`, 58, y + 42);
        y += 76;
      });
    } else {
      const days = Array.isArray(doc.days) ? doc.days : [];
      drawSectionHeading('CURRICULUM STANDARDS & INDICATORS');
      ctx.fillStyle = '#1E293B';
      ctx.font = '600 12.5px sans-serif';
      const csLines = wrapLines(`Content Standard: ${m.contentStandard || (m.contentStandards || [])[0] || ''}`, w - 112, 2);
      csLines.forEach((ln) => {
        ctx.fillText(ln, 54, y);
        y += 19;
      });
      const indLines = wrapLines(`Indicator: ${m.indicator || (m.learningIndicators || [])[0] || ''}`, w - 112, 2);
      indLines.forEach((ln) => {
        ctx.fillText(ln, 54, y);
        y += 19;
      });
      y += 14;
      drawSectionHeading(`DAILY LESSON PLAN (${days.length} LESSONS INCLUDED)`);
      days.slice(0, 3).forEach((d, idx) => {
        ctx.fillStyle = '#0F766E';
        ctx.font = '700 13px sans-serif';
        ctx.fillText(
          `${d.lessonNumber ? `Lesson ${d.lessonNumber} · ` : ''}${d.day || `Day ${idx + 1}`}${d.durationMinutes ? ` (${d.durationMinutes} mins)` : ''} — ${String(d.focus || '').slice(0, 42)}`,
          54,
          y
        );
        y += 20;
        ctx.fillStyle = '#334155';
        ctx.font = '500 12px sans-serif';
        const stLines = wrapLines(`Starter: ${d.phase1Starter || ''}`, w - 112, 2);
        stLines.forEach((ln) => {
          ctx.fillText(ln, 62, y);
          y += 18;
        });
        const mainLines = wrapLines(`Main: ${d.phase2Main || ''}`, w - 112, 3);
        mainLines.forEach((ln) => {
          ctx.fillText(ln, 62, y);
          y += 18;
        });
        y += 18;
      });
    }

    // Softly blur the bottom 38% so buyers inspect real formatting without stealing full content
    const blurTop = Math.round(h * 0.62);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, blurTop, w, h - blurTop);
    ctx.clip();
    ctx.filter = 'blur(8px)';
    ctx.drawImage(canvas, 0, 0);
    ctx.restore();

    // Emerald gradient fade over locked bottom portion
    const grad = ctx.createLinearGradient(0, blurTop, 0, h);
    grad.addColorStop(0, 'rgba(6, 44, 34, 0.08)');
    grad.addColorStop(1, 'rgba(6, 44, 34, 0.90)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, blurTop, w, h - blurTop);

    // Tiled diagonal anti-theft watermark baked directly into pixels
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-Math.PI / 6);
    ctx.font = '800 20px sans-serif';
    ctx.fillStyle = 'rgba(15, 118, 110, 0.22)';
    ctx.textAlign = 'center';
    for (let wy = -h; wy < h; wy += 110) {
      for (let wx = -w; wx < w; wx += 320) {
        ctx.fillText('LEARNINGPAD PREVIEW · LOCKED', wx, wy);
      }
    }
    ctx.restore();

    // Crisp gold lock banner at bottom
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FCD34D';
    ctx.font = '800 16px sans-serif';
    ctx.fillText('UNLOCK FULL EDITABLE WORD (.docx) & PDF VIA MOMO', w / 2, h - 42);
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '600 12px sans-serif';
    ctx.fillText('Protected Sample Preview · LearningPad GH Staffroom Market', w / 2, h - 20);

    return canvas.toDataURL('image/jpeg', 0.82);
  } catch {
    return '';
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

  // Auto-generate visual Page-1 watermarked preview image & upload to Cloudinary CDN!
  const renderedDataUrl = renderDocumentPage1PreviewDataUrl(doc);
  if (renderedDataUrl) {
    const cloudPreview = await uploadPreviewToCloudinary({
      dataUrl: renderedDataUrl,
      alreadyBaked: true,
    });
    if (cloudPreview?.previewImageUrl) {
      preview.previewImageUrl = cloudPreview.previewImageUrl;
      preview.previewThumbUrl = cloudPreview.previewThumbUrl || cloudPreview.previewImageUrl;
    } else {
      preview.previewImageDataUrl = renderedDataUrl;
    }
  }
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
