import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Printer,
  Share2,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Download,
  PenLine,
  SlidersHorizontal,
  Store,
  Users,
  ShieldCheck,
} from 'lucide-react';
import {
  refineDocument,
  computeTableOfSpecification,
  OFFICIAL_SHS_REFLECTION_PROMPTS,
} from '../lib/generatorEngine';
import DiagramRenderer from './DiagramRenderer';

const DOK_BADGE_STYLES = {
  1: 'bg-slate-200 text-slate-800 border-slate-300',
  2: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  3: 'bg-amber-100 text-amber-900 border-amber-300',
  4: 'bg-purple-100 text-purple-900 border-purple-300',
};

function DokPill({ level }) {
  const n = Number(level);
  if (!n || n < 1 || n > 4) return null;
  return (
    <span
      className={`inline-block rounded border px-1.5 py-0.5 font-mono-code text-[10px] font-bold uppercase ${
        DOK_BADGE_STYLES[n] || DOK_BADGE_STYLES[2]
      }`}
    >
      DoK {n}
    </span>
  );
}

function EditableText({ value, onChange, className = '', multiline = false }) {
  return (
    <div
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-multiline={multiline}
      onBlur={(e) => {
        const next = e.currentTarget.innerText.trim();
        if (next !== String(value ?? '').trim()) {
          onChange(next);
        }
      }}
      className={`lp-editable px-1 py-0.5 ${multiline ? 'whitespace-pre-line' : ''} ${className}`}
    >
      {value}
    </div>
  );
}

export default function DocumentPreview({
  documentData,
  isFreeUser,
  schoolCode = '',
  onBack,
  onUpgradeClick,
  onDocumentChange,
  onSellDocument,
  onShareToStaffroom,
}) {
  const [downloading, setDownloading] = useState(false);
  const [downloadedRecently, setDownloadedRecently] = useState(false);
  const [showMarkingScheme, setShowMarkingScheme] = useState(true);
  const [notice, setNotice] = useState('');
  const [staffroomSharing, setStaffroomSharing] = useState('');

  if (!documentData) return null;

  const { docType, formatType, meta } = documentData;
  const isShs = formatType === 'shs';
  const isShsFocal =
    formatType === 'shs_focal' &&
    Array.isArray(documentData.focalLessons) &&
    documentData.focalLessons.length > 0;
  const isRichShs =
    isShs &&
    Array.isArray(documentData.days) &&
    documentData.days.some((d) => Array.isArray(d.activities) && d.activities.length > 0);
  const isKg = formatType === 'kg';

  const flashNotice = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3400);
  };

  const updateMeta = (field, value) => {
    onDocumentChange({
      ...documentData,
      meta: { ...documentData.meta, [field]: value },
    });
  };

  const updateDay = (idx, field, value) => {
    const nextDays = documentData.days.map((d, i) =>
      i === idx ? { ...d, [field]: value } : d
    );
    onDocumentChange({ ...documentData, days: nextDays });
  };

  const updateWeek = (idx, field, value) => {
    const nextWeeks = documentData.weeks.map((w, i) =>
      i === idx ? { ...w, [field]: value } : w
    );
    onDocumentChange({ ...documentData, weeks: nextWeeks });
  };

  const updateObjective = (idx, field, value) => {
    const nextObj = documentData.objectives.map((q, i) =>
      i === idx ? { ...q, [field]: value } : q
    );
    onDocumentChange({ ...documentData, objectives: nextObj });
  };

  const updateTheory = (idx, field, value) => {
    const nextTheory = documentData.theory.map((q, i) =>
      i === idx ? { ...q, [field]: value } : q
    );
    onDocumentChange({ ...documentData, theory: nextTheory });
  };

  const handleRefine = (mode) => {
    const refined = refineDocument(documentData, mode);
    onDocumentChange(refined);
    if (refined.lastRefinedLabel) {
      flashNotice(refined.lastRefinedLabel);
    }
  };

  const handleDownloadWord = async () => {
    setDownloading(true);
    try {
      const { downloadDocumentAsDocx } = await import('../lib/docxExporter');
      await downloadDocumentAsDocx(documentData, isFreeUser);
      setDownloadedRecently(true);
      setTimeout(() => setDownloadedRecently(false), 2600);
      flashNotice('Word file (.docx) downloaded — open in Microsoft Word or WPS Office to print.');
    } finally {
      setDownloading(false);
    }
  };

  const handleShareWhatsApp = () => {
    const label =
      docType === 'scheme'
        ? `12-Week Scheme of Learning for ${meta.className} ${meta.subject} (${meta.term})`
        : docType === 'exam'
          ? `${meta.term} Exam Paper & Marking Scheme for ${meta.className} ${meta.subject}`
          : `${meta.weekNumber} GES/NaCCA Lesson Plan for ${meta.className} ${meta.subject}`;

    const text = `I just prepared my ${label} on LearningPad GH — clean Microsoft Word (.docx) & PDF ready for vetting. Try 2 free notes here: ${window.location.origin}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 260, damping: 26 }}
      className="space-y-4 pb-24 lg:pb-8"
    >
      {/* Top Action Bar (Theme-Aware: Light + Deep Black) */}
      <div className="no-print lp-panel rounded-2xl p-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-bg)] px-3 py-2 text-xs font-semibold text-[var(--lp-text)] transition hover:border-emerald-600"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Desk</span>
            </button>

            {documentData.isSample && (
              <span className="rounded-md bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                Free Sample Sheet
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {docType === 'exam' && (
              <button
                type="button"
                onClick={() => setShowMarkingScheme((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-bg)] px-3 py-2 text-xs font-semibold text-[var(--lp-text)] transition hover:border-emerald-600"
              >
                {showMarkingScheme ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                <span>{showMarkingScheme ? 'Hide Scheme' : 'Show Scheme'}</span>
              </button>
            )}

            {!documentData.isSample && schoolCode && onShareToStaffroom && (
              <>
                <button
                  type="button"
                  disabled={Boolean(staffroomSharing)}
                  onClick={async () => {
                    setStaffroomSharing('vault');
                    try {
                      await onShareToStaffroom(documentData, false);
                      flashNotice(`Shared freely to your School Vault (${schoolCode})!`);
                    } catch (err) {
                      flashNotice(err?.message || 'Could not share to School Vault.');
                    } finally {
                      setStaffroomSharing('');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-700 transition hover:bg-emerald-500/20 dark:text-emerald-300"
                >
                  <Users className="h-3.5 w-3.5" />
                  <span>{staffroomSharing === 'vault' ? 'Sharing...' : 'School Vault'}</span>
                </button>
                <button
                  type="button"
                  disabled={Boolean(staffroomSharing)}
                  onClick={async () => {
                    setStaffroomSharing('vet');
                    try {
                      await onShareToStaffroom(documentData, true);
                      flashNotice('Submitted to your HOD / Headteacher Vetting Inbox!');
                    } catch (err) {
                      flashNotice(err?.message || 'Could not submit for vetting.');
                    } finally {
                      setStaffroomSharing('');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-blue-500/35 bg-blue-500/10 px-3 py-2 text-xs font-bold text-blue-700 transition hover:bg-blue-500/20 dark:text-blue-300"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>{staffroomSharing === 'vet' ? 'Sending...' : 'Submit Vetting'}</span>
                </button>
              </>
            )}

            {!documentData.isSample && onSellDocument && (
              <button
                type="button"
                onClick={() => onSellDocument(documentData)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-700 transition hover:bg-amber-500/20 dark:text-amber-300"
              >
                <Store className="h-3.5 w-3.5" />
                <span>Sell (80%)</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleShareWhatsApp}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-bg)] px-3 py-2 text-xs font-semibold text-[var(--lp-text)] transition hover:border-emerald-600"
            >
              <Share2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span className="hidden sm:inline">WhatsApp</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-bg)] px-3 py-2 text-xs font-semibold text-[var(--lp-text)] transition hover:border-emerald-600"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print / PDF</span>
            </button>

            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              onClick={handleDownloadWord}
              disabled={downloading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-800 disabled:opacity-60"
            >
              {downloadedRecently ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-200" />
              ) : (
                <Download className="h-3.5 w-3.5 text-amber-300" />
              )}
              <span>
                {downloading
                  ? 'Preparing...'
                  : downloadedRecently
                    ? 'Downloaded (.docx)'
                    : 'Download Word (.docx)'}
              </span>
            </motion.button>
          </div>
        </div>

        {/* Direct Edit + One-Tap Refine Row */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--lp-border)] pt-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 text-[var(--lp-muted)]">
            <PenLine className="h-3.5 w-3.5 text-amber-500" />
            <span>Tap any text on the paper below to edit directly before exporting.</span>
          </span>

          {docType !== 'scheme' && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="hidden items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--lp-muted)] sm:inline-flex">
                <SlidersHorizontal className="h-3 w-3" />
                Refine:
              </span>
              <button
                type="button"
                onClick={() => handleRefine('simpler')}
                className="rounded-lg border border-[var(--lp-border)] bg-[var(--lp-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--lp-text)] transition hover:border-emerald-600"
              >
                Simpler wording
              </button>
              <button
                type="button"
                onClick={() => handleRefine('ghana_context')}
                className="rounded-lg border border-[var(--lp-border)] bg-[var(--lp-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--lp-text)] transition hover:border-emerald-600"
              >
                + Ghanaian examples
              </button>
              <button
                type="button"
                onClick={() => handleRefine('bonus_exercises')}
                className="rounded-lg border border-[var(--lp-border)] bg-[var(--lp-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--lp-text)] transition hover:border-emerald-600"
              >
                + 5 class exercises
              </button>
            </div>
          )}
        </div>

        <AnimatePresence>
          {notice && (
            <motion.div
              initial={{ opacity: 0, height: 0, marginTop: 0 }}
              animate={{ opacity: 1, height: 'auto', marginTop: 10 }}
              exit={{ opacity: 0, height: 0, marginTop: 0 }}
              className="overflow-hidden"
            >
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-800 dark:text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>{notice}</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {isFreeUser && (
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
            <span>
              Free preview carries a small bottom line. Top up from <strong>GHS 5 via MoMo</strong> for completely clean printouts.
            </span>
            <button
              type="button"
              onClick={onUpgradeClick}
              className="rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-800"
            >
              Remove Footer
            </button>
          </div>
        )}
      </div>

      {/* Physical Printed Paper Sheet */}
      <motion.div
        id="lp-print-sheet"
        initial={{ opacity: 0, y: 12, scale: 0.992 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 220, damping: 26, delay: 0.05 }}
        className="lp-paper mx-auto rounded-2xl p-4 sm:p-8"
      >
        {docType === 'lesson_plan' && isShsFocal && (
          <ShsFocalAreaSheet
            doc={documentData}
            isFreeUser={isFreeUser}
            onMetaChange={updateMeta}
          />
        )}
        {docType === 'lesson_plan' && !isShsFocal && isRichShs && (
          <ShsLearningPlannerSheet
            doc={documentData}
            isFreeUser={isFreeUser}
            onMetaChange={updateMeta}
            onDayChange={updateDay}
          />
        )}
        {docType === 'lesson_plan' && isKg && (
          <KgLessonPlanSheet
            doc={documentData}
            isFreeUser={isFreeUser}
            onMetaChange={updateMeta}
            onDayChange={updateDay}
          />
        )}
        {docType === 'lesson_plan' && !isShsFocal && !isRichShs && !isKg && (
          <LessonPlanSheet
            doc={documentData}
            isShs={isShs}
            formatType={formatType}
            isFreeUser={isFreeUser}
            onMetaChange={updateMeta}
            onDayChange={updateDay}
          />
        )}
        {docType === 'scheme' && (
          <SchemeSheet
            doc={documentData}
            isFreeUser={isFreeUser}
            onMetaChange={updateMeta}
            onWeekChange={updateWeek}
          />
        )}
        {docType === 'exam' && (
          <ExamSheet
            doc={documentData}
            showMarkingScheme={showMarkingScheme}
            isFreeUser={isFreeUser}
            onMetaChange={updateMeta}
            onObjectiveChange={updateObjective}
            onTheoryChange={updateTheory}
          />
        )}
      </motion.div>

      {/* Thumb-Friendly Sticky Export Dock on Mobile (Deep Black Ready) */}
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 300, damping: 28 }}
        className="no-print fixed right-0 bottom-0 left-0 z-40 border-t border-[var(--lp-border)] bg-[var(--lp-surface)]/95 px-3 py-2.5 backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto flex max-w-lg items-center gap-2">
          <motion.button
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={() => window.print()}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-bg)] px-3.5 py-3 text-xs font-bold text-[var(--lp-text)]"
          >
            <Printer className="h-4 w-4" />
            <span>PDF</span>
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.97 }}
            type="button"
            onClick={handleDownloadWord}
            disabled={downloading}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white shadow-xs"
          >
            {downloadedRecently ? (
              <CheckCircle2 className="h-4 w-4 text-[#5FD1A8]" />
            ) : (
              <Download className="h-4 w-4 text-[#E5B869]" />
            )}
            <span>
              {downloading
                ? 'Preparing Word...'
                : downloadedRecently
                  ? 'Downloaded (.docx)'
                  : 'Download Word (.docx)'}
            </span>
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  );
}

function LessonPlanSheet({ doc, isShs, formatType, isFreeUser, onMetaChange, onDayChange }) {
  const m = doc.meta;
  const subtitle = isShs
    ? 'Ghana Education Service (GES / NaCCA) — SHS Weekly Learning Planner'
    : formatType === 'primary'
      ? 'Ghana Education Service (GES / NaCCA) — Primary Weekly Lesson Plan (SBC)'
      : formatType === 'jhs'
        ? 'Ghana Education Service (GES / NaCCA) — JHS Weekly Lesson Plan (CCP)'
        : 'Ghana Education Service (GES / NaCCA) — Weekly Lesson Plan';
  return (
    <div className="space-y-5 text-[#132620]">
      <div className="border-b-4 border-double border-[#132620] pb-3 text-center">
        {m.schoolCrestUrl && (
          <img
            src={m.schoolCrestUrl}
            alt="School Crest"
            className="mx-auto mb-2 h-14 w-14 object-contain"
          />
        )}
        <EditableText
          value={m.schoolName}
          onChange={(v) => onMetaChange('schoolName', v)}
          className="text-center text-base font-bold uppercase tracking-[0.1em] sm:text-xl"
        />
        <p className="mt-0.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#1C5D4A] sm:text-xs">
          {subtitle}
        </p>
      </div>

      {/* MOBILE STACKED METADATA CARDS (Zero horizontal scroll on phones; hidden on desktop & print) */}
      <div className="no-print space-y-2.5 md:hidden">
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-lg border border-[#D9D3C5] bg-[#F8F5EE] p-2.5">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-[#5A6560]">
              Subject &amp; Class
            </span>
            <p className="mt-0.5 font-bold text-[#132620]">{m.subject}</p>
            <p className="text-[11px] text-[#4F5B56]">{m.className} ({m.classSize} learners)</p>
          </div>
          <div className="rounded-lg border border-[#D9D3C5] bg-[#F8F5EE] p-2.5">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-[#5A6560]">
              Schedule
            </span>
            <p className="mt-0.5 font-bold text-[#132620]">{m.term} · {m.weekNumber}</p>
            <p className="text-[11px] text-[#4F5B56]">{m.duration} · Ends {m.weekEnding}</p>
          </div>
        </div>

        <div className="rounded-lg border border-[#D9D3C5] bg-white p-3 text-xs space-y-2">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#1C5D4A]">
              Strand &amp; Sub-Strand
            </span>
            <p className="mt-0.5 font-semibold text-[#132620]">
              {m.strand} — {m.subStrand}
            </p>
          </div>
          <div className="border-t border-[#EAE5DA] pt-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#5A6560]">
              Content Standard
            </span>
            <EditableText
              value={m.contentStandard}
              onChange={(v) => onMetaChange('contentStandard', v)}
              multiline
            />
          </div>
          <div className="border-t border-[#EAE5DA] pt-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#5A6560]">
              Indicator
            </span>
            <EditableText
              value={m.indicator}
              onChange={(v) => onMetaChange('indicator', v)}
              multiline
            />
          </div>
          <div className="border-t border-[#EAE5DA] pt-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#5A6560]">
              TLRs &amp; Core Competencies
            </span>
            <EditableText
              value={m.tlrs}
              onChange={(v) => onMetaChange('tlrs', v)}
              multiline
            />
            <p className="mt-1 text-[11px] text-[#5A6560]">
              {(m.competencies || []).join(' · ')}
            </p>
          </div>
        </div>
      </div>

      {/* DESKTOP & PRINT OFFICIAL GES METADATA TABLE */}
      <div className="hidden overflow-x-auto md:block print:block">
        <table className="w-full min-w-[620px] border-collapse border border-[#3B4A44] text-xs sm:text-[13px]">
          <tbody>
            <tr>
              <th className="w-[18%] border border-[#B9B3A5] bg-[#F3EFE6] px-2.5 py-2 text-left font-bold">
                School
              </th>
              <td className="w-[32%] border border-[#B9B3A5] px-2 py-1.5">
                <EditableText value={m.schoolName} onChange={(v) => onMetaChange('schoolName', v)} />
              </td>
              <th className="w-[18%] border border-[#B9B3A5] bg-[#F3EFE6] px-2.5 py-2 text-left font-bold">
                District
              </th>
              <td className="w-[32%] border border-[#B9B3A5] px-2 py-1.5">
                <EditableText value={m.district} onChange={(v) => onMetaChange('district', v)} />
              </td>
            </tr>
            <tr>
              <th className="border border-[#B9B3A5] bg-[#F3EFE6] px-2.5 py-2 text-left font-bold">
                Teacher
              </th>
              <td className="border border-[#B9B3A5] px-2 py-1.5">
                <EditableText value={m.teacherName} onChange={(v) => onMetaChange('teacherName', v)} />
              </td>
              <th className="border border-[#B9B3A5] bg-[#F3EFE6] px-2.5 py-2 text-left font-bold">
                Term / Week
              </th>
              <td className="border border-[#B9B3A5] px-2.5 py-2">
                {m.term} · {m.weekNumber}
              </td>
            </tr>
            <tr>
              <th className="border border-[#B9B3A5] bg-[#F3EFE6] px-2.5 py-2 text-left font-bold">
                Subject
              </th>
              <td className="border border-[#B9B3A5] px-2.5 py-2 font-semibold">{m.subject}</td>
              <th className="border border-[#B9B3A5] bg-[#F3EFE6] px-2.5 py-2 text-left font-bold">
                Week Ending
              </th>
              <td className="border border-[#B9B3A5] px-2 py-1.5">
                <EditableText value={m.weekEnding} onChange={(v) => onMetaChange('weekEnding', v)} />
              </td>
            </tr>
            <tr>
              <th className="border border-[#B9B3A5] bg-[#F3EFE6] px-2.5 py-2 text-left font-bold">
                Class
              </th>
              <td className="border border-[#B9B3A5] px-2.5 py-2">{m.className}</td>
              <th className="border border-[#B9B3A5] bg-[#F3EFE6] px-2.5 py-2 text-left font-bold">
                Class Size
              </th>
              <td className="border border-[#B9B3A5] px-2.5 py-2">{m.classSize} learners</td>
            </tr>
            <tr>
              <th className="border border-[#B9B3A5] bg-[#F3EFE6] px-2.5 py-2 text-left font-bold">
                Duration
              </th>
              <td className="border border-[#B9B3A5] px-2.5 py-2">{m.duration}</td>
              <th className="border border-[#B9B3A5] bg-[#F3EFE6] px-2.5 py-2 text-left font-bold">
                Strand
              </th>
              <td className="border border-[#B9B3A5] px-2 py-1.5">
                <EditableText value={m.strand} onChange={(v) => onMetaChange('strand', v)} />
              </td>
            </tr>
            <tr>
              <th className="border border-[#B9B3A5] bg-[#F3EFE6] px-2.5 py-2 text-left font-bold">
                Sub-Strand / Topic
              </th>
              <td colSpan={3} className="border border-[#B9B3A5] px-2 py-1.5 font-medium">
                <EditableText
                  value={
                    m.subStrand &&
                    m.topic &&
                    m.subStrand.trim().toLowerCase() !== m.topic.trim().toLowerCase()
                      ? `${m.subStrand} — ${m.topic}`
                      : m.topic || m.subStrand || ''
                  }
                  onChange={(v) => onMetaChange('topic', v)}
                />
              </td>
            </tr>
            <tr>
              <th className="border border-[#B9B3A5] bg-[#F3EFE6] px-2.5 py-2 text-left font-bold">
                Content Standard
              </th>
              <td colSpan={3} className="border border-[#B9B3A5] px-2 py-1.5">
                <EditableText
                  value={m.contentStandard}
                  onChange={(v) => onMetaChange('contentStandard', v)}
                  multiline
                />
              </td>
            </tr>
            <tr>
              <th className="border border-[#B9B3A5] bg-[#F3EFE6] px-2.5 py-2 text-left font-bold">
                Indicator(s)
              </th>
              <td colSpan={3} className="border border-[#B9B3A5] px-2 py-1.5">
                <EditableText
                  value={m.indicator}
                  onChange={(v) => onMetaChange('indicator', v)}
                  multiline
                />
              </td>
            </tr>
            <tr>
              <th className="border border-[#B9B3A5] bg-[#F3EFE6] px-2.5 py-2 text-left font-bold">
                Performance Indicator
              </th>
              <td colSpan={3} className="border border-[#B9B3A5] px-2 py-1.5">
                <EditableText
                  value={m.performanceIndicator}
                  onChange={(v) => onMetaChange('performanceIndicator', v)}
                  multiline
                />
              </td>
            </tr>
            <tr>
              <th className="border border-[#B9B3A5] bg-[#F3EFE6] px-2.5 py-2 text-left font-bold">
                Core Competencies
              </th>
              <td colSpan={3} className="border border-[#B9B3A5] px-2.5 py-2">
                {(m.coreCompetencies || []).join('; ')}
              </td>
            </tr>
            <tr>
              <th className="border border-[#B9B3A5] bg-[#F3EFE6] px-2.5 py-2 text-left font-bold">
                TLRs
              </th>
              <td colSpan={3} className="border border-[#B9B3A5] px-2 py-1.5">
                <EditableText value={m.tlrs} onChange={(v) => onMetaChange('tlrs', v)} multiline />
              </td>
            </tr>
            <tr>
              <th className="border border-[#B9B3A5] bg-[#F3EFE6] px-2.5 py-2 text-left font-bold">
                Reference
              </th>
              <td colSpan={3} className="border border-[#B9B3A5] px-2 py-1.5">
                <EditableText value={m.reference} onChange={(v) => onMetaChange('reference', v)} />
              </td>
            </tr>

            {isShs && (
              <>
                <tr>
                  <th className="border border-[#B9B3A5] bg-[#EAF2EE] px-2.5 py-2 text-left font-bold text-[#132620]">
                    Keywords
                  </th>
                  <td colSpan={3} className="border border-[#B9B3A5] px-2.5 py-2">
                    {(m.keywords || []).join(', ')}
                  </td>
                </tr>
                <tr>
                  <th className="border border-[#B9B3A5] bg-[#EAF2EE] px-2.5 py-2 text-left font-bold text-[#132620]">
                    Essential Questions
                  </th>
                  <td colSpan={3} className="border border-[#B9B3A5] px-2.5 py-2">
                    <ul className="list-disc pl-4">
                      {(m.essentialQuestions || []).map((q, idx) => (
                        <li key={idx}>{q}</li>
                      ))}
                    </ul>
                  </td>
                </tr>
                <tr>
                  <th className="border border-[#B9B3A5] bg-[#EAF2EE] px-2.5 py-2 text-left font-bold text-[#132620]">
                    Pedagogical Strategies
                  </th>
                  <td colSpan={3} className="border border-[#B9B3A5] px-2.5 py-2">
                    {(m.pedagogicalStrategies || []).join(' · ')}
                  </td>
                </tr>
                <tr>
                  <th className="border border-[#B9B3A5] bg-[#EAF2EE] px-2.5 py-2 text-left font-bold text-[#132620]">
                    Differentiation &amp; GESI
                  </th>
                  <td colSpan={3} className="border border-[#B9B3A5] px-2 py-1.5">
                    <EditableText
                      value={m.gesiNotes}
                      onChange={(v) => onMetaChange('gesiNotes', v)}
                      multiline
                    />
                  </td>
                </tr>
              </>
            )}
          </tbody>
        </table>
      </div>

      {/* MOBILE STACKED DAY-BY-DAY LESSON CARDS (Zero horizontal scrolling on phones!) */}
      <div className="no-print space-y-3 md:hidden">
        {(doc.days || []).map((d, idx) => (
          <div
            key={idx}
            className="overflow-hidden rounded-xl border border-[#B9B3A5] bg-white text-xs"
          >
            <div className="border-b border-[#D9D3C5] bg-[#E8E3D8] px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#132620]">{d.day}</span>
                <span className="text-[10px] font-semibold text-[#4F5B56]">{m.duration}</span>
              </div>
              {d.focus && (
                <EditableText
                  value={d.focus}
                  onChange={(v) => onDayChange(idx, 'focus', v)}
                  className="mt-0.5 text-[11px] italic text-[#2F3E38]"
                  multiline
                />
              )}
            </div>

            <div className="divide-y divide-[#EAE5DA] p-3 space-y-2.5">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#1C5D4A]">
                  Phase 1: Starter (10 mins)
                </p>
                <EditableText
                  value={d.phase1Starter}
                  onChange={(v) => onDayChange(idx, 'phase1Starter', v)}
                  className="mt-0.5 leading-relaxed"
                  multiline
                />
              </div>

              <div className="pt-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#1C5D4A]">
                  {isShs
                    ? 'Phase 2: Main — Teacher Activities (40 mins)'
                    : 'Phase 2: Main — New Learning & Assessment (40 mins)'}
                </p>
                <EditableText
                  value={d.phase2Main}
                  onChange={(v) => onDayChange(idx, 'phase2Main', v)}
                  className="mt-0.5 leading-relaxed"
                  multiline
                />
                {isShs && d.learnerActivities && (
                  <div className="mt-2 border-t border-dashed border-[#D9D3C5] pt-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#5A6560]">
                      Learner Activities
                    </p>
                    <EditableText
                      value={d.learnerActivities}
                      onChange={(v) => onDayChange(idx, 'learnerActivities', v)}
                      className="mt-0.5 leading-relaxed"
                      multiline
                    />
                  </div>
                )}
              </div>

              <div className="pt-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#1C5D4A]">
                  Phase 3: Plenary / Reflection (10 mins)
                </p>
                <EditableText
                  value={d.phase3Reflection}
                  onChange={(v) => onDayChange(idx, 'phase3Reflection', v)}
                  className="mt-0.5 leading-relaxed"
                  multiline
                />
                {isShs && d.assessmentCue && (
                  <p className="mt-1.5 rounded bg-[#EAF2EE] px-2 py-1 text-[11px] font-semibold text-[#132620]">
                    {d.assessmentCue}
                  </p>
                )}
                <div className="mt-2 border-t border-dashed border-[#D9D3C5] pt-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#5A6560]">
                    Remarks
                  </span>
                  <EditableText
                    value={d.remarks || '__________________________'}
                    onChange={(v) => onDayChange(idx, 'remarks', v)}
                    className="text-xs italic text-[#4F5B56]"
                    multiline
                  />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* DESKTOP & PRINT OFFICIAL 3-PHASE DAILY LESSON MATRIX */}
      <div className="hidden overflow-x-auto md:block print:block">
        <table className="w-full min-w-[740px] border-collapse border border-[#3B4A44] text-xs sm:text-[13px]">
          <thead>
            <tr className="bg-[#E8E3D8] text-[#132620]">
              <th className="w-[14%] border border-[#3B4A44] px-2.5 py-2.5 text-left font-bold">
                {isShs ? 'Day & Focus' : 'Day / Duration'}
              </th>
              <th className="w-[21%] border border-[#3B4A44] px-2.5 py-2.5 text-left font-bold">
                Phase 1: Starter
                <span className="block text-[10px] font-medium text-[#4F5B56]">(10 mins)</span>
              </th>
              <th className="w-[42%] border border-[#3B4A44] px-2.5 py-2.5 text-left font-bold">
                {isShs
                  ? 'Phase 2: Main — Teacher & Learner Activities (40 mins)'
                  : 'Phase 2: Main — New Learning, GESI & Assessment (40 mins)'}
              </th>
              <th className="w-[23%] border border-[#3B4A44] px-2.5 py-2.5 text-left font-bold">
                {isShs ? 'Phase 3: Plenary, DoK & Remarks' : 'Phase 3: Plenary / Reflection'}
                <span className="block text-[10px] font-medium text-[#4F5B56]">(10 mins)</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {(doc.days || []).map((d, idx) => (
              <tr key={idx} className="align-top">
                <td className="border border-[#B9B3A5] bg-[#F8F5EE] px-2.5 py-2.5">
                  <p className="font-bold text-[#132620]">{d.day}</p>
                  <p className="text-[11px] text-[#5A6560]">{m.duration}</p>
                  <EditableText
                    value={d.focus}
                    onChange={(v) => onDayChange(idx, 'focus', v)}
                    className="mt-1.5 text-xs italic text-[#2F3E38]"
                    multiline
                  />
                </td>
                <td className="border border-[#B9B3A5] px-2 py-2">
                  <EditableText
                    value={d.phase1Starter}
                    onChange={(v) => onDayChange(idx, 'phase1Starter', v)}
                    multiline
                  />
                </td>
                <td className="border border-[#B9B3A5] px-2 py-2">
                  {isShs ? (
                    <div className="space-y-2">
                      <div>
                        <p className="px-1 text-[11px] font-bold uppercase tracking-wide text-[#1C5D4A]">
                          Teacher Activities
                        </p>
                        <EditableText
                          value={d.phase2Main}
                          onChange={(v) => onDayChange(idx, 'phase2Main', v)}
                          multiline
                        />
                      </div>
                      <div className="border-t border-[#E5E0D5] pt-2">
                        <p className="px-1 text-[11px] font-bold uppercase tracking-wide text-[#5A6560]">
                          Learner Activities
                        </p>
                        <EditableText
                          value={d.learnerActivities}
                          onChange={(v) => onDayChange(idx, 'learnerActivities', v)}
                          multiline
                        />
                      </div>
                    </div>
                  ) : (
                    <EditableText
                      value={d.phase2Main}
                      onChange={(v) => onDayChange(idx, 'phase2Main', v)}
                      multiline
                    />
                  )}
                </td>
                <td className="border border-[#B9B3A5] px-2 py-2">
                  <EditableText
                    value={d.phase3Reflection}
                    onChange={(v) => onDayChange(idx, 'phase3Reflection', v)}
                    multiline
                  />
                  {isShs && d.assessmentCue && (
                    <p className="mt-2 rounded bg-[#EAF2EE] px-2 py-1 text-[11px] font-semibold text-[#132620]">
                      {d.assessmentCue}
                    </p>
                  )}
                  <div className="mt-2 border-t border-dashed border-[#D9D3C5] pt-1.5">
                    <span className="px-1 text-[10px] font-bold uppercase tracking-wider text-[#5A6560]">
                      Remarks
                    </span>
                    <EditableText
                      value={d.remarks || '__________________________'}
                      onChange={(v) => onDayChange(idx, 'remarks', v)}
                      className="text-xs italic text-[#4F5B56]"
                      multiline
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <VettingBox isShs={isShs} headteacherName={m.headteacherName} vettingStamp={m.vettingStamp} />
      {isFreeUser && <PreviewWatermark />}
    </div>
  );
}

/**
 * OFFICIAL NaCCA / T-TEL SHS FOCAL AREA LEARNING PLANNER (Year 2 / Year 3 Template)
 * Includes Recap, National Values, Misconceptions, 5-Group Inclusive Differentiation,
 * Timed Focal Area Steps, Formative Assessment + Mark Scheme, and Student Transcript Portal (STP) 4-Level Rubric!
 */
function ShsFocalAreaSheet({ doc, isFreeUser, onMetaChange }) {
  const m = doc.meta || {};
  const diff = m.differentiationExpanded || {};
  const csList = Array.isArray(m.contentStandards) ? m.contentStandards : m.contentStandard ? [m.contentStandard] : [];
  const loList = Array.isArray(m.learningOutcomes) ? m.learningOutcomes : [];
  const liList = Array.isArray(m.learningIndicators) ? m.learningIndicators : m.indicator ? [m.indicator] : [];

  return (
    <div className="space-y-5 text-[#1A1423]">
      {/* Official Institutional Crest + Plum/Emerald Header */}
      <div className="border-b-4 border-double border-[#6B2158] pb-3 text-center">
        {m.schoolCrestUrl && (
          <img
            src={m.schoolCrestUrl}
            alt="School Crest"
            className="mx-auto mb-2 h-14 w-14 object-contain"
          />
        )}
        <EditableText
          value={m.schoolName}
          onChange={(v) => onMetaChange('schoolName', v)}
          className="text-center text-base font-bold uppercase tracking-[0.1em] sm:text-xl"
        />
        <p className="mt-0.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#6B2158] sm:text-xs">
          GES / NaCCA / T-TEL — SHS Focal Area Learning Planner (With Student Transcript Portal Rubric)
        </p>
        <p className="mt-1 text-xs font-semibold text-[#4A3B52]">
          {m.subject} · {m.form || m.className} · {m.term} · {m.weekNumber} · {m.duration}
        </p>
      </div>

      {/* Overview Box (Zero horizontal clipping on phones, desktop & print!) */}
      <div className="overflow-hidden rounded-xl border border-[#7E336B] text-xs sm:text-[12.5px]">
        <div className="bg-[#F5EBF3] px-3.5 py-2 text-center font-bold uppercase tracking-wider text-[#6B2158]">
          Name of Subject: {m.subject} — Learning Planner Overview
        </div>
        <div className="grid grid-cols-2 divide-y divide-[#D9C4D4] border-t border-[#7E336B] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="p-2.5">
            <span className="block text-[10px] font-bold uppercase text-[#6B2158]">Learners / Form</span>
            <p className="font-semibold">{m.classSize} learners · {m.form || m.className}</p>
          </div>
          <div className="p-2.5">
            <span className="block text-[10px] font-bold uppercase text-[#6B2158]">Week &amp; Ending</span>
            <p className="font-semibold">{m.weekNumber} · {m.weekEnding}</p>
          </div>
          <div className="p-2.5">
            <span className="block text-[10px] font-bold uppercase text-[#6B2158]">Duration</span>
            <p className="font-semibold">{m.duration}</p>
          </div>
          <div className="p-2.5">
            <span className="block text-[10px] font-bold uppercase text-[#6B2158]">Teacher</span>
            <p className="font-semibold">{m.teacherName}</p>
          </div>
        </div>

        <div className="divide-y divide-[#D9C4D4] border-t border-[#7E336B]">
          <div className="grid sm:grid-cols-[200px_1fr]">
            <div className="bg-[#FAF4F9] px-3 py-2 font-bold text-[#6B2158]">Strand / Sub-Strand</div>
            <div className="px-3 py-2 font-semibold">{m.strand} — {m.subStrand || m.topic}</div>
          </div>
          <div className="grid sm:grid-cols-[200px_1fr]">
            <div className="bg-[#FAF4F9] px-3 py-2 font-bold text-[#6B2158]">Content Standard(s)</div>
            <div className="space-y-1 px-3 py-2">{csList.map((c, i) => <p key={i}>{c}</p>)}</div>
          </div>
          {loList.length > 0 && (
            <div className="grid sm:grid-cols-[200px_1fr]">
              <div className="bg-[#FAF4F9] px-3 py-2 font-bold text-[#6B2158]">Learning Outcome(s)</div>
              <div className="space-y-1 px-3 py-2">{loList.map((l, i) => <p key={i}>{l}</p>)}</div>
            </div>
          )}
          <div className="grid sm:grid-cols-[200px_1fr]">
            <div className="bg-[#FAF4F9] px-3 py-2 font-bold text-[#6B2158]">Learning Indicator(s)</div>
            <div className="px-3 py-2">
              <ul className="list-disc space-y-0.5 pl-4">{liList.map((l, i) => <li key={i}>{l}</li>)}</ul>
            </div>
          </div>
          <div className="grid sm:grid-cols-[200px_1fr]">
            <div className="bg-[#FAF4F9] px-3 py-2 font-bold text-[#6B2158]">Essential Question(s)</div>
            <div className="px-3 py-2">
              <ul className="list-disc space-y-0.5 pl-4">{(m.essentialQuestions || []).map((q, i) => <li key={i}>{q}</li>)}</ul>
            </div>
          </div>
          <div className="grid sm:grid-cols-[200px_1fr]">
            <div className="bg-[#FAF4F9] px-3 py-2 font-bold text-[#6B2158]">Pedagogical Strategies</div>
            <div className="space-y-1 px-3 py-2">{(m.pedagogicalStrategies || []).map((s, i) => <p key={i}>{s}</p>)}</div>
          </div>
          <div className="grid sm:grid-cols-[200px_1fr]">
            <div className="bg-[#FAF4F9] px-3 py-2 font-bold text-[#6B2158]">Teaching &amp; Learning Resources</div>
            <div className="px-3 py-2">
              <EditableText value={m.tlrs} onChange={(v) => onMetaChange('tlrs', v)} multiline />
            </div>
          </div>
          {m.recapPriorKnowledge && (
            <div className="grid sm:grid-cols-[200px_1fr]">
              <div className="bg-[#FAF4F9] px-3 py-2 font-bold text-[#6B2158]">Recap From Previous Year(s)</div>
              <div className="px-3 py-2 whitespace-pre-line">{m.recapPriorKnowledge}</div>
            </div>
          )}
          {Array.isArray(m.nationalValues) && m.nationalValues.length > 0 && (
            <div className="grid sm:grid-cols-[200px_1fr]">
              <div className="bg-[#FAF4F9] px-3 py-2 font-bold text-[#6B2158]">National Values</div>
              <div className="space-y-1 px-3 py-2">{m.nationalValues.map((v, i) => <p key={i}>{v}</p>)}</div>
            </div>
          )}
          {Array.isArray(m.expectedMisconceptions) && m.expectedMisconceptions.length > 0 && (
            <div className="grid sm:grid-cols-[200px_1fr]">
              <div className="bg-[#FAF4F9] px-3 py-2 font-bold text-[#6B2158]">Misconceptions Expected</div>
              <div className="space-y-1 px-3 py-2">{m.expectedMisconceptions.map((mc, i) => <p key={i}>{mc}</p>)}</div>
            </div>
          )}
        </div>

        {/* Expanded 5-Group Inclusive Differentiation Block */}
        <div className="lp-avoid-break border-t border-[#7E336B]">
          <div className="bg-[#F5EBF3] px-3 py-2 font-bold text-[#6B2158]">
            Key Notes on Differentiation (Inclusive Classroom Support)
          </div>
          <div className="grid gap-3 p-3 sm:grid-cols-2">
            {[
              { key: 'highAchieving', label: 'High-Achieving Learners' },
              { key: 'average', label: 'Average Learners' },
              { key: 'struggling', label: 'Struggling Learners' },
              { key: 'diverseLanguage', label: 'Diverse Language Backgrounds' },
              { key: 'specialNeeds', label: 'Learners with Visual / Hearing / Special Needs' },
            ].map((grp) =>
              Array.isArray(diff[grp.key]) && diff[grp.key].length > 0 ? (
                <div key={grp.key} className="rounded-lg border border-[#E5D5E1] bg-[#FCF9FB] p-2.5">
                  <p className="font-bold text-[#6B2158]">{grp.label}:</p>
                  <div className="mt-1 space-y-0.5 text-[#2E2233]">
                    {diff[grp.key].map((line, i) => (
                      <p key={i}>{line}</p>
                    ))}
                  </div>
                </div>
              ) : null
            )}
          </div>
        </div>
      </div>

      {/* Focal Area Lessons (Lesson 1, Lesson 2, ...) */}
      <div className="space-y-5">
        {(doc.focalLessons || []).map((fl, idx) => (
          <section
            key={idx}
            className="lp-page-break overflow-hidden rounded-xl border border-[#7E336B] bg-white text-xs sm:text-[12.5px]"
          >
            <div className="bg-[#6B2158] px-3.5 py-2.5 text-center text-white">
              <h4 className="text-xs font-bold uppercase tracking-wider sm:text-sm">
                Lesson {fl.lessonNumber || idx + 1} · {fl.focalAreaTitle}
              </h4>
              <p className="mt-0.5 text-[11px] text-fuchsia-100">
                Duration: {fl.durationMinutes || 120} minutes · Refer to Teacher Manual &amp; Learner Material
              </p>
            </div>

            <div className="divide-y divide-[#DFCADA]">
              {/* Starter */}
              {fl.starter && (
                <div className="p-3.5">
                  <p className="font-bold uppercase tracking-wider text-[#6B2158]">
                    Starter ({fl.starter.minutes || 10} minutes)
                  </p>
                  <p className="mt-1 whitespace-pre-line leading-relaxed">{fl.starter.content}</p>
                </div>
              )}

              {/* Introduction */}
              {fl.introduction && (
                <div className="p-3.5">
                  <p className="font-bold uppercase tracking-wider text-[#6B2158]">
                    Introduction ({fl.introduction.minutes || 20} minutes)
                  </p>
                  <p className="mt-1 whitespace-pre-line leading-relaxed">{fl.introduction.content}</p>
                </div>
              )}

              {/* Main Lesson Numbered Steps */}
              {fl.mainLesson && (
                <div className="space-y-2.5 p-3.5">
                  <p className="font-bold uppercase tracking-wider text-[#6B2158]">
                    Main Lesson ({fl.mainLesson.minutes || 70} minutes)
                  </p>
                  {(fl.mainLesson.steps || []).map((st, si) => (
                    <div
                      key={si}
                      className="lp-avoid-break rounded-lg border border-[#E5D5E1] bg-[#FCF9FB] p-3"
                    >
                      <p className="font-bold text-[#1A1423]">
                        Step {st.stepNumber || si + 1} ({st.minutes || 15} min): {st.title}
                      </p>
                      <p className="mt-1 whitespace-pre-line leading-relaxed text-[#2E2233]">
                        {st.content}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* Closure */}
              {fl.closure && (
                <div className="p-3.5">
                  <p className="font-bold uppercase tracking-wider text-[#6B2158]">
                    Closure ({fl.closure.minutes || 20} minutes)
                  </p>
                  <p className="mt-1 whitespace-pre-line leading-relaxed">{fl.closure.content}</p>
                </div>
              )}

              {/* Key Assessment: Formative + Student Transcript Portal (STP) */}
              {fl.keyAssessment && (
                <div className="space-y-3 bg-[#FAF4F9] p-3.5">
                  <p className="text-center font-bold uppercase tracking-wider text-[#6B2158]">
                    Key Assessment (Formative &amp; Student Transcript Portal)
                  </p>

                  {fl.keyAssessment.formative && (
                    <div className="lp-avoid-break rounded-lg border border-[#D9C4D4] bg-white p-3 space-y-1.5">
                      <p className="font-bold text-[#6B2158]">
                        1. Formative Assessment ({fl.keyAssessment.formative.totalMarks || 15} Marks)
                      </p>
                      <p className="text-[11px] font-semibold text-[#4A3B52]">
                        Assessment Mode: {fl.keyAssessment.formative.mode}
                      </p>
                      <div className="space-y-0.5 pt-1">
                        <p className="font-bold">Task:</p>
                        {(fl.keyAssessment.formative.tasks || []).map((t, ti) => (
                          <p key={ti}>{t}</p>
                        ))}
                      </div>
                      <div className="space-y-0.5 border-t border-dashed border-[#D9C4D4] pt-2">
                        <p className="font-bold text-[#1C5D4A]">Mark Scheme:</p>
                        {(fl.keyAssessment.formative.markScheme || []).map((ms, mi) => (
                          <p key={mi}>{ms}</p>
                        ))}
                      </div>
                    </div>
                  )}

                  {fl.keyAssessment.stp && (
                    <div className="lp-avoid-break rounded-lg border border-[#7E336B] bg-white p-3 space-y-2">
                      <p className="font-bold text-[#6B2158]">
                        2. Key Assessment for Student Transcript Portal (STP)
                      </p>
                      <p className="text-[11px] font-semibold text-[#4A3B52]">
                        Assessment Mode: {fl.keyAssessment.stp.mode}
                      </p>
                      <p className="leading-relaxed">{fl.keyAssessment.stp.task}</p>

                      {Array.isArray(fl.keyAssessment.stp.rubric) && fl.keyAssessment.stp.rubric.length > 0 && (
                        <div className="overflow-x-auto pt-1">
                          <table className="w-full border-collapse border border-[#7E336B] text-[11px]">
                            <thead>
                              <tr className="bg-[#F5EBF3] text-[#6B2158]">
                                <th className="w-[30%] border border-[#7E336B] px-2 py-1.5 text-left font-bold">
                                  Proficiency Level
                                </th>
                                <th className="w-[70%] border border-[#7E336B] px-2 py-1.5 text-left font-bold">
                                  Rubric / Mark Scheme Criteria
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {fl.keyAssessment.stp.rubric.map((r, ri) => (
                                <tr key={ri}>
                                  <td className="border border-[#D9C4D4] bg-[#FCF9FB] px-2 py-1.5 font-bold">
                                    {r.level}
                                  </td>
                                  <td className="border border-[#D9C4D4] px-2 py-1.5">{r.criteria}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Reflection & Remarks */}
              <div className="lp-avoid-break bg-[#FCF9FB] p-3.5">
                <p className="font-bold uppercase tracking-wider text-[#6B2158]">
                  Reflection &amp; Remarks (To be completed after teaching)
                </p>
                <div className="mt-2 space-y-2">
                  {(fl.reflectionPrompts || OFFICIAL_SHS_REFLECTION_PROMPTS).map((rp, ri) => (
                    <div key={ri} className="text-[11px] text-[#4A3B52]">
                      <p className="italic">{rp}</p>
                      <div className="mt-2 border-b border-dashed border-[#B79BB1]" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        ))}
      </div>

      <VettingBox isShs headteacherName={m.headteacherName} vettingStamp={m.vettingStamp} />
      {isFreeUser && <PreviewWatermark />}
    </div>
  );
}

/**
 * OFFICIAL 2024+ NaCCA SHS WEEKLY LEARNING PLANNER SHEET
 * Matches official GES SHS format: Overview + CS/LO/LI + HP/P/AP Differentiation Matrix +
 * Per-Lesson Full-Width Blocks (Starter -> Parallel Teacher/Learner Activities 1-3 -> DoK 1-4 -> Closure -> 4 Official Reflection Prompts)
 */
function ShsLearningPlannerSheet({ doc, isFreeUser, onMetaChange, onDayChange }) {
  const m = doc.meta || {};
  const diff = m.differentiation || {};
  const csList = Array.isArray(m.contentStandards) && m.contentStandards.length
    ? m.contentStandards
    : m.contentStandard
      ? [m.contentStandard]
      : [];
  const loList = Array.isArray(m.learningOutcomes) ? m.learningOutcomes : [];
  const liList = Array.isArray(m.learningIndicators) && m.learningIndicators.length
    ? m.learningIndicators
    : m.indicator
      ? [m.indicator]
      : [];

  return (
    <div className="space-y-5 text-[#132620]">
      {/* Institutional Crest & SHS Title */}
      <div className="border-b-4 border-double border-[#132620] pb-3 text-center">
        {m.schoolCrestUrl && (
          <img
            src={m.schoolCrestUrl}
            alt="School Crest"
            className="mx-auto mb-2 h-14 w-14 object-contain"
          />
        )}
        <EditableText
          value={m.schoolName}
          onChange={(v) => onMetaChange('schoolName', v)}
          className="text-center text-base font-bold uppercase tracking-[0.1em] sm:text-xl"
        />
        <p className="mt-0.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#1C5D4A] sm:text-xs">
          Ghana Education Service (GES / NaCCA) — New SHS Weekly Learning Planner (2024+)
        </p>
        <p className="mt-1 text-xs font-semibold text-[#4F5B56]">
          {m.subject} · {m.form || m.className} · {m.term} · {m.weekNumber}
        </p>
      </div>

      {/* MOBILE STACKED WEEKLY OVERVIEW */}
      <div className="no-print space-y-2.5 md:hidden">
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-lg border border-[#D9D3C5] bg-[#F8F5EE] p-2.5">
            <span className="block text-[10px] font-bold uppercase text-[#5A6560]">Teacher &amp; Class</span>
            <p className="mt-0.5 font-bold">{m.teacherName}</p>
            <p className="text-[11px] text-[#4F5B56]">{m.className} · {m.classSize} learners</p>
          </div>
          <div className="rounded-lg border border-[#D9D3C5] bg-[#F8F5EE] p-2.5">
            <span className="block text-[10px] font-bold uppercase text-[#5A6560]">Schedule</span>
            <p className="mt-0.5 font-bold">{m.term} · {m.weekNumber}</p>
            <p className="text-[11px] text-[#4F5B56]">Ends {m.weekEnding}</p>
          </div>
        </div>
        <div className="rounded-lg border border-[#D9D3C5] bg-white p-3 text-xs space-y-2">
          <p><strong className="text-[#1C5D4A]">Duration:</strong> {m.duration}</p>
          <p><strong className="text-[#1C5D4A]">Strand / Sub-Strand:</strong> {m.strand} — {m.subStrand}</p>
          {csList.length > 0 && (
            <div className="border-t border-[#EAE5DA] pt-1.5">
              <span className="text-[10px] font-bold uppercase text-[#5A6560]">Content Standard (CS)</span>
              {csList.map((c, i) => <p key={i} className="mt-0.5">{c}</p>)}
            </div>
          )}
          {loList.length > 0 && (
            <div className="border-t border-[#EAE5DA] pt-1.5">
              <span className="text-[10px] font-bold uppercase text-[#5A6560]">Learning Outcome (LO)</span>
              {loList.map((l, i) => <p key={i} className="mt-0.5">{l}</p>)}
            </div>
          )}
          {liList.length > 0 && (
            <div className="border-t border-[#EAE5DA] pt-1.5">
              <span className="text-[10px] font-bold uppercase text-[#5A6560]">Learning Indicators (LI)</span>
              <ul className="mt-0.5 list-disc pl-4 space-y-0.5">
                {liList.map((l, i) => <li key={i}>{l}</li>)}
              </ul>
            </div>
          )}
          <div className="border-t border-[#EAE5DA] pt-1.5">
            <span className="text-[10px] font-bold uppercase text-[#5A6560]">Essential Questions</span>
            <ul className="mt-0.5 list-disc pl-4">
              {(m.essentialQuestions || []).map((q, i) => <li key={i}>{q}</li>)}
            </ul>
          </div>
          <div className="border-t border-[#EAE5DA] pt-1.5">
            <span className="text-[10px] font-bold uppercase text-[#5A6560]">Pedagogical Strategies</span>
            <p className="mt-0.5">{(m.pedagogicalStrategies || []).join(' · ')}</p>
          </div>
          <div className="border-t border-[#EAE5DA] pt-1.5">
            <span className="text-[10px] font-bold uppercase text-[#5A6560]">TLRs</span>
            <EditableText value={m.tlrs} onChange={(v) => onMetaChange('tlrs', v)} multiline />
          </div>
          {Array.isArray(m.keywords) && m.keywords.length > 0 && (
            <div className="border-t border-[#EAE5DA] pt-1.5">
              <span className="text-[10px] font-bold uppercase text-[#5A6560]">Keywords</span>
              <p className="mt-0.5 font-medium text-[#1C5D4A]">{m.keywords.join(', ')}</p>
            </div>
          )}
        </div>

        {/* Mobile HP / P / AP Differentiation Cards */}
        {(diff.content || diff.process || diff.product) && (
          <div className="rounded-lg border border-[#B9B3A5] bg-[#F8F5EE] p-3 text-xs space-y-2">
            <p className="font-bold uppercase tracking-wider text-[#1C5D4A]">
              Differentiation Matrix (HP · P · AP)
            </p>
            {['content', 'process', 'product'].map((dim) =>
              diff[dim] ? (
                <div key={dim} className="rounded border border-[#D9D3C5] bg-white p-2 space-y-1">
                  <p className="text-[10px] font-bold uppercase text-[#132620]">{dim}</p>
                  <p><strong>HP:</strong> {diff[dim].hp}</p>
                  <p><strong>P:</strong> {diff[dim].p}</p>
                  <p><strong>AP:</strong> {diff[dim].ap}</p>
                </div>
              ) : null
            )}
          </div>
        )}
      </div>

      {/* DESKTOP & PRINT OFFICIAL SHS WEEKLY OVERVIEW TABLE */}
      <div className="hidden md:block print:block">
        <table className="w-full border-collapse border border-[#3B4A44] text-xs sm:text-[12.5px]">
          <tbody>
            <tr>
              <th className="w-[18%] border border-[#B9B3A5] bg-[#EAF2EE] px-2.5 py-1.5 text-left font-bold">School</th>
              <td className="w-[32%] border border-[#B9B3A5] px-2 py-1.5">
                <EditableText value={m.schoolName} onChange={(v) => onMetaChange('schoolName', v)} />
              </td>
              <th className="w-[18%] border border-[#B9B3A5] bg-[#EAF2EE] px-2.5 py-1.5 text-left font-bold">District</th>
              <td className="w-[32%] border border-[#B9B3A5] px-2 py-1.5">
                <EditableText value={m.district} onChange={(v) => onMetaChange('district', v)} />
              </td>
            </tr>
            <tr>
              <th className="border border-[#B9B3A5] bg-[#EAF2EE] px-2.5 py-1.5 text-left font-bold">Teacher</th>
              <td className="border border-[#B9B3A5] px-2 py-1.5">
                <EditableText value={m.teacherName} onChange={(v) => onMetaChange('teacherName', v)} />
              </td>
              <th className="border border-[#B9B3A5] bg-[#EAF2EE] px-2.5 py-1.5 text-left font-bold">Semester / Week</th>
              <td className="border border-[#B9B3A5] px-2.5 py-1.5 font-semibold">
                {m.term} · {m.weekNumber} (Ends {m.weekEnding})
              </td>
            </tr>
            <tr>
              <th className="border border-[#B9B3A5] bg-[#EAF2EE] px-2.5 py-1.5 text-left font-bold">Subject &amp; Form</th>
              <td className="border border-[#B9B3A5] px-2.5 py-1.5 font-semibold">
                {m.subject} · {m.className} ({m.classSize} learners)
              </td>
              <th className="border border-[#B9B3A5] bg-[#EAF2EE] px-2.5 py-1.5 text-left font-bold">Duration</th>
              <td className="border border-[#B9B3A5] px-2.5 py-1.5 font-medium">{m.duration}</td>
            </tr>
            <tr>
              <th className="border border-[#B9B3A5] bg-[#F3EFE6] px-2.5 py-1.5 text-left font-bold">Strand</th>
              <td className="border border-[#B9B3A5] px-2 py-1.5">
                <EditableText value={m.strand} onChange={(v) => onMetaChange('strand', v)} />
              </td>
              <th className="border border-[#B9B3A5] bg-[#F3EFE6] px-2.5 py-1.5 text-left font-bold">Sub-Strand</th>
              <td className="border border-[#B9B3A5] px-2 py-1.5">
                <EditableText value={m.subStrand || m.topic} onChange={(v) => onMetaChange('subStrand', v)} />
              </td>
            </tr>
            <tr>
              <th className="border border-[#B9B3A5] bg-[#F3EFE6] px-2.5 py-1.5 text-left font-bold">Content Standard(s)</th>
              <td colSpan={3} className="border border-[#B9B3A5] px-2.5 py-1.5">
                {csList.map((c, i) => <p key={i}>{c}</p>)}
              </td>
            </tr>
            {loList.length > 0 && (
              <tr>
                <th className="border border-[#B9B3A5] bg-[#F3EFE6] px-2.5 py-1.5 text-left font-bold">Learning Outcome(s)</th>
                <td colSpan={3} className="border border-[#B9B3A5] px-2.5 py-1.5">
                  {loList.map((l, i) => <p key={i}>{l}</p>)}
                </td>
              </tr>
            )}
            <tr>
              <th className="border border-[#B9B3A5] bg-[#F3EFE6] px-2.5 py-1.5 text-left font-bold">Learning Indicator(s)</th>
              <td colSpan={3} className="border border-[#B9B3A5] px-2.5 py-1.5">
                <ul className="list-disc pl-4 space-y-0.5">
                  {liList.map((l, i) => <li key={i}>{l}</li>)}
                </ul>
              </td>
            </tr>
            <tr>
              <th className="border border-[#B9B3A5] bg-[#F3EFE6] px-2.5 py-1.5 text-left font-bold">Essential Question(s)</th>
              <td colSpan={3} className="border border-[#B9B3A5] px-2.5 py-1.5">
                <ul className="list-disc pl-4 space-y-0.5">
                  {(m.essentialQuestions || []).map((q, i) => <li key={i}>{q}</li>)}
                </ul>
              </td>
            </tr>
            <tr>
              <th className="border border-[#B9B3A5] bg-[#F3EFE6] px-2.5 py-1.5 text-left font-bold">Pedagogical Strategies</th>
              <td colSpan={3} className="border border-[#B9B3A5] px-2.5 py-1.5">
                {(m.pedagogicalStrategies || []).join(' · ')}
              </td>
            </tr>
            <tr>
              <th className="border border-[#B9B3A5] bg-[#F3EFE6] px-2.5 py-1.5 text-left font-bold">Teaching &amp; Learning Resources</th>
              <td colSpan={3} className="border border-[#B9B3A5] px-2 py-1.5">
                <EditableText value={m.tlrs} onChange={(v) => onMetaChange('tlrs', v)} multiline />
              </td>
            </tr>
            <tr>
              <th className="border border-[#B9B3A5] bg-[#F3EFE6] px-2.5 py-1.5 text-left font-bold">Keywords</th>
              <td colSpan={3} className="border border-[#B9B3A5] px-2.5 py-1.5 font-medium text-[#1C5D4A]">
                {(m.keywords || []).join(', ')}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Official 3×3 HP / P / AP Differentiation Table */}
        {(diff.content || diff.process || diff.product) && (
          <div className="mt-3 lp-avoid-break">
            <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-[#1C5D4A]">
              Differentiation &amp; GESI Matrix (Content · Process · Product)
            </p>
            <table className="w-full border-collapse border border-[#3B4A44] text-xs">
              <thead>
                <tr className="bg-[#E8E3D8] text-[#132620]">
                  <th className="w-[13%] border border-[#3B4A44] px-2 py-1.5 text-left font-bold">Dimension</th>
                  <th className="w-[29%] border border-[#3B4A44] px-2 py-1.5 text-left font-bold">Highly Proficient (HP)</th>
                  <th className="w-[29%] border border-[#3B4A44] px-2 py-1.5 text-left font-bold">Proficient (P)</th>
                  <th className="w-[29%] border border-[#3B4A44] px-2 py-1.5 text-left font-bold">Approaching Proficiency (AP)</th>
                </tr>
              </thead>
              <tbody>
                {['content', 'process', 'product'].map((dim) =>
                  diff[dim] ? (
                    <tr key={dim} className="align-top">
                      <th className="border border-[#B9B3A5] bg-[#F8F5EE] px-2 py-1.5 text-left font-bold capitalize">
                        {dim}
                      </th>
                      <td className="border border-[#B9B3A5] px-2 py-1.5">{diff[dim].hp}</td>
                      <td className="border border-[#B9B3A5] px-2 py-1.5">{diff[dim].p}</td>
                      <td className="border border-[#B9B3A5] px-2 py-1.5">{diff[dim].ap}</td>
                    </tr>
                  ) : null
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* PER-LESSON FULL-WIDTH BLOCKS (Lesson 1 .. Lesson N) */}
      <div className="space-y-5">
        {(doc.days || []).map((lesson, idx) => {
          const prompts =
            Array.isArray(lesson.reflectionPrompts) && lesson.reflectionPrompts.length
              ? lesson.reflectionPrompts
              : OFFICIAL_SHS_REFLECTION_PROMPTS;
          return (
            <section
              key={idx}
              className={`${idx > 0 ? 'lp-page-break' : ''} overflow-hidden rounded-xl border border-[#3B4A44] bg-white`}
            >
              {/* Lesson Banner */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#132620] px-3.5 py-2 text-white">
                <h4 className="text-xs font-bold uppercase tracking-wider sm:text-sm">
                  Lesson {lesson.lessonNumber || idx + 1}, {lesson.day} ({lesson.durationMinutes || 60} minutes)
                </h4>
                {lesson.focus && (
                  <span className="text-[11px] font-medium text-emerald-200">{lesson.focus}</span>
                )}
              </div>

              <div className="divide-y divide-[#D9D3C5] text-xs sm:text-[12.5px]">
                {/* Lesson Indicators */}
                {Array.isArray(lesson.learningIndicators) && lesson.learningIndicators.length > 0 && (
                  <div className="bg-[#F8F5EE] px-3.5 py-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#1C5D4A]">
                      Learning Indicator(s)
                    </span>
                    <ul className="mt-0.5 list-disc pl-4">
                      {lesson.learningIndicators.map((li, i) => <li key={i}>{li}</li>)}
                    </ul>
                  </div>
                )}

                {/* Starter */}
                <div className="px-3.5 py-2.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#1C5D4A]">
                    Starter
                  </span>
                  <EditableText
                    value={lesson.phase1Starter}
                    onChange={(v) => onDayChange(idx, 'phase1Starter', v)}
                    className="mt-0.5 leading-relaxed"
                    multiline
                  />
                </div>

                {/* Parallel Teacher Activities vs Learner Activities (Activities 1-3) */}
                <div className="p-3 sm:p-3.5">
                  <div className="hidden grid-cols-2 border border-[#3B4A44] bg-[#E8E3D8] text-[11px] font-bold uppercase tracking-wider text-[#132620] md:grid print:grid">
                    <div className="border-r border-[#3B4A44] px-3 py-1.5">Teacher Activities</div>
                    <div className="px-3 py-1.5">Learner Activities</div>
                  </div>
                  <div className="space-y-2.5 md:space-y-0 print:space-y-0">
                    {(lesson.activities || []).map((act, ai) => (
                      <div
                        key={ai}
                        className="lp-avoid-break rounded-lg border border-[#B9B3A5] md:rounded-none md:border-t-0 print:rounded-none print:border-t-0"
                      >
                        <div className="border-b border-[#D9D3C5] bg-[#EAF2EE] px-3 py-1.5 text-[11px] font-bold text-[#132620]">
                          Activity {ai + 1} ({act.minutes || 15} minutes)
                          {act.title ? ` — ${act.title}` : ''}
                        </div>
                        <div className="grid divide-y divide-[#EAE5DA] md:grid-cols-2 md:divide-x md:divide-y-0 print:grid-cols-2 print:divide-x print:divide-y-0">
                          <div className="p-2.5">
                            <span className="mb-1 block text-[10px] font-bold uppercase text-[#1C5D4A] md:hidden print:hidden">
                              Teacher Activities
                            </span>
                            <div className="space-y-1 leading-relaxed">
                              {(act.teacherSteps || []).map((st, si) => (
                                <p key={si}>{st}</p>
                              ))}
                            </div>
                          </div>
                          <div className="p-2.5">
                            <span className="mb-1 block text-[10px] font-bold uppercase text-[#5A6560] md:hidden print:hidden">
                              Learner Activities
                            </span>
                            <div className="space-y-1 leading-relaxed text-[#2F3E38]">
                              {(act.learnerSteps || []).map((st, si) => (
                                <p key={si}>{st}</p>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Assessment (DoK Levels mapped to named Activities) */}
                {Array.isArray(lesson.dokAssessments) && lesson.dokAssessments.length > 0 && (
                  <div className="lp-avoid-break bg-[#FAF9F5] px-3.5 py-2.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#1C5D4A]">
                      Assessment (Depth of Knowledge Levels — during timed activities)
                    </p>
                    <div className="mt-1.5 space-y-1.5">
                      {lesson.dokAssessments.map((a, ai) => (
                        <div
                          key={ai}
                          className="flex flex-wrap items-start gap-2 rounded-md border border-[#E2DDD0] bg-white px-2.5 py-1.5"
                        >
                          <DokPill level={a.dokLevel} />
                          <div className="min-w-0 flex-1">
                            <span className="font-bold text-[#132620]">
                              {a.duringActivity}
                              {a.indicatorCode ? ` (${a.indicatorCode})` : ''}:{' '}
                            </span>
                            <span className="text-[#2F3E38]">{a.task}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Lesson Closure */}
                <div className="px-3.5 py-2.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#1C5D4A]">
                    Lesson Closure
                  </span>
                  <EditableText
                    value={lesson.lessonClosure || lesson.phase3Reflection}
                    onChange={(v) => onDayChange(idx, 'lessonClosure', v)}
                    className="mt-0.5 leading-relaxed"
                    multiline
                  />
                </div>

                {/* Official 4-Prompt Reflection & Remarks (After Teaching) */}
                <div className="lp-avoid-break bg-[#F8F5EE] px-3.5 py-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#5A6560]">
                    Reflection &amp; Remarks (To be completed after teaching)
                  </p>
                  <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
                    {prompts.map((promptText, pi) => (
                      <div key={pi} className="text-[11px] text-[#4F5B56]">
                        <p className="italic">{pi + 1}. {promptText}</p>
                        <div className="mt-2 border-b border-dashed border-[#A8A295]" />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          );
        })}
      </div>

      <VettingBox isShs headteacherName={m.headteacherName} vettingStamp={m.vettingStamp} />
      {isFreeUser && <PreviewWatermark />}
    </div>
  );
}

/**
 * OFFICIAL GES / NaCCA KINDERGARTEN PLAY-BASED WEEKLY LESSON PLAN SHEET
 */
function KgLessonPlanSheet({ doc, isFreeUser, onMetaChange, onDayChange }) {
  const m = doc.meta || {};
  const centres = m.learningCentres || {};
  return (
    <div className="space-y-5 text-[#132620]">
      <div className="border-b-4 border-double border-[#132620] pb-3 text-center">
        {m.schoolCrestUrl && (
          <img
            src={m.schoolCrestUrl}
            alt="School Crest"
            className="mx-auto mb-2 h-14 w-14 object-contain"
          />
        )}
        <EditableText
          value={m.schoolName}
          onChange={(v) => onMetaChange('schoolName', v)}
          className="text-center text-base font-bold uppercase tracking-[0.1em] sm:text-xl"
        />
        <p className="mt-0.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#1C5D4A] sm:text-xs">
          Ghana Education Service (GES / NaCCA) — Kindergarten Play-Based Weekly Plan
        </p>
      </div>

      {/* KG Theme & 4Rs Overview */}
      <div className="grid gap-2.5 text-xs sm:grid-cols-2">
        <div className="rounded-lg border border-[#B9B3A5] bg-[#F8F5EE] p-3 space-y-1">
          <p><strong>Class &amp; Size:</strong> {m.className} ({m.classSize} learners)</p>
          <p><strong>Teacher:</strong> {m.teacherName} · <strong>District:</strong> {m.district}</p>
          <p><strong>Term &amp; Week:</strong> {m.term}, {m.weekNumber} (Ends {m.weekEnding})</p>
          <p><strong>Learning Area:</strong> {m.subject}</p>
        </div>
        <div className="rounded-lg border border-[#B9B3A5] bg-[#EAF2EE] p-3 space-y-1">
          <p><strong>Theme:</strong> {m.theme || m.strand}</p>
          <p><strong>Sub-Theme:</strong> {m.subTheme || m.topic}</p>
          <p><strong>Content Standard:</strong> {m.contentStandard}</p>
          <p><strong>Indicator:</strong> {m.indicator}</p>
        </div>
      </div>

      {m.fourRsFocus && (
        <div className="rounded-lg border border-[#B9B3A5] bg-white p-3 text-xs">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-[#1C5D4A]">
            4Rs Integrated Focus (Reading · Writing · Arithmetic · Creativity)
          </span>
          <EditableText value={m.fourRsFocus} onChange={(v) => onMetaChange('fourRsFocus', v)} multiline />
        </div>
      )}

      {/* 4 Learning Centres / Corners Box */}
      {(centres.dramaticPlay || centres.literacyCorner || centres.mathCorner || centres.creativeArtsCorner) && (
        <div className="lp-avoid-break rounded-lg border border-[#3B4A44] bg-[#F8F5EE] p-3 text-xs">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#1C5D4A]">
            Learning Centres / Classroom Corners Setup
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded border border-[#D9D3C5] bg-white p-2">
              <strong className="block text-[#132620]">Dramatic Play Corner</strong>
              <p className="mt-0.5 text-[#36443F]">{centres.dramaticPlay}</p>
            </div>
            <div className="rounded border border-[#D9D3C5] bg-white p-2">
              <strong className="block text-[#132620]">Literacy &amp; Book Corner</strong>
              <p className="mt-0.5 text-[#36443F]">{centres.literacyCorner}</p>
            </div>
            <div className="rounded border border-[#D9D3C5] bg-white p-2">
              <strong className="block text-[#132620]">Math &amp; Manipulatives Corner</strong>
              <p className="mt-0.5 text-[#36443F]">{centres.mathCorner}</p>
            </div>
            <div className="rounded border border-[#D9D3C5] bg-white p-2">
              <strong className="block text-[#132620]">Creative Arts &amp; Clay Corner</strong>
              <p className="mt-0.5 text-[#36443F]">{centres.creativeArtsCorner}</p>
            </div>
          </div>
          {m.tlrs && (
            <p className="mt-2 border-t border-[#D9D3C5] pt-2 text-[11px]">
              <strong>TLRs:</strong> {m.tlrs}
            </p>
          )}
        </div>
      )}

      {/* Mobile Stacked KG Day Cards */}
      <div className="no-print space-y-3 md:hidden">
        {(doc.days || []).map((d, idx) => (
          <div key={idx} className="overflow-hidden rounded-xl border border-[#B9B3A5] bg-white text-xs">
            <div className="border-b border-[#D9D3C5] bg-[#E8E3D8] px-3 py-2 font-bold">
              {d.day} — <span className="font-normal italic">{d.focus}</span>
            </div>
            <div className="divide-y divide-[#EAE5DA] p-3 space-y-2">
              <div>
                <p className="text-[10px] font-bold uppercase text-[#1C5D4A]">Circle Time / Starter</p>
                <EditableText value={d.phase1Starter} onChange={(v) => onDayChange(idx, 'phase1Starter', v)} multiline />
              </div>
              <div className="pt-2">
                <p className="text-[10px] font-bold uppercase text-[#1C5D4A]">Indoor Play &amp; Learning Centres</p>
                <EditableText value={d.phase2Main} onChange={(v) => onDayChange(idx, 'phase2Main', v)} multiline />
              </div>
              {d.outdoorPlay && (
                <div className="pt-2">
                  <p className="text-[10px] font-bold uppercase text-[#1C5D4A]">Outdoor / Physical Play</p>
                  <EditableText value={d.outdoorPlay} onChange={(v) => onDayChange(idx, 'outdoorPlay', v)} multiline />
                </div>
              )}
              <div className="pt-2">
                <p className="text-[10px] font-bold uppercase text-[#1C5D4A]">Storytime, Plenary &amp; Remarks</p>
                <EditableText value={d.phase3Reflection} onChange={(v) => onDayChange(idx, 'phase3Reflection', v)} multiline />
                <p className="mt-1 text-[11px] italic text-[#5A6560]">Remarks: {d.remarks || '______________________'}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Desktop & Print Official KG Play Table */}
      <div className="hidden overflow-x-auto md:block print:block">
        <table className="w-full border-collapse border border-[#3B4A44] text-xs">
          <thead>
            <tr className="bg-[#E8E3D8] text-[#132620]">
              <th className="w-[13%] border border-[#3B4A44] px-2 py-2 text-left font-bold">Day &amp; Focus</th>
              <th className="w-[21%] border border-[#3B4A44] px-2 py-2 text-left font-bold">Circle Time / Starter</th>
              <th className="w-[30%] border border-[#3B4A44] px-2 py-2 text-left font-bold">Indoor Guided Play &amp; Learning Centres</th>
              <th className="w-[18%] border border-[#3B4A44] px-2 py-2 text-left font-bold">Outdoor / Physical Play</th>
              <th className="w-[18%] border border-[#3B4A44] px-2 py-2 text-left font-bold">Storytime, Plenary &amp; Remarks</th>
            </tr>
          </thead>
          <tbody>
            {(doc.days || []).map((d, idx) => (
              <tr key={idx} className="align-top lp-avoid-break">
                <td className="border border-[#B9B3A5] bg-[#F8F5EE] px-2 py-2">
                  <p className="font-bold">{d.day}</p>
                  <p className="mt-1 italic text-[#4F5B56]">{d.focus}</p>
                </td>
                <td className="border border-[#B9B3A5] px-2 py-2">
                  <EditableText value={d.phase1Starter} onChange={(v) => onDayChange(idx, 'phase1Starter', v)} multiline />
                </td>
                <td className="border border-[#B9B3A5] px-2 py-2">
                  <EditableText value={d.phase2Main} onChange={(v) => onDayChange(idx, 'phase2Main', v)} multiline />
                </td>
                <td className="border border-[#B9B3A5] px-2 py-2">
                  <EditableText value={d.outdoorPlay || ''} onChange={(v) => onDayChange(idx, 'outdoorPlay', v)} multiline />
                </td>
                <td className="border border-[#B9B3A5] px-2 py-2">
                  <EditableText value={d.phase3Reflection} onChange={(v) => onDayChange(idx, 'phase3Reflection', v)} multiline />
                  <p className="mt-2 border-t border-dashed border-[#D9D3C5] pt-1 text-[11px] italic text-[#5A6560]">
                    Remarks: {d.remarks || '________________'}
                  </p>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <VettingBox isShs={false} headteacherName={m.headteacherName} vettingStamp={m.vettingStamp} />
      {isFreeUser && <PreviewWatermark />}
    </div>
  );
}

function SchemeSheet({ doc, isFreeUser, onMetaChange, onWeekChange }) {
  const m = doc.meta;
  return (
    <div className="space-y-5 text-[#132620]">
      <div className="border-b-4 border-double border-[#132620] pb-3 text-center">
        {m.schoolCrestUrl && (
          <img
            src={m.schoolCrestUrl}
            alt="School Crest"
            className="mx-auto mb-2 h-14 w-14 object-contain"
          />
        )}
        <EditableText
          value={m.schoolName}
          onChange={(v) => onMetaChange('schoolName', v)}
          className="text-center text-base font-bold uppercase tracking-[0.1em] sm:text-xl"
        />
        <p className="mt-0.5 text-xs font-bold uppercase tracking-[0.12em] text-[#1C5D4A]">
          Termly Scheme of Learning — {m.subject} ({m.className})
        </p>
        <p className="mt-1 text-xs text-[#5A6560]">
          {m.term} · Academic Year: {m.academicYear} · Teacher: {m.teacherName} · {m.district}
        </p>
      </div>

      {/* MOBILE STACKED SCHEME WEEK CARDS (Zero horizontal scrolling on phones!) */}
      <div className="no-print space-y-2.5 md:hidden">
        {(doc.weeks || []).map((w, idx) => (
          <div
            key={idx}
            className="rounded-xl border border-[#B9B3A5] bg-white p-3 text-xs space-y-1.5"
          >
            <div className="flex items-center justify-between border-b border-[#EAE5DA] pb-1.5">
              <span className="rounded bg-[#E8E3D8] px-2 py-0.5 font-bold text-[#132620]">
                {w.week}
              </span>
              <span className="text-[11px] font-medium text-[#5A6560]">{w.weekEnding}</span>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#1C5D4A]">
                Strand
              </span>
              <EditableText
                value={w.strand}
                onChange={(v) => onWeekChange(idx, 'strand', v)}
                className="font-semibold text-[#132620]"
              />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#5A6560]">
                Sub-Strand / Topic
              </span>
              <EditableText
                value={w.subStrand}
                onChange={(v) => onWeekChange(idx, 'subStrand', v)}
              />
            </div>
            <div className="flex flex-wrap gap-2 border-t border-[#EAE5DA] pt-1.5 font-mono-code text-[11px] text-[#2F3E38]">
              <span>Std: {w.contentStandard}</span>
              <span>·</span>
              <span>Ind: {w.indicator}</span>
            </div>
            {w.resources && (
              <p className="text-[11px] text-[#4F5B56]">
                <strong>Resources:</strong> {w.resources}
              </p>
            )}
          </div>
        ))}
      </div>

      {/* DESKTOP & PRINT OFFICIAL 12-WEEK SCHEME TABLE */}
      <div className="hidden overflow-x-auto md:block print:block">
        <table className="w-full min-w-[760px] border-collapse border border-[#3B4A44] text-xs sm:text-[13px]">
          <thead>
            <tr className="bg-[#E8E3D8] text-[#132620]">
              <th className="w-[8%] border border-[#3B4A44] px-2 py-2.5 text-left font-bold">Week</th>
              <th className="w-[12%] border border-[#3B4A44] px-2 py-2.5 text-left font-bold">Week Ending</th>
              <th className="w-[18%] border border-[#3B4A44] px-2 py-2.5 text-left font-bold">Strand</th>
              <th className="w-[24%] border border-[#3B4A44] px-2 py-2.5 text-left font-bold">Sub-Strand</th>
              <th className="w-[11%] border border-[#3B4A44] px-2 py-2.5 text-left font-bold">Content Std.</th>
              <th className="w-[12%] border border-[#3B4A44] px-2 py-2.5 text-left font-bold">Indicator</th>
              <th className="w-[15%] border border-[#3B4A44] px-2 py-2.5 text-left font-bold">Resources</th>
            </tr>
          </thead>
          <tbody>
            {(doc.weeks || []).map((w, idx) => (
              <tr key={idx} className={idx % 2 === 1 ? 'bg-[#F8F5EE]' : ''}>
                <td className="border border-[#B9B3A5] px-2 py-2 font-bold">{w.week}</td>
                <td className="border border-[#B9B3A5] px-1.5 py-1.5">
                  <EditableText value={w.weekEnding} onChange={(v) => onWeekChange(idx, 'weekEnding', v)} />
                </td>
                <td className="border border-[#B9B3A5] px-1.5 py-1.5 font-medium">
                  <EditableText value={w.strand} onChange={(v) => onWeekChange(idx, 'strand', v)} />
                </td>
                <td className="border border-[#B9B3A5] px-1.5 py-1.5">
                  <EditableText value={w.subStrand} onChange={(v) => onWeekChange(idx, 'subStrand', v)} />
                </td>
                <td className="border border-[#B9B3A5] px-1.5 py-1.5 font-mono-code text-xs">
                  <EditableText value={w.contentStandard} onChange={(v) => onWeekChange(idx, 'contentStandard', v)} />
                </td>
                <td className="border border-[#B9B3A5] px-1.5 py-1.5 font-mono-code text-xs">
                  <EditableText value={w.indicator} onChange={(v) => onWeekChange(idx, 'indicator', v)} />
                </td>
                <td className="border border-[#B9B3A5] px-1.5 py-1.5 text-xs text-[#4F5B56]">
                  <EditableText value={w.resources} onChange={(v) => onWeekChange(idx, 'resources', v)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <VettingBox isShs={false} headteacherName={m.headteacherName} vettingStamp={m.vettingStamp} />
      {isFreeUser && <PreviewWatermark />}
    </div>
  );
}

function ExamSheet({
  doc,
  showMarkingScheme,
  isFreeUser,
  onMetaChange,
  onObjectiveChange,
  onTheoryChange,
}) {
  const m = doc.meta;
  const letters = ['A', 'B', 'C', 'D'];
  return (
    <div className="space-y-6 text-[#132620]">
      <div className="border-b-4 border-double border-[#132620] pb-4 text-center">
        {m.schoolCrestUrl && (
          <img
            src={m.schoolCrestUrl}
            alt="School Crest"
            className="mx-auto mb-2 h-14 w-14 object-contain"
          />
        )}
        <EditableText
          value={m.schoolName}
          onChange={(v) => onMetaChange('schoolName', v)}
          className="text-center text-lg font-bold uppercase tracking-[0.1em] sm:text-xl"
        />
        <EditableText
          value={m.term}
          onChange={(v) => onMetaChange('term', v)}
          className="mt-0.5 text-center text-sm font-bold uppercase"
        />
        <p className="mt-0.5 text-sm font-bold uppercase text-[#1C5D4A]">
          {m.subject} · {m.className}
        </p>
        <p className="mt-1 text-xs font-medium text-[#5A6560]">
          TIME ALLOWED: {m.duration} &nbsp;|&nbsp; TOTAL MARKS: {m.totalMarks}
          {m.academicYear ? `  |  ${m.academicYear}` : ''}
        </p>
        {m.customInstructions && (
          <p className="mt-1.5 text-xs italic text-[#2F3E38]">
            Instructions: {m.customInstructions}
          </p>
        )}
        <div className="mt-4 flex flex-wrap justify-between gap-3 border-t border-[#D9D3C5] pt-3 text-left text-xs font-semibold sm:text-sm">
          <span>CANDIDATE NAME: ________________________________________</span>
          <span>INDEX NO.: _____________________</span>
        </div>
      </div>

      <div className="space-y-3">
        <div className="border-y border-[#3B4A44] bg-[#F3EFE6] px-3 py-2 text-xs font-bold uppercase tracking-wide sm:text-sm">
          Section A — Objective Test (Circle A, B, C, or D · 1 mark each)
        </div>
        <div className="space-y-4">
          {(doc.objectives || []).map((q, qIdx) => (
            <div key={q.number} className="lp-avoid-break text-sm">
              <div className="flex items-start gap-1.5 font-semibold">
                <span>{q.number}.</span>
                <EditableText
                  value={q.question}
                  onChange={(v) => onObjectiveChange(qIdx, 'question', v)}
                  className="flex-1"
                />
              </div>
              {q.diagram && <DiagramRenderer diagram={q.diagram} context="question" />}
              <div className="mt-1 grid gap-1 pl-5 sm:grid-cols-2">
                {(q.options || []).map((opt, idx) => (
                  <p key={idx} className="text-[#36443F]">
                    <span className="font-semibold text-[#132620]">{letters[idx]}.</span> {opt}
                  </p>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-3 pt-2">
        <div className="border-y border-[#3B4A44] bg-[#F3EFE6] px-3 py-2 text-xs font-bold uppercase tracking-wide sm:text-sm">
          Section B — Theory / Structured Questions (Answer ALL questions clearly)
        </div>
        <div className="space-y-5">
          {(doc.theory || []).map((q, qIdx) => (
            <div key={q.number} className="lp-avoid-break text-sm">
              <p className="font-bold">
                Question {q.number}{' '}
                <span className="font-medium text-[#1C5D4A]">({q.marks} Marks)</span>
              </p>
              <EditableText
                value={q.prompt}
                onChange={(v) => onTheoryChange(qIdx, 'prompt', v)}
                className="mt-0.5 text-[#2B3B35]"
              />
              {q.diagram && <DiagramRenderer diagram={q.diagram} context="question" />}
              <div className="mt-1.5 space-y-1 pl-4 text-[#36443F]">
                {(q.parts || []).map((pt, i) => (
                  <p key={i}>{pt}</p>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {showMarkingScheme && (
        <div className="lp-page-break mt-8 border-t-2 border-dashed border-[#1C5D4A] pt-6">
          <div className="mb-4 text-center">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#1C5D4A]">
              Official Marking Scheme &amp; NaCCA Table of Specification — Teacher Copy
            </p>
            <p className="mt-0.5 text-[11px] text-[#5A6560]">
              {m.dokProfileLabel ? `${m.dokProfileLabel} · ` : ''}
              Exports on a clean separate page inside your Microsoft Word (.docx) file.
            </p>
          </div>

          {/* Official NaCCA Table of Specification (Test Blueprint) */}
          {m.includeTos !== false && (() => {
            const tos =
              doc.tableOfSpecification ||
              computeTableOfSpecification(doc.objectives, doc.theory, m.topicsCovered || '');
            if (!tos?.rows?.length) return null;
            return (
              <div className="lp-avoid-break mb-5 rounded-xl border border-[#3B4A44] bg-[#F8F5EE] p-3">
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#1C5D4A]">
                  Official NaCCA Table of Specification (Test Blueprint — Depth of Knowledge 1–4)
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[460px] border-collapse border border-[#3B4A44] bg-white text-[11px] sm:text-xs">
                    <thead>
                      <tr className="bg-[#E8E3D8] text-[#132620]">
                        <th className="border border-[#3B4A44] px-2 py-1.5 text-left font-bold">Topic / Sub-Strand</th>
                        <th className="border border-[#3B4A44] px-2 py-1.5 text-center font-bold">DoK 1<span className="block text-[9px] font-normal">Recall</span></th>
                        <th className="border border-[#3B4A44] px-2 py-1.5 text-center font-bold">DoK 2<span className="block text-[9px] font-normal">Skills</span></th>
                        <th className="border border-[#3B4A44] px-2 py-1.5 text-center font-bold">DoK 3<span className="block text-[9px] font-normal">Strategic</span></th>
                        <th className="border border-[#3B4A44] px-2 py-1.5 text-center font-bold">DoK 4<span className="block text-[9px] font-normal">Extended</span></th>
                        <th className="border border-[#3B4A44] px-2 py-1.5 text-center font-bold">Total</th>
                        <th className="border border-[#3B4A44] px-2 py-1.5 text-center font-bold">Weight</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tos.rows.map((r, ri) => (
                        <tr key={ri}>
                          <td className="border border-[#B9B3A5] px-2 py-1.5 font-medium">{r.topic}</td>
                          <td className="border border-[#B9B3A5] px-2 py-1.5 text-center">{r.dok1}</td>
                          <td className="border border-[#B9B3A5] px-2 py-1.5 text-center">{r.dok2}</td>
                          <td className="border border-[#B9B3A5] px-2 py-1.5 text-center">{r.dok3}</td>
                          <td className="border border-[#B9B3A5] px-2 py-1.5 text-center">{r.dok4}</td>
                          <td className="border border-[#B9B3A5] px-2 py-1.5 text-center font-bold">{r.totalMarks}</td>
                          <td className="border border-[#B9B3A5] px-2 py-1.5 text-center">{r.percent}%</td>
                        </tr>
                      ))}
                      <tr className="bg-[#EAF2EE] font-bold text-[#132620]">
                        <td className="border border-[#3B4A44] px-2 py-1.5">TOTAL MARKS (%)</td>
                        <td className="border border-[#3B4A44] px-2 py-1.5 text-center">
                          {tos.totals.dok1} <span className="text-[10px] font-normal">({tos.totals.pctDok1}%)</span>
                        </td>
                        <td className="border border-[#3B4A44] px-2 py-1.5 text-center">
                          {tos.totals.dok2} <span className="text-[10px] font-normal">({tos.totals.pctDok2}%)</span>
                        </td>
                        <td className="border border-[#3B4A44] px-2 py-1.5 text-center">
                          {tos.totals.dok3} <span className="text-[10px] font-normal">({tos.totals.pctDok3}%)</span>
                        </td>
                        <td className="border border-[#3B4A44] px-2 py-1.5 text-center">
                          {tos.totals.dok4} <span className="text-[10px] font-normal">({tos.totals.pctDok4}%)</span>
                        </td>
                        <td className="border border-[#3B4A44] px-2 py-1.5 text-center">{tos.totals.totalMarks}</td>
                        <td className="border border-[#3B4A44] px-2 py-1.5 text-center">100%</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}

          <div className="space-y-4 text-sm">
            <div>
              <h4 className="font-bold uppercase">Section A — Objective Answer Key</h4>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {(doc.objectives || []).map((q) => (
                  <div
                    key={q.number}
                    className="rounded-lg border border-[#D9D3C5] bg-[#F8F5EE] px-3 py-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#1C5D4A]">
                        {q.number}. {q.answer}
                      </span>
                      <DokPill level={q.dokLevel} />
                    </div>
                    <p className="mt-0.5 text-[#36443F]">{q.explanation}</p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h4 className="font-bold uppercase">Section B — Theory Marking Guide</h4>
              <div className="mt-2 space-y-3">
                {(doc.theory || []).map((q) => (
                  <div
                    key={q.number}
                    className="lp-avoid-break rounded-lg border border-[#D9D3C5] bg-[#F8F5EE] p-3 text-xs sm:text-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-bold">
                        Question {q.number} ({q.marks} Marks)
                        {q.topic ? <span className="ml-1.5 font-normal text-[#5A6560]">· {q.topic}</span> : null}
                      </p>
                      <DokPill level={q.dokLevel} />
                    </div>
                    {q.diagram && (
                      <DiagramRenderer diagram={q.diagram} context="marking_scheme" />
                    )}
                    <ul className="mt-1 list-disc space-y-1 pl-5 text-[#36443F]">
                      {(q.markingGuide || []).map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {m.vettingStamp && (
        <VettingBox isShs={false} headteacherName={m.headteacherName} vettingStamp={m.vettingStamp} />
      )}
      {isFreeUser && <PreviewWatermark />}
    </div>
  );
}

function VettingBox({ isShs, headteacherName = '', vettingStamp = null }) {
  if (vettingStamp?.status === 'approved') {
    return (
      <div className="lp-avoid-break rounded-lg border-2 border-[#1C5D4A] bg-[#EAF2EE] p-3.5 text-xs text-[#132620]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-bold uppercase tracking-wider text-[#1C5D4A]">
            ✓ Digitally Vetted &amp; Approved — {vettingStamp.vettedByRole || (isShs ? 'HOD / Academic Supervisor' : 'Headteacher / SISO')}
          </p>
          <span className="rounded border border-[#1C5D4A] bg-white px-2 py-0.5 font-mono-code text-[10px] font-bold uppercase text-[#1C5D4A]">
            STAMPED · {vettingStamp.vettedDate}
          </span>
        </div>
        <p className="mt-1.5">
          <strong>Vetted By:</strong> {vettingStamp.vettedByName || headteacherName || 'School Supervisor'}
        </p>
        {vettingStamp.remarks && (
          <p className="mt-1">
            <strong>Remarks:</strong> {vettingStamp.remarks}
          </p>
        )}
      </div>
    );
  }
  return (
    <div className="lp-avoid-break border border-[#3B4A44] bg-[#F8F5EE] p-3.5 text-xs text-[#132620]">
      <p className="font-bold uppercase tracking-wider">
        {headteacherName
          ? `${isShs ? 'HOD / Academic Supervisor' : 'Headteacher / SISO'}: ${headteacherName}`
          : isShs
            ? 'HOD / Academic Supervisor Vetting'
            : 'Headteacher / SISO Vetting'}
      </p>
      <p className="mt-2">
        Remarks: ____________________________________________________________________________
      </p>
      <div className="mt-3 flex flex-wrap gap-8">
        <span>Signature: ______________________________</span>
        <span>Date: ______________________</span>
      </div>
    </div>
  );
}

function PreviewWatermark() {
  return (
    <p className="pt-2 text-center text-[11px] italic text-[#6B7570]">
      Prepared with LearningPad GH (Official NaCCA/GES Lesson &amp; Exam Desk) — Upgrade to remove footer.
    </p>
  );
}
