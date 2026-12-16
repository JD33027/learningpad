import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Store,
  Search,
  Upload,
  Sparkles,
  CheckCircle2,
  Star,
  Download,
  Eye,
  Lock,
  ShieldCheck,
  Wallet,
  X,
  FileText,
  Loader2,
  Trash2,
  ShoppingBag,
  Plus,
  BookOpen,
  Share2,
  Copy,
} from 'lucide-react';
import { EDUCATION_LEVELS, SUBJECTS_BY_LEVEL } from '../data/ghanaCurriculum';
import {
  fetchMarketplaceListings,
  fetchMyMarketplaceActivity,
  publishLearningPadDocToMarket,
  publishUploadedFileToMarket,
  initializeMarketplaceCheckout,
  verifyPaystackPaymentServer,
  openUnlockedListingAsset,
  rateMarketplaceListing,
  deleteOwnListing,
  savePendingPaymentRecovery,
  clearPendingPaymentRecovery,
} from '../lib/marketplaceSync';
import SellerPayoutCard from './SellerPayoutCard';

const PAYSTACK_PUBLIC_KEY =
  import.meta.env.VITE_PAYSTACK_PUBLIC_KEY || 'pk_test_f146f7da7055d0c388ba87e66583e5abb0e545ce';

const DOC_TYPE_LABELS = {
  exam: 'Exam + Scheme',
  lesson_plan: 'Lesson Plan',
  scheme: '12-Wk Scheme',
  bundle: 'Term Bundle',
  worksheet: 'Worksheet / SBA',
};

/**
 * Bakes a permanent diagonal watermark + soft bottom-35% blur directly into a preview image's pixels
 * so buyers can inspect real formatting without being able to copy, strip, or print a usable free sheet.
 */
function bakeWatermarkedPreviewImage(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 680;
        const scale = Math.min(1, maxW / img.naturalWidth);
        const w = Math.round(img.naturalWidth * scale);
        const h = Math.round(img.naturalHeight * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');

        // Draw crisp top portion
        ctx.drawImage(img, 0, 0, w, h);

        // Softly blur the bottom 38% so full answers/questions remain locked
        const blurTop = Math.round(h * 0.62);
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, blurTop, w, h - blurTop);
        ctx.clip();
        ctx.filter = 'blur(8px)';
        ctx.drawImage(img, 0, 0, w, h);
        ctx.restore();

        // Dark fade over bottom locked area
        const grad = ctx.createLinearGradient(0, blurTop, 0, h);
        grad.addColorStop(0, 'rgba(6, 39, 31, 0.12)');
        grad.addColorStop(1, 'rgba(6, 39, 31, 0.88)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, blurTop, w, h - blurTop);

        // Bake tiled diagonal anti-theft watermark directly into pixels
        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.rotate(-Math.PI / 6);
        ctx.font = '700 18px sans-serif';
        ctx.fillStyle = 'rgba(16, 185, 129, 0.24)';
        ctx.textAlign = 'center';
        for (let y = -h; y < h; y += 92) {
          for (let x = -w; x < w; x += 280) {
            ctx.fillText('LEARNINGPAD PREVIEW · LOCKED', x, y);
          }
        }
        ctx.restore();

        // Bottom lock caption
        ctx.fillStyle = '#FCD34D';
        ctx.font = '700 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('PAY VIA MOMO TO UNLOCK FULL CLEAN FILE', w / 2, h - 22);

        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = () => resolve('');
      img.src = reader.result;
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

export default function MarketplacePage({
  user,
  profile,
  isAdmin = false,
  library = [],
  initialSellDoc = null,
  initialPreviewListing = null,
  autoOpenSell = false,
  onClearInitialSellDoc,
  onClearInitialPreview,
  onOpenAuth,
  onOpenAdmin,
  onOpenDocInEditor,
  onProfilePayoutUpdated,
  onRefreshLibrary,
  onMarketUpdated,
  onToast,
}) {
  const [view, setView] = useState('browse'); // 'browse' | 'purchases' | 'store'
  const [listings, setListings] = useState([]);
  const [activity, setActivity] = useState({ purchases: [], sales: [], totalEarningsGHS: 0 });
  const [loading, setLoading] = useState(true);

  // Filters
  const [query, setQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');

  // Preview & Checkout modal
  const [previewListing, setPreviewListing] = useState(null);
  const [buyingId, setBuyingId] = useState(null);
  const [openingId, setOpeningId] = useState(null);
  const [checkoutError, setCheckoutError] = useState('');

  // Rating state
  const [ratingTargetId, setRatingTargetId] = useState(null);
  const [ratingStars, setRatingStars] = useState(5);
  const [ratingReview, setRatingReview] = useState('');

  // Sell / Upload modal
  const [sellOpen, setSellOpen] = useState(false);
  const [sellMode, setSellMode] = useState('library'); // 'library' | 'upload'
  const [sellBusy, setSellBusy] = useState(false);
  const [sellError, setSellError] = useState('');
  const [selectedLibDocId, setSelectedLibDocId] = useState('');
  const [stagedSellDoc, setStagedSellDoc] = useState(null);
  const [libForm, setLibForm] = useState({ title: '', description: '', priceGHS: 15 });
  const [uploadFile, setUploadFile] = useState(null);
  const [previewImageDataUrl, setPreviewImageDataUrl] = useState('');
  const [uploadForm, setUploadForm] = useState({
    levelKey: profile.defaultLevel || 'jhs',
    className: profile.defaultClass || 'Basic 9 (JHS 3)',
    subject: profile.defaultSubject || 'Integrated Science',
    docType: 'exam',
    title: '',
    description: '',
    previewNotes: '',
    hasMarkingScheme: true,
    hasDiagrams: false,
    priceGHS: 15,
  });

  const loadMarketData = async () => {
    setLoading(true);
    try {
      const [allListings, myAct] = await Promise.all([
        fetchMarketplaceListings(),
        user ? fetchMyMarketplaceActivity(user.id) : Promise.resolve({ purchases: [], sales: [], totalEarningsGHS: 0 }),
      ]);
      setListings(allListings);
      setActivity(myAct);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMarketData();
  }, [user?.id]);

  useEffect(() => {
    if (!initialPreviewListing) return;
    setCheckoutError('');
    setPreviewListing(initialPreviewListing);
    onClearInitialPreview?.();
  }, [initialPreviewListing]);

  useEffect(() => {
    if (!autoOpenSell) return;
    openSellModal();
    onClearInitialPreview?.();
  }, [autoOpenSell]);

  // 1-Tap Sell handoff from Library or Document Preview
  useEffect(() => {
    if (!initialSellDoc || initialSellDoc.isSample) return;
    if (!user) {
      onOpenAuth?.();
      onToast?.('Sign in first to list your document on Staffroom Market.');
      onClearInitialSellDoc?.();
      return;
    }
    setSellError('');
    setStagedSellDoc(initialSellDoc);
    setSelectedLibDocId(initialSellDoc.id);
    setLibForm({
      title:
        initialSellDoc.docType === 'exam'
          ? `${initialSellDoc.meta?.className || ''} ${initialSellDoc.meta?.subject || ''} ${initialSellDoc.meta?.term || 'Exam'} + Marking Scheme`.trim()
          : initialSellDoc.docType === 'scheme'
            ? `${initialSellDoc.meta?.className || ''} ${initialSellDoc.meta?.subject || ''} ${initialSellDoc.meta?.term || ''} Scheme of Learning`.trim()
            : `${initialSellDoc.meta?.className || ''} ${initialSellDoc.meta?.subject || ''}: ${initialSellDoc.meta?.topic || 'Lesson Plan'}`.trim(),
      description: `Official GES/NaCCA formatted ${initialSellDoc.meta?.subject || ''} resource for ${initialSellDoc.meta?.className || ''}. Editable in Microsoft Word (.docx) & PDF.`,
      priceGHS: initialSellDoc.docType === 'exam' ? 15 : 10,
    });
    setSellMode('library');
    setSellOpen(true);
    onClearInitialSellDoc?.();
  }, [initialSellDoc]);

  const purchasedIds = useMemo(
    () => new Set((activity.purchases || []).map((p) => p.listing_id)),
    [activity.purchases]
  );

  const myListings = useMemo(
    () => (user ? listings.filter((l) => l.seller_user_id === user.id) : []),
    [listings, user]
  );

  const approvedListings = useMemo(() => {
    const q = query.trim().toLowerCase();
    return listings.filter((l) => {
      if (l.status !== 'approved') return false;
      if (levelFilter !== 'all' && l.level_key !== levelFilter) return false;
      if (typeFilter !== 'all' && l.doc_type !== typeFilter) return false;
      if (!q) return true;
      return (
        (l.title || '').toLowerCase().includes(q) ||
        (l.subject || '').toLowerCase().includes(q) ||
        (l.class_name || '').toLowerCase().includes(q) ||
        (l.seller_name || '').toLowerCase().includes(q) ||
        (l.description || '').toLowerCase().includes(q)
      );
    });
  }, [listings, query, levelFilter, typeFilter]);

  const sellableLibraryDocs = useMemo(() => {
    const base = (library || []).filter((d) => d && !d.isSample);
    if (stagedSellDoc && !stagedSellDoc.isSample && !base.some((d) => d.id === stagedSellDoc.id)) {
      return [stagedSellDoc, ...base];
    }
    return base;
  }, [library, stagedSellDoc]);

  const openSellModal = () => {
    if (!user) {
      onOpenAuth?.();
      onToast?.('Sign in first to list or sell your teaching resources.');
      return;
    }
    setSellError('');
    if (sellableLibraryDocs.length > 0) {
      const first = sellableLibraryDocs[0];
      setSelectedLibDocId(first.id);
      setLibForm({
        title:
          first.docType === 'exam'
            ? `${first.meta?.className || ''} ${first.meta?.subject || ''} ${first.meta?.term || 'Exam'} + Marking Scheme`.trim()
            : first.docType === 'scheme'
              ? `${first.meta?.className || ''} ${first.meta?.subject || ''} ${first.meta?.term || ''} Scheme of Learning`.trim()
              : `${first.meta?.className || ''} ${first.meta?.subject || ''}: ${first.meta?.topic || 'Lesson Plan'}`.trim(),
        description: `Ready-to-print GES/NaCCA formatted resource for ${first.meta?.className || 'Ghana'} learners. Fully editable in Microsoft Word (.docx).`,
        priceGHS: first.docType === 'exam' ? 15 : 10,
      });
      setSellMode('library');
    } else {
      setSellMode('upload');
    }
    setSellOpen(true);
  };

  const handleSelectLibDoc = (docId) => {
    setSelectedLibDocId(docId);
    const found = sellableLibraryDocs.find((d) => d.id === docId);
    if (!found) return;
    setLibForm({
      title:
        found.docType === 'exam'
          ? `${found.meta?.className || ''} ${found.meta?.subject || ''} ${found.meta?.term || 'Exam'} + Marking Scheme`.trim()
          : found.docType === 'scheme'
            ? `${found.meta?.className || ''} ${found.meta?.subject || ''} ${found.meta?.term || ''} Scheme of Learning`.trim()
            : `${found.meta?.className || ''} ${found.meta?.subject || ''}: ${found.meta?.topic || 'Lesson Plan'}`.trim(),
      description: `Official GES/NaCCA formatted ${found.meta?.subject || ''} resource for ${found.meta?.className || ''}. Editable in Word (.docx) & PDF.`,
      priceGHS: found.docType === 'exam' ? 15 : 10,
    });
  };

  const handlePublishSubmit = async (e) => {
    e.preventDefault();
    setSellBusy(true);
    setSellError('');
    try {
      let created;
      if (sellMode === 'library') {
        const doc =
          sellableLibraryDocs.find((d) => d.id === selectedLibDocId) ||
          stagedSellDoc ||
          sellableLibraryDocs[0];
        if (!doc) throw new Error('Select a saved document from your Library.');
        created = await publishLearningPadDocToMarket({
          user,
          profile,
          isAdmin,
          doc,
          title: libForm.title,
          description: libForm.description,
          priceGHS: libForm.priceGHS,
        });
      } else {
        created = await publishUploadedFileToMarket({
          user,
          profile,
          isAdmin,
          file: uploadFile,
          previewImageDataUrl,
          ...uploadForm,
        });
      }

      setSellOpen(false);
      setStagedSellDoc(null);
      setUploadFile(null);
      setPreviewImageDataUrl('');
      await loadMarketData();
      onMarketUpdated?.();
      setView(created.status === 'approved' ? 'browse' : 'store');
      onToast?.(
        created.status === 'approved'
          ? 'Published live on Staffroom Market!'
          : 'Saved in My Store (Pending Review) — approve it in Admin → Market Queue to publish live.'
      );
    } catch (err) {
      setSellError(err?.message || 'Could not publish listing.');
    } finally {
      setSellBusy(false);
    }
  };

  const handleBuyListing = async (listing) => {
    if (!user) {
      onOpenAuth?.();
      onToast?.('Sign in first so purchased resources save permanently to your Library.');
      return;
    }

    setBuyingId(listing.id);
    setCheckoutError('');
    try {
      const init = await initializeMarketplaceCheckout(listing.id);
      if (init.alreadyPurchased) {
        await handleOpenUnlocked(listing);
        return;
      }

      savePendingPaymentRecovery({
        mode: 'marketplace',
        listingId: listing.id,
        reference: init.reference,
      });

      if (!window.PaystackPop) {
        if (init.authorization_url) {
          window.location.href = init.authorization_url;
          return;
        }
        throw new Error('Paystack checkout script is loading. Please try again.');
      }

      const handler = window.PaystackPop.setup({
        key: PAYSTACK_PUBLIC_KEY,
        email: user.email || profile.email || 'teacher@learningpad.gh',
        amount: init.amountPesewas,
        currency: 'GHS',
        ref: init.reference,
        ...(init.subaccountCode
          ? { subaccount: init.subaccountCode, bearer: 'subaccount' }
          : {}),
        channels: ['mobile_money', 'card'],
        metadata: {
          mode: 'marketplace',
          listing_id: listing.id,
          buyer_user_id: user.id,
        },
        callback: function (response) {
          (async () => {
            try {
              const verified = await verifyPaystackPaymentServer({
                reference: response.reference || init.reference,
                mode: 'marketplace',
                listingId: listing.id,
              });
              clearPendingPaymentRecovery();
              await loadMarketData();
              onRefreshLibrary?.();
              setPreviewListing(null);

              if (verified.sourceType === 'learningpad_doc' && verified.fullDocPayload) {
                onToast?.('Payment verified! Resource unlocked and saved to your Library.');
                onOpenDocInEditor?.({
                  ...verified.fullDocPayload,
                  id: verified.clonedDocId || `mkt_${listing.id}`,
                  cloudId: verified.clonedDocId || undefined,
                });
              } else if (verified.signedDownloadUrl) {
                onToast?.('Payment verified! Starting secure download...');
                window.open(verified.signedDownloadUrl, '_blank', 'noopener,noreferrer');
              } else {
                onToast?.('Payment verified! Resource unlocked in My Purchases.');
                setView('purchases');
              }
            } catch (verErr) {
              setCheckoutError(verErr?.message || 'Could not verify payment with Paystack.');
            } finally {
              setBuyingId(null);
            }
          })();
        },
        onClose: function () {
          setBuyingId(null);
        },
      });
      handler.openIframe();
    } catch (err) {
      setCheckoutError(err?.message || 'Could not start Paystack checkout.');
      setBuyingId(null);
    }
  };

  const handleOpenUnlocked = async (listing) => {
    setOpeningId(listing.id);
    try {
      const asset = await openUnlockedListingAsset(listing.id);
      if (asset.type === 'file' && asset.url) {
        window.open(asset.url, '_blank', 'noopener,noreferrer');
        onToast?.(`Downloading ${asset.fileName || listing.title}...`);
      } else if (asset.type === 'doc' && asset.payload) {
        setPreviewListing(null);
        onOpenDocInEditor?.({
          ...asset.payload,
          id: `mkt_${listing.id}`,
        });
      }
    } catch (err) {
      onToast?.(err?.message || 'Could not open resource.');
    } finally {
      setOpeningId(null);
    }
  };

  const handleSubmitRating = async (listingId) => {
    try {
      await rateMarketplaceListing({
        listingId,
        rating: ratingStars,
        review: ratingReview,
      });
      setRatingTargetId(null);
      setRatingReview('');
      await loadMarketData();
      onToast?.('Thank you! Your verified review has been saved.');
    } catch (err) {
      onToast?.(err?.message || 'Could not submit rating.');
    }
  };

  const shareListingWhatsApp = (item) => {
    const shareUrl = `${window.location.origin}/?listing=${item.id}`;
    const msg = `Check out "${item.title}" (${item.class_name} · ${item.subject}) for GHS ${Number(item.price_ghs).toFixed(0)} on LearningPad GH Staffroom Market — preview free & unlock via MoMo: ${shareUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  const copyListingLink = async (item) => {
    const shareUrl = `${window.location.origin}/?listing=${item.id}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      onToast?.('Direct listing link copied! Share it in any teacher WhatsApp group.');
    } catch {
      onToast?.(shareUrl);
    }
  };

  const uploadLevelObj =
    EDUCATION_LEVELS.find((l) => l.key === uploadForm.levelKey) || EDUCATION_LEVELS[2];
  const uploadSubjects = SUBJECTS_BY_LEVEL[uploadForm.levelKey] || SUBJECTS_BY_LEVEL.jhs;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24 }}
      className="w-full min-w-0 max-w-full space-y-4 overflow-hidden sm:space-y-5"
    >
      {/* DEDICATED NATIVE MOBILE MARKET HEADER (App-Store Feel, Zero Bloat!) */}
      <div className="space-y-3 md:hidden">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="lp-display text-xl text-[var(--lp-text)]">Staffroom Market</h2>
            <p className="text-[11px] text-[var(--lp-muted)]">
              Earn <strong className="text-emerald-600 dark:text-emerald-400">80%</strong> per sale via Paystack MoMo
            </p>
          </div>
          <button
            type="button"
            onClick={openSellModal}
            className="inline-flex items-center gap-1 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow-sm active:scale-95"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Sell</span>
          </button>
        </div>

        {/* Native 3-Tab Segmented Control */}
        <div className="grid grid-cols-3 gap-1 rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-1">
          {[
            { id: 'browse', label: `Browse (${approvedListings.length})`, icon: Store },
            { id: 'purchases', label: `Bought (${activity.purchases.length})`, icon: ShoppingBag },
            { id: 'store', label: 'My Store', icon: Wallet },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = view === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setView(tab.id)}
                className={`inline-flex items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-bold transition ${
                  active
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'text-[var(--lp-muted)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* DESKTOP MARKETPLACE HERO BANNER */}
      <section className="relative hidden overflow-hidden rounded-3xl border border-emerald-900/30 bg-gradient-to-br from-[#0B4F3E] via-[#073328] to-[#06271F] p-7 text-white shadow-lg md:block">
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-amber-400/15 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-200">
              <Store className="h-3.5 w-3.5" />
              Ghana Staffroom Market · Paystack 80 / 20 Split
            </span>
            <h2 className="lp-display mt-2 text-3xl text-white">
              Buy &amp; sell vetted GES exams, marking schemes &amp; notes.
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-emerald-100/90">
              Inspect a free watermarked preview before paying via MoMo. Teachers keep{' '}
              <strong className="text-amber-300">80% of every sale</strong> settled automatically to their MoMo or Bank via Paystack Subaccounts.
            </p>
          </div>

          <button
            type="button"
            onClick={openSellModal}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-3 text-sm font-extrabold text-slate-950 shadow-md transition hover:bg-amber-300"
          >
            <Plus className="h-4 w-4" />
            <span>Sell / Upload Resource</span>
          </button>
        </div>

        {/* Desktop Sub-Navigation Pills */}
        <div className="relative z-10 mt-5 flex flex-wrap gap-2">
          {[
            { id: 'browse', label: `Browse Market (${approvedListings.length})`, icon: Store },
            { id: 'purchases', label: `My Purchases (${activity.purchases.length})`, icon: ShoppingBag },
            {
              id: 'store',
              label: `My Store · GHS ${activity.totalEarningsGHS.toFixed(2)}`,
              icon: Wallet,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = view === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setView(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  active
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'border border-white/15 bg-white/10 text-emerald-50 hover:bg-white/20'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* VIEW 1: BROWSE MARKET */}
      {view === 'browse' && (
        <div className="min-w-0 space-y-3.5 sm:space-y-4">
          {/* Search & Horizontal Swipeable Filter Strip */}
          <div className="lp-panel flex min-w-0 flex-col gap-2.5 overflow-hidden rounded-2xl p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--lp-muted)]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search BECE Science, SHS Math, Scheme..."
                className="lp-input pl-9 text-xs sm:text-sm"
              />
            </div>

            <div className="no-scrollbar flex w-full min-w-0 items-center gap-1.5 overflow-x-auto pb-0.5 sm:w-auto sm:overflow-visible sm:pb-0">
              {['all', 'kg', 'primary', 'jhs', 'shs'].map((lv) => (
                <button
                  key={lv}
                  type="button"
                  onClick={() => setLevelFilter(lv)}
                  className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold uppercase transition ${
                    levelFilter === lv
                      ? 'border-emerald-600 bg-emerald-700 text-white'
                      : 'border-[var(--lp-border)] bg-[var(--lp-subtle)] text-[var(--lp-muted)] hover:text-[var(--lp-text)]'
                  }`}
                >
                  {lv === 'all' ? 'All' : lv}
                </button>
              ))}

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="shrink-0 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-bg)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--lp-text)] focus:border-emerald-600 focus:outline-none"
              >
                <option value="all">All Types</option>
                <option value="exam">Exams</option>
                <option value="lesson_plan">Plans</option>
                <option value="scheme">Schemes</option>
                <option value="bundle">Bundles</option>
                <option value="worksheet">SBA</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((sk) => (
                <div
                  key={sk}
                  className="lp-panel animate-pulse space-y-3 rounded-2xl p-4"
                >
                  <div className="flex justify-between">
                    <div className="h-5 w-24 rounded-md bg-[var(--lp-subtle)]" />
                    <div className="h-5 w-14 rounded-md bg-[var(--lp-subtle)]" />
                  </div>
                  <div className="h-4 w-5/6 rounded bg-[var(--lp-subtle)]" />
                  <div className="h-3 w-1/2 rounded bg-[var(--lp-subtle)]" />
                  <div className="h-10 w-full rounded-xl bg-[var(--lp-subtle)]" />
                </div>
              ))}
            </div>
          ) : approvedListings.length === 0 ? (
            <div className="lp-panel rounded-2xl p-8 text-center">
              <Store className="mx-auto h-10 w-10 text-emerald-600 dark:text-emerald-400" />
              <h3 className="lp-display mt-3 text-xl text-[var(--lp-text)]">
                Be the first educator to list in this category!
              </h3>
              <p className="mx-auto mt-1 max-w-md text-xs text-[var(--lp-muted)]">
                Publish any BECE/WASSCE Exam, 12-Week Scheme, or Weekly Lesson Plan from your Library — or upload your own Word/PDF file — and earn 80% directly to your Mobile Money wallet via Paystack.
              </p>
              <button
                type="button"
                onClick={openSellModal}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-600"
              >
                <Plus className="h-4 w-4" />
                <span>List Your First Resource</span>
              </button>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {approvedListings.map((item) => {
                const isMine = user && item.seller_user_id === user.id;
                const owned = isMine || purchasedIds.has(item.id);
                const thumbSrc =
                  item.preview_data?.previewThumbUrl ||
                  item.preview_data?.previewImageUrl ||
                  item.preview_data?.previewImageDataUrl ||
                  '';
                return (
                  <div
                    key={item.id}
                    className="lp-panel flex flex-col justify-between overflow-hidden rounded-2xl p-4 transition hover:border-emerald-600/60"
                  >
                    <div>
                      {thumbSrc && (
                        <button
                          type="button"
                          onClick={() => {
                            setCheckoutError('');
                            setPreviewListing(item);
                          }}
                          className="group relative mb-3 block w-full overflow-hidden rounded-xl border border-[var(--lp-border)] bg-white text-left"
                        >
                          <img
                            src={thumbSrc}
                            alt={`Page 1 preview of ${item.title}`}
                            loading="lazy"
                            draggable={false}
                            onContextMenu={(e) => e.preventDefault()}
                            className="h-36 w-full object-cover object-top transition duration-300 group-hover:scale-[1.02]"
                          />
                          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/80 via-black/35 to-transparent px-2.5 py-1.5 text-[10px] font-bold text-white">
                            <span className="inline-flex items-center gap-1">
                              <Lock className="h-2.5 w-2.5 text-amber-300" />
                              Page 1 Preview
                            </span>
                            {item.preview_data?.pageCount > 1 && (
                              <span className="rounded bg-black/50 px-1.5 py-0.5 text-[9px] text-emerald-200">
                                {item.preview_data.pageCount} pages
                              </span>
                            )}
                          </div>
                        </button>
                      )}
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
                          {DOC_TYPE_LABELS[item.doc_type] || item.doc_type}
                        </span>
                        <span className="lp-display text-lg text-amber-600 dark:text-amber-400">
                          GHS {Number(item.price_ghs).toFixed(0)}
                        </span>
                      </div>

                      <h3 className="mt-2.5 line-clamp-2 text-sm font-bold text-[var(--lp-text)]">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                        {item.class_name} · {item.subject}
                      </p>
                      <p className="mt-1.5 line-clamp-2 text-xs text-[var(--lp-muted)]">
                        {item.description || 'Vetted GES/NaCCA aligned teaching resource.'}
                      </p>

                      {/* Quality Badges */}
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {item.has_marking_scheme && (
                          <span className="rounded-md border border-blue-500/30 bg-blue-500/10 px-2 py-0.5 text-[10px] font-bold text-blue-700 dark:text-blue-300">
                            ✓ Marking Scheme
                          </span>
                        )}
                        {item.has_diagrams && (
                          <span className="rounded-md border border-purple-500/30 bg-purple-500/10 px-2 py-0.5 text-[10px] font-bold text-purple-700 dark:text-purple-300">
                            ✓ Diagrams
                          </span>
                        )}
                        <span className="rounded-md border border-[var(--lp-border)] px-2 py-0.5 text-[10px] font-semibold text-[var(--lp-muted)]">
                          {item.source_type === 'learningpad_doc' ? 'Editable Word + PDF' : 'Original File'}
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 border-t border-[var(--lp-border)] pt-3">
                      <div className="flex items-center justify-between text-[11px] text-[var(--lp-muted)]">
                        <span className="truncate">
                          By <strong className="text-[var(--lp-text)]">{item.seller_name}</strong>
                          {item.seller_region ? ` · ${item.seller_region}` : ''}
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1 font-semibold">
                          {item.rating_count > 0 && (
                            <>
                              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                              <span>{Number(item.rating_avg).toFixed(1)}</span>
                              <span>·</span>
                            </>
                          )}
                          <span>{item.sales_count || 0} sold</span>
                        </span>
                      </div>

                      <div className="mt-3 flex gap-2">
                        {owned ? (
                          <button
                            type="button"
                            disabled={openingId === item.id}
                            onClick={() => handleOpenUnlocked(item)}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 py-2 text-xs font-bold text-white hover:bg-emerald-600"
                          >
                            {openingId === item.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Download className="h-3.5 w-3.5" />
                            )}
                            <span>{isMine ? 'Open My Resource' : 'Unlocked · Open'}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setCheckoutError('');
                              setPreviewListing(item);
                            }}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-subtle)] py-2 text-xs font-bold text-[var(--lp-text)] transition hover:border-emerald-600 hover:bg-emerald-700 hover:text-white"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>Free Preview &amp; Buy</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: MY PURCHASES */}
      {view === 'purchases' && (
        <div className="lp-panel rounded-2xl p-5 sm:p-6">
          <h3 className="lp-display text-xl text-[var(--lp-text)]">My Purchased Resources</h3>
          <p className="mt-0.5 text-xs text-[var(--lp-muted)]">
            Permanently unlocked on your account — open, edit, or re-download anytime.
          </p>

          {!user ? (
            <div className="py-10 text-center">
              <button
                type="button"
                onClick={onOpenAuth}
                className="rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-bold text-white"
              >
                Sign In to View Purchases
              </button>
            </div>
          ) : activity.purchases.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--lp-muted)]">
              You haven&apos;t purchased any Staffroom Market resources yet.
            </div>
          ) : (
            <div className="mt-4 divide-y divide-[var(--lp-border)]">
              {activity.purchases.map((p) => {
                const l = p.listing;
                if (!l) return null;
                return (
                  <div key={p.id} className="space-y-2.5 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-[var(--lp-text)]">{l.title}</p>
                        <p className="text-xs text-[var(--lp-muted)]">
                          {l.class_name} · {l.subject} · Paid GHS {Number(p.amount_ghs).toFixed(2)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenUnlocked(l)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-600"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Open / Download</span>
                        </button>
                        {!p.rating && (
                          <button
                            type="button"
                            onClick={() => {
                              setRatingTargetId(p.listing_id);
                              setRatingStars(5);
                              setRatingReview('');
                            }}
                            className="inline-flex items-center gap-1 rounded-xl border border-[var(--lp-border)] px-3 py-2 text-xs font-bold text-[var(--lp-text)] hover:border-amber-500"
                          >
                            <Star className="h-3.5 w-3.5 text-amber-400" />
                            <span>Rate</span>
                          </button>
                        )}
                        {p.rating && (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2.5 py-1 text-xs font-bold text-amber-600 dark:text-amber-300">
                            <Star className="h-3 w-3 fill-current" />
                            {p.rating}/5
                          </span>
                        )}
                      </div>
                    </div>

                    {ratingTargetId === p.listing_id && (
                      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-subtle)] p-3">
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => setRatingStars(n)}
                              className="p-0.5"
                            >
                              <Star
                                className={`h-4 w-4 ${
                                  n <= ratingStars
                                    ? 'fill-amber-400 text-amber-400'
                                    : 'text-[var(--lp-muted)]'
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          value={ratingReview}
                          onChange={(e) => setRatingReview(e.target.value)}
                          placeholder="Short review for colleagues (optional)..."
                          className="lp-input flex-1 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => handleSubmitRating(p.listing_id)}
                          className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white"
                        >
                          Submit
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW 3: MY STORE & PAYSTACK SUBACCOUNT EARNINGS */}
      {view === 'store' && (
        <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[1.25fr_0.75fr] lg:gap-6">
          <div className="min-w-0 space-y-4">
            {/* Compact Mobile-Safe Earnings Summary */}
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <div className="lp-panel rounded-2xl p-3 sm:p-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--lp-muted)]">
                  Earned (80%)
                </p>
                <p className="lp-display mt-1 truncate text-base text-emerald-700 dark:text-emerald-400 sm:text-2xl">
                  GHS {activity.totalEarningsGHS.toFixed(0)}
                </p>
              </div>
              <div className="lp-panel rounded-2xl p-3 sm:p-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--lp-muted)]">
                  Sales
                </p>
                <p className="lp-display mt-1 text-base text-[var(--lp-text)] sm:text-2xl">
                  {activity.sales.length}
                </p>
              </div>
              <div className="lp-panel rounded-2xl p-3 sm:p-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--lp-muted)]">
                  Listed
                </p>
                <p className="lp-display mt-1 text-base text-amber-600 dark:text-amber-400 sm:text-2xl">
                  {myListings.length}
                </p>
              </div>
            </div>

            {/* My Listings List */}
            <div className="lp-panel overflow-hidden rounded-2xl p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--lp-border)] pb-3">
                <div className="min-w-0">
                  <h3 className="lp-display text-base text-[var(--lp-text)] sm:text-lg">
                    My Listed Resources
                  </h3>
                  <p className="text-[11px] text-[var(--lp-muted)] sm:text-xs">
                    Manage your exams, schemes &amp; notes for sale.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openSellModal}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New</span>
                </button>
              </div>

              {myListings.some((x) => x.status === 'pending') && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
                  <span>
                    Listings marked <strong>Pending Review</strong> are saved safely and appear in <strong>Browse</strong> once approved.
                  </span>
                  {isAdmin && onOpenAdmin && (
                    <button
                      type="button"
                      onClick={onOpenAdmin}
                      className="rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-extrabold text-slate-950"
                    >
                      Approve in /admin →
                    </button>
                  )}
                </div>
              )}

              {myListings.length === 0 ? (
                <p className="py-8 text-center text-xs text-[var(--lp-muted)]">
                  You haven&apos;t listed any resource yet. Click &ldquo;New&rdquo; to earn from your notes &amp; exams!
                </p>
              ) : (
                <div className="mt-3 divide-y divide-[var(--lp-border)]">
                  {myListings.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-2.5 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                              item.status === 'approved'
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : item.status === 'rejected'
                                  ? 'bg-red-500/15 text-red-500'
                                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {item.status === 'approved'
                              ? 'Live'
                              : item.status === 'pending'
                                ? 'Pending'
                                : item.status}
                          </span>
                          <span className="font-mono-code text-[11px] font-bold text-amber-600 dark:text-amber-400">
                            GHS {Number(item.price_ghs).toFixed(0)}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs font-bold text-[var(--lp-text)] sm:text-sm">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--lp-muted)]">
                          You earn GHS {(Number(item.price_ghs) * 0.8).toFixed(2)} · {item.sales_count || 0} sold
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {item.status === 'approved' && (
                          <>
                            <button
                              type="button"
                              onClick={() => shareListingWhatsApp(item)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-600"
                              title="Share direct buy link on WhatsApp"
                            >
                              <Share2 className="h-3 w-3" />
                              <span className="hidden sm:inline">WhatsApp</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => copyListingLink(item)}
                              className="rounded-lg border border-[var(--lp-border)] p-1.5 text-[var(--lp-muted)] hover:border-emerald-600 hover:text-[var(--lp-text)]"
                              title="Copy direct product link"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteOwnListing(item.id);
                            await loadMarketData();
                            onMarketUpdated?.();
                            onToast?.('Listing removed.');
                          }}
                          className="shrink-0 rounded-lg border border-[var(--lp-border)] p-1.5 text-[var(--lp-muted)] hover:border-red-500 hover:text-red-500"
                          title="Delete listing"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Paystack Subaccount Wallet */}
          <div className="min-w-0">
            <SellerPayoutCard
              user={user}
              profile={profile}
              onConnected={onProfilePayoutUpdated}
              onOpenAuth={onOpenAuth}
            />
          </div>
        </div>
      )}

      {/* FREE 25% PREVIEW & PAYSTACK CHECKOUT BOTTOM SHEET (Mobile) / MODAL (Desktop) */}
      <AnimatePresence>
        {previewListing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPreviewListing(null)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-sm sm:items-center sm:p-3"
          >
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 30 }}
              transition={{ type: 'spring', stiffness: 340, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-5 text-[var(--lp-text)] shadow-2xl sm:rounded-2xl sm:p-7"
            >
              {/* Mobile Native Bottom-Sheet Drag Pill */}
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-500/40 sm:hidden" />
              <button
                type="button"
                onClick={() => setPreviewListing(null)}
                className="absolute top-4 right-4 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-bg)] p-1.5 text-[var(--lp-muted)] hover:text-[var(--lp-text)]"
              >
                <X className="h-4 w-4" />
              </button>

              <span className="inline-block rounded-md bg-emerald-500/15 px-2.5 py-1 text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
                Free 25% Preview · {DOC_TYPE_LABELS[previewListing.doc_type] || previewListing.doc_type}
              </span>
              <h3 className="lp-display mt-2 pr-8 text-2xl text-[var(--lp-text)]">
                {previewListing.title}
              </h3>
              <p className="mt-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                {previewListing.class_name} · {previewListing.subject} · Created by{' '}
                {previewListing.seller_name}
                {previewListing.seller_school ? ` (${previewListing.seller_school})` : ''}
              </p>

              <p className="mt-3 text-xs leading-relaxed text-[var(--lp-muted)]">
                {previewListing.description}
              </p>

              {/* Included Highlights */}
              {Array.isArray(previewListing.preview_data?.highlights) &&
                previewListing.preview_data.highlights.length > 0 && (
                  <div className="mt-4 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-subtle)] p-3.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--lp-muted)]">
                      What&apos;s Included When Unlocked
                    </p>
                    <ul className="mt-2 space-y-1.5 text-xs text-[var(--lp-text)]">
                      {previewListing.preview_data.highlights.map((h, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

              {/* Sample Content Snippet (Protected Anti-Copy 25% Preview) */}
              <div
                onContextMenu={(e) => e.preventDefault()}
                className="relative mt-4 select-none overflow-hidden rounded-xl border border-dashed border-[var(--lp-border)] bg-[var(--lp-bg)] p-4 space-y-2.5"
              >
                {/* Anti-theft diagonal watermark overlay */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center opacity-[0.07]"
                >
                  <span className="-rotate-12 text-2xl font-black uppercase tracking-[0.25em] text-emerald-500">
                    LearningPad Preview Only
                  </span>
                </div>

                <div className="relative z-20 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    <BookOpen className="h-3.5 w-3.5" />
                    Protected Sample Preview
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--lp-muted)]">
                    <Lock className="h-3 w-3" />
                    Full clean file unlocks after MoMo payment
                  </span>
                </div>

                {(previewListing.preview_data?.previewImageUrl ||
                  previewListing.preview_data?.previewImageDataUrl) && (
                  <div className="relative z-20 overflow-hidden rounded-xl border border-[var(--lp-border)] bg-white">
                    <img
                      src={
                        previewListing.preview_data.previewImageUrl ||
                        previewListing.preview_data.previewImageDataUrl
                      }
                      alt="Watermarked Page 1 Preview"
                      draggable={false}
                      onContextMenu={(e) => e.preventDefault()}
                      className="max-h-96 w-full select-none object-contain bg-white"
                    />
                  </div>
                )}

                {previewListing.preview_data?.sampleMcqs?.length > 0 && (
                  <div className="space-y-2 text-xs">
                    {previewListing.preview_data.sampleMcqs.map((q) => (
                      <div key={q.num} className="rounded-lg border border-[var(--lp-border)] p-2.5">
                        <p className="font-semibold text-[var(--lp-text)]">
                          {q.num}. {q.question}
                        </p>
                        <div className="mt-1 grid grid-cols-2 gap-1 text-[11px] text-[var(--lp-muted)]">
                          {(q.options || []).map((opt, oi) => (
                            <span key={oi}>
                              {['A', 'B', 'C', 'D'][oi]}. {opt}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {previewListing.preview_data?.sampleWeeks?.length > 0 && (
                  <div className="space-y-1.5 text-xs">
                    {previewListing.preview_data.sampleWeeks.map((w, i) => (
                      <div key={i} className="flex gap-2 rounded-lg border border-[var(--lp-border)] px-2.5 py-1.5">
                        <span className="font-bold text-emerald-700 dark:text-emerald-400">
                          {w.week}
                        </span>
                        <span className="text-[var(--lp-text)]">
                          {w.strand} — {w.subStrand}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {previewListing.preview_data?.sampleDay && (
                  <div className="rounded-lg border border-[var(--lp-border)] p-2.5 text-xs">
                    <p className="font-bold text-[var(--lp-text)]">
                      {previewListing.preview_data.sampleDay.day} — Phase 1 Starter:
                    </p>
                    <p className="mt-1 text-[var(--lp-muted)]">
                      {previewListing.preview_data.sampleDay.starter}...
                    </p>
                  </div>
                )}

                {previewListing.preview_data?.sampleNotes && (
                  <p className="whitespace-pre-line text-xs text-[var(--lp-muted)]">
                    {previewListing.preview_data.sampleNotes}
                  </p>
                )}
              </div>

              {checkoutError && (
                <div className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-semibold text-red-600 dark:text-red-400">
                  {checkoutError}
                </div>
              )}

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--lp-border)] pt-4">
                <div className="flex items-center gap-3">
                  <div>
                    <p className="text-[11px] text-[var(--lp-muted)]">One-time MoMo / Card unlock</p>
                    <p className="lp-display text-2xl text-[var(--lp-text)]">
                      GHS {Number(previewListing.price_ghs).toFixed(2)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => shareListingWhatsApp(previewListing)}
                    title="Share this resource on WhatsApp"
                    className="inline-flex items-center gap-1 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-subtle)] px-3 py-2 text-xs font-bold text-[var(--lp-text)] hover:border-emerald-600"
                  >
                    <Share2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span className="hidden sm:inline">Share</span>
                  </button>
                </div>

                <button
                  type="button"
                  disabled={buyingId === previewListing.id}
                  onClick={() => handleBuyListing(previewListing)}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-bold text-white shadow-md transition hover:bg-emerald-600 disabled:opacity-60"
                >
                  {buyingId === previewListing.id ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Opening Paystack...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-4 w-4 text-amber-300" />
                      <span>Pay GHS {Number(previewListing.price_ghs).toFixed(2)} via MoMo</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* SELL / UPLOAD RESOURCE BOTTOM SHEET (Mobile) / MODAL (Desktop) */}
      <AnimatePresence>
        {sellOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSellOpen(false)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-sm sm:items-center sm:p-3"
          >
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 30 }}
              transition={{ type: 'spring', stiffness: 340, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-5 text-[var(--lp-text)] shadow-2xl sm:rounded-2xl sm:p-7"
            >
              {/* Mobile Native Bottom-Sheet Drag Pill */}
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-500/40 sm:hidden" />
              <button
                type="button"
                onClick={() => setSellOpen(false)}
                className="absolute top-4 right-4 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-bg)] p-1.5 text-[var(--lp-muted)] hover:text-[var(--lp-text)]"
              >
                <X className="h-4 w-4" />
              </button>

              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                Earn 80% Per Sale · Paystack Subaccount Split
              </p>
              <h3 className="lp-display mt-1 text-2xl text-[var(--lp-text)]">
                List a Resource on Staffroom Market
              </h3>

              {/* Mandatory Step 1: Seller Payout Subaccount Gate */}
              {!profile.paystackSubaccountCode && (
                <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5">
                  <p className="mb-2.5 text-xs font-bold text-amber-800 dark:text-amber-300">
                    Step 1 Required: Connect your MoMo or Bank payout wallet before listing items for sale.
                  </p>
                  <SellerPayoutCard
                    compact
                    user={user}
                    profile={profile}
                    onConnected={onProfilePayoutUpdated}
                    onOpenAuth={onOpenAuth}
                  />
                </div>
              )}

              {/* Toggle Library vs Upload Own File */}
              <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-subtle)] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setSellMode('library');
                    if (!selectedLibDocId && sellableLibraryDocs.length > 0) {
                      handleSelectLibDoc(sellableLibraryDocs[0].id);
                    }
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
                    sellMode === 'library'
                      ? 'bg-emerald-700 text-white'
                      : 'text-[var(--lp-muted)] hover:text-[var(--lp-text)]'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>From My Library ({sellableLibraryDocs.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSellMode('upload')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
                    sellMode === 'upload'
                      ? 'bg-emerald-700 text-white'
                      : 'text-[var(--lp-muted)] hover:text-[var(--lp-text)]'
                  }`}
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload Word / PDF</span>
                </button>
              </div>

              <form onSubmit={handlePublishSubmit} className="mt-4 space-y-3.5">
                {sellMode === 'library' ? (
                  sellableLibraryDocs.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[var(--lp-border)] p-5 text-center text-xs text-[var(--lp-muted)]">
                      You don&apos;t have any generated documents in your Library yet. Draft an Exam, Lesson Plan, or Scheme first — or switch to <strong>Upload Word / PDF</strong> above!
                    </div>
                  ) : (
                    <>
                      <div>
                        <label className="lp-label">Choose Saved Document</label>
                        <select
                          value={selectedLibDocId}
                          onChange={(e) => handleSelectLibDoc(e.target.value)}
                          className="lp-input mt-1 text-xs"
                        >
                          {sellableLibraryDocs.map((d) => (
                            <option key={d.id} value={d.id}>
                              [{d.docType?.toUpperCase()}] {d.meta?.className} {d.meta?.subject} —{' '}
                              {d.meta?.topic || d.meta?.term}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="lp-label">Listing Title</label>
                        <input
                          type="text"
                          required
                          value={libForm.title}
                          onChange={(e) => setLibForm({ ...libForm, title: e.target.value })}
                          className="lp-input mt-1 text-sm"
                        />
                      </div>

                      <div>
                        <label className="lp-label">Description for Colleagues</label>
                        <textarea
                          rows={2}
                          required
                          value={libForm.description}
                          onChange={(e) =>
                            setLibForm({ ...libForm, description: e.target.value })
                          }
                          className="lp-input mt-1 text-xs"
                        />
                      </div>

                      <div>
                        <label className="lp-label">
                          Set Your Price (GHS 5 – 500) · You keep 80% = GHS{' '}
                          {(Number(libForm.priceGHS || 0) * 0.8).toFixed(2)}
                        </label>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {[5, 10, 15, 20, 30, 50].map((amt) => (
                            <button
                              key={amt}
                              type="button"
                              onClick={() => setLibForm({ ...libForm, priceGHS: amt })}
                              className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                                Number(libForm.priceGHS) === amt
                                  ? 'border-amber-500 bg-amber-500 text-slate-950'
                                  : 'border-[var(--lp-border)] bg-[var(--lp-subtle)] text-[var(--lp-text)]'
                              }`}
                            >
                              GHS {amt}
                            </button>
                          ))}
                        </div>
                        <input
                          type="number"
                          min="5"
                          max="500"
                          step="1"
                          required
                          value={libForm.priceGHS}
                          onChange={(e) =>
                            setLibForm({ ...libForm, priceGHS: Number(e.target.value) })
                          }
                          className="lp-input mt-2 text-sm font-bold"
                        />
                      </div>

                      <p className="rounded-lg bg-emerald-500/12 px-3 py-2 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                        ✓ Auto-Preview Included: LearningPad automatically renders a watermarked, bottom-blurred Page 1 preview image (hosted on Cloudinary CDN) + sample snippet so buyers inspect quality safely without stealing your full file!
                      </p>
                    </>
                  )
                ) : (
                  <>
                    <div>
                      <label className="lp-label">Upload File (.docx or .pdf, max 15 MB)</label>
                      <label className="mt-1 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--lp-border)] bg-[var(--lp-subtle)] px-4 py-4 text-xs font-semibold text-[var(--lp-text)] hover:border-emerald-600">
                        <FileText className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                        <span>
                          {uploadFile
                            ? `${uploadFile.name} (${Math.round(uploadFile.size / 1024)} KB)`
                            : 'Choose .docx, .doc, or .pdf file from your phone or PC'}
                        </span>
                        <input
                          type="file"
                          accept=".pdf,.doc,.docx,.xlsx,.pptx"
                          onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                          className="hidden"
                        />
                      </label>
                      {uploadFile &&
                        (uploadFile.type === 'application/pdf' ||
                          /\.pdf$/i.test(uploadFile.name || '')) && (
                          <p className="mt-1.5 rounded-lg bg-emerald-500/12 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                            ✓ PDF detected — Cloudinary will automatically generate a watermarked, bottom-blurred Page 1 preview for buyers!
                          </p>
                        )}
                    </div>

                    <div className="grid gap-2.5 sm:grid-cols-3">
                      <div>
                        <label className="lp-label">Level</label>
                        <select
                          value={uploadForm.levelKey}
                          onChange={(e) => {
                            const lv = EDUCATION_LEVELS.find((x) => x.key === e.target.value);
                            const subjs = SUBJECTS_BY_LEVEL[e.target.value] || [];
                            setUploadForm({
                              ...uploadForm,
                              levelKey: e.target.value,
                              className: lv ? lv.classes[0] : '',
                              subject: subjs[0] || '',
                            });
                          }}
                          className="lp-input mt-1 text-xs"
                        >
                          {EDUCATION_LEVELS.map((l) => (
                            <option key={l.key} value={l.key}>
                              {l.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="lp-label">Class</label>
                        <select
                          value={uploadForm.className}
                          onChange={(e) =>
                            setUploadForm({ ...uploadForm, className: e.target.value })
                          }
                          className="lp-input mt-1 text-xs"
                        >
                          {uploadLevelObj.classes.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="lp-label">Resource Type</label>
                        <select
                          value={uploadForm.docType}
                          onChange={(e) =>
                            setUploadForm({ ...uploadForm, docType: e.target.value })
                          }
                          className="lp-input mt-1 text-xs"
                        >
                          <option value="exam">Exam + Marking Scheme</option>
                          <option value="lesson_plan">Weekly Lesson Plan</option>
                          <option value="scheme">12-Week Scheme</option>
                          <option value="bundle">Full Term Bundle</option>
                          <option value="worksheet">Worksheet / SBA</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <div>
                        <label className="lp-label">Subject</label>
                        <input
                          type="text"
                          list="mkt-subjects-list"
                          required
                          value={uploadForm.subject}
                          onChange={(e) =>
                            setUploadForm({ ...uploadForm, subject: e.target.value })
                          }
                          className="lp-input mt-1 text-xs"
                        />
                        <datalist id="mkt-subjects-list">
                          {uploadSubjects.map((s) => (
                            <option key={s} value={s} />
                          ))}
                        </datalist>
                      </div>
                      <div>
                        <label className="lp-label">
                          Price GHS (80% = GHS {(Number(uploadForm.priceGHS || 0) * 0.8).toFixed(2)})
                        </label>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {[5, 10, 15, 20, 30, 50].map((amt) => (
                            <button
                              key={amt}
                              type="button"
                              onClick={() => setUploadForm({ ...uploadForm, priceGHS: amt })}
                              className={`rounded-md border px-2 py-0.5 text-[11px] font-bold transition ${
                                Number(uploadForm.priceGHS) === amt
                                  ? 'border-amber-500 bg-amber-500 text-slate-950'
                                  : 'border-[var(--lp-border)] bg-[var(--lp-subtle)] text-[var(--lp-text)]'
                              }`}
                            >
                              {amt}
                            </button>
                          ))}
                        </div>
                        <input
                          type="number"
                          min="5"
                          max="500"
                          step="1"
                          required
                          value={uploadForm.priceGHS}
                          onChange={(e) =>
                            setUploadForm({ ...uploadForm, priceGHS: Number(e.target.value) })
                          }
                          className="lp-input mt-1.5 text-xs font-bold"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="lp-label">Listing Title</label>
                      <input
                        type="text"
                        required
                        value={uploadForm.title}
                        onChange={(e) => setUploadForm({ ...uploadForm, title: e.target.value })}
                        placeholder="e.g. 2026 BECE Integrated Science Mock Exam + Full Marking Scheme"
                        className="lp-input mt-1 text-sm"
                      />
                    </div>

                    <div>
                      <label className="lp-label">Description &amp; Topics Covered</label>
                      <textarea
                        rows={2}
                        required
                        value={uploadForm.description}
                        onChange={(e) =>
                          setUploadForm({ ...uploadForm, description: e.target.value })
                        }
                        placeholder="Briefly describe what teachers get..."
                        className="lp-input mt-1 text-xs"
                      />
                    </div>

                    <div>
                      <label className="lp-label">Free Preview Notes (Shown Before Payment)</label>
                      <textarea
                        rows={2}
                        value={uploadForm.previewNotes}
                        onChange={(e) =>
                          setUploadForm({ ...uploadForm, previewNotes: e.target.value })
                        }
                        placeholder="e.g. 40 Objective Questions + 5 Theory Questions covering Separation of Mixtures, Crop Production, Electricity..."
                        className="lp-input mt-1 text-xs"
                      />
                    </div>

                    <div>
                      <label className="lp-label">
                        Optional Page 1 Screenshot (Auto-Watermarked &amp; Bottom-Blurred)
                      </label>
                      <div className="mt-1 flex flex-wrap items-center gap-2.5">
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-subtle)] px-3 py-2 text-xs font-semibold text-[var(--lp-text)] hover:border-emerald-600">
                          <Eye className="h-3.5 w-3.5 text-amber-500" />
                          <span>
                            {previewImageDataUrl ? 'Change Preview Image' : 'Add Sample Page Image'}
                          </span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={async (e) => {
                              const f = e.target.files?.[0];
                              if (!f) return;
                              const baked = await bakeWatermarkedPreviewImage(f);
                              setPreviewImageDataUrl(baked);
                            }}
                            className="hidden"
                          />
                        </label>
                        {previewImageDataUrl && (
                          <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                            ✓ Watermarked &amp; blurred preview ready
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-4 text-xs">
                      <label className="inline-flex items-center gap-1.5 font-semibold">
                        <input
                          type="checkbox"
                          checked={uploadForm.hasMarkingScheme}
                          onChange={(e) =>
                            setUploadForm({ ...uploadForm, hasMarkingScheme: e.target.checked })
                          }
                          className="h-4 w-4 accent-emerald-600"
                        />
                        <span>Includes Marking Scheme</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 font-semibold">
                        <input
                          type="checkbox"
                          checked={uploadForm.hasDiagrams}
                          onChange={(e) =>
                            setUploadForm({ ...uploadForm, hasDiagrams: e.target.checked })
                          }
                          className="h-4 w-4 accent-emerald-600"
                        />
                        <span>Includes Diagrams</span>
                      </label>
                    </div>
                  </>
                )}

                {sellError && (
                  <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-600 dark:text-red-400">
                    {sellError}
                  </p>
                )}

                <div className="flex justify-end gap-2 border-t border-[var(--lp-border)] pt-4">
                  <button
                    type="button"
                    onClick={() => setSellOpen(false)}
                    className="rounded-xl border border-[var(--lp-border)] px-4 py-2 text-xs font-semibold text-[var(--lp-muted)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={
                      sellBusy ||
                      !profile.paystackSubaccountCode ||
                      (sellMode === 'library' && sellableLibraryDocs.length === 0)
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-600 disabled:opacity-50"
                  >
                    {sellBusy ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Publishing...</span>
                      </>
                    ) : !profile.paystackSubaccountCode ? (
                      <span>Connect Payout Wallet Above First</span>
                    ) : (
                      <span>
                        {isAdmin || profile.isVerifiedSeller ? 'Publish Live Now' : 'Submit to Market'}
                      </span>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
