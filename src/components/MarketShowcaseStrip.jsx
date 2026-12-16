import React from 'react';
import { Store, ArrowRight, Eye, Star, Plus, ShieldCheck } from 'lucide-react';

const DOC_TYPE_LABELS = {
  exam: 'Exam + Scheme',
  lesson_plan: 'Lesson Plan',
  scheme: '12-Wk Scheme',
  bundle: 'Term Bundle',
  worksheet: 'Worksheet',
};

export default function MarketShowcaseStrip({
  listings = [],
  onOpenMarket,
  onPreviewListing,
  onStartSelling,
}) {
  const approved = (listings || []).filter((l) => l.status === 'approved').slice(0, 6);

  return (
    <section className="no-print lp-panel mt-6 overflow-hidden rounded-2xl p-4 sm:rounded-3xl sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--lp-border)] pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
            <Store className="h-3 w-3" />
            Staffroom Market · 80% Teacher Payouts
          </span>
          <h2 className="lp-display mt-1.5 text-lg text-[var(--lp-text)] sm:text-2xl">
            Featured Exams, Schemes &amp; Lesson Plans
          </h2>
          <p className="mt-0.5 text-xs text-[var(--lp-muted)]">
            Preview watermarked samples free before unlocking via MoMo — or sell your own vetted notes &amp; earn 80% via Paystack.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onStartSelling}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-700 transition hover:bg-amber-500/20 dark:text-amber-300"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Sell Yours (80%)</span>
          </button>
          <button
            type="button"
            onClick={onOpenMarket}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-emerald-600"
          >
            <span>Open Market</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {approved.length > 0 ? (
        <div className="no-scrollbar mt-4 flex gap-3 overflow-x-auto pb-1 md:grid md:grid-cols-3 md:overflow-visible">
          {approved.map((item) => {
            const thumbSrc =
              item.preview_data?.previewThumbUrl ||
              item.preview_data?.previewImageUrl ||
              item.preview_data?.previewImageDataUrl ||
              '';
            return (
            <div
              key={item.id}
              className="flex w-[265px] shrink-0 flex-col justify-between overflow-hidden rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-bg)] p-3.5 transition hover:border-emerald-600/60 md:w-auto"
            >
              <div>
                {thumbSrc && (
                  <button
                    type="button"
                    onClick={() => onPreviewListing(item)}
                    className="relative mb-2.5 block w-full overflow-hidden rounded-xl border border-[var(--lp-border)] bg-white"
                  >
                    <img
                      src={thumbSrc}
                      alt={`Page 1 preview of ${item.title}`}
                      loading="lazy"
                      draggable={false}
                      onContextMenu={(e) => e.preventDefault()}
                      className="h-28 w-full object-cover object-top"
                    />
                    <span className="pointer-events-none absolute right-2 bottom-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-300">
                      Page 1 Preview
                    </span>
                  </button>
                )}
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
                    {DOC_TYPE_LABELS[item.doc_type] || item.doc_type}
                  </span>
                  <span className="lp-display text-base text-amber-600 dark:text-amber-400">
                    GHS {Number(item.price_ghs).toFixed(0)}
                  </span>
                </div>

                <h3 className="mt-2 line-clamp-2 text-sm font-bold text-[var(--lp-text)]">
                  {item.title}
                </h3>
                <p className="mt-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  {item.class_name} · {item.subject}
                </p>

                <div className="mt-2 flex flex-wrap gap-1">
                  {item.has_marking_scheme && (
                    <span className="rounded bg-blue-500/10 px-1.5 py-0.5 text-[10px] font-bold text-blue-700 dark:text-blue-300">
                      ✓ Marking Scheme
                    </span>
                  )}
                  {item.has_diagrams && (
                    <span className="rounded bg-purple-500/10 px-1.5 py-0.5 text-[10px] font-bold text-purple-700 dark:text-purple-300">
                      ✓ Diagrams
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-[var(--lp-border)] pt-2.5 text-[11px]">
                <span className="truncate text-[var(--lp-muted)]">
                  {item.seller_name}
                  {item.rating_count > 0 && (
                    <span className="ml-1 inline-flex items-center gap-0.5 font-bold text-amber-500">
                      <Star className="h-3 w-3 fill-current" />
                      {Number(item.rating_avg).toFixed(1)}
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => onPreviewListing(item)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-600"
                >
                  <Eye className="h-3 w-3" />
                  <span>Preview</span>
                </button>
              </div>
            </div>
            );
          })}
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-[var(--lp-border)] bg-[var(--lp-subtle)] p-4">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
            <div>
              <p className="text-xs font-bold text-[var(--lp-text)]">
                Turn your best exam papers &amp; term notes into MoMo income
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--lp-muted)]">
                Upload a PDF/Word mock paper or list a sheet straight from your Library. Buyers preview safely with anti-copy watermarks and pay via MoMo — 80% settles straight to you.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onStartSelling}
            className="rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-400"
          >
            List First Resource →
          </button>
        </div>
      )}
    </section>
  );
}
