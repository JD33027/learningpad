import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Clock,
  BookOpen,
  Layers,
  Check,
  Table2,
  FileText,
} from 'lucide-react';
import { CORE_COMPETENCIES } from '../data/ghanaCurriculum';
import { resolveShsDurations } from '../lib/generatorEngine';

const SHS_PEDAGOGY_OPTIONS = [
  'Explicit Teaching',
  'Think-Pair-Share',
  'Talk for Learning (TfL)',
  'Problem-Based Learning',
  'Inquiry-Based Learning',
  'Mixed-Ability Stations',
  'Scaffolded Practice',
  'Peer Assessment',
];

const KG_CENTRE_OPTIONS = [
  'Dramatic Play Corner',
  'Literacy & Book Corner',
  'Math & Manipulatives',
  'Creative Arts & Clay',
  'Science & Nature Corner',
];

const SHS_DURATION_PRESETS = [
  { label: '80·80·60·60·60', values: [80, 80, 60, 60, 60] },
  { label: '60·60·60·60·60', values: [60, 60, 60, 60, 60] },
  { label: '80·60·60·60·40', values: [80, 60, 60, 60, 40] },
];

const DAY_SHORTS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

const slideVariants = {
  enter: (dir) => ({ opacity: 0, x: dir > 0 ? 22 : -22 }),
  center: { opacity: 1, x: 0 },
  exit: (dir) => ({ opacity: 0, x: dir > 0 ? -22 : 22 }),
};

export function LessonCustomizerWizard({
  isOpen,
  onToggle,
  lessonForm,
  setLessonForm,
  toggleCompetency,
}) {
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);

  const levelKey = lessonForm.levelKey || 'jhs';
  const isShs = levelKey === 'shs';
  const isShsFocal = isShs && lessonForm.shsTemplate === 'focal_area';
  const isKg = levelKey === 'kg';

  const daysCount = Math.min(5, Math.max(1, Number(lessonForm.daysPerWeek || 5)));
  const durations = resolveShsDurations(lessonForm.lessonDurations, daysCount);

  const steps = isShs
    ? [
        { id: 'schedule', label: 'Schedule', icon: Clock },
        { id: 'codes', label: 'CS / LO / LI', icon: BookOpen },
        { id: 'pedagogy', label: 'Pedagogy & TLRs', icon: Layers },
      ]
    : isKg
      ? [
          { id: 'schedule', label: 'Schedule', icon: Clock },
          { id: 'theme', label: 'Theme & Corners', icon: BookOpen },
          { id: 'fourrs', label: '4Rs & TLRs', icon: Layers },
        ]
      : [
          { id: 'schedule', label: 'Schedule', icon: Clock },
          { id: 'strand', label: 'Strand & Codes', icon: BookOpen },
          { id: 'tlrs', label: 'Skills & TLRs', icon: Layers },
        ];

  const customCount = [
    lessonForm.customContentStandard,
    lessonForm.customLearningOutcome,
    lessonForm.customIndicator,
    lessonForm.customEssentialQuestion,
    lessonForm.customKeywords,
    lessonForm.tlrs,
    lessonForm.differentiationFocus,
    lessonForm.kgTheme,
    lessonForm.kgSubTheme,
    lessonForm.fourRsFocus,
    lessonForm.pedagogicalStrategies?.length ? 'yes' : '',
    lessonForm.learningCentres?.length ? 'yes' : '',
  ].filter((v) => String(v || '').trim()).length;

  const goTo = (next) => {
    if (next < 0 || next >= steps.length) return;
    setDirection(next > step ? 1 : -1);
    setStep(next);
  };

  const resetCustomFields = () => {
    setLessonForm((prev) => ({
      ...prev,
      customContentStandard: '',
      customLearningOutcome: '',
      customIndicator: '',
      customEssentialQuestion: '',
      customKeywords: '',
      tlrs: '',
      differentiationFocus: '',
      pedagogicalStrategies: [],
      kgTheme: '',
      kgSubTheme: '',
      fourRsFocus: '',
      learningCentres: [],
      lessonDurations: [80, 80, 60, 60, 60],
    }));
  };

  const togglePedagogy = (item) => {
    setLessonForm((prev) => {
      const curr = prev.pedagogicalStrategies || [];
      const exists = curr.includes(item);
      return {
        ...prev,
        pedagogicalStrategies: exists ? curr.filter((x) => x !== item) : [...curr, item],
      };
    });
  };

  const toggleKgCentre = (item) => {
    setLessonForm((prev) => {
      const curr = prev.learningCentres || [];
      const exists = curr.includes(item);
      return {
        ...prev,
        learningCentres: exists ? curr.filter((x) => x !== item) : [...curr, item],
      };
    });
  };

  const updateDayDuration = (idx, mins) => {
    const next = [...resolveShsDurations(lessonForm.lessonDurations, 5)];
    next[idx] = Number(mins);
    setLessonForm((prev) => ({ ...prev, lessonDurations: next }));
  };

  const summaryLine = isShsFocal
    ? `${lessonForm.term} · ${lessonForm.weekNumber} · ${lessonForm.focalAreasCount || 2} Focal Areas (${lessonForm.focalDuration || 120}m)`
    : isShs
      ? `${lessonForm.term} · ${lessonForm.weekNumber} · ${durations.join('/')}m`
      : `${lessonForm.term} · ${lessonForm.weekNumber} · ${daysCount} Days`;

  return (
    <div className="rounded-xl border border-[var(--lp-border)] bg-[var(--lp-subtle)] transition-colors">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-xs font-semibold text-[var(--lp-text)]"
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-amber-500" />
          <span className="truncate">{summaryLine}</span>
          {customCount > 0 && (
            <span className="shrink-0 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
              {customCount} custom
            </span>
          )}
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
          <span>{isOpen ? 'Close' : 'Customize (Optional)'}</span>
          {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </span>
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            key="lesson-wizard-body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="border-t border-[var(--lp-border)] p-3 text-xs">
              {/* Auto-Fill Reassurance + Reset Bar */}
              <div className="mb-3 flex items-center justify-between gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/8 px-2.5 py-1.5 text-[11px]">
                <span className="inline-flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300">
                  <SlidersHorizontal className="h-3 w-3 shrink-0 text-amber-500" />
                  <span>Every field is optional — leave blank to auto-generate.</span>
                </span>
                {customCount > 0 && (
                  <button
                    type="button"
                    onClick={resetCustomFields}
                    className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold text-[var(--lp-muted)] hover:text-[var(--lp-text)]"
                  >
                    <RotateCcw className="h-2.5 w-2.5" />
                    <span>Auto</span>
                  </button>
                )}
              </div>

              {/* Animated Stepper Pills */}
              <div className="mb-3 grid grid-cols-3 gap-1 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-bg)] p-1">
                {steps.map((s, idx) => {
                  const Icon = s.icon;
                  const active = step === idx;
                  const passed = idx < step;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => goTo(idx)}
                      className={`relative flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-bold transition-colors ${
                        active
                          ? 'text-white'
                          : passed
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-[var(--lp-muted)] hover:text-[var(--lp-text)]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="customizerStepPill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-md bg-emerald-700 shadow-xs"
                        />
                      )}
                      <span className="relative z-10 flex items-center gap-1">
                        {passed ? (
                          <Check className="h-3 w-3" />
                        ) : (
                          <Icon className="h-3 w-3" />
                        )}
                        <span className="truncate">{s.label}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Sliding Step Content */}
              <div className="relative overflow-hidden">
                <AnimatePresence mode="wait" custom={direction}>
                  {step === 0 && (
                    <motion.div
                      key="step-0"
                      custom={direction}
                      variants={slideVariants}
                      initial="enter"
                      animate="center"
                      exit="exit"
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className="space-y-3"
                    >
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block font-semibold text-[var(--lp-muted)]">
                            {isShs ? 'Semester' : 'Term'}
                          </label>
                          <select
                            value={lessonForm.term}
                            onChange={(e) =>
                              setLessonForm({ ...lessonForm, term: e.target.value })
                            }
                            className="lp-input mt-1 w-full rounded-md px-2 py-1.5 text-xs"
                          >
                            {isShs ? (
                              <>
                                <option>Semester 1</option>
                                <option>Semester 2</option>
                              </>
                            ) : (
                              <>
                                <option>Term 1</option>
                                <option>Term 2</option>
                                <option>Term 3</option>
                              </>
                            )}
                          </select>
                        </div>
                        <div>
                          <label className="block font-semibold text-[var(--lp-muted)]">Week</label>
                          <select
                            value={lessonForm.weekNumber}
                            onChange={(e) =>
                              setLessonForm({ ...lessonForm, weekNumber: e.target.value })
                            }
                            className="lp-input mt-1 w-full rounded-md px-2 py-1.5 text-xs"
                          >
                            {Array.from({ length: isShs ? 16 : 14 }, (_, i) => `Week ${i + 1}`).map(
                              (w) => (
                                <option key={w}>{w}</option>
                              )
                            )}
                          </select>
                        </div>
                        <div>
                          <label className="block font-semibold text-[var(--lp-muted)]">
                            {isShsFocal ? 'Focal Areas' : isShs ? 'Lessons' : 'Days'}
                          </label>
                          {isShsFocal ? (
                            <select
                              value={lessonForm.focalAreasCount || 2}
                              onChange={(e) =>
                                setLessonForm({
                                  ...lessonForm,
                                  focalAreasCount: Number(e.target.value),
                                })
                              }
                              className="lp-input mt-1 w-full rounded-md px-2 py-1.5 text-xs"
                            >
                              <option value={2}>2 Focal Areas</option>
                              <option value={3}>3 Focal Areas</option>
                            </select>
                          ) : (
                            <select
                              value={lessonForm.daysPerWeek}
                              onChange={(e) =>
                                setLessonForm({
                                  ...lessonForm,
                                  daysPerWeek: Number(e.target.value),
                                })
                              }
                              className="lp-input mt-1 w-full rounded-md px-2 py-1.5 text-xs"
                            >
                              <option value={5}>5 Days</option>
                              <option value={4}>4 Days</option>
                              <option value={3}>3 Days</option>
                              <option value={2}>2 Days</option>
                              <option value={1}>1 Day</option>
                            </select>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block font-semibold text-[var(--lp-muted)]">
                            Week Ending
                          </label>
                          <input
                            type="date"
                            value={lessonForm.weekEnding}
                            onChange={(e) =>
                              setLessonForm({ ...lessonForm, weekEnding: e.target.value })
                            }
                            className="lp-input mt-1 w-full rounded-md px-2 py-1.5 text-xs"
                          />
                        </div>
                        {!isShs && (
                          <div>
                            <label className="block font-semibold text-[var(--lp-muted)]">
                              Duration / Lesson
                            </label>
                            <input
                              type="text"
                              value={lessonForm.duration}
                              onChange={(e) =>
                                setLessonForm({ ...lessonForm, duration: e.target.value })
                              }
                              placeholder="60 mins"
                              className="lp-input mt-1 w-full rounded-md px-2.5 py-1.5 text-xs"
                            />
                          </div>
                        )}
                        {isShsFocal && (
                          <div>
                            <label className="block font-semibold text-[var(--lp-muted)]">
                              Minutes / Focal Area
                            </label>
                            <select
                              value={lessonForm.focalDuration || 120}
                              onChange={(e) =>
                                setLessonForm({
                                  ...lessonForm,
                                  focalDuration: Number(e.target.value),
                                })
                              }
                              className="lp-input mt-1 w-full rounded-md px-2 py-1.5 text-xs font-bold"
                            >
                              {[90, 100, 120, 150, 180].map((m) => (
                                <option key={m} value={m}>
                                  {m} minutes
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                        {isShs && !isShsFocal && (
                          <div>
                            <label className="block font-semibold text-[var(--lp-muted)]">
                              Quick Timetable Preset
                            </label>
                            <div className="mt-1 flex flex-wrap gap-1">
                              {SHS_DURATION_PRESETS.map((pr) => (
                                <button
                                  key={pr.label}
                                  type="button"
                                  onClick={() =>
                                    setLessonForm({ ...lessonForm, lessonDurations: pr.values })
                                  }
                                  className="rounded border border-[var(--lp-border)] bg-[var(--lp-bg)] px-1.5 py-1 font-mono-code text-[10px] font-semibold text-[var(--lp-text)] hover:border-emerald-600"
                                >
                                  {pr.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {isShs && !isShsFocal && (
                        <div>
                          <label className="block font-semibold text-[var(--lp-muted)]">
                            Per-Lesson Minutes (Mon–Fri — exact timing auto-split)
                          </label>
                          <div className="mt-1.5 grid grid-cols-5 gap-1.5">
                            {Array.from({ length: daysCount }, (_, idx) => (
                              <div key={idx} className="text-center">
                                <span className="block text-[10px] font-bold text-[var(--lp-muted)]">
                                  {DAY_SHORTS[idx]}
                                </span>
                                <select
                                  value={durations[idx]}
                                  onChange={(e) => updateDayDuration(idx, e.target.value)}
                                  className="lp-input mt-0.5 w-full rounded-md px-1 py-1 text-center font-mono-code text-[11px] font-bold"
                                >
                                  {[40, 50, 60, 80, 90, 120].map((m) => (
                                    <option key={m} value={m}>
                                      {m}m
                                    </option>
                                  ))}
                                </select>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </motion.div>
                  )}

                  {step === 1 && (
                    <motion.div
                      key="step-1"
                      custom={direction}
                      variants={slideVariants}
                      initial="enter"
                      animate="center"
                      exit="exit"
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className="space-y-2.5"
                    >
                      {isKg ? (
                        <>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block font-semibold text-[var(--lp-muted)]">
                                KG Theme (Optional)
                              </label>
                              <input
                                type="text"
                                value={lessonForm.kgTheme || ''}
                                onChange={(e) =>
                                  setLessonForm({ ...lessonForm, kgTheme: e.target.value })
                                }
                                placeholder="Auto: e.g. All About Me"
                                className="lp-input mt-1 w-full rounded-md px-2.5 py-1.5 text-xs"
                              />
                            </div>
                            <div>
                              <label className="block font-semibold text-[var(--lp-muted)]">
                                Sub-Theme (Optional)
                              </label>
                              <input
                                type="text"
                                value={lessonForm.kgSubTheme || ''}
                                onChange={(e) =>
                                  setLessonForm({ ...lessonForm, kgSubTheme: e.target.value })
                                }
                                placeholder="Auto from topic"
                                className="lp-input mt-1 w-full rounded-md px-2.5 py-1.5 text-xs"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="block font-semibold text-[var(--lp-muted)]">
                              Learning Centres / Corners (Tap to prioritize)
                            </label>
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {KG_CENTRE_OPTIONS.map((c) => {
                                const active = (lessonForm.learningCentres || []).includes(c);
                                return (
                                  <button
                                    key={c}
                                    type="button"
                                    onClick={() => toggleKgCentre(c)}
                                    className={`rounded-md border px-2 py-1 text-[11px] font-semibold transition ${
                                      active
                                        ? 'border-emerald-600 bg-emerald-700 text-white'
                                        : 'border-[var(--lp-border)] bg-[var(--lp-bg)] text-[var(--lp-muted)] hover:text-[var(--lp-text)]'
                                    }`}
                                  >
                                    {active ? '✓ ' : '+ '}
                                    {c}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block font-semibold text-[var(--lp-muted)]">
                                Strand
                              </label>
                              <input
                                type="text"
                                value={lessonForm.strand}
                                onChange={(e) =>
                                  setLessonForm({ ...lessonForm, strand: e.target.value })
                                }
                                className="lp-input mt-1 w-full rounded-md px-2.5 py-1.5 text-xs"
                              />
                            </div>
                            <div>
                              <label className="block font-semibold text-[var(--lp-muted)]">
                                Sub-Strand
                              </label>
                              <input
                                type="text"
                                value={lessonForm.subStrand}
                                onChange={(e) =>
                                  setLessonForm({ ...lessonForm, subStrand: e.target.value })
                                }
                                className="lp-input mt-1 w-full rounded-md px-2.5 py-1.5 text-xs"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block font-semibold text-[var(--lp-muted)]">
                              Custom Content Standard {isShs ? '(CS)' : '(Optional)'}
                            </label>
                            <input
                              type="text"
                              value={lessonForm.customContentStandard || ''}
                              onChange={(e) =>
                                setLessonForm({
                                  ...lessonForm,
                                  customContentStandard: e.target.value,
                                })
                              }
                              placeholder="Leave blank to auto-write official NaCCA standard"
                              className="lp-input mt-1 w-full rounded-md px-2.5 py-1.5 text-xs"
                            />
                          </div>

                          {isShsFocal && (
                            <div>
                              <label className="block font-semibold text-[var(--lp-muted)]">
                                Custom Focal Area Titles (Optional)
                              </label>
                              <input
                                type="text"
                                value={lessonForm.customFocalAreas || ''}
                                onChange={(e) =>
                                  setLessonForm({ ...lessonForm, customFocalAreas: e.target.value })
                                }
                                placeholder="e.g. Focal Area 1: Laws of Logarithms; Focal Area 2: Real-Life Applications"
                                className="lp-input mt-1 w-full rounded-md px-2.5 py-1.5 text-xs"
                              />
                            </div>
                          )}

                          {isShs && (
                            <div>
                              <label className="block font-semibold text-[var(--lp-muted)]">
                                Custom Learning Outcome (LO · Optional)
                              </label>
                              <input
                                type="text"
                                value={lessonForm.customLearningOutcome || ''}
                                onChange={(e) =>
                                  setLessonForm({
                                    ...lessonForm,
                                    customLearningOutcome: e.target.value,
                                  })
                                }
                                placeholder="Leave blank to auto-write official SHS LO"
                                className="lp-input mt-1 w-full rounded-md px-2.5 py-1.5 text-xs"
                              />
                            </div>
                          )}

                          <div>
                            <label className="block font-semibold text-[var(--lp-muted)]">
                              Custom Learning Indicator(s) {isShs ? '(LI)' : '(Optional)'}
                            </label>
                            <input
                              type="text"
                              value={lessonForm.customIndicator || ''}
                              onChange={(e) =>
                                setLessonForm({ ...lessonForm, customIndicator: e.target.value })
                              }
                              placeholder="Leave blank to auto-write official NaCCA indicator"
                              className="lp-input mt-1 w-full rounded-md px-2.5 py-1.5 text-xs"
                            />
                          </div>

                          {isShsFocal && (
                            <div>
                              <label className="block font-semibold text-[var(--lp-muted)]">
                                Custom Focal Area Titles (Optional)
                              </label>
                              <input
                                type="text"
                                value={lessonForm.customFocalAreas || ''}
                                onChange={(e) =>
                                  setLessonForm({ ...lessonForm, customFocalAreas: e.target.value })
                                }
                                placeholder="e.g. Focal Area 1: Laws of Logarithms; Focal Area 2: Real-Life Applications"
                                className="lp-input mt-1 w-full rounded-md px-2.5 py-1.5 text-xs"
                              />
                            </div>
                          )}

                          {isShs && (
                            <div>
                              <label className="block font-semibold text-[var(--lp-muted)]">
                                Custom Keywords (Comma-separated · Optional)
                              </label>
                              <input
                                type="text"
                                value={lessonForm.customKeywords || ''}
                                onChange={(e) =>
                                  setLessonForm({ ...lessonForm, customKeywords: e.target.value })
                                }
                                placeholder="Leave blank to auto-select (e.g. Sine, Bearing, Elevation)"
                                className="lp-input mt-1 w-full rounded-md px-2.5 py-1.5 text-xs"
                              />
                            </div>
                          )}
                        </>
                      )}
                    </motion.div>
                  )}

                  {step === 2 && (
                    <motion.div
                      key="step-2"
                      custom={direction}
                      variants={slideVariants}
                      initial="enter"
                      animate="center"
                      exit="exit"
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className="space-y-2.5"
                    >
                      {isShs ? (
                        <>
                          <div>
                            <label className="block font-semibold text-[var(--lp-muted)]">
                              Pedagogical Strategies (Optional — tap any)
                            </label>
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {SHS_PEDAGOGY_OPTIONS.map((p) => {
                                const active = (lessonForm.pedagogicalStrategies || []).includes(p);
                                return (
                                  <button
                                    key={p}
                                    type="button"
                                    onClick={() => togglePedagogy(p)}
                                    className={`rounded-md border px-2 py-1 text-[10px] font-semibold transition ${
                                      active
                                        ? 'border-emerald-600 bg-emerald-700 text-white'
                                        : 'border-[var(--lp-border)] bg-[var(--lp-bg)] text-[var(--lp-muted)] hover:text-[var(--lp-text)]'
                                    }`}
                                  >
                                    {active ? '✓ ' : '+ '}
                                    {p}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div>
                            <label className="block font-semibold text-[var(--lp-muted)]">
                              Custom Essential Question (Optional)
                            </label>
                            <input
                              type="text"
                              value={lessonForm.customEssentialQuestion || ''}
                              onChange={(e) =>
                                setLessonForm({
                                  ...lessonForm,
                                  customEssentialQuestion: e.target.value,
                                })
                              }
                              placeholder="Leave blank to auto-generate inquiry questions"
                              className="lp-input mt-1 w-full rounded-md px-2.5 py-1.5 text-xs"
                            />
                          </div>
                        </>
                      ) : isKg ? (
                        <div>
                          <label className="block font-semibold text-[var(--lp-muted)]">
                            4Rs Focus Note (Reading, Writing, Arithmetic, Creativity)
                          </label>
                          <input
                            type="text"
                            value={lessonForm.fourRsFocus || ''}
                            onChange={(e) =>
                              setLessonForm({ ...lessonForm, fourRsFocus: e.target.value })
                            }
                            placeholder="Leave blank to auto-plan all 4Rs for this theme"
                            className="lp-input mt-1 w-full rounded-md px-2.5 py-1.5 text-xs"
                          />
                        </div>
                      ) : (
                        <div>
                          <label className="block font-semibold text-[var(--lp-muted)]">
                            Core Competencies
                          </label>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {CORE_COMPETENCIES.map((comp) => {
                              const active = lessonForm.competencies.includes(comp);
                              const code = comp.match(/\(([^)]+)\)/)?.[1] || comp;
                              return (
                                <button
                                  key={comp}
                                  type="button"
                                  onClick={() => toggleCompetency(comp)}
                                  title={comp}
                                  className={`rounded border px-2 py-0.5 text-[11px] font-bold transition ${
                                    active
                                      ? 'border-emerald-600 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                                      : 'border-[var(--lp-border)] bg-[var(--lp-bg)] text-[var(--lp-muted)] hover:text-[var(--lp-text)]'
                                  }`}
                                >
                                  {code}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <div>
                        <label className="block font-semibold text-[var(--lp-muted)]">
                          TLRs (Leave blank to auto-match subject)
                        </label>
                        <input
                          type="text"
                          value={lessonForm.tlrs || ''}
                          onChange={(e) =>
                            setLessonForm({ ...lessonForm, tlrs: e.target.value })
                          }
                          placeholder="Auto-selected for this subject & topic"
                          className="lp-input mt-1 w-full rounded-md px-2.5 py-1.5 text-xs"
                        />
                      </div>

                      {!isKg && (
                        <div>
                          <label className="block font-semibold text-[var(--lp-muted)]">
                            {isShs
                              ? 'Class Differentiation / Special Needs Note (HP / P / AP)'
                              : 'Differentiation & GESI Note (Optional)'}
                          </label>
                          <input
                            type="text"
                            value={lessonForm.differentiationFocus || ''}
                            onChange={(e) =>
                              setLessonForm({
                                ...lessonForm,
                                differentiationFocus: e.target.value,
                              })
                            }
                            placeholder="e.g. Include extra visual steps for mixed-ability learners"
                            className="lp-input mt-1 w-full rounded-md px-2.5 py-1.5 text-xs"
                          />
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Bottom Step Navigation */}
              <div className="mt-3 flex items-center justify-between border-t border-[var(--lp-border)] pt-2.5">
                <button
                  type="button"
                  disabled={step === 0}
                  onClick={() => goTo(step - 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--lp-text)] transition disabled:opacity-40"
                >
                  <ChevronLeft className="h-3 w-3" />
                  <span>Back</span>
                </button>

                <span className="text-[10px] font-semibold text-[var(--lp-muted)]">
                  Step {step + 1} of {steps.length}
                </span>

                {step < steps.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => goTo(step + 1)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-emerald-800"
                  >
                    <span>Next</span>
                    <ChevronRight className="h-3 w-3" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onToggle}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-emerald-800"
                  >
                    <Check className="h-3 w-3" />
                    <span>Ready to Draft</span>
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function ExamCustomizerWizard({ isOpen, onToggle, examForm, setExamForm }) {
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);

  const steps = [
    { id: 'header', label: 'Paper Header', icon: FileText },
    { id: 'blueprint', label: 'Blueprint & Rules', icon: Table2 },
  ];

  const goTo = (next) => {
    if (next < 0 || next >= steps.length) return;
    setDirection(next > step ? 1 : -1);
    setStep(next);
  };

  return (
    <div className="rounded-xl border border-[var(--lp-border)] bg-[var(--lp-subtle)]">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-xs font-semibold text-[var(--lp-text)]"
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-blue-500" />
          <span className="truncate">
            {examForm.term} · {examForm.includeTos !== false ? 'NaCCA Blueprint ON' : 'No Blueprint'}
          </span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-blue-400">
          <span>{isOpen ? 'Close' : 'Customize (Optional)'}</span>
          {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </span>
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            key="exam-wizard-body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="border-t border-[var(--lp-border)] p-3 text-xs">
              <div className="mb-3 grid grid-cols-2 gap-1 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-bg)] p-1">
                {steps.map((s, idx) => {
                  const Icon = s.icon;
                  const active = step === idx;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => goTo(idx)}
                      className={`relative flex items-center justify-center gap-1.5 rounded-md py-1.5 text-[11px] font-bold transition-colors ${
                        active ? 'text-white' : 'text-[var(--lp-muted)] hover:text-[var(--lp-text)]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="examCustomizerPill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-md bg-blue-700 shadow-xs"
                        />
                      )}
                      <span className="relative z-10 flex items-center gap-1">
                        <Icon className="h-3 w-3" />
                        <span>{s.label}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <AnimatePresence mode="wait" custom={direction}>
                {step === 0 ? (
                  <motion.div
                    key="ex-step-0"
                    custom={direction}
                    variants={slideVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={{ duration: 0.2 }}
                    className="space-y-2.5"
                  >
                    <div>
                      <label className="block font-semibold text-[var(--lp-muted)]">
                        Examination Title
                      </label>
                      <input
                        type="text"
                        value={examForm.term}
                        onChange={(e) => setExamForm({ ...examForm, term: e.target.value })}
                        placeholder="End of Term 1 Examination"
                        className="lp-input mt-1 w-full rounded-md px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-semibold text-[var(--lp-muted)]">
                          Academic Year
                        </label>
                        <input
                          type="text"
                          value={examForm.academicYear || '2026 / 2027'}
                          onChange={(e) =>
                            setExamForm({ ...examForm, academicYear: e.target.value })
                          }
                          className="lp-input mt-1 w-full rounded-md px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[var(--lp-muted)]">
                          Time Allowed
                        </label>
                        <input
                          type="text"
                          value={examForm.duration}
                          onChange={(e) =>
                            setExamForm({ ...examForm, duration: e.target.value })
                          }
                          className="lp-input mt-1 w-full rounded-md px-2.5 py-1.5 text-xs"
                        />
                      </div>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="ex-step-1"
                    custom={direction}
                    variants={slideVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={{ duration: 0.2 }}
                    className="space-y-2.5"
                  >
                    <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-bg)] p-2.5">
                      <input
                        type="checkbox"
                        checked={examForm.includeTos !== false}
                        onChange={(e) =>
                          setExamForm({ ...examForm, includeTos: e.target.checked })
                        }
                        className="mt-0.5 h-4 w-4 rounded accent-blue-700"
                      />
                      <div>
                        <span className="block font-bold text-[var(--lp-text)]">
                          Include NaCCA Table of Specification (Test Blueprint)
                        </span>
                        <span className="text-[11px] text-[var(--lp-muted)]">
                          Adds Topic × DoK 1–4 marks &amp; percentage table inside the Teacher&apos;s Marking Scheme (never shown to students).
                        </span>
                      </div>
                    </label>

                    <div>
                      <label className="block font-semibold text-[var(--lp-muted)]">
                        Custom Candidate Instructions (Optional)
                      </label>
                      <input
                        type="text"
                        value={examForm.customInstructions || ''}
                        onChange={(e) =>
                          setExamForm({ ...examForm, customInstructions: e.target.value })
                        }
                        placeholder="e.g. Show all working clearly. Silent non-programmable calculators allowed."
                        className="lp-input mt-1 w-full rounded-md px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="mt-3 flex items-center justify-between border-t border-[var(--lp-border)] pt-2.5">
                <button
                  type="button"
                  disabled={step === 0}
                  onClick={() => goTo(0)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--lp-text)] disabled:opacity-40"
                >
                  <ChevronLeft className="h-3 w-3" />
                  <span>Back</span>
                </button>
                {step === 0 ? (
                  <button
                    type="button"
                    onClick={() => goTo(1)}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-blue-800"
                  >
                    <span>Next</span>
                    <ChevronRight className="h-3 w-3" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onToggle}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-blue-800"
                  >
                    <Check className="h-3 w-3" />
                    <span>Ready to Draft</span>
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
