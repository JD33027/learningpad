import { supabase, isSupabaseConfigured } from './supabase';
import {
  EDUCATION_LEVELS,
  SUBJECTS_BY_LEVEL,
  NACCA_STRAND_PRESETS,
  buildClassCodePrefix,
} from '../data/ghanaCurriculum';

/**
 * Generates an official GES/NaCCA Weekly Lesson Plan (Basic/JHS or SHS),
 * 12-Week Scheme of Learning, or Exam Paper + Marking Scheme.
 *
 * Uses Supabase Edge Function (Gemini 2.5 Flash) when connected; falls back seamlessly
 * to our rich structured NaCCA generator so teachers & founders can generate and download
 * crisp Word (.docx) documents immediately even before adding a Gemini key!
 */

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

function buildLocalLessonPlan(input) {
  const isShs = input.levelKey === 'shs';
  const prefix = buildClassCodePrefix(input.className);
  const codeSuffix = input.codeSuffix || '1.1.1';
  const contentStandardCode = `${prefix}.${codeSuffix}`;
  const indicatorCode = `${prefix}.${codeSuffix}.1`;
  const topic = input.topic?.trim() || input.subStrand || 'Core Concept Mastery';
  const strand = input.strand?.trim() || 'Core Curriculum Strand';
  const subStrand = input.subStrand?.trim() || topic;
  const weekEnding = formatReadableDate(input.weekEnding || nextFridayIso());
  const duration = input.duration || (isShs ? '60 mins / period' : '60 mins');

  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].slice(
    0,
    Number(input.daysPerWeek || 5)
  );

  const dayFocuses = [
    {
      focus: `Introduction & Concept Foundation of ${topic}`,
      starter: `Engage learners with a 5-minute diagnostic warm-up question linking real-life Ghanaian everyday experiences to ${topic}. Review Relevant Previous Knowledge (RPK) using quick oral prompts.`,
      main: `1. Teacher introduces key definitions and core principles of ${topic} using visual charts and board examples.\n2. In mixed-ability groups of 4–5, learners examine guided examples and identify core features.\n3. Differentiation & GESI: Pair struggling learners with peer buddies and provide visual word-banks; challenge fast learners with an extension application problem.\n4. Formative Assessment: Learners complete 3 short guided class exercises in their exercise books while teacher circulates to check work.`,
      learnerAct: `Listen actively, brainstorm prior experiences in pairs, collaborate in small groups to solve guided examples, and complete short diagnostic tasks.`,
      reflection: `Lead a 5-minute plenary ("Tell your partner 2 new things you learned about ${topic} today"). Address common misconceptions and assign a brief take-home practice question.`,
      dok: `DoK Level 1–2 (Recall & Basic Concept Understanding)`,
    },
    {
      focus: `Guided Practice & Worked Examples on ${topic}`,
      starter: `Quick recap quiz (3 rapid-fire questions from Day 1) plus brief review of homework answers on the chalkboard/whiteboard.`,
      main: `1. Teacher demonstrates step-by-step problem solving / practical application of ${topic} using locally available Teaching & Learning Resources.\n2. Learners work in pairs (Think-Pair-Share) to complete structured practice scenarios.\n3. Differentiation & GESI: Offer scaffolded step-by-step prompt cards for learners needing extra support; ensure balanced participation across boys, girls, and learners with special needs.\n4. Assessment: Spot-check 5 learners’ solutions on the board and award immediate constructive feedback.`,
      learnerAct: `Solve structured examples in pairs, explain reasoning steps aloud to classmates, and self-correct errors using the board demonstration.`,
      reflection: `Exit-ticket check: Each learner answers 1 quick application question before closing. Record pacing and learner readiness in Remarks.`,
      dok: `DoK Level 2 (Skills & Concepts Application)`,
    },
    {
      focus: `Hands-On Investigation / Practical Application of ${topic}`,
      starter: `Show a real-world Ghanaian scenario, short riddle, or specimen linked to ${topic} and ask learners to predict the outcome.`,
      main: `1. Facilitate a hands-on activity, role-play, or mini-investigation where learners apply ${topic} to a practical school or community problem.\n2. Groups prepare a brief 2-minute chart or oral presentation summarizing their findings.\n3. Differentiation & GESI: Assign rotating group roles (Leader, Recorder, Timekeeper, Presenter) so quiet and female learners take leadership turns.\n4. Assessment: Grade group accuracy and reasoning using a simple 4-point observation checklist.`,
      learnerAct: `Conduct guided group investigation, record observations neatly, and present group solutions to the class.`,
      reflection: `Peer-feedback plenary: Class highlights strong points from each group presentation and links discoveries back to the Performance Indicator.`,
      dok: `DoK Level 3 (Strategic Thinking & Reasoning)`,
    },
    {
      focus: `Problem Solving, Real-Life Connections & Deepening ${topic}`,
      starter: `Present a common mistake / misconception about ${topic} on the board and challenge learners to spot and fix the error.`,
      main: `1. Teacher unpacks higher-order and multi-step applications of ${topic} tailored to BECE / WASSCE exam expectations.\n2. Learners tackle an independent worksheet with tiered questions (Section A: Core, Section B: Challenge).\n3. Differentiation & GESI: Provide extended time or simplified wording for learners with reading difficulties; fast finishers attempt an extra creative synthesis question.\n4. Assessment: Collect exercise books for detailed marking and individual written feedback.`,
      learnerAct: `Identify and correct the starter misconception, work independently through tiered problems, and verify answers against success criteria.`,
      reflection: `Conduct a class debrief on the trickiest question from the exercise and clarify any remaining gaps ahead of Friday’s weekly quiz.`,
      dok: `DoK Level 3 (Complex Analysis & Exam Readiness)`,
    },
    {
      focus: `Weekly Mastery Check, SBA Quiz & Remediation on ${topic}`,
      starter: `5-minute energetic "Hot Seat" vocabulary & concept revision covering all key terms taught from Monday to Thursday.`,
      main: `1. Administer a structured 20-minute School-Based Assessment (SBA) mini-quiz (5 objectives + 2 structured questions) covering ${topic}.\n2. Conduct guided peer/teacher marking and immediate remediation for any indicator scored below 70%.\n3. Differentiation & GESI: Conduct a focused 10-minute remediation circle for learners who struggled while high achievers complete a real-world extension task.\n4. Record weekly SBA marks neatly in the teacher’s assessment register.`,
      learnerAct: `Complete the weekly SBA quiz independently, review marked answers, ask clarifying questions, and note targets for next week.`,
      reflection: `Celebrate weekly progress, preview next week’s sub-strand, and log overall weekly reflections & vetting notes.`,
      dok: `DoK Level 2–4 (Summative Mastery & Transfer)`,
    },
  ];

  return {
    docType: 'lesson_plan',
    formatType: isShs ? 'shs' : 'basic_jhs',
    generatedBy: 'instant_nacca_engine',
    createdAt: new Date().toISOString(),
    meta: {
      schoolName: input.schoolName || 'Ghana Basic / Senior High School',
      teacherName: input.teacherName || 'Class Teacher',
      district: input.district || 'Accra Metro Education Directorate',
      term: input.term || 'Term 1',
      weekNumber: input.weekNumber || 'Week 3',
      weekEnding,
      className: input.className || (isShs ? 'SHS 1 (Year 1)' : 'Basic 7 (JHS 1)'),
      classSize: input.classSize || '42',
      subject: input.subject || 'Integrated Science',
      duration,
      strand,
      subStrand,
      topic,
      contentStandard: `${contentStandardCode}: Demonstrate deep conceptual understanding and practical application of ${subStrand} in everyday Ghanaian contexts.`,
      indicator: `${indicatorCode}: Explain, model, and solve real-world tasks related to ${topic}.`,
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
      // SHS-specific NaCCA Learning Planner fields
      keywords: [topic, strand, 'Application', 'Analysis', 'Evaluation'],
      essentialQuestions: [
        `Why is ${topic} important to everyday life and development in Ghana?`,
        `How can we apply principles of ${topic} to solve real problems in our school or community?`,
      ],
      pedagogicalStrategies: [
        'Think-Pair-Share',
        'Inquiry-Based Learning',
        'Mixed-Ability Group Scaffolding',
        'Structured Worked Examples',
      ],
      gesiNotes:
        'Ensure gender-balanced group leadership, front-row seating and large-print visuals for learners with visual/hearing needs, and tiered tasks supporting both struggling and gifted learners.',
    },
    days: days.map((dayName, i) => ({
      day: dayName,
      focus: dayFocuses[i].focus,
      phase1Starter: dayFocuses[i].starter,
      phase2Main: dayFocuses[i].main,
      learnerActivities: dayFocuses[i].learnerAct,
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

  const questionStems = [
    (t) => `Which of the following best defines a core principle of ${t}?`,
    (t) => `In a practical Ghanaian context, how is ${t} most effectively applied?`,
    (t) => `Which factor directly influences the outcome when studying ${t}?`,
    (t) => `A student investigates ${t} in class. Which observation confirms accuracy?`,
    (t) => `Which of these is NOT a recommended practice related to ${t}?`,
  ];

  const objectives = Array.from({ length: mcqCount }, (_, idx) => {
    const t = safeTopics[idx % safeTopics.length];
    const stemFn = questionStems[idx % questionStems.length];
    const correctIdx = idx % 4;
    const letters = ['A', 'B', 'C', 'D'];
    return {
      number: idx + 1,
      question: stemFn(t),
      options: [
        `Accurate NaCCA principle and verified application of ${t}`,
        `Unrelated process outside the scope of ${t}`,
        `Incomplete observation lacking key evidence in ${t}`,
        `Reverse assumption that contradicts ${t}`,
      ].map((opt, oi) => {
        // Rotate correct answer cleanly across A, B, C, D
        const shifted = (oi - correctIdx + 4) % 4;
        const pool = [
          `Verified principle and practical application of ${t}`,
          `Unrelated concept outside ${t}`,
          `Incomplete method without supporting evidence`,
          `Common misconception about ${t}`,
        ];
        return pool[shifted];
      }),
      answer: letters[correctIdx],
      explanation: `Option ${letters[correctIdx]} accurately reflects the NaCCA curriculum indicator for ${t}.`,
    };
  });

  const theory = Array.from({ length: theoryCount }, (_, idx) => {
    const t = safeTopics[idx % safeTopics.length];
    return {
      number: idx + 1,
      marks: 15,
      prompt: `Answer ALL parts of Question ${idx + 1} on ${t}:`,
      parts: [
        `(a) Clearly define or explain the main concept of ${t}. [4 marks]`,
        `(b) State three (3) practical examples or uses of ${t} in everyday Ghanaian life. [6 marks]`,
        `(c) Describe one real-world challenge linked to ${t} and propose a clear solution. [5 marks]`,
      ],
      markingGuide: [
        `(a) Award 4 marks for a clear, accurate definition/explanation using proper ${subject} terminology.`,
        `(b) Award 2 marks each for any three valid Ghanaian real-life examples (2 × 3 = 6 marks).`,
        `(c) Award 2 marks for clearly stating a valid challenge + 3 marks for a practical, logical solution.`,
      ],
    };
  });

  return {
    docType: 'exam',
    generatedBy: 'instant_nacca_engine',
    createdAt: new Date().toISOString(),
    meta: {
      schoolName: input.schoolName || 'Ghana Basic / Senior High School',
      teacherName: input.teacherName || 'Subject Teacher',
      term: input.term || 'End of Term 1 Examination',
      className: input.className || 'Basic 7 (JHS 1)',
      subject,
      duration: input.duration || '1 Hour 45 Minutes',
      totalMarks: mcqCount + theoryCount * 15,
      topicsCovered: safeTopics.join(', '),
    },
    objectives,
    theory,
  };
}

/**
 * Main entry point: Calls live Supabase Gemini 2.5 Flash Edge Function if configured,
 * otherwise returns our structured NaCCA document cleanly in ~700ms!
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

  // Offline / unconfigured local preview fallback only
  await new Promise((r) => setTimeout(r, 750));

  if (docType === 'scheme') return buildLocalScheme(input);
  if (docType === 'exam') return buildLocalExam(input);
  return buildLocalLessonPlan(input);
}

/**
 * Parses natural Ghanaian teacher requests like:
 * "B7 Integrated Science Week 4 Separation of Mixtures"
 * "SHS 1 Core Math Trigonometry"
 * "JHS 2 Social Studies end of term exam"
 */
export function parseTeacherPrompt(rawText = '') {
  const text = rawText.trim();
  if (!text) return null;
  const lower = text.toLowerCase();

  // 1. Detect Document Type
  let docType = 'lesson_plan';
  if (/\b(scheme|12[\s-]?week|termly plan|syllabus)\b/i.test(lower)) {
    docType = 'scheme';
  } else if (/\b(exam|examination|test|quiz|marking scheme|sba|bece|wassce)\b/i.test(lower)) {
    docType = 'exam';
  }

  // 2. Detect Level & Class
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

  // 3. Detect Subject (including Ghanaian shorthand aliases)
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
      subject = subjectPool.includes(a.name) ? a.name : a.name;
      break;
    }
  }
  if (!subject) {
    subject = subjectPool.find((s) => lower.includes(s.toLowerCase())) || subjectPool[0];
  }

  // If subject belongs specifically to SHS and no level was stated, switch to SHS cleanly
  if (!levelKey && SUBJECTS_BY_LEVEL.shs.includes(subject) && !SUBJECTS_BY_LEVEL.jhs.includes(subject)) {
    levelKey = 'shs';
    className = 'SHS 1 (Year 1)';
  }

  // 4. Detect Week & Term
  const weekMatch = lower.match(/\b(?:week|wk)\s*(\d{1,2})\b/);
  const termMatch = lower.match(/\b(?:term|semester)\s*([1-3])\b/);
  const weekNumber = weekMatch ? `Week ${Math.min(14, Math.max(1, Number(weekMatch[1])))}` : null;
  const term = termMatch
    ? `${(levelKey || effectiveLevel) === 'shs' ? 'Semester' : 'Term'} ${termMatch[1]}`
    : null;

  // 5. Extract Clean Topic Remainder
  let cleanedTopic = text
    .replace(/\b(kg|basic|b|p|primary|class|jhs|shs|form)\s*[1-9]\b/gi, '')
    .replace(/\b(week|wk)\s*\d{1,2}\b/gi, '')
    .replace(/\b(term|semester)\s*[1-3]\b/gi, '')
    .replace(/\b(lesson plan|lesson note|lesson notes|scheme of learning|12[\s-]?week scheme|scheme|end of term exam|exam paper|exam|marking scheme|please|draft|generate|create|for|on|about|in)\b/gi, '')
    .replace(new RegExp(subject.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '')
    .replace(/\b(core math|core maths|math|maths|science|english|social studies|ict|rme|owop|economics|econs|biology|chemistry|physics)\b/gi, '')
    .replace(/^[\s\-–:,]+|[\s\-–:,]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  // Match best preset if available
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
        phase1Starter: `${d.phase1Starter}\n• Support Tip: Use simple short sentences, real objects, and repeat key terms slowly on the board.`,
        phase2Main: `${d.phase2Main}\n• Extra Support: Break each task into 2 small guided steps and let learners work with a supportive partner before writing independently.`,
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
      copy.days = copy.days.map((d, idx) => {
        const examples = [
          `Ghana Example: Connect ${topic} to everyday scenes at Makola / Kejetia market, school canteen change, or home water storage.`,
          `Ghana Example: Use familiar local cases such as cocoa farming, ECG prepaid meter readings, or trotro transport fares to illustrate ${topic}.`,
          `Ghana Example: Invite learners to compare how ${topic} shows up in their own town, community clinic, or school garden.`,
          `Ghana Example: Discuss a real Ghana district challenge related to ${topic} and ask pairs to suggest practical community solutions.`,
          `Ghana Example: Frame Friday's SBA word problem around a Ghanaian student enterprise or school sanitation project.`,
        ];
        return {
          ...d,
          phase2Main: `${d.phase2Main}\n• ${examples[idx % examples.length]}`,
        };
      });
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
        copy.days[lastIdx].phase2Main = `${copy.days[lastIdx].phase2Main}\n\n${bonusBlock}`;
      }
      copy.lastRefinedLabel = 'Added 5 chalkboard class exercises';
    } else if (copy.docType === 'exam') {
      const startNum = (copy.objectives?.length || 0) + 1;
      const t = copy.meta?.topicsCovered?.split(',')[0]?.trim() || copy.meta?.subject || 'the term';
      const extra = Array.from({ length: 5 }, (_, i) => ({
        number: startNum + i,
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
      copy.meta.totalMarks = (copy.objectives.length) + (copy.theory?.length || 0) * 15;
      copy.lastRefinedLabel = 'Added 5 bonus objective questions + answers';
    }
  }

  return copy;
}

/**
 * Instant 0-credit live samples so teachers inspect real GES formatting immediately
 */
export function buildSampleDocument(sampleKey, profile = {}) {
  const baseProfile = {
    schoolName: profile.schoolName || 'Accra Model Municipal JHS',
    teacherName: profile.teacherName || 'Mr. Kwame Mensah',
    district: profile.district || 'Accra Metro Education Directorate',
    classSize: profile.classSize || '44',
  };

  if (sampleKey === 'shs1_math') {
    const doc = buildLocalLessonPlan({
      ...baseProfile,
      schoolName: profile.schoolName || 'Achimota Senior High School (Sample)',
      levelKey: 'shs',
      className: 'SHS 1 (Year 1)',
      subject: 'Core Mathematics',
      strand: 'Geometry Around Us',
      subStrand: 'Mensuration, Bearings & Trigonometry',
      codeSuffix: '3.2.1',
      topic: 'Trigonometric Ratios & Angles of Elevation',
      term: 'Semester 1',
      weekNumber: 'Week 5',
      daysPerWeek: 4,
      duration: '60 mins / period',
    });
    return { ...doc, id: 'sample_shs1_math', isSample: true };
  }

  if (sampleKey === 'b8_exam') {
    const doc = buildLocalExam({
      ...baseProfile,
      levelKey: 'jhs',
      className: 'Basic 8 (JHS 2)',
      subject: 'Social Studies',
      term: 'End of Term 1 Examination',
      topics: 'Environmental Sanitation & Galamsey, Agencies of Socialization, The 1992 Constitution, Entrepreneurship in Ghana',
      mcqCount: 10,
      theoryCount: 4,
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
