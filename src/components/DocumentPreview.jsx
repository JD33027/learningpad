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
} from 'lucide-react';
import { refineDocument } from '../lib/generatorEngine';
import DiagramRenderer from './DiagramRenderer';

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
  onBack,
  onUpgradeClick,
  onDocumentChange,
  onSellDocument,
}) {
  const [downloading, setDownloading] = useState(false);
  const [downloadedRecently, setDownloadedRecently] = useState(false);
  const [showMarkingScheme, setShowMarkingScheme] = useState(true);
  const [notice, setNotice] = useState('');

  if (!documentData) return null;

  const { docType, formatType, meta } = documentData;
  const isShs = formatType === 'shs';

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
        {docType === 'lesson_plan' && (
          <LessonPlanSheet
            doc={documentData}
            isShs={isShs}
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

function LessonPlanSheet({ doc, isShs, isFreeUser, onMetaChange, onDayChange }) {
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
        <p className="mt-0.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#1C5D4A] sm:text-xs">
          {isShs
            ? 'Ghana Education Service (GES / NaCCA) — SHS Weekly Learning Planner'
            : 'Ghana Education Service (GES / NaCCA) — Weekly Lesson Plan'}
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

      <VettingBox isShs={isShs} headteacherName={m.headteacherName} />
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

      <VettingBox isShs={false} headteacherName={m.headteacherName} />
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
        </p>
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
              Official Marking Scheme — Teacher Copy
            </p>
            <p className="mt-0.5 text-[11px] text-[#5A6560]">
              Exports on a clean separate page inside your Microsoft Word (.docx) file.
            </p>
          </div>

          <div className="space-y-4 text-sm">
            <div>
              <h4 className="font-bold uppercase">Section A — Objective Answer Key</h4>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {(doc.objectives || []).map((q) => (
                  <div
                    key={q.number}
                    className="rounded-lg border border-[#D9D3C5] bg-[#F8F5EE] px-3 py-2 text-xs"
                  >
                    <span className="font-bold text-[#1C5D4A]">
                      {q.number}. {q.answer}
                    </span>{' '}
                    — <span className="text-[#36443F]">{q.explanation}</span>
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
                    <p className="font-bold">
                      Question {q.number} ({q.marks} Marks)
                    </p>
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

      {isFreeUser && <PreviewWatermark />}
    </div>
  );
}

function VettingBox({ isShs, headteacherName = '' }) {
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
