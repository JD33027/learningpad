import { supabase, isSupabaseConfigured } from './supabase';
import {
  EDUCATION_LEVELS,
  SUBJECTS_BY_LEVEL,
  NACCA_STRAND_PRESETS,
  buildClassCodePrefix,
} from '../data/ghanaCurriculum';

/**
 * Generates an official 4-Tier GES/NaCCA Weekly Lesson Plan (KG, Primary, JHS, SHS 2024+),
 * 12-Week Scheme of Learning, or DoK-Aligned Exam Paper + Marking Scheme + Table of Specification.
 */

export const OFFICIAL_SHS_REFLECTION_PROMPTS = [
  "Which parts of the lesson held learners' attention, and which lost it?",
  'Did the resources help learning? What was missing?',
  'How many learners managed the assessment tasks, and how do I know?',
  'What will I change next time?',
];

export const DOK_PROFILES = [
  {
    key: 'balanced',
    label: 'NaCCA Balanced (DoK 1–4)',
    short: 'Balanced',
    desc: '20% Recall · 35% Skills · 30% Strategic · 15% Extended',
  },
  {
    key: 'foundational',
    label: 'Foundational (DoK 1–2)',
    short: 'Foundational',
    desc: '40% Recall · 45% Skills · 15% Strategic (Remedial / Lower Basic)',
  },
  {
    key: 'challenge',
    label: 'BECE / WASSCE (DoK 2–4)',
    short: 'Exam Rigour',
    desc: '10% Recall · 25% Skills · 40% Strategic · 25% Extended',
  },
];

export const DOK_LABELS = {
  1: 'Recall & Reproduction',
  2: 'Skills & Concepts',
  3: 'Strategic Thinking',
  4: 'Extended Thinking',
};

function nextFridayIso() {
  const d = new Date();
  const day = d.getDay();
  const diff = (5 - day + 7) % 7 || 7;
  d.setDate(d.getDate() + diff);
  return d.toISOString().slice(0, 10);
}

function formatReadableDate(iso) {
  if (!iso) return 'Friday';
  const dt = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function extractShsYearNum(className = 'SHS 1 (Year 1)') {
  const m = String(className).match(/SHS\s*(\d)|Year\s*(\d)/i);
  return m ? Number(m[1] || m[2] || 1) : 1;
}

export function resolveShsDurations(rawDurations, daysCount = 5) {
  const defaults = [80, 80, 60, 60, 60];
  if (Array.isArray(rawDurations) && rawDurations.length > 0) {
    return Array.from({ length: daysCount }, (_, i) => {
      const val = Number(rawDurations[i] ?? rawDurations[rawDurations.length - 1] ?? defaults[i] ?? 60);
      return Number.isFinite(val) && val >= 30 && val <= 180 ? Math.round(val) : 60;
    });
  }
  return defaults.slice(0, daysCount);
}

export function formatShsDurationSummary(durations = [80, 80, 60, 60, 60]) {
  if (!durations.length) return '5 lessons: 80, 80, 60, 60 and 60 minutes';
  if (durations.length === 1) return `1 lesson: ${durations[0]} minutes`;
  const allButLast = durations.slice(0, -1).join(', ');
  const last = durations[durations.length - 1];
  return `${durations.length} lessons: ${allButLast} and ${last} minutes`;
}

function computeActivitySplit(totalMinutes) {
  const starter = totalMinutes <= 45 ? 5 : 10;
  const closure = totalMinutes <= 45 ? 5 : 10;
  const main = Math.max(15, totalMinutes - starter - closure);
  const a1 = Math.round(main / 3 / 5) * 5 || Math.floor(main / 3);
  const a2 = Math.round((main - a1) / 2 / 5) * 5 || Math.floor((main - a1) / 2);
  const a3 = Math.max(5, main - a1 - a2);
  return { starter, closure, activities: [a1, a2, a3] };
}

function clampDok(val, fallback = 2) {
  const n = Math.round(Number(val));
  return n >= 1 && n <= 4 ? n : fallback;
}

/**
 * Deterministic NaCCA Table of Specification (Test Blueprint) builder.
 * Guarantees row totals and DoK column totals sum exactly to doc.meta.totalMarks.
 */
export function computeTableOfSpecification(objectives = [], theory = [], fallbackTopicsRaw = '') {
  const fallbackTopics = String(fallbackTopicsRaw || '')
    .split(/(?:[\n;]+|,(?![^(]*\)))/)
    .map((s) => s.trim())
    .filter(Boolean);

  const rowMap = new Map();
  const ensureRow = (topicLabel) => {
    const clean = (topicLabel || fallbackTopics[0] || 'Core Topic').trim();
    const key = clean.toLowerCase();
    if (!rowMap.has(key)) {
      rowMap.set(key, { topic: clean, dok1: 0, dok2: 0, dok3: 0, dok4: 0, totalMarks: 0 });
    }
    return rowMap.get(key);
  };

  (objectives || []).forEach((q, idx) => {
    const topic = String(q.topic || fallbackTopics[idx % Math.max(1, fallbackTopics.length)] || 'General Topic');
    const dok = clampDok(q.dokLevel, (idx % 3) + 1);
    const row = ensureRow(topic);
    row[`dok${dok}`] += 1;
    row.totalMarks += 1;
  });

  (theory || []).forEach((q, idx) => {
    const topic = String(q.topic || fallbackTopics[idx % Math.max(1, fallbackTopics.length)] || 'General Topic');
    const row = ensureRow(topic);
    const totalQMarks = Number(q.marks) || 15;
    const parts = Array.isArray(q.parts) ? q.parts : [];
    const partDoks = Array.isArray(q.partDokLevels) ? q.partDokLevels : [];

    if (parts.length > 0 && partDoks.length === parts.length) {
      const parsedMarks = parts.map((pt) => {
        const m = String(pt).match(/\[(\d+)\s*marks?\]/i) || String(pt).match(/\((\d+)\s*marks?\)/i);
        return m ? Number(m[1]) : 0;
      });
      const parsedSum = parsedMarks.reduce((a, b) => a + b, 0);
      const effectiveMarks =
        parsedSum === totalQMarks
          ? parsedMarks
          : parts.map((_, pi) =>
              pi === parts.length - 1
                ? Math.max(1, totalQMarks - Math.floor(totalQMarks / parts.length) * (parts.length - 1))
                : Math.floor(totalQMarks / parts.length)
            );

      effectiveMarks.forEach((mk, pi) => {
        const d = clampDok(partDoks[pi], clampDok(q.dokLevel, 3));
        row[`dok${d}`] += mk;
        row.totalMarks += mk;
      });
    } else {
      const d = clampDok(q.dokLevel, 3);
      row[`dok${d}`] += totalQMarks;
      row.totalMarks += totalQMarks;
    }
  });

  const rows = Array.from(rowMap.values());
  const totals = rows.reduce(
    (acc, r) => ({
      dok1: acc.dok1 + r.dok1,
      dok2: acc.dok2 + r.dok2,
      dok3: acc.dok3 + r.dok3,
      dok4: acc.dok4 + r.dok4,
      totalMarks: acc.totalMarks + r.totalMarks,
    }),
    { dok1: 0, dok2: 0, dok3: 0, dok4: 0, totalMarks: 0 }
  );

  const safeTotal = totals.totalMarks || 1;
  return {
    rows: rows.map((r) => ({
      ...r,
      percent: Math.round((r.totalMarks / safeTotal) * 100),
    })),
    totals: {
      ...totals,
      pctDok1: Math.round((totals.dok1 / safeTotal) * 100),
      pctDok2: Math.round((totals.dok2 / safeTotal) * 100),
      pctDok3: Math.round((totals.dok3 / safeTotal) * 100),
      pctDok4: Math.round((totals.dok4 / safeTotal) * 100),
    },
  };
}

function buildLocalShsLessonPlan(input) {
  const yearNum = extractShsYearNum(input.className || 'SHS 2 (Year 2)');
  const suffix = input.codeSuffix || '3.2.1';
  const parts = suffix.split('.').filter(Boolean);
  const s1 = parts[0] || '3';
  const s2 = parts[1] || '2';
  const csCode = `${yearNum}.${s1}.${s2}.CS.1`;
  const loCode = `${yearNum}.${s1}.${s2}.LO.1`;
  const liCode1 = `${yearNum}.${s1}.${s2}.LI.1`;
  const liCode2 = `${yearNum}.${s1}.${s2}.LI.2`;
  const topic = input.topic?.trim() || input.subStrand || 'Trigonometric Ratios & Bearings';
  const strand = input.strand?.trim() || 'Geometry Around Us';
  const subStrand = input.subStrand?.trim() || topic;
  const weekEnding = formatReadableDate(input.weekEnding || nextFridayIso());
  const daysCount = Math.min(5, Math.max(1, Number(input.daysPerWeek || 5)));
  const durations = resolveShsDurations(input.lessonDurations, daysCount);
  const durationSummary = formatShsDurationSummary(durations);
  const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].slice(0, daysCount);

  const lessonsTemplates = [
    {
      focus: `Foundations & Core Principles of ${topic}`,
      li: [`${liCode1}: Define, model, and establish foundational relationships in ${topic}.`],
      starter: `Draw a practical Ghanaian real-world scenario linked to ${topic} on the board (e.g., school flagpole shadow or compound layout). Ask pairs to predict key relationships in 3 minutes and share aloud.`,
      acts: [
        {
          title: `Explicit Concept Introduction & Board Derivation`,
          teacherSteps: [
            `1. Write the key definitions and formulas of ${topic} clearly on the board and walk through 2 worked examples step by step.`,
            `2. Highlight common WAEC/WASSCE errors learners make when setting up ${topic} problems.`,
          ],
          learnerSteps: [
            `1. Follow the board derivation, annotate key steps in exercise books, and ask clarifying questions.`,
            `2. Identify the critical step that avoids the highlighted common mistake.`,
          ],
        },
        {
          title: `Guided Think-Pair-Share Practice`,
          teacherSteps: [
            `1. Assign 2 graded practice problems on ${topic} (one core, one contextual Ghanaian scenario).`,
            `2. Circulate among pairs, probing reasoning and supporting Approaching Proficiency learners with hint prompts.`,
          ],
          learnerSteps: [
            `1. Solve both problems individually for 4 minutes, then compare methods with a desk partner.`,
            `2. Present agreed working clearly on mini-boards or verbally when called upon.`,
          ],
        },
        {
          title: `Independent Checkpoint & Board Review`,
          teacherSteps: [
            `1. Present a quick 2-part diagnostic question testing accuracy and units on ${topic}.`,
            `2. Invite one boy and one girl to present distinct solution approaches on the board.`,
          ],
          learnerSteps: [
            `1. Complete the checkpoint independently without notes and mark work against the board model.`,
            `2. Note one personal target area to strengthen in Lesson 2.`,
          ],
        },
      ],
      dokAssessments: [
        {
          duringActivity: 'During Activity 1',
          indicatorCode: liCode1,
          dokLevel: 1,
          dokLabel: 'Recall & Reproduction',
          task: `State the core rule/relationship governing ${topic} and identify the given quantities in the board model.`,
        },
        {
          duringActivity: 'During Activity 2',
          indicatorCode: liCode1,
          dokLevel: 2,
          dokLabel: 'Skills & Concepts',
          task: `Apply the relationship to solve the 2 paired Ghanaian classroom problems to 2 decimal places.`,
        },
        {
          duringActivity: 'During Activity 3',
          indicatorCode: liCode1,
          dokLevel: 3,
          dokLabel: 'Strategic Thinking',
          task: `Spot and correct a deliberate error in a sample learner solution and justify the fix.`,
        },
      ],
      closure: `Summarise the 3 golden steps of ${topic} via quick thumbs-up/down confidence check and preview Tuesday's multi-step applications.`,
    },
    {
      focus: `Worked Applications & Multi-Step Reasoning in ${topic}`,
      li: [`${liCode1}: Apply ${topic} accurately to multi-step Ghanaian word problems.`],
      starter: `Rapid 3-question recall quiz from Monday's lesson plus 2-minute homework spot-check on the board.`,
      acts: [
        {
          title: `Translating Word Problems into Models`,
          teacherSteps: [
            `1. Model how to break a Ghanaian real-world scenario (e.g., Makola store pricing / school block measurement) into clear knowns and unknowns.`,
            `2. Solve the model live on the board, checking rounding and units at every line.`,
          ],
          learnerSteps: [
            `1. Underline key numerical data and conditions in the scenario before calculating.`,
            `2. Copy the structured working layout into notebooks.`,
          ],
        },
        {
          title: `Mixed-Ability Group Problem Stations`,
          teacherSteps: [
            `1. Organise groups of 4 with rotating roles (Reader, Modeller, Checker, Presenter) and assign tiered ${topic} tasks.`,
            `2. Listen in to check conceptual explanations rather than just final answers.`,
          ],
          learnerSteps: [
            `1. Collaborate to solve the group station card and verify every step together.`,
            `2. Prepare a concise 1-minute explanation for the class gallery check.`,
          ],
        },
        {
          title: `Tiered Independent Application`,
          teacherSteps: [
            `1. Set 3 tiered questions (AP: scaffolded; P: standard WASSCE; HP: reverse-engineering challenge).`,
            `2. Mark 6 exercise books live while circulating to spot immediate gaps.`,
          ],
          learnerSteps: [
            `1. Complete the matched tier independently and attempt the next stretch question if finished early.`,
            `2. Self-check units and rounding accuracy.`,
          ],
        },
      ],
      dokAssessments: [
        {
          duringActivity: 'During Activity 1',
          indicatorCode: liCode1,
          dokLevel: 2,
          dokLabel: 'Skills & Concepts',
          task: `Extract the given values from the Ghanaian word scenario and set up the correct starting equation/diagram.`,
        },
        {
          duringActivity: 'During Activity 2',
          indicatorCode: liCode1,
          dokLevel: 3,
          dokLabel: 'Strategic Thinking',
          task: `Justify why your group's chosen method is valid and compare it with another group's approach.`,
        },
        {
          duringActivity: 'During Activity 3',
          indicatorCode: liCode1,
          dokLevel: 3,
          dokLabel: 'Strategic Thinking',
          task: `Solve a two-stage application problem and interpret the final numerical result in plain English.`,
        },
      ],
      closure: `Exit ticket: each learner writes 1 key step they mastered and 1 question still unclear on a slip before dismissal.`,
    },
    {
      focus: `Deepening Connections & Investigation on ${topic}`,
      li: [`${liCode2}: Analyse complex patterns and evaluate solutions involving ${topic}.`],
      starter: `Present a provocative "True, False, or Sometimes?" statement about ${topic} and poll the class before revealing the proof.`,
      acts: [
        {
          title: `Guided Investigation / Pattern Discovery`,
          teacherSteps: [
            `1. Guide learners through a structured comparison of 2 contrasting cases in ${topic}.`,
            `2. Prompt learners to generalise the underlying rule in their own words.`,
          ],
          learnerSteps: [
            `1. Test both cases in pairs and record observed patterns in a neat table.`,
            `2. Draft a clear generalisation statement to share with the class.`,
          ],
        },
        {
          title: `Real-World Ghanaian Case Study`,
          teacherSteps: [
            `1. Present an authentic community/school design challenge applying ${topic}.`,
            `2. Coach groups on defending assumptions and checking reasonableness of answers.`,
          ],
          learnerSteps: [
            `1. Analyse the community scenario in teams and compute a practical, justified recommendation.`,
            `2. Record both calculations and plain-English justification.`,
          ],
        },
        {
          title: `Peer Critique & Error Analysis`,
          teacherSteps: [
            `1. Display two anonymous sample responses (one fluent, one containing a subtle conceptual slip).`,
            `2. Guide constructive peer feedback focused on clarity, logic, and completeness.`,
          ],
          learnerSteps: [
            `1. Evaluate both sample responses using the success checklist.`,
            `2. Rewrite the flawed step cleanly with a brief explanation.`,
          ],
        },
      ],
      dokAssessments: [
        {
          duringActivity: 'During Activity 1',
          indicatorCode: liCode2,
          dokLevel: 2,
          dokLabel: 'Skills & Concepts',
          task: `Complete the comparison table accurately and identify the pattern linking the two cases.`,
        },
        {
          duringActivity: 'During Activity 2',
          indicatorCode: liCode2,
          dokLevel: 4,
          dokLabel: 'Extended Thinking',
          task: `Design and defend a complete multi-step solution to the community scenario, stating any assumptions made.`,
        },
        {
          duringActivity: 'During Activity 3',
          indicatorCode: liCode2,
          dokLevel: 3,
          dokLabel: 'Strategic Thinking',
          task: `Diagnose the conceptual error in Sample B and write a corrected model solution.`,
        },
      ],
      closure: `Class agrees on 3 exam-ready habits for ${topic}; assign 2 short WASSCE-style practice items for Thursday.`,
    },
    {
      focus: `WASSCE Problem-Solving & Synthesis of ${topic}`,
      li: [`${liCode2}: Solve unfamiliar multi-step WASSCE-standard problems on ${topic}.`],
      starter: `Review the trickiest homework question in 5 minutes by having a volunteer explain their setup step by step.`,
      acts: [
        {
          title: `Unpacking Past WASSCE-Style Structured Questions`,
          teacherSteps: [
            `1. Project/write a 3-part WASSCE-style question on ${topic} showing exact mark distribution [3, 6, 6].`,
            `2. Demonstrate how examiners award Method (M) and Accuracy (A) marks.`,
          ],
          learnerSteps: [
            `1. Annotate command verbs ("state", "calculate", "hence deduce") and mark weights.`,
            `2. Track where Method marks are earned even on tricky sub-parts.`,
          ],
        },
        {
          title: `Timed Exam-Style Paired Drill`,
          teacherSteps: [
            `1. Run a focused timed drill on a fresh multi-step problem.`,
            `2. Support AP learners with formula cards while challenging HP learners to create a follow-up part (d).`,
          ],
          learnerSteps: [
            `1. Complete parts (a)–(c) cleanly within the time limit, showing full working.`,
            `2. Compare answers with a partner and verify units/significant figures.`,
          ],
        },
        {
          title: `Marking Scheme Walkthrough`,
          teacherSteps: [
            `1. Reveal the official mark-by-mark solution on the board and address the top 2 stumbling blocks.`,
            `2. Log learners needing Friday remediation support.`,
          ],
          learnerSteps: [
            `1. Mark own solution honestly using M/A criteria and correct any gaps in red/pencil.`,
            `2. Ask final clarification questions ahead of Friday's SBA check.`,
          ],
        },
      ],
      dokAssessments: [
        {
          duringActivity: 'During Activity 1',
          indicatorCode: liCode2,
          dokLevel: 2,
          dokLabel: 'Skills & Concepts',
          task: `Match each question part to the required method and formula before computing.`,
        },
        {
          duringActivity: 'During Activity 2',
          indicatorCode: liCode2,
          dokLevel: 3,
          dokLabel: 'Strategic Thinking',
          task: `Solve the full 3-part WASSCE-style problem showing logical working and exact rounding.`,
        },
        {
          duringActivity: 'During Activity 3',
          indicatorCode: liCode2,
          dokLevel: 4,
          dokLabel: 'Extended Thinking',
          task: `Self-assess working against M/A marking criteria and formulate one original extension question.`,
        },
      ],
      closure: `Quick 3-2-1 recap (3 concepts nailed, 2 formulas memorised, 1 area to revise tonight).`,
    },
    {
      focus: `Weekly SBA Mastery Check, Remediation & Transfer on ${topic}`,
      li: [`${liCode1} & ${liCode2}: Demonstrate independent mastery of ${topic}.`],
      starter: `5-minute energetic "Hot Seat" rapid vocabulary & formula check covering Monday through Thursday.`,
      acts: [
        {
          title: `Weekly Formative SBA Mini-Test`,
          teacherSteps: [
            `1. Administer a structured 5-objective + 1-structured-problem SBA check covering both indicators.`,
            `2. Maintain calm exam conditions and monitor pacing.`,
          ],
          learnerSteps: [
            `1. Complete the SBA mini-test independently, showing neat step-by-step working.`,
            `2. Review answers for units and completeness before handing in / swapping.`,
          ],
        },
        {
          title: `Immediate Feedback & Targeted Remediation`,
          teacherSteps: [
            `1. Conduct guided review of the trickiest SBA question on the board.`,
            `2. Pull a small remediation huddle for AP learners while HP/P learners tackle a real-world extension card.`,
          ],
          learnerSteps: [
            `1. Correct errors immediately and ask targeted questions in the remediation huddle or extension group.`,
            `2. Record weekly SBA score in personal progress tracker.`,
          ],
        },
        {
          title: `Transfer & Preview of Next Week`,
          teacherSteps: [
            `1. Connect this week's mastery of ${topic} to next week's NaCCA sub-strand.`,
            `2. Assign a light weekend reflection/prep prompt.`,
          ],
          learnerSteps: [
            `1. State one real-life Ghanaian career or field that uses ${topic}.`,
            `2. Note next week's preview task neatly.`,
          ],
        },
      ],
      dokAssessments: [
        {
          duringActivity: 'During Activity 1',
          indicatorCode: liCode1,
          dokLevel: 2,
          dokLabel: 'Skills & Concepts',
          task: `Complete the 5-item objective section independently (DoK 1–2).`,
        },
        {
          duringActivity: 'During Activity 1',
          indicatorCode: liCode2,
          dokLevel: 3,
          dokLabel: 'Strategic Thinking',
          task: `Solve the structured Ghanaian context problem showing full Method & Accuracy steps.`,
        },
        {
          duringActivity: 'During Activity 2',
          indicatorCode: liCode2,
          dokLevel: 4,
          dokLabel: 'Extended Thinking',
          task: `Apply ${topic} to the extension transfer scenario or explain the corrected solution to a peer.`,
        },
      ],
      closure: `Celebrate weekly effort, collect SBA scores for register, and remind learners of materials needed for Week next.`,
    },
  ];

  const days = dayNames.map((dayName, i) => {
    const tmpl = lessonsTemplates[i % lessonsTemplates.length];
    const mins = durations[i];
    const split = computeActivitySplit(mins);
    const activities = tmpl.acts.map((a, ai) => ({
      title: a.title,
      minutes: split.activities[ai],
      teacherSteps: a.teacherSteps,
      learnerSteps: a.learnerSteps,
    }));
    return {
      lessonNumber: i + 1,
      day: dayName,
      durationMinutes: mins,
      focus: tmpl.focus,
      learningIndicators: tmpl.li,
      phase1Starter: `Starter (${split.starter} minutes): ${tmpl.starter}`,
      activities,
      dokAssessments: tmpl.dokAssessments,
      lessonClosure: `Lesson Closure (${split.closure} minutes): ${tmpl.closure}`,
      reflectionPrompts: OFFICIAL_SHS_REFLECTION_PROMPTS,
      phase2Main: activities
        .map((a, ai) => `Activity ${ai + 1} (${a.minutes} mins) — ${a.title}:\n${a.teacherSteps.join('\n')}`)
        .join('\n\n'),
      learnerActivities: activities
        .map((a, ai) => `Activity ${ai + 1}: ${a.learnerSteps.join(' ')}`)
        .join('\n\n'),
      phase3Reflection: tmpl.closure,
      assessmentCue: 'DoK Levels 1–4 (Mapped to Activities 1–3)',
      remarks: '',
    };
  });

  const csText = input.customContentStandard?.trim() || `${csCode}: Demonstrate deep conceptual understanding and real-world problem solving in ${subStrand}.`;
  const loText = input.customLearningOutcome?.trim() || `${loCode}: Apply principles of ${topic} accurately to Ghanaian community, technical, and WASSCE contexts.`;
  const liList = input.customIndicator?.trim()
    ? [input.customIndicator.trim()]
    : [
        `${liCode1}: Explain and apply foundational rules and worked methods of ${topic}.`,
        `${liCode2}: Analyse multi-step real-life scenarios and evaluate solutions involving ${topic}.`,
      ];

  return {
    docType: 'lesson_plan',
    formatType: 'shs',
    generatedBy: 'instant_nacca_engine',
    createdAt: new Date().toISOString(),
    meta: {
      schoolName: input.schoolName || 'Ghana Senior High School',
      teacherName: input.teacherName || 'Subject Teacher',
      district: input.district || 'Ghana Education Directorate',
      term: input.term || 'Semester 1',
      weekNumber: input.weekNumber || 'Week 5',
      weekEnding,
      className: input.className || `SHS ${yearNum} (Year ${yearNum})`,
      form: `SHS ${yearNum}`,
      classSize: input.classSize || '45',
      subject: input.subject || 'Core Mathematics',
      lessonDurations: durations,
      duration: durationSummary,
      strand,
      subStrand,
      topic,
      contentStandard: csText,
      contentStandards: [csText],
      learningOutcomes: [loText],
      indicator: liList.join('\n'),
      learningIndicators: liList,
      performanceIndicator: `Learners accurately apply ${topic} across guided, collaborative, and independent DoK 1–4 tasks.`,
      coreCompetencies:
        input.competencies?.length > 0
          ? input.competencies
          : [
              'Critical Thinking and Problem Solving (CP)',
              'Communication and Collaboration (CC)',
              'Creativity and Innovation (CI)',
            ],
      essentialQuestions: input.customEssentialQuestion?.trim()
        ? [input.customEssentialQuestion.trim()]
        : [
            `How do principles of ${topic} help solve everyday measurement, design, or decision problems in Ghana?`,
            `How can we verify whether a computed solution in ${topic} is reasonable and accurate?`,
          ],
      pedagogicalStrategies:
        input.pedagogicalStrategies?.length > 0
          ? input.pedagogicalStrategies
          : [
              'Explicit Teaching & Worked Examples',
              'Think-Pair-Share',
              'Talk for Learning (TfL)',
              'Problem-Based Learning (PBL)',
              'Scaffolded Mixed-Ability Practice',
            ],
      tlrs:
        input.tlrs?.trim() ||
        `NaCCA New SHS ${input.subject} Curriculum (2024+), Whiteboard/Chalkboard, Scientific Calculators, Graph/Manila Charts, Worked Example Cards, Real-World Ghanaian Case Sheets.`,
      differentiation: {
        content: {
          hp: `Extend ${topic} to multi-step WASSCE synthesis, non-routine Ghanaian engineering/economic problems, and proof justification.`,
          p: `Cover standard NaCCA SHS indicators for ${topic} using clear worked board examples and real-world applications.`,
          ap: `Break ${topic} into visual step-by-step chunked examples with vocabulary/formula glossaries and concrete numerical anchors.${input.differentiationFocus ? ` (${input.differentiationFocus})` : ''}`,
        },
        process: {
          hp: `Encourage independent exploration, peer-tutoring leadership, and comparing two alternative solution paths.`,
          p: `Use Think-Pair-Share, mixed-ability 4-person stations, and structured discussion prompts.`,
          ap: `Provide worked-step scaffold cards, front-row teacher check-ins, and supportive pair buddies before solo work.`,
        },
        product: {
          hp: `Full multi-part problem solution plus original word problem creation with a self-written marking guide.`,
          p: `Completed structured exercise set showing clear Method (M) and Accuracy (A) steps.`,
          ap: `Guided worksheet with partially completed templates, labelled diagrams, or oral explanation of steps.`,
        },
      },
      keywords: input.customKeywords?.trim()
        ? input.customKeywords.split(',').map((k) => k.trim()).filter(Boolean)
        : [topic, strand, 'Formula', 'Application', 'Estimation', 'Verification'],
      gesiNotes:
        input.differentiationFocus?.trim() ||
        'Rotate leadership roles equally among girls and boys, provide high-contrast board writing and front-row access for visual/hearing needs, and celebrate diverse Ghanaian cultural contexts.',
      reference: `NaCCA / GES New SHS ${input.subject} Curriculum (2024+), Year ${yearNum}.`,
    },
    days,
  };
}

function buildLocalKgLessonPlan(input) {
  const prefix = buildClassCodePrefix(input.className || 'KG 1');
  const suffix = input.codeSuffix || '1.1.1';
  const topic = input.topic?.trim() || input.subStrand || 'My Family & People at Home';
  const theme = input.kgTheme?.trim() || input.strand || 'All About Me';
  const subTheme = input.kgSubTheme?.trim() || topic;
  const weekEnding = formatReadableDate(input.weekEnding || nextFridayIso());
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].slice(
    0,
    Number(input.daysPerWeek || 5)
  );

  return {
    docType: 'lesson_plan',
    formatType: 'kg',
    generatedBy: 'instant_nacca_engine',
    createdAt: new Date().toISOString(),
    meta: {
      schoolName: input.schoolName || 'Ghana Basic & KG School',
      teacherName: input.teacherName || 'KG Facilitator',
      district: input.district || 'Accra Metro Education Directorate',
      term: input.term || 'Term 1',
      weekNumber: input.weekNumber || 'Week 3',
      weekEnding,
      className: input.className || 'KG 1',
      classSize: input.classSize || '34',
      subject: input.subject || 'Our World & Our People (OWOP)',
      duration: input.duration || '60 mins / session',
      theme,
      subTheme,
      strand: theme,
      subStrand: subTheme,
      topic,
      contentStandard: `${prefix}.${suffix}: Demonstrate joyful awareness and practical understanding of ${subTheme} through songs, play, and conversation.`,
      indicator: `${prefix}.${suffix}.1: Identify, talk about, count, and role-play everyday scenes linked to ${topic}.`,
      performanceIndicator: `Children happily sing theme rhymes, participate in 4 Learning Centres, and share 1 idea about ${topic} during Show-and-Tell.`,
      fourRsFocus:
        input.fourRsFocus?.trim() ||
        `Reading: Picture-word flashcards on ${topic} | Writing: Sand-tray & jumbo-crayon tracing | Arithmetic: Counting objects 1–10 with bottle tops | Creativity: Clay modelling & colouring.`,
      learningCentres: {
        dramaticPlay: `Home & Market Corner: Dress-up cloth, toy bowls, and role-play props exploring ${topic}.`,
        literacyCorner: `Book & Picture Corner: Large colourful picture cards, letter tiles, and storybooks on ${topic}.`,
        mathCorner: `Manipulatives Corner: Clean bottle tops, counting sticks, and sorting trays for grouping 1–10.`,
        creativeArtsCorner: `Art & Clay Corner: Safe local clay/playdough, crayons, paper cutouts, and nature leaves.`,
      },
      coreCompetencies: [
        'Communication and Collaboration (CC)',
        'Creativity and Innovation (CI)',
        'Personal Development and Leadership (PL)',
      ],
      tlrs:
        input.tlrs?.trim() ||
        `Picture flashcards, clean plastic bottle tops, sand tray, jumbo crayons, local clay, story big-book, and everyday safe realia.`,
      reference: `NaCCA / GES Kindergarten Curriculum (${input.className || 'KG 1'}).`,
    },
    days: days.map((dayName, idx) => ({
      day: dayName,
      focus: [
        `Circle Discovery & Picture Talk on ${topic}`,
        `Counting, Sorting & Hands-On Centres on ${topic}`,
        `Role-Play & Rhymes Exploring ${topic}`,
        `Creative Art, Clay & Story Building on ${topic}`,
        `Show-and-Tell Celebration & Weekly Play Review`,
      ][idx % 5],
      phase1Starter: `Circle Time (15 mins): Sing a joyful Ghanaian greeting song, update the Weather & Day chart, and hold up 3 bright picture cards introducing ${topic} while children clap and repeat key words.`,
      phase2Main: `Indoor Guided Play & Learning Centres Rotation (25 mins): Short 5-minute interactive demonstration using real objects, then children rotate in small groups of 5–6 across the Dramatic Play, Literacy, Math, and Creative Arts Corners. Facilitator sits with shy or younger learners to model gentle turns and simple sentences.`,
      outdoorPlay: `Outdoor / Gross Motor Play (10 mins): Play a safe outdoor circle movement game (counting hops / passing a beanbag while naming items from ${topic}) in the school compound.`,
      phase3Reflection: `Storytime & Show-and-Tell Plenary (10 mins): Children gather back on the mat, show one drawing or clay item they made, answer 2 playful oral questions, and sing the tidy-up & goodbye rhyme.`,
      remarks: '',
    })),
  };
}

function buildLocalShsFocalLessonPlan(input) {
  const yearNum = extractShsYearNum(input.className || 'SHS 2 (Year 2)');
  const suffix = input.codeSuffix || '1.1.1';
  const parts = suffix.split('.').filter(Boolean);
  const s1 = parts[0] || '1';
  const s2 = parts[1] || '1';
  const csCode1 = `${yearNum}.${s1}.${s2}.CS.1`;
  const csCode2 = `${yearNum}.${s1}.${s2}.CS.2`;
  const loCode1 = `${yearNum}.${s1}.${s2}.LO.1`;
  const loCode2 = `${yearNum}.${s1}.${s2}.LO.2`;
  const liCode1 = `${yearNum}.${s1}.${s2}.LI.1`;
  const liCode2 = `${yearNum}.${s1}.${s2}.LI.2`;
  const topic = input.topic?.trim() || input.subStrand || 'Indices & Laws of Logarithms';
  const strand = input.strand?.trim() || 'Numbers for Everyday Life';
  const subStrand = input.subStrand?.trim() || topic;
  const weekEnding = formatReadableDate(input.weekEnding || nextFridayIso());
  const focalCount = Math.min(3, Math.max(2, Number(input.focalAreasCount || 2)));
  const durationMins = Math.min(180, Math.max(60, Number(input.focalDuration || 120)));

  const focalLessons = Array.from({ length: focalCount }, (_, idx) => {
    const num = idx + 1;
    const focalTitle =
      idx === 0
        ? `FOCAL AREA 1: Core Concepts, Rules & Derivations of ${topic}`
        : idx === 1
          ? `FOCAL AREA 2: Real-Life Ghanaian Applications & Problem Solving in ${topic}`
          : `FOCAL AREA 3: Synthesis, WASSCE Applications & Portfolio Presentation on ${topic}`;

    return {
      lessonNumber: num,
      focalAreaTitle: focalTitle,
      durationMinutes: durationMins,
      starter: {
        minutes: 10,
        content: `1. Write 4 quick diagnostic recall items on ${topic} on the board (DoK 1). Learners work in pairs for 3 minutes and write answers in notebooks.\n2. Ask probing questions linking prior knowledge from Year ${Math.max(1, yearNum - 1)} to today's focus.\n3. Mixed-ability support: guide struggling learners with step-by-step recall hints while fast finishers tackle a reverse-reasoning prompt.`,
      },
      introduction: {
        minutes: 20,
        content: `1. State the focal area clearly and share a practical Ghanaian scenario (e.g. a trader at Kejetia/Makola market saving GH₵ 2,000 in a Susu/cooperative account or measuring a school compound).\n2. Introduce key vocabulary and notation on the board, checking that every learner understands the symbols.\n3. Talk for Learning: invite pairs to explain in their own words how today's concept solves the Ghanaian scenario.`,
      },
      mainLesson: {
        minutes: Math.max(40, durationMins - 50),
        steps: [
          {
            stepNumber: 1,
            title: `Guided Concept Modelling & Worked Example 1`,
            minutes: 20,
            content: `Organise learners into mixed-ability groups of 5 (gender-balanced with rotating leader). Teacher models Worked Example 1 on ${topic} line by line on the board, verifying every intermediate calculation and highlighting units.`,
          },
          {
            stepNumber: 2,
            title: `Discovery & Worked Example 2 (Ghanaian Context)`,
            minutes: 25,
            content: `Guide pairs to derive the core relationship in ${topic}, then walk through Worked Example 2 applying it to a realistic Ghanaian community/financial/scientific problem. Learners check calculations with scientific calculators.`,
          },
          {
            stepNumber: 3,
            title: `Collaborative Group Station & Individual Drill`,
            minutes: Math.max(15, durationMins - 95),
            content: `Groups solve 3 graded problems (Core, Applied, Extension) and share 1 worked solution on the board. Learners then complete a 4-item individual drill with peer checking while teacher circulates to assist struggling learners.`,
          },
        ],
      },
      closure: {
        minutes: 20,
        content: `1. Learner Summary (5 mins): Three learners from different groups summarise the main rules and one common misconception to avoid.\n2. Written Exit Question (8 mins): Learners solve 1 short application item on a slip; teacher sorts slips into 'Mastered', 'Nearly There', and 'Needs Support'.\n3. Homework & Preview (7 mins): Assign 2 targeted practice questions and ask learners to observe one real-life example of ${topic} in their community.`,
      },
      keyAssessment: {
        formative: {
          mode: 'Class exercise with oral questioning and structured marking',
          tasks: [
            `1. State the core rule or definition governing ${topic}. (DoK 1) [2 marks]`,
            `2. Apply the rule to solve a standard numerical/conceptual task on ${topic}. (DoK 2) [4 marks]`,
            `3. Solve a two-step Ghanaian real-life problem involving ${topic}. (DoK 2) [4 marks]`,
            `4. Identify and correct a deliberate misconception in a sample learner solution and justify your reasoning. (DoK 3) [5 marks]`,
          ],
          markScheme: [
            `1. Award 2 marks for accurate statement using correct ${input.subject} terminology/notation.`,
            `2. Award 2 marks for correct method setup (M2) + 2 marks for accurate final value/answer (A2).`,
            `3. Award 2 marks for translating the Ghanaian scenario accurately + 2 marks for correct final result with units.`,
            `4. Award 2 marks for spotting the exact error + 3 marks for clear corrected working and justification. Total: 15 marks.`,
          ],
          totalMarks: 15,
        },
        stp: {
          mode: 'Group Mini-Project / Portfolio (Student Transcript Portal — STP)',
          task: `In mixed-ability groups of 4–5, produce a one-page poster and 4-minute presentation titled "${topic} in Our Ghanaian Community". Include: (1) Clear definitions & core rules with worked examples, (2) One authentic local community/economic/scientific scenario solved step by step, (3) Verification check & signed contribution from every group member.`,
          rubric: [
            {
              level: 'Level 4 (Exceeds / Highly Proficient — 13–16 marks)',
              criteria:
                'All concepts and rules are accurate and clearly explained; realistic Ghanaian problem solved flawlessly with full working and verification; confident presentation with full participation by every group member.',
            },
            {
              level: 'Level 3 (Meets / Proficient — 9–12 marks)',
              criteria:
                'Core rules are accurate with minor slips; real-life problem solved correctly with most steps shown; all group members participate clearly.',
            },
            {
              level: 'Level 2 (Approaching Proficiency — 5–8 marks)',
              criteria:
                'Concepts partially accurate; real-life problem attempted with gaps in applying rules or missing steps; uneven group participation.',
            },
            {
              level: 'Level 1 (Beginning — 1–4 marks)',
              criteria:
                'Major conceptual errors or incomplete working; real-life problem not solved; minimal evidence of group collaboration.',
            },
          ],
        },
      },
      reflectionPrompts: [
        `1. Which learners applied the core rules of ${topic} confidently, and who needs targeted follow-up?`,
        `2. Did the Ghanaian context hook and guided discovery activity hold learner engagement throughout?`,
        `3. Were quiet learners, girls, and struggling learners actively involved in mixed-ability group roles?`,
        `4. Which exit-ticket misconceptions appeared most frequently, and how will I address them next lesson?`,
      ],
      remarks: '',
    };
  });

  return {
    docType: 'lesson_plan',
    formatType: 'shs_focal',
    generatedBy: 'instant_nacca_engine',
    createdAt: new Date().toISOString(),
    meta: {
      schoolName: input.schoolName || 'Ghana Senior High School',
      teacherName: input.teacherName || 'Subject Teacher',
      district: input.district || 'Ghana Education Directorate',
      term: input.term || 'Semester 1',
      weekNumber: input.weekNumber || 'Week 3',
      weekEnding,
      className: input.className || `SHS ${yearNum} (Year ${yearNum})`,
      form: `Form ${yearNum} (SHS ${yearNum})`,
      classSize: input.classSize || '40',
      subject: input.subject || 'Core Mathematics',
      duration: `${durationMins} minutes × ${focalCount} Focal Areas`,
      strand,
      subStrand,
      topic,
      contentStandard: `${csCode1}: Demonstrate knowledge and understanding of ${subStrand} and establish its core properties.`,
      contentStandards: [
        input.customContentStandard?.trim() ||
          `${csCode1}: Demonstrate knowledge and understanding of ${subStrand} and establish its core properties.`,
        `${csCode2}: Apply principles of ${topic} to model and solve real-life Ghanaian problems.`,
      ],
      learningOutcomes: [
        input.customLearningOutcome?.trim() ||
          `${loCode1}: Evaluate relationships within ${topic} and apply them to solve structured problems.`,
        `${loCode2}: Use ${topic} to investigate authentic economic, scientific, and community problems.`,
      ],
      indicator: `${liCode1}: Explain concepts of ${topic} with worked examples and real-life applications.`,
      learningIndicators: input.customIndicator?.trim()
        ? [input.customIndicator.trim()]
        : [
            `${liCode1}: Explain core concepts and rules of ${topic} with worked board examples.`,
            `${liCode2}: Apply ${topic} accurately to solve real-world Ghanaian problems.`,
          ],
      essentialQuestions: input.customEssentialQuestion?.trim()
        ? [input.customEssentialQuestion.trim()]
        : [
            `How do the core principles of ${topic} simplify complex real-world problems in Ghana?`,
            `How can we check that our solution in ${topic} is logical and avoids common traps?`,
          ],
      pedagogicalStrategies:
        input.pedagogicalStrategies?.length > 0
          ? input.pedagogicalStrategies
          : [
              '1. Think-Pair-Share: pairs test concrete examples before sharing discoveries with the class.',
              '2. Talk for Learning in mixed-ability groups: groups of 5 discuss, compare methods, and defend steps aloud.',
              '3. Explicit Board Demonstration: teacher models step-by-step derivations and highlights exam traps.',
              '4. Collaborative Problem Solving: teams tackle real Ghanaian financial, agricultural, or scientific cases.',
            ],
      tlrs:
        input.tlrs?.trim() ||
        `Chalkboard/whiteboard & markers, Scientific calculators (shared 1 per 3 learners), NaCCA SHS ${input.subject} Teacher Manual & Learner Material (Year ${yearNum}), Prepared rule charts & Ghanaian scenario cards.`,
      recapPriorKnowledge: `Learners recall foundational concepts from Year ${Math.max(1, yearNum - 1)} connected to ${subStrand}. Quick diagnostic check: (1) State two prior rules linked to ${topic}; (2) Solve one warm-up recall exercise on the board before introducing new notation.`,
      nationalValues: [
        '1. Truth and Integrity: learners show every step of their working honestly and verify calculations rather than copying.',
        '2. Diversity and Equity: gender-balanced mixed-ability groups ensure every learner’s contribution is respected.',
        '3. Self-Confidence: learners present and defend group solutions respectfully before peers.',
      ],
      expectedMisconceptions: [
        `1. Over-generalising rules in ${topic} without checking required conditions or domains.`,
        `2. Mixing up notation order, units, or intermediate signs during multi-step working.`,
        `3. Skipping verification of whether a computed final value makes practical sense in the Ghanaian context.`,
      ],
      differentiationExpanded: {
        highAchieving: [
          `1. Derive or prove core rules of ${topic} from first principles.`,
          `2. Solve unfamiliar multi-step WASSCE extension problems and create original community scenarios.`,
          `3. Serve as rotating peer checkers guiding group explanations.`,
        ],
        average: [
          `1. Complete structured worked tables and guided practice tasks on ${topic}.`,
          `2. Solve real-life problems using formula cards, then explain each step to a partner.`,
        ],
        struggling: [
          `1. Use a matching card activity with small, friendly numbers before tackling complex cases.`,
          `2. Keep a step-by-step formula reference chart next to worked examples and check one rule at a time.`,
        ],
        diverseLanguage: [
          `1. Allow learners to brainstorm ideas in their home language before writing standard English steps.`,
          `2. Pre-teach key vocabulary on the board with labelled visuals and pair with supportive desk buddies.`,
        ],
        specialNeeds: [
          `1. Seat learners with visual/hearing needs near the board using large, high-contrast writing.`,
          `2. Read every board step aloud clearly and provide tactile/oral check-ins or partner calculator support.${input.differentiationFocus ? ` (${input.differentiationFocus})` : ''}`,
        ],
      },
      keywords: [topic, strand, 'Derivation', 'Application', 'Verification', 'STP Portfolio'],
      reference: `NaCCA / T-TEL SHS ${input.subject} Teacher Manual & Learner Material (Year ${yearNum}).`,
    },
    focalLessons,
    days: focalLessons.map((fl) => ({
      lessonNumber: fl.lessonNumber,
      day: `Focal Area ${fl.lessonNumber}`,
      focus: fl.focalAreaTitle,
      phase1Starter: fl.starter.content,
      phase2Main: fl.introduction.content,
      phase3Reflection: fl.closure.content,
      remarks: '',
    })),
  };
}

function buildLocalLessonPlan(input) {
  const levelKey = String(input.levelKey || 'jhs').toLowerCase();
  if (levelKey === 'shs') {
    if (input.shsTemplate === 'focal_area') return buildLocalShsFocalLessonPlan(input);
    return buildLocalShsLessonPlan(input);
  }
  if (levelKey === 'kg') return buildLocalKgLessonPlan(input);

  const isJhs = levelKey === 'jhs';
  const prefix = buildClassCodePrefix(input.className);
  const codeSuffix = input.codeSuffix || '1.1.1';
  const contentStandardCode = `${prefix}.${codeSuffix}`;
  const indicatorCode = `${prefix}.${codeSuffix}.1`;
  const topic = input.topic?.trim() || input.subStrand || 'Core Concept Mastery';
  const strand = input.strand?.trim() || 'Core Curriculum Strand';
  const subStrand = input.subStrand?.trim() || topic;
  const weekEnding = formatReadableDate(input.weekEnding || nextFridayIso());
  const duration = input.duration || '60 mins';

  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].slice(
    0,
    Number(input.daysPerWeek || 5)
  );

  const dayFocuses = [
    {
      focus: `Introduction & Concept Foundation of ${topic}`,
      starter: isJhs
        ? `Engage learners with a 5-minute real-world Ghanaian diagnostic question linking everyday experiences to ${topic}. Review Relevant Previous Knowledge (RPK) via rapid oral prompts.`
        : `Lead a lively 5-minute song/flashcard warm-up and show concrete objects connecting everyday Ghanaian home/school life to ${topic}.`,
      main: `1. Teaching & Worked Examples: Teacher introduces key definitions and core principles of ${topic} using visual charts and board examples.\n2. Guided Learner Activity: In mixed-ability groups of 4–5, learners examine guided examples and identify core features.\n3. Differentiation & GESI: Pair struggling learners with peer buddies and provide visual word-banks; challenge fast learners with an extension application problem.\n4. Formative Assessment: Learners complete 3 short guided class exercises${isJhs ? ' (DoK 1–2)' : ''} in their exercise books while teacher circulates.`,
      reflection: `Lead a 5-minute plenary ("Tell your partner 2 new things you learned about ${topic} today"). Address misconceptions and assign a brief practice question.`,
      dok: isJhs ? `DoK Level 1–2 (Recall & Basic Concept Understanding)` : `Oral & Board Check`,
    },
    {
      focus: `Guided Practice & Worked Examples on ${topic}`,
      starter: `Quick recap quiz (3 rapid-fire questions from Day 1) plus brief review of homework answers on the chalkboard/whiteboard.`,
      main: `1. Teaching & Worked Examples: Teacher demonstrates step-by-step problem solving / practical application of ${topic} using locally available Teaching & Learning Resources.\n2. Guided Learner Activity: Learners work in pairs (Think-Pair-Share) to complete structured practice scenarios.\n3. Differentiation & GESI: Offer scaffolded step-by-step prompt cards for learners needing extra support; ensure balanced participation across boys, girls, and learners with special needs.\n4. Formative Assessment: Spot-check 5 learners’ solutions on the board${isJhs ? ' (DoK 2)' : ''} and award immediate constructive feedback.`,
      reflection: `Exit-ticket check: Each learner answers 1 quick application question before closing. Record pacing and learner readiness in Remarks.`,
      dok: isJhs ? `DoK Level 2 (Skills & Concepts Application)` : `Guided Exercise Check`,
    },
    {
      focus: `Hands-On Investigation / Practical Application of ${topic}`,
      starter: `Show a real-world Ghanaian scenario, short riddle, or specimen linked to ${topic} and ask learners to predict the outcome.`,
      main: `1. Teaching & Worked Examples: Facilitate a hands-on activity, role-play, or mini-investigation where learners apply ${topic} to a practical school or community problem.\n2. Guided Learner Activity: Groups prepare a brief 2-minute chart or oral presentation summarizing their findings.\n3. Differentiation & GESI: Assign rotating group roles (Leader, Recorder, Timekeeper, Presenter) so quiet and female learners take leadership turns.\n4. Formative Assessment: Grade group accuracy and reasoning${isJhs ? ' (DoK 3)' : ''} using a simple 4-point observation checklist.`,
      reflection: `Peer-feedback plenary: Class highlights strong points from each group presentation and links discoveries back to the Performance Indicator.`,
      dok: isJhs ? `DoK Level 3 (Strategic Thinking & Reasoning)` : `Group Observation Check`,
    },
    {
      focus: `Problem Solving, Real-Life Connections & Deepening ${topic}`,
      starter: `Present a common mistake / misconception about ${topic} on the board and challenge learners to spot and fix the error.`,
      main: `1. Teaching & Worked Examples: Teacher unpacks multi-step applications of ${topic} tailored to ${isJhs ? 'BECE' : 'Primary SBC'} expectations.\n2. Guided Learner Activity: Learners tackle an independent worksheet with tiered questions (Section A: Core, Section B: Challenge).\n3. Differentiation & GESI: Provide extended time or simplified wording for learners with reading difficulties; fast finishers attempt a creative synthesis question.\n4. Formative Assessment: Collect exercise books for detailed marking and individual written feedback${isJhs ? ' (DoK 2–3)' : ''}.`,
      reflection: `Conduct a class debrief on the trickiest question from the exercise and clarify any remaining gaps ahead of Friday’s weekly quiz.`,
      dok: isJhs ? `DoK Level 3 (Complex Analysis & BECE Readiness)` : `Written Class Exercise`,
    },
    {
      focus: `Weekly Mastery Check, SBA Quiz & Remediation on ${topic}`,
      starter: `5-minute energetic "Hot Seat" vocabulary & concept revision covering all key terms taught from Monday to Thursday.`,
      main: `1. Teaching & Worked Examples: Administer a structured 20-minute School-Based Assessment (SBA) mini-quiz (5 objectives + 2 structured questions) covering ${topic}.\n2. Guided Learner Activity: Conduct guided peer/teacher marking and immediate remediation for any indicator scored below 70%.\n3. Differentiation & GESI: Conduct a focused 10-minute remediation circle for learners who struggled while high achievers complete a real-world extension task.\n4. Formative Assessment: Record weekly SBA marks neatly in the teacher’s assessment register.`,
      reflection: `Celebrate weekly progress, preview next week’s sub-strand, and log overall weekly reflections & vetting notes.`,
      dok: isJhs ? `DoK Level 2–4 (Summative Mastery & Transfer)` : `Weekly SBA Mastery Check`,
    },
  ];

  return {
    docType: 'lesson_plan',
    formatType: isJhs ? 'jhs' : 'primary',
    generatedBy: 'instant_nacca_engine',
    createdAt: new Date().toISOString(),
    meta: {
      schoolName: input.schoolName || 'Ghana Basic / JHS School',
      teacherName: input.teacherName || 'Class Teacher',
      district: input.district || 'Accra Metro Education Directorate',
      term: input.term || 'Term 1',
      weekNumber: input.weekNumber || 'Week 3',
      weekEnding,
      className: input.className || (isJhs ? 'Basic 7 (JHS 1)' : 'Basic 4'),
      classSize: input.classSize || '42',
      subject: input.subject || 'Integrated Science',
      duration,
      strand,
      subStrand,
      topic,
      contentStandard:
        input.customContentStandard?.trim() ||
        `${contentStandardCode}: Demonstrate deep conceptual understanding and practical application of ${subStrand} in everyday Ghanaian contexts.`,
      indicator:
        input.customIndicator?.trim() ||
        `${indicatorCode}: Explain, model, and solve real-world tasks related to ${topic}.`,
      performanceIndicator: `By the end of the week, learners can clearly explain key concepts of ${topic}, collaborate on guided practical tasks, and accurately answer assessment questions.`,
      coreCompetencies:
        input.competencies?.length > 0
          ? input.competencies
          : [
              'Critical Thinking and Problem Solving (CP)',
              'Communication and Collaboration (CC)',
              'Creativity and Innovation (CI)',
              'Cultural Identity and Global Citizenship (CG)',
            ],
      tlrs:
        input.tlrs?.trim() ||
        `NaCCA ${input.subject} Curriculum, Manila cards, marker pens, flashcards, chalkboard/whiteboard, and locally sourced visual objects.`,
      reference: `NaCCA / GES ${input.subject} Curriculum for ${input.className}, Strand: ${strand}.`,
      gesiNotes:
        input.differentiationFocus?.trim() ||
        'Ensure gender-balanced group leadership, front-row seating and large-print visuals for learners with visual/hearing needs, and tiered tasks supporting both struggling and gifted learners.',
    },
    days: days.map((dayName, i) => ({
      day: dayName,
      focus: dayFocuses[i].focus,
      phase1Starter: dayFocuses[i].starter,
      phase2Main: dayFocuses[i].main,
      phase3Reflection: dayFocuses[i].reflection,
      assessmentCue: dayFocuses[i].dok,
      remarks: '',
    })),
  };
}

function buildLocalScheme(input) {
  const prefix = buildClassCodePrefix(input.className);
  const subject = input.subject || 'Mathematics';
  const totalWeeks = Number(input.weeksCount || 12);
  const presets = input.strandList?.length
    ? input.strandList
    : [
        { strand: 'Core Foundations', subStrand: `Introduction to ${subject} Concepts`, codeSuffix: '1.1.1' },
        { strand: 'Core Foundations', subStrand: `Applied Skills & Practice`, codeSuffix: '1.2.1' },
        { strand: 'Systems & Analysis', subStrand: `Real-Life Ghanaian Applications`, codeSuffix: '2.1.1' },
        { strand: 'Problem Solving', subStrand: `Projects, SBA & Mastery Review`, codeSuffix: '3.1.1' },
      ];

  const startDate = input.termStartDate ? new Date(`${input.termStartDate}T00:00:00`) : new Date();
  const weeks = [];

  for (let w = 1; w <= totalWeeks; w++) {
    const dt = new Date(startDate.getTime());
    dt.setDate(dt.getDate() + (w - 1) * 7);
    const weekEnding = dt.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    if (w === totalWeeks) {
      weeks.push({
        week: `Week ${w}`,
        weekEnding,
        strand: 'END OF TERM EXAMINATION',
        subStrand: 'Summative Assessment, Marking & Vacation',
        contentStandard: `${prefix}.EXAM`,
        indicator: 'Complete end-of-term written and practical assessments',
        resources: 'Printed Exam Papers, Answer Booklets, Marking Scheme',
      });
    } else if (w === totalWeeks - 1) {
      weeks.push({
        week: `Week ${w}`,
        weekEnding,
        strand: 'REVISION & REMEDIATION',
        subStrand: `Comprehensive Term Review & Past Questions (${subject})`,
        contentStandard: `${prefix}.REV`,
        indicator: 'Review key indicators, address learning gaps and practice exam skills',
        resources: 'Past BECE/WASSCE Questions, Revision Worksheets',
      });
    } else {
      const p = presets[(w - 1) % presets.length];
      weeks.push({
        week: `Week ${w}`,
        weekEnding,
        strand: p.strand,
        subStrand: p.subStrand,
        contentStandard: `${prefix}.${p.codeSuffix}`,
        indicator: `${prefix}.${p.codeSuffix}.${((w - 1) % 2) + 1}`,
        resources: `NaCCA ${subject} Curriculum, Charts, Textbooks, Locally Sourced TLRs`,
      });
    }
  }

  return {
    docType: 'scheme',
    generatedBy: 'instant_nacca_engine',
    createdAt: new Date().toISOString(),
    meta: {
      schoolName: input.schoolName || 'Ghana Basic / Senior High School',
      teacherName: input.teacherName || 'Class Teacher',
      district: input.district || 'Accra Metro Education Directorate',
      term: input.term || 'Term 1',
      academicYear: input.academicYear || '2026 / 2027',
      className: input.className || 'Basic 7 (JHS 1)',
      subject,
    },
    weeks,
  };
}

function buildLocalExam(input) {
  const subject = input.subject || 'Integrated Science';
  const topics = (input.topics || 'Core Term Topics')
    .split(/(?:[\n;]+|,(?![^(]*\)))/)
    .map((t) => t.trim())
    .filter(Boolean);
  const safeTopics = topics.length ? topics : [`${subject} Core Concepts`];
  const mcqCount = Math.min(30, Math.max(5, Number(input.mcqCount || 10)));
  const theoryCount = Math.min(6, Math.max(2, Number(input.theoryCount || 4)));
  const dokKey = input.dokProfile || 'balanced';
  const dokInfo = DOK_PROFILES.find((p) => p.key === dokKey) || DOK_PROFILES[0];
  const includeTos = input.includeTos !== false;

  const dokPattern =
    dokKey === 'foundational'
      ? [1, 1, 2, 2, 1, 2, 2, 3, 1, 2]
      : dokKey === 'challenge'
        ? [1, 2, 2, 3, 3, 3, 4, 4, 2, 3]
        : [1, 1, 2, 2, 2, 3, 3, 3, 4, 2];

  const questionStems = [
    (t) => `Which statement accurately describes a foundational concept of ${t}?`,
    (t) => `In a practical Ghanaian community setting, how is ${t} best applied?`,
    (t) => `Which key factor most directly affects outcomes when investigating ${t}?`,
    (t) => `A Basic/SHS learner analyses ${t} during class work. Which conclusion is best supported by evidence?`,
    (t) => `Which practice should be avoided when managing challenges related to ${t}?`,
  ];

  const objectives = Array.from({ length: mcqCount }, (_, idx) => {
    const t = safeTopics[idx % safeTopics.length];
    const stemFn = questionStems[idx % questionStems.length];
    const correctIdx = idx % 4;
    const letters = ['A', 'B', 'C', 'D'];
    const dokLevel = dokPattern[idx % dokPattern.length];
    return {
      number: idx + 1,
      topic: t,
      dokLevel,
      question: stemFn(t),
      options: [0, 1, 2, 3].map((oi) => {
        const shifted = (oi - correctIdx + 4) % 4;
        const pool = [
          `Verified principle and practical Ghanaian application of ${t}`,
          `Unrelated concept outside the scope of ${t}`,
          `Incomplete method lacking supporting evidence`,
          `Common misconception contradicting ${t}`,
        ];
        return pool[shifted];
      }),
      answer: letters[correctIdx],
      explanation: `Option ${letters[correctIdx]} accurately satisfies the NaCCA indicator for ${t} (DoK ${dokLevel}).`,
    };
  });

  const theory = Array.from({ length: theoryCount }, (_, idx) => {
    const t = safeTopics[idx % safeTopics.length];
    const partDoks =
      dokKey === 'foundational' ? [1, 2, 2] : dokKey === 'challenge' ? [2, 3, 4] : [1, 2, 3];
    return {
      number: idx + 1,
      topic: t,
      dokLevel: partDoks[2],
      partDokLevels: partDoks,
      marks: 15,
      prompt: `Answer ALL parts of Question ${idx + 1} based on ${t}:`,
      parts: [
        `(a) Clearly explain the core concept of ${t}. [4 marks]`,
        `(b) Describe three (3) practical applications or examples of ${t} in everyday Ghanaian life. [6 marks]`,
        `(c) Analyse one real-world challenge linked to ${t} in Ghana and propose a justified, practical solution. [5 marks]`,
      ],
      markingGuide: [
        `(a) [DoK ${partDoks[0]}] Award 4 marks for a clear, accurate explanation using proper ${subject} terminology.`,
        `(b) [DoK ${partDoks[1]}] Award 2 marks each for any three valid Ghanaian real-life applications (2 × 3 = 6 marks).`,
        `(c) [DoK ${partDoks[2]}] Award 2 marks for clearly analysing a valid challenge + 3 marks for a justified, practical solution.`,
      ],
    };
  });

  const totalMarks = mcqCount + theoryCount * 15;
  const tableOfSpecification = includeTos
    ? computeTableOfSpecification(objectives, theory, safeTopics.join('; '))
    : null;

  return {
    docType: 'exam',
    generatedBy: 'instant_nacca_engine',
    createdAt: new Date().toISOString(),
    meta: {
      schoolName: input.schoolName || 'Ghana Basic / Senior High School',
      teacherName: input.teacherName || 'Subject Teacher',
      term: input.term || 'End of Term 1 Examination',
      academicYear: input.academicYear || '2026 / 2027',
      className: input.className || 'Basic 7 (JHS 1)',
      subject,
      duration: input.duration || '1 Hour 45 Minutes',
      totalMarks,
      topicsCovered: safeTopics.join(', '),
      dokProfile: dokInfo.key,
      dokProfileLabel: dokInfo.label,
      includeTos,
      customInstructions: input.customInstructions?.trim() || '',
    },
    objectives,
    theory,
    tableOfSpecification,
  };
}

/**
 * Main entry point: Calls live Supabase Edge Function if configured,
 * otherwise returns our structured 4-tier NaCCA document cleanly.
 */
export async function generateDocument(docType, input) {
  if (isSupabaseConfigured && supabase) {
    let lastError = null;
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const { data, error } = await supabase.functions.invoke('generate-lesson-doc', {
          body: { docType, input },
        });
        if (!error && data?.document) {
          const doc = data.document;
          if (doc.meta) {
            if (input.schoolCrestUrl) doc.meta.schoolCrestUrl = input.schoolCrestUrl;
            if (input.headteacherName) doc.meta.headteacherName = input.headteacherName;
            if (input.circuit) doc.meta.circuit = input.circuit;
            if (input.staffId) doc.meta.staffId = input.staffId;
          }
          if (doc.docType === 'exam' && doc.meta) {
            const objMarks = Array.isArray(doc.objectives) ? doc.objectives.length : 0;
            const theoryMarks = Array.isArray(doc.theory)
              ? doc.theory.reduce((sum, q) => sum + (Number(q.marks) || 15), 0)
              : 0;
            doc.meta.totalMarks = objMarks + theoryMarks;
            if (input.includeTos !== false && !doc.tableOfSpecification) {
              doc.tableOfSpecification = computeTableOfSpecification(
                doc.objectives,
                doc.theory,
                doc.meta.topicsCovered || input.topics || ''
              );
            }
          }
          if (doc.docType === 'lesson_plan' && doc.meta) {
            const wk = String(doc.meta.weekNumber || input.weekNumber || 'Week 1').trim();
            doc.meta.weekNumber = /^week\s+/i.test(wk) ? wk : `Week ${wk}`;
            if (/^\d{4}-\d{2}-\d{2}$/.test(String(doc.meta.weekEnding || ''))) {
              doc.meta.weekEnding = formatReadableDate(doc.meta.weekEnding);
            }
          }
          return doc;
        }
        lastError = error || new Error(data?.error || 'Drafting service returned an empty sheet.');
      } catch (err) {
        lastError = err;
      }
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 900));
      }
    }
    throw new Error(
      lastError?.message ||
        'Our drafting desk is momentarily busy — please tap Draft again (no credit was deducted).'
    );
  }

  await new Promise((r) => setTimeout(r, 750));

  if (docType === 'scheme') return buildLocalScheme(input);
  if (docType === 'exam') return buildLocalExam(input);
  return buildLocalLessonPlan(input);
}

/**
 * Parses natural Ghanaian teacher requests like:
 * "B7 Integrated Science Week 4 Separation of Mixtures"
 * "SHS 2 Core Math Week 14 Trigonometry"
 * "JHS 2 Social Studies end of term exam"
 */
export function parseTeacherPrompt(rawText = '') {
  const text = rawText.trim();
  if (!text) return null;
  const lower = text.toLowerCase();

  let docType = 'lesson_plan';
  if (/\b(scheme|12[\s-]?week|termly plan|syllabus)\b/i.test(lower)) {
    docType = 'scheme';
  } else if (/\b(exam|examination|test|quiz|marking scheme|sba|bece|wassce)\b/i.test(lower)) {
    docType = 'exam';
  }

  let levelKey = null;
  let className = null;

  const kgMatch = lower.match(/\bkg\s*([12])\b/);
  const basicMatch = lower.match(/\b(?:basic|b|p|primary|class)\s*([1-9])\b/);
  const jhsMatch = lower.match(/\bjhs\s*([1-3])\b/);
  const shsMatch = lower.match(/\bshs\s*([1-3])\b|\bform\s*([1-3])\b/);

  if (kgMatch) {
    levelKey = 'kg';
    className = `KG ${kgMatch[1]}`;
  } else if (shsMatch) {
    const n = shsMatch[1] || shsMatch[2];
    levelKey = 'shs';
    className = `SHS ${n} (Year ${n})`;
  } else if (jhsMatch) {
    const n = Number(jhsMatch[1]);
    levelKey = 'jhs';
    className = `Basic ${n + 6} (JHS ${n})`;
  } else if (basicMatch) {
    const n = Number(basicMatch[1]);
    if (n >= 7) {
      levelKey = 'jhs';
      className = `Basic ${n} (JHS ${n - 6})`;
    } else {
      levelKey = 'primary';
      className = `Basic ${n}`;
    }
  } else if (/\bshs\b/.test(lower)) {
    levelKey = 'shs';
    className = 'SHS 1 (Year 1)';
  } else if (/\bjhs\b/.test(lower)) {
    levelKey = 'jhs';
    className = 'Basic 7 (JHS 1)';
  } else if (/\bprimary\b/.test(lower)) {
    levelKey = 'primary';
    className = 'Basic 4';
  }

  const effectiveLevel = levelKey || 'jhs';
  const subjectPool = SUBJECTS_BY_LEVEL[effectiveLevel] || SUBJECTS_BY_LEVEL.jhs;

  const aliases = [
    { rx: /\b(core math|core maths|core mathematics)\b/i, name: 'Core Mathematics' },
    { rx: /\b(elective math|e-?math|elective mathematics)\b/i, name: 'Elective Mathematics' },
    { rx: /\b(math|maths|mathematics|numeracy)\b/i, name: effectiveLevel === 'shs' ? 'Core Mathematics' : effectiveLevel === 'kg' ? 'Numeracy' : 'Mathematics' },
    { rx: /\b(integrated science|int\.?\s*science)\b/i, name: 'Integrated Science' },
    { rx: /\b(general science)\b/i, name: 'General Science' },
    { rx: /\b(science)\b/i, name: effectiveLevel === 'jhs' ? 'Integrated Science' : effectiveLevel === 'shs' ? 'General Science' : 'Science' },
    { rx: /\b(english|grammar|comprehension|essay|literacy)\b/i, name: effectiveLevel === 'kg' ? 'Language & Literacy' : 'English Language' },
    { rx: /\b(social studies|social)\b/i, name: 'Social Studies' },
    { rx: /\b(ict|computing|computer)\b/i, name: effectiveLevel === 'shs' ? 'Computing / ICT' : 'Computing (ICT)' },
    { rx: /\b(rme|religious|moral)\b/i, name: 'Religious & Moral Education (RME)' },
    { rx: /\b(owop|our world)\b/i, name: 'Our World & Our People (OWOP)' },
    { rx: /\b(career tech|career technology|bdt)\b/i, name: 'Career Technology' },
    { rx: /\b(creative arts)\b/i, name: effectiveLevel === 'jhs' ? 'Creative Arts & Design' : 'Creative Arts' },
    { rx: /\b(economics|econs)\b/i, name: 'Economics' },
    { rx: /\b(biology|bio)\b/i, name: 'Biology' },
    { rx: /\b(chemistry|chem)\b/i, name: 'Chemistry' },
    { rx: /\b(physics|phy)\b/i, name: 'Physics' },
    { rx: /\b(geography|geo)\b/i, name: 'Geography' },
    { rx: /\b(government|govt)\b/i, name: 'Government' },
    { rx: /\b(accounting)\b/i, name: 'Financial Accounting' },
    { rx: /\b(business)\b/i, name: 'Business Management' },
    { rx: /\b(history)\b/i, name: 'History' },
    { rx: /\b(french)\b/i, name: 'French' },
  ];

  let subject = null;
  for (const a of aliases) {
    if (a.rx.test(lower)) {
      subject = a.name;
      break;
    }
  }
  if (!subject) {
    subject = subjectPool.find((s) => lower.includes(s.toLowerCase())) || subjectPool[0];
  }

  if (!levelKey && SUBJECTS_BY_LEVEL.shs.includes(subject) && !SUBJECTS_BY_LEVEL.jhs.includes(subject)) {
    levelKey = 'shs';
    className = 'SHS 1 (Year 1)';
  }

  const weekMatch = lower.match(/\b(?:week|wk)\s*(\d{1,2})\b/);
  const termMatch = lower.match(/\b(?:term|semester)\s*([1-3])\b/);
  const weekNumber = weekMatch ? `Week ${Math.min(16, Math.max(1, Number(weekMatch[1])))}` : null;
  const term = termMatch
    ? `${(levelKey || effectiveLevel) === 'shs' ? 'Semester' : 'Term'} ${termMatch[1]}`
    : null;

  const cleanedTopic = text
    .replace(/\b(kg|basic|b|p|primary|class|jhs|shs|form)\s*[1-9]\b/gi, '')
    .replace(/\b(week|wk)\s*\d{1,2}\b/gi, '')
    .replace(/\b(term|semester)\s*[1-3]\b/gi, '')
    .replace(/\b(lesson plan|lesson note|lesson notes|scheme of learning|12[\s-]?week scheme|scheme|end of term exam|exam paper|exam|marking scheme|please|draft|generate|create|for|on|about|in)\b/gi, '')
    .replace(new RegExp(subject.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '')
    .replace(/\b(core math|core maths|math|maths|science|english|social studies|ict|rme|owop|economics|econs|biology|chemistry|physics)\b/gi, '')
    .replace(/^[\s\-–:,]+|[\s\-–:,]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  const presets = NACCA_STRAND_PRESETS[subject] || [];
  let matchedPreset = null;
  if (cleanedTopic) {
    const topicWords = cleanedTopic.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
    matchedPreset = presets.find((p) =>
      topicWords.some(
        (w) => p.subStrand.toLowerCase().includes(w) || p.strand.toLowerCase().includes(w)
      )
    );
  }
  if (!matchedPreset && presets.length) {
    matchedPreset = presets[0];
  }

  return {
    docType,
    levelKey: levelKey || effectiveLevel,
    className:
      className ||
      (EDUCATION_LEVELS.find((l) => l.key === (levelKey || effectiveLevel))?.classes[0] ||
        'Basic 7 (JHS 1)'),
    subject,
    weekNumber,
    term,
    strand: matchedPreset?.strand || undefined,
    subStrand: matchedPreset?.subStrand || undefined,
    codeSuffix: matchedPreset?.codeSuffix || '1.1.1',
    topic: cleanedTopic || matchedPreset?.subStrand || `${subject} Core Concept`,
  };
}

/**
 * One-tap refinement directly on the live paper sheet
 */
export function refineDocument(doc, mode) {
  if (!doc) return doc;
  const copy = JSON.parse(JSON.stringify(doc));

  if (mode === 'simpler') {
    if (copy.docType === 'lesson_plan') {
      copy.days = copy.days.map((d) => ({
        ...d,
        phase1Starter: `${d.phase1Starter}\n• Support Tip: Use short clear sentences, real objects, and repeat key terms slowly on the board.`,
        phase2Main: `${d.phase2Main || ''}\n• Extra Support: Break each task into 2 small guided steps and let learners work with a supportive partner before writing independently.`,
        ...(Array.isArray(d.activities)
          ? {
              activities: d.activities.map((a) => ({
                ...a,
                teacherSteps: [
                  ...(a.teacherSteps || []),
                  `Support Cue: Model one extra simple example slowly on the board for Approaching Proficiency learners.`,
                ],
              })),
            }
          : {}),
      }));
    } else if (copy.docType === 'exam') {
      copy.theory = copy.theory.map((q) => ({
        ...q,
        prompt: `${q.prompt} (Use clear, short points or labelled diagrams where helpful.)`,
      }));
    }
    copy.lastRefinedLabel = 'Simplified for mixed-ability & struggling learners';
  }

  if (mode === 'ghana_context') {
    const topic = copy.meta?.topic || copy.meta?.subject || 'this concept';
    if (copy.docType === 'lesson_plan') {
      const examples = [
        `Ghana Example: Connect ${topic} to everyday scenes at Makola / Kejetia market, school canteen change, or home water storage.`,
        `Ghana Example: Use familiar local cases such as cocoa farming, ECG prepaid meter readings, or trotro transport fares to illustrate ${topic}.`,
        `Ghana Example: Invite learners to compare how ${topic} shows up in their own town, community clinic, or school garden.`,
        `Ghana Example: Discuss a real Ghana district challenge related to ${topic} and ask pairs to suggest practical community solutions.`,
        `Ghana Example: Frame Friday's SBA word problem around a Ghanaian student enterprise or school sanitation project.`,
      ];
      copy.days = copy.days.map((d, idx) => ({
        ...d,
        phase2Main: `${d.phase2Main || ''}\n• ${examples[idx % examples.length]}`,
        ...(Array.isArray(d.activities) && d.activities.length > 0
          ? {
              activities: d.activities.map((a, ai) =>
                ai === 0
                  ? { ...a, teacherSteps: [...(a.teacherSteps || []), examples[idx % examples.length]] }
                  : a
              ),
            }
          : {}),
      }));
    } else if (copy.docType === 'exam') {
      copy.theory = copy.theory.map((q) => ({
        ...q,
        parts: [
          ...q.parts,
          `(d) Give one practical example of how this applies in a Ghanaian community today. [Bonus]`,
        ],
      }));
    }
    copy.lastRefinedLabel = 'Enriched with everyday Ghanaian classroom examples';
  }

  if (mode === 'bonus_exercises') {
    const topic = copy.meta?.topic || copy.meta?.subject || 'the lesson';
    if (copy.docType === 'lesson_plan') {
      const bonusBlock = [
        `CHALKBOARD CLASS EXERCISES (${topic}):`,
        `1. In your own words, explain the main idea of ${topic}.`,
        `2. List two (2) practical uses of ${topic} in everyday Ghanaian life.`,
        `3. Identify one common mistake learners make with ${topic} and show the correct method.`,
        `4. Work with a partner to solve one real-life scenario involving ${topic}.`,
        `5. Short Reflection: Why is ${topic} important for your upcoming SBA / exam?`,
      ].join('\n');
      const lastIdx = copy.days.length - 1;
      if (lastIdx >= 0) {
        copy.days[lastIdx].phase2Main = `${copy.days[lastIdx].phase2Main || ''}\n\n${bonusBlock}`;
        if (Array.isArray(copy.days[lastIdx].dokAssessments)) {
          copy.days[lastIdx].dokAssessments.push({
            duringActivity: 'Bonus Class Practice',
            indicatorCode: 'SBA',
            dokLevel: 3,
            dokLabel: 'Strategic Thinking',
            task: bonusBlock,
          });
        }
      }
      copy.lastRefinedLabel = 'Added 5 chalkboard class exercises';
    } else if (copy.docType === 'exam') {
      const startNum = (copy.objectives?.length || 0) + 1;
      const t = copy.meta?.topicsCovered?.split(',')[0]?.trim() || copy.meta?.subject || 'the term';
      const extra = Array.from({ length: 5 }, (_, i) => ({
        number: startNum + i,
        topic: t,
        dokLevel: (i % 3) + 1,
        question: `Bonus Review (${startNum + i}): Which statement accurately demonstrates mastery of ${t}?`,
        options: [
          `Correct NaCCA-aligned explanation applied to ${t}`,
          `Partial observation missing core reasoning`,
          `Unrelated concept from a different strand`,
          `Reversed assumption contradicting ${t}`,
        ],
        answer: 'A',
        explanation: `Option A accurately satisfies the indicator for ${t}.`,
      }));
      copy.objectives = [...(copy.objectives || []), ...extra];
      copy.meta.totalMarks = copy.objectives.length + (copy.theory?.length || 0) * 15;
      if (copy.meta.includeTos !== false) {
        copy.tableOfSpecification = computeTableOfSpecification(
          copy.objectives,
          copy.theory,
          copy.meta.topicsCovered || ''
        );
      }
      copy.lastRefinedLabel = 'Added 5 bonus objective questions + updated Table of Specification';
    }
  }

  return copy;
}

/**
 * Instant 0-credit live samples so teachers inspect real 4-Tier GES/NaCCA formatting immediately
 */
export function buildSampleDocument(sampleKey, profile = {}) {
  const baseProfile = {
    schoolName: profile.schoolName || 'Accra Model Municipal JHS',
    teacherName: profile.teacherName || 'Mr. Kwame Mensah',
    district: profile.district || 'Accra Metro Education Directorate',
    classSize: profile.classSize || '44',
  };

  if (sampleKey === 'shs_focal_math') {
    const doc = buildLocalLessonPlan({
      ...baseProfile,
      schoolName: profile.schoolName || 'Prempeh College / SHS Model (Sample)',
      levelKey: 'shs',
      shsTemplate: 'focal_area',
      className: 'SHS 2 (Year 2)',
      subject: 'Core Mathematics',
      strand: 'Numbers for Everyday Life',
      subStrand: 'Real Number and Numeration System',
      codeSuffix: '1.1.1',
      topic: 'Indices & Laws of Logarithms',
      term: 'Semester 1',
      weekNumber: 'Week 3',
      focalAreasCount: 2,
      focalDuration: 120,
    });
    return { ...doc, id: 'sample_shs_focal_math', isSample: true };
  }

  if (sampleKey === 'shs1_math') {
    const doc = buildLocalLessonPlan({
      ...baseProfile,
      schoolName: profile.schoolName || 'Koforidua Senior High Technical School (Sample)',
      levelKey: 'shs',
      className: 'SHS 2 (Year 2)',
      subject: 'Core Mathematics',
      strand: 'Geometry Around Us',
      subStrand: 'Mensuration, Bearings & Trigonometry',
      codeSuffix: '3.2.1',
      topic: 'Trigonometric Ratios & Angles of Elevation',
      term: 'Semester 1',
      weekNumber: 'Week 14',
      daysPerWeek: 5,
      lessonDurations: [80, 80, 60, 60, 60],
    });
    return { ...doc, id: 'sample_shs1_math', isSample: true };
  }

  if (sampleKey === 'kg1_play') {
    const doc = buildLocalLessonPlan({
      ...baseProfile,
      schoolName: profile.schoolName || 'Accra Model Municipal KG (Sample)',
      levelKey: 'kg',
      className: 'KG 1',
      subject: 'Our World & Our People (OWOP)',
      kgTheme: 'All About Me',
      kgSubTheme: 'My Family & People at Home',
      strand: 'All About Me',
      subStrand: 'My Family & People at Home',
      codeSuffix: '1.1.1',
      topic: 'Members of My Family & Their Roles',
      term: 'Term 1',
      weekNumber: 'Week 2',
      daysPerWeek: 5,
      duration: '60 mins / session',
    });
    return { ...doc, id: 'sample_kg1_play', isSample: true };
  }

  if (sampleKey === 'b8_exam') {
    const doc = buildLocalExam({
      ...baseProfile,
      levelKey: 'jhs',
      className: 'Basic 8 (JHS 2)',
      subject: 'Social Studies',
      term: 'End of Term 1 Examination',
      topics: 'Environmental Sanitation & Galamsey; Agencies of Socialization; The 1992 Constitution; Entrepreneurship in Ghana',
      mcqCount: 10,
      theoryCount: 4,
      dokProfile: 'balanced',
      includeTos: true,
      duration: '1 Hour 45 Minutes',
    });
    return { ...doc, id: 'sample_b8_exam', isSample: true };
  }

  const doc = buildLocalLessonPlan({
    ...baseProfile,
    levelKey: 'jhs',
    className: 'Basic 7 (JHS 1)',
    subject: 'Integrated Science',
    strand: 'Diversity of Matter',
    subStrand: 'Materials, Elements, Compounds & Mixtures',
    codeSuffix: '1.1.1',
    topic: 'Separation of Mixtures (Filtration, Distillation & Evaporation)',
    term: 'Term 1',
    weekNumber: 'Week 3',
    daysPerWeek: 5,
    duration: '60 mins',
  });
  return { ...doc, id: 'sample_b7_science', isSample: true };
}
