import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, FileText, ArrowUpRight } from 'lucide-react';
import { buildClassCodePrefix } from '../data/ghanaCurriculum';

const DRAFT_STEPS = {
  lesson_plan: [
    'Aligning NaCCA Content Standard & curriculum indicators',
    'Building 3-Phase worked examples, GESI & class exercises',
    'Formatting Headteacher/SISO vetting block & Word (.docx) tables',
  ],
  scheme: [
    'Mapping term strands & sub-strands across weeks',
    'Sequencing official NaCCA codes, indicators & local TLRs',
    'Adding Revision, End-of-Term Exam & vetting signature block',
  ],
  exam: [
    'Writing Section A Objectives (A–D) in parallel batches',
    'Composing Section B Theory problems with mark allocations',
    'Building separate Official Marking Scheme & Word layout',
  ],
};

const MODE_ACCENTS = {
  lesson_plan: {
    bar: 'from-emerald-600 via-teal-600 to-emerald-500',
    badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dot: 'bg-emerald-600',
    text: 'text-emerald-700',
    stackA: 'border-emerald-200/70 bg-emerald-50/50 dark:border-emerald-900/60 dark:bg-[#09120F]',
    stackB: 'border-amber-200/70 bg-amber-50/40 dark:border-amber-900/40 dark:bg-[#0D110E]',
  },
  scheme: {
    bar: 'from-amber-500 via-orange-500 to-amber-500',
    badge: 'bg-amber-50 text-amber-900 border-amber-200',
    dot: 'bg-amber-500',
    text: 'text-amber-700',
    stackA: 'border-amber-200/80 bg-amber-50/50 dark:border-amber-900/50 dark:bg-[#120E08]',
    stackB: 'border-orange-200/70 bg-orange-50/40 dark:border-orange-900/40 dark:bg-[#0F0C09]',
  },
  exam: {
    bar: 'from-blue-600 via-indigo-600 to-blue-500',
    badge: 'bg-blue-50 text-blue-800 border-blue-200',
    dot: 'bg-blue-600',
    text: 'text-blue-700',
    stackA: 'border-blue-200/80 bg-blue-50/50 dark:border-blue-900/50 dark:bg-[#090E16]',
    stackB: 'border-indigo-200/70 bg-indigo-50/40 dark:border-indigo-900/40 dark:bg-[#0B0D14]',
  },
};

export default function LivePaperBlueprint({
  activeTab,
  profile,
  lessonForm,
  schemeForm,
  examForm,
  isGenerating,
  onOpenSample,
}) {
  const [stepIdx, setStepIdx] = useState(0);

  const docType =
    activeTab === 'scheme' ? 'scheme' : activeTab === 'exam' ? 'exam' : 'lesson_plan';
  const accent = MODE_ACCENTS[docType];

  useEffect(() => {
    if (!isGenerating) {
      setStepIdx(0);
      return;
    }
    const t1 = setTimeout(() => setStepIdx(1), 900);
    const t2 = setTimeout(() => setStepIdx(2), 2600);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [isGenerating]);

  const isShs = docType === 'lesson_plan' && lessonForm.levelKey === 'shs';
  const isShsFocal = isShs && lessonForm.shsTemplate === 'focal_area';
  const isKg = docType === 'lesson_plan' && lessonForm.levelKey === 'kg';
  const isPrimary = docType === 'lesson_plan' && lessonForm.levelKey === 'primary';
  const activeClass =
    docType === 'scheme'
      ? schemeForm.className
      : docType === 'exam'
        ? examForm.className
        : lessonForm.className;
  const activeSubject =
    docType === 'scheme'
      ? schemeForm.subject
      : docType === 'exam'
        ? examForm.subject
        : lessonForm.subject;
  const codePrefix = buildClassCodePrefix(activeClass);
  const steps = DRAFT_STEPS[docType];

  return (
    <div className="group relative">
      {/* Subtle Color-Tinted Layered Stationery Sheets Behind Main Paper */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 translate-x-2 translate-y-2 rotate-[1deg] rounded-2xl border transition-all duration-500 ease-out group-hover:translate-x-2.5 group-hover:translate-y-2.5 group-hover:rotate-[1.4deg] ${accent.stackA}`}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 -translate-x-1 translate-y-1.5 -rotate-[0.65deg] rounded-2xl border transition-all duration-500 ease-out group-hover:-translate-x-1.5 group-hover:-rotate-[1deg] ${accent.stackB}`}
      />

      {/* Primary Live Physical A4 Sheet */}
      <motion.div
        layout
        transition={{ type: 'spring', stiffness: 280, damping: 28 }}
        className="lp-paper relative overflow-hidden rounded-2xl"
      >
        {/* Crisp Top Color Accent Bar */}
        <div className={`h-1.5 w-full bg-gradient-to-r ${accent.bar}`} />

        <div className="p-6 sm:p-8">
          {/* Top Live Status Strip */}
          <div className="flex items-center justify-between border-b border-slate-200/80 pb-3 text-[11px] font-semibold tracking-wide text-slate-500">
            <span className="inline-flex items-center gap-2 uppercase">
              <span
                className={`h-2 w-2 rounded-full ${
                  isGenerating ? 'animate-pulse bg-amber-500' : accent.dot
                }`}
              />
              <span>{isGenerating ? 'Drafting Official Sheet' : 'Live Paper Preview'}</span>
            </span>

            <motion.span
              key={`${docType}-${isShs}`}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className={`font-mono-code rounded-md border px-2.5 py-0.5 text-[11px] font-semibold ${accent.badge}`}
            >
              {docType === 'scheme'
                ? `${schemeForm.weeksCount}-Week Scheme`
                : docType === 'exam'
                  ? `${examForm.mcqCount} Obj + ${examForm.theoryCount} Theory · DoK`
                  : isShsFocal
                    ? 'SHS Focal Area (T-TEL / STP)'
                    : isShs
                      ? 'NaCCA SHS Planner (2024+)'
                      : isKg
                        ? 'KG Play-Based Plan'
                        : isPrimary
                          ? 'Primary SBC 3-Phase'
                          : 'JHS CCP 3-Phase'}
            </motion.span>
          </div>

          {/* Animated Progress Sweep While Drafting */}
          {isGenerating && (
            <div className="relative mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`lp-sweep-bar h-full w-2/5 rounded-full bg-gradient-to-r ${accent.bar}`}
              />
            </div>
          )}

          {/* Institutional Double-Rule Stationery Header */}
          <motion.div
            key={`${docType}-${activeSubject}-${activeClass}-${isShs}`}
            initial={{ opacity: 0.65, y: 3 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24 }}
            className="mt-5 border-b-4 border-double border-slate-900 pb-4 text-center"
          >
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
              {profile.schoolName || 'Ghana Basic / Senior High School'}
            </p>
            <h3 className="lp-display mt-1 text-2xl text-slate-900 sm:text-3xl">
              {docType === 'scheme'
                ? 'Termly Scheme of Learning'
                : docType === 'exam'
                  ? examForm.term || 'End of Term Examination'
                  : isShs
                    ? 'SHS Weekly Learning Planner'
                    : isKg
                      ? 'KG Play-Based Weekly Plan'
                      : 'Weekly Lesson Plan'}
            </h3>
            <p className={`mt-1 text-xs font-bold ${accent.text}`}>
              {activeSubject || 'Your Subject'} &nbsp;·&nbsp; {activeClass}
              {docType === 'lesson_plan' ? ` · ${lessonForm.term}, ${lessonForm.weekNumber}` : ''}
              {docType === 'scheme' ? ` · ${schemeForm.term} (${schemeForm.academicYear})` : ''}
            </p>
          </motion.div>

          <AnimatePresence mode="wait">
            {isGenerating ? (
              <motion.div
                key="drafting"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="py-10"
              >
                <p className="lp-display text-center text-xl text-slate-900 sm:text-2xl">
                  Preparing your classroom sheet...
                </p>
                <p className="mt-1 text-center text-xs text-slate-500">
                  Writing worked examples, official NaCCA codes &amp; Microsoft Word tables
                </p>

                <div className="mx-auto mt-6 max-w-md space-y-2.5">
                  {steps.map((label, idx) => {
                    const done = idx < stepIdx;
                    const current = idx === stepIdx;
                    return (
                      <motion.div
                        key={label}
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: idx * 0.08 }}
                        className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-xs transition-colors duration-300 ${
                          done
                            ? 'border-emerald-200 bg-emerald-50/80 text-slate-900'
                            : current
                              ? 'border-amber-300 bg-amber-50/70 text-slate-900 shadow-xs'
                              : 'border-slate-200 bg-slate-50/60 text-slate-400'
                        }`}
                      >
                        <motion.span
                          animate={done ? { scale: [0.7, 1.15, 1] } : {}}
                          transition={{ duration: 0.28 }}
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                            done
                              ? 'bg-emerald-600 text-white'
                              : current
                                ? 'bg-amber-500 text-white'
                                : 'bg-slate-200 text-slate-500'
                          }`}
                        >
                          {done ? <Check className="h-3 w-3" /> : idx + 1}
                        </motion.span>
                        <span className="font-medium">{label}</span>
                      </motion.div>
                    );
                  })}
                </div>
              </motion.div>
            ) : (
              <motion.div
                key={`preview-${docType}-${isShs}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
                className="mt-5 space-y-4"
              >
                {/* Live Metadata Ledger */}
                <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-slate-200 text-xs">
                  <div className="border-r border-b border-slate-200 bg-slate-50 px-3.5 py-2.5">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Teacher
                    </span>
                    <span className="font-semibold text-slate-900">{profile.teacherName}</span>
                  </div>
                  <div className="border-b border-slate-200 bg-slate-50 px-3.5 py-2.5">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      District
                    </span>
                    <span className="font-semibold text-slate-900">{profile.district}</span>
                  </div>

                  {docType === 'lesson_plan' && (
                    <>
                      <div className="border-r border-slate-200 px-3.5 py-2.5">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Strand / Code
                        </span>
                        <span className="font-medium text-slate-900">
                          {lessonForm.strand || 'Selected Strand'}{' '}
                          <span className="font-mono-code text-[11px] font-semibold text-emerald-700">
                            ({codePrefix}.{lessonForm.codeSuffix || '1.1.1'})
                          </span>
                        </span>
                      </div>
                      <div className="px-3.5 py-2.5">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Weekly Focus
                        </span>
                        <span className="font-medium text-slate-900">
                          {lessonForm.topic || lessonForm.subStrand || 'Your chosen topic'}
                        </span>
                      </div>
                    </>
                  )}

                  {docType === 'scheme' && (
                    <>
                      <div className="border-r border-slate-200 px-3.5 py-2.5">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Coverage
                        </span>
                        <span className="font-medium text-slate-900">
                          Week 1 to Week {schemeForm.weeksCount} (incl. Revision &amp; Exam)
                        </span>
                      </div>
                      <div className="px-3.5 py-2.5">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Export Format
                        </span>
                        <span className="font-medium text-slate-900">
                          Landscape Microsoft Word (.docx) + PDF
                        </span>
                      </div>
                    </>
                  )}

                  {docType === 'exam' && (
                    <>
                      <div className="border-r border-slate-200 px-3.5 py-2.5">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Paper Structure
                        </span>
                        <span className="font-medium text-slate-900">
                          {examForm.mcqCount} Objectives + {examForm.theoryCount} Theory Questions
                        </span>
                      </div>
                      <div className="px-3.5 py-2.5">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Teacher Copy Included
                        </span>
                        <span className="font-semibold text-blue-700">
                          Separate Page Marking Scheme
                        </span>
                      </div>
                    </>
                  )}
                </div>

                {/* Included Official Sections */}
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Included in this formatted document
                  </p>
                  <div className="mt-2.5 grid gap-2 text-xs text-slate-700 sm:grid-cols-2">
                    {docType === 'lesson_plan' && isKg && (
                      <>
                        <CheckRow color="text-emerald-600" text="Theme, Sub-Theme & 4Rs Integrated Focus" />
                        <CheckRow color="text-emerald-600" text="4 Learning Centres / Corners Rotation" />
                        <CheckRow color="text-emerald-600" text="Circle Time Songs, Outdoor Play & Show-and-Tell" />
                        <CheckRow color="text-emerald-600" text="Blank post-lesson Remarks + Headteacher Vetting" />
                      </>
                    )}
                    {docType === 'lesson_plan' && !isShs && !isKg && (
                      <>
                        <CheckRow
                          color="text-emerald-600"
                          text={`Mon–${['Mon', 'Tue', 'Wed', 'Thu', 'Fri'][Math.max(0, (lessonForm.daysPerWeek || 5) - 1)]} ${isPrimary ? 'Primary SBC' : 'JHS CCP'} 3-Phase Matrix`}
                        />
                        <CheckRow
                          color="text-emerald-600"
                          text="Official NaCCA Content Standard & Indicator codes"
                        />
                        <CheckRow
                          color="text-emerald-600"
                          text={isPrimary ? 'Tactile TLRs, board examples & oral checks' : 'Worked examples, GESI & DoK 1–3 class tasks'}
                        />
                        <CheckRow
                          color="text-emerald-600"
                          text="Blank post-lesson Remarks + Headteacher Vetting"
                        />
                      </>
                    )}
                    {docType === 'lesson_plan' && isShs && !isShsFocal && (
                      <>
                        <CheckRow color="text-emerald-600" text="Official CS / LO / LI codes & Variable Lesson Durations" />
                        <CheckRow color="text-emerald-600" text="HP / P / AP Differentiation Matrix (Content · Process · Product)" />
                        <CheckRow color="text-emerald-600" text="Parallel Teacher vs Learner Activities 1–3 + DoK 1–4 Assessment" />
                        <CheckRow color="text-emerald-600" text="4 Official Reflection Prompts + HOD Vetting Block" />
                      </>
                    )}
                    {docType === 'lesson_plan' && isShsFocal && (
                      <>
                        <CheckRow color="text-emerald-600" text="Recap From Previous Year, National Values & Misconceptions" />
                        <CheckRow color="text-emerald-600" text="5-Group Inclusive Differentiation (Incl. Language & Visual/Hearing)" />
                        <CheckRow color="text-emerald-600" text="Timed Focal Area Steps + Formative Assessment & Mark Scheme" />
                        <CheckRow color="text-emerald-600" text="Student Transcript Portal (STP) Project + 4-Level NaCCA Rubric" />
                      </>
                    )}
                    {docType === 'scheme' && (
                      <>
                        <CheckRow color="text-amber-600" text={`Complete ${schemeForm.weeksCount}-week NaCCA table with dates`} />
                        <CheckRow color="text-amber-600" text="Content Standard & Indicator codes per week" />
                        <CheckRow color="text-amber-600" text="Revision & End-of-Term Exam weeks mapped" />
                        <CheckRow color="text-amber-600" text="Ready-to-submit landscape Word (.docx) sheet" />
                      </>
                    )}
                    {docType === 'exam' && (
                      <>
                        <CheckRow color="text-blue-600" text="Clean Student Question Paper + WAEC Vector Diagrams" />
                        <CheckRow color="text-blue-600" text="DoK 1–4 cognitive alignment on every question" />
                        <CheckRow color="text-blue-600" text="Separate-page Official Marking Scheme + DoK tags" />
                        <CheckRow color="text-blue-600" text="Auto-computed NaCCA Table of Specification (Test Blueprint)" />
                      </>
                    )}
                  </div>
                </div>

                {/* 0-Credit Live Samples Bar */}
                <div className="border-t border-slate-200/80 pt-4">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <FileText className="h-3.5 w-3.5 text-amber-600" />
                    <span>Inspect a finished sheet first (free — 0 credits)</span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {[
                      {
                        key: 'shs1_math',
                        label: 'SHS Daily (80/60m)',
                        tint: 'hover:border-amber-500 hover:bg-amber-50/70 hover:text-amber-900',
                      },
                      {
                        key: 'shs_focal_math',
                        label: 'SHS Focal Area (T-TEL / STP)',
                        tint: 'hover:border-purple-500 hover:bg-purple-50/70 hover:text-purple-900',
                      },
                      {
                        key: 'b7_science',
                        label: 'Basic 7 Science Plan',
                        tint: 'hover:border-emerald-500 hover:bg-emerald-50/70 hover:text-emerald-900',
                      },
                      {
                        key: 'kg1_play',
                        label: 'KG 1 Play Plan',
                        tint: 'hover:border-teal-500 hover:bg-teal-50/70 hover:text-teal-900',
                      },
                      {
                        key: 'b8_exam',
                        label: 'Basic 8 DoK Exam + Blueprint',
                        tint: 'hover:border-blue-500 hover:bg-blue-50/70 hover:text-blue-900',
                      },
                    ].map((s) => (
                      <motion.button
                        key={s.key}
                        type="button"
                        whileHover={{ y: -1.5 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => onOpenSample(s.key)}
                        className={`inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-2xs transition ${s.tint}`}
                      >
                        <span>{s.label}</span>
                        <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
                      </motion.button>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}

function CheckRow({ text, color = 'text-emerald-600' }) {
  return (
    <div className="flex items-start gap-2">
      <Check className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${color}`} />
      <span>{text}</span>
    </div>
  );
}
