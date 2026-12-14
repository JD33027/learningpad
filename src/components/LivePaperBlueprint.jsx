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
      {/* Subtle Tactile Layered Stationery Sheets Behind Main A4 Paper */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 translate-x-2 translate-y-2 rotate-[0.9deg] rounded-2xl border border-[#DDD7C9] bg-[#F7F4EC] transition-transform duration-500 ease-out group-hover:translate-x-2.5 group-hover:translate-y-2.5 group-hover:rotate-[1.35deg]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -translate-x-1 translate-y-1.5 -rotate-[0.6deg] rounded-2xl border border-[#E2DCCE] bg-[#FAF8F2] transition-transform duration-500 ease-out group-hover:-translate-x-1.5 group-hover:-rotate-[0.95deg]"
      />

      {/* Primary Live Physical A4 Sheet */}
      <motion.div
        layout
        transition={{ type: 'spring', stiffness: 280, damping: 28 }}
        className="lp-paper relative overflow-hidden rounded-2xl p-6 sm:p-8"
      >
        {/* Top Live Status Strip */}
        <div className="flex items-center justify-between border-b border-[#E5E0D5] pb-3 text-[11px] font-medium tracking-wide text-[#5A6560]">
          <span className="inline-flex items-center gap-2 uppercase">
            <span
              className={`h-2 w-2 rounded-full ${
                isGenerating ? 'animate-pulse bg-[#C48A2B]' : 'bg-[#1C5D4A]'
              }`}
            />
            <span>{isGenerating ? 'Drafting Official Sheet' : 'Live Paper Preview'}</span>
          </span>

          <motion.span
            key={`${docType}-${isShs}`}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            className="font-mono-code rounded-md bg-[#EEF5F2] px-2 py-0.5 text-[11px] font-semibold text-[#1C5D4A]"
          >
            {docType === 'scheme'
              ? `${schemeForm.weeksCount}-Week Scheme`
              : docType === 'exam'
                ? `${examForm.mcqCount} Obj + ${examForm.theoryCount} Theory`
                : isShs
                  ? 'NaCCA SHS Planner (2024+)'
                  : 'GES 3-Phase Matrix'}
          </motion.span>
        </div>

        {/* Animated Progress Sweep While Drafting */}
        {isGenerating && (
          <div className="relative mt-3 h-1 w-full overflow-hidden rounded-full bg-[#ECE7DC]">
            <div className="lp-sweep-bar h-full w-2/5 rounded-full bg-gradient-to-r from-transparent via-[#1C5D4A] to-transparent" />
          </div>
        )}

        {/* Institutional Double-Rule Stationery Header */}
        <motion.div
          key={`${docType}-${activeSubject}-${activeClass}-${isShs}`}
          initial={{ opacity: 0.65, y: 3 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24 }}
          className="mt-5 border-b-4 border-double border-[#132620] pb-4 text-center"
        >
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#5A6560]">
            {profile.schoolName || 'Ghana Basic / Senior High School'}
          </p>
          <h3 className="lp-serif mt-1 text-2xl tracking-tight text-[#132620] sm:text-3xl">
            {docType === 'scheme'
              ? 'Termly Scheme of Learning'
              : docType === 'exam'
                ? examForm.term || 'End of Term Examination'
                : isShs
                  ? 'SHS Weekly Learning Planner'
                  : 'Weekly Lesson Plan'}
          </h3>
          <p className="mt-1 text-xs font-semibold text-[#1C5D4A]">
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
              <p className="lp-serif text-center text-2xl text-[#132620]">
                Preparing your classroom sheet...
              </p>
              <p className="mt-1 text-center text-xs text-[#5A6560]">
                Writing worked examples, official codes &amp; Microsoft Word tables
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
                          ? 'border-[#1C5D4A]/30 bg-[#EEF5F2] text-[#132620]'
                          : current
                            ? 'border-[#C48A2B]/60 bg-[#FBF7EE] text-[#132620] shadow-xs'
                            : 'border-[#E5E0D5] bg-white/60 text-[#7A847F]'
                      }`}
                    >
                      <motion.span
                        animate={done ? { scale: [0.7, 1.15, 1] } : {}}
                        transition={{ duration: 0.28 }}
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                          done
                            ? 'bg-[#1C5D4A] text-white'
                            : current
                              ? 'bg-[#C48A2B] text-white'
                              : 'bg-[#E5E0D5] text-[#5A6560]'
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
              <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-[#D9D3C5] text-xs">
                <div className="border-r border-b border-[#D9D3C5] bg-[#F6F3EC] px-3.5 py-2.5">
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#6B7570]">
                    Teacher
                  </span>
                  <span className="font-semibold text-[#132620]">{profile.teacherName}</span>
                </div>
                <div className="border-b border-[#D9D3C5] bg-[#F6F3EC] px-3.5 py-2.5">
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#6B7570]">
                    District
                  </span>
                  <span className="font-semibold text-[#132620]">{profile.district}</span>
                </div>

                {docType === 'lesson_plan' && (
                  <>
                    <div className="border-r border-[#D9D3C5] px-3.5 py-2.5">
                      <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#6B7570]">
                        Strand / Code
                      </span>
                      <span className="font-medium text-[#132620]">
                        {lessonForm.strand || 'Selected Strand'}{' '}
                        <span className="font-mono-code text-[11px] text-[#1C5D4A]">
                          ({codePrefix}.{lessonForm.codeSuffix || '1.1.1'})
                        </span>
                      </span>
                    </div>
                    <div className="px-3.5 py-2.5">
                      <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#6B7570]">
                        Weekly Focus
                      </span>
                      <span className="font-medium text-[#132620]">
                        {lessonForm.topic || lessonForm.subStrand || 'Your chosen topic'}
                      </span>
                    </div>
                  </>
                )}

                {docType === 'scheme' && (
                  <>
                    <div className="border-r border-[#D9D3C5] px-3.5 py-2.5">
                      <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#6B7570]">
                        Coverage
                      </span>
                      <span className="font-medium text-[#132620]">
                        Week 1 to Week {schemeForm.weeksCount} (incl. Revision &amp; Exam)
                      </span>
                    </div>
                    <div className="px-3.5 py-2.5">
                      <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#6B7570]">
                        Export Format
                      </span>
                      <span className="font-medium text-[#132620]">
                        Landscape Microsoft Word (.docx) + PDF
                      </span>
                    </div>
                  </>
                )}

                {docType === 'exam' && (
                  <>
                    <div className="border-r border-[#D9D3C5] px-3.5 py-2.5">
                      <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#6B7570]">
                        Paper Structure
                      </span>
                      <span className="font-medium text-[#132620]">
                        {examForm.mcqCount} Objectives + {examForm.theoryCount} Theory Questions
                      </span>
                    </div>
                    <div className="px-3.5 py-2.5">
                      <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#6B7570]">
                        Teacher Copy Included
                      </span>
                      <span className="font-medium text-[#1C5D4A]">
                        Separate Page Marking Scheme
                      </span>
                    </div>
                  </>
                )}
              </div>

              {/* Architectural Checklist of Included GES Sections */}
              <div className="rounded-xl border border-dashed border-[#CFC8B8] bg-[#FAF8F3] p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#5A6560]">
                  Included in this formatted document
                </p>
                <div className="mt-2.5 grid gap-2 text-xs text-[#2B3B35] sm:grid-cols-2">
                  {docType === 'lesson_plan' && !isShs && (
                    <>
                      <CheckRow
                        text={`Mon–${['Mon', 'Tue', 'Wed', 'Thu', 'Fri'][Math.max(0, (lessonForm.daysPerWeek || 5) - 1)]} 3-Phase Matrix (Starter · Main · Plenary)`}
                      />
                      <CheckRow text="Official NaCCA Content Standard & Indicator codes" />
                      <CheckRow text="Worked board examples, GESI & class exercises" />
                      <CheckRow text="Blank post-lesson Remarks + Headteacher Vetting" />
                    </>
                  )}
                  {docType === 'lesson_plan' && isShs && (
                    <>
                      <CheckRow text="Keywords, Essential Questions & Pedagogies" />
                      <CheckRow text="Separate Teacher & Learner Activities" />
                      <CheckRow text="GESI Differentiation & DoK Assessment Cues" />
                      <CheckRow text="HOD / Academic Supervisor Vetting Block" />
                    </>
                  )}
                  {docType === 'scheme' && (
                    <>
                      <CheckRow text={`Complete ${schemeForm.weeksCount}-week NaCCA table with dates`} />
                      <CheckRow text="Content Standard & Indicator codes per week" />
                      <CheckRow text="Revision & End-of-Term Exam weeks mapped" />
                      <CheckRow text="Ready-to-submit landscape Word (.docx) sheet" />
                    </>
                  )}
                  {docType === 'exam' && (
                    <>
                      <CheckRow text="Candidate Name & Index Number official header" />
                      <CheckRow text="Real WAEC/BECE-style Objectives (A, B, C, D)" />
                      <CheckRow text="Structured Theory problems with mark breakdowns" />
                      <CheckRow text="Separate-page Official Marking Scheme" />
                    </>
                  )}
                </div>
              </div>

              {/* 0-Credit Live Samples Bar */}
              <div className="border-t border-[#E5E0D5] pt-4">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#5A6560]">
                  <FileText className="h-3.5 w-3.5 text-[#A66E1E]" />
                  <span>Inspect a finished sheet first (free — 0 credits)</span>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {[
                    { key: 'b7_science', label: 'Basic 7 Science Plan' },
                    { key: 'shs1_math', label: 'SHS 1 Core Math Planner' },
                    { key: 'b8_exam', label: 'Basic 8 Exam + Scheme' },
                  ].map((s) => (
                    <motion.button
                      key={s.key}
                      type="button"
                      whileHover={{ y: -1.5 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => onOpenSample(s.key)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#D4CEC0] bg-white px-3 py-1.5 text-xs font-semibold text-[#132620] shadow-2xs transition hover:border-[#132620] hover:bg-[#F6F3EC]"
                    >
                      <span>{s.label}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-[#5A6560]" />
                    </motion.button>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

function CheckRow({ text }) {
  return (
    <div className="flex items-start gap-2">
      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1C5D4A]" />
      <span>{text}</span>
    </div>
  );
}
