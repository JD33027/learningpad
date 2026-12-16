import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function extractJsonObject(raw: string) {
  const cleaned = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();

  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1) {
    throw new Error('AI response did not contain a valid JSON object.');
  }
  return JSON.parse(cleaned.slice(start, end + 1));
}

function buildClassPrefix(className = 'Basic 7 (JHS 1)') {
  const mBasic = String(className).match(/Basic\s+(\d)/i);
  if (mBasic) return `B${mBasic[1]}`;
  const mKg = String(className).match(/KG\s+(\d)/i);
  if (mKg) return `K${mKg[1]}`;
  const mShs = String(className).match(/SHS\s+(\d)/i);
  if (mShs) return `SHS${mShs[1]}`;
  return 'B7';
}

function extractShsYearNum(className = 'SHS 1 (Year 1)') {
  const m = String(className).match(/SHS\s*(\d)|Year\s*(\d)/i);
  return m ? Number(m[1] || m[2] || 1) : 1;
}

function formatReadableDate(raw: unknown) {
  const str = String(raw || '').trim();
  if (!str) return 'Friday';
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const dt = new Date(`${str}T00:00:00`);
    if (!Number.isNaN(dt.getTime())) {
      return dt.toLocaleDateString('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    }
  }
  return str;
}

function normalizeWeekLabel(raw: unknown) {
  const s = String(raw || 'Week 1').trim();
  if (/^\d+$/.test(s)) return `Week ${s}`;
  if (!/^week\s+/i.test(s)) return `Week ${s}`;
  return s;
}

function resolveShsDurations(rawDurations: unknown, daysCount: number): number[] {
  const defaults = [80, 80, 60, 60, 60];
  if (Array.isArray(rawDurations) && rawDurations.length > 0) {
    return Array.from({ length: daysCount }, (_, i) => {
      const val = Number(rawDurations[i] ?? rawDurations[rawDurations.length - 1] ?? defaults[i] ?? 60);
      return Number.isFinite(val) && val >= 30 && val <= 180 ? Math.round(val) : 60;
    });
  }
  return defaults.slice(0, daysCount);
}

function computeActivitySplit(totalMinutes: number) {
  const starter = totalMinutes <= 45 ? 5 : 10;
  const closure = totalMinutes <= 45 ? 5 : 10;
  const main = Math.max(15, totalMinutes - starter - closure);
  const a1 = Math.round(main / 3 / 5) * 5 || Math.floor(main / 3);
  const a2 = Math.round((main - a1) / 2 / 5) * 5 || Math.floor((main - a1) / 2);
  const a3 = Math.max(5, main - a1 - a2);
  return { starter, closure, activities: [a1, a2, a3] };
}

function formatShsDurationSummary(durations: number[]) {
  if (durations.length === 1) return `1 lesson: ${durations[0]} minutes`;
  const allButLast = durations.slice(0, -1).join(', ');
  const last = durations[durations.length - 1];
  return `${durations.length} lessons: ${allButLast} and ${last} minutes`;
}

const OFFICIAL_SHS_REFLECTION_PROMPTS = [
  "Which parts of the lesson held learners' attention, and which lost it?",
  'Did the resources help learning? What was missing?',
  'How many learners managed the assessment tasks, and how do I know?',
  'What will I change next time?',
];

function buildShsFocalAreaPrompt(input: Record<string, unknown>) {
  const yearNum = extractShsYearNum(String(input.className || 'SHS 2 (Year 2)'));
  const suffix = String(input.codeSuffix || '1.1.1');
  const parts = suffix.split('.').filter(Boolean);
  const strandNum = parts[0] || '1';
  const subNum = parts[1] || '1';
  const csCode1 = `${yearNum}.${strandNum}.${subNum}.CS.1`;
  const csCode2 = `${yearNum}.${strandNum}.${subNum}.CS.2`;
  const loCode1 = `${yearNum}.${strandNum}.${subNum}.LO.1`;
  const liCode1 = `${yearNum}.${strandNum}.${subNum}.LI.1`;
  const liCode2 = `${yearNum}.${strandNum}.${subNum}.LI.2`;
  const weekNumber = normalizeWeekLabel(input.weekNumber || 'Week 3');
  const weekEnding = formatReadableDate(input.weekEnding);
  const focalCount = Math.min(3, Math.max(2, Number(input.focalAreasCount || 2)));
  const durationMins = Math.min(180, Math.max(60, Number(input.focalDuration || 120)));
  const starterMins = durationMins >= 100 ? 10 : 10;
  const introMins = durationMins >= 100 ? 20 : 15;
  const closureMins = durationMins >= 100 ? 20 : 15;
  const mainMins = Math.max(30, durationMins - starterMins - introMins - closureMins);

  const customLines: string[] = [];
  if (String(input.customContentStandard || '').trim()) customLines.push(`- Teacher Content Standard: ${String(input.customContentStandard).trim()}`);
  if (String(input.customLearningOutcome || '').trim()) customLines.push(`- Teacher Learning Outcome: ${String(input.customLearningOutcome).trim()}`);
  if (String(input.customIndicator || '').trim()) customLines.push(`- Teacher Learning Indicator(s): ${String(input.customIndicator).trim()}`);
  if (String(input.customFocalAreas || '').trim()) customLines.push(`- Teacher Focal Area Titles (MUST use): ${String(input.customFocalAreas).trim()}`);
  if (String(input.customEssentialQuestion || '').trim()) customLines.push(`- Teacher Essential Question(s): ${String(input.customEssentialQuestion).trim()}`);
  if (Array.isArray(input.pedagogicalStrategies) && input.pedagogicalStrategies.length > 0) {
    customLines.push(`- Teacher Pedagogical Strategies: ${input.pedagogicalStrategies.join(', ')}`);
  }
  if (String(input.tlrs || '').trim()) customLines.push(`- Teacher TLRs: ${String(input.tlrs).trim()}`);
  if (String(input.differentiationFocus || '').trim()) customLines.push(`- Teacher Differentiation / Special Needs Note: ${String(input.differentiationFocus).trim()}`);

  return `You are a Senior Ghana Education Service (GES) & NaCCA / T-TEL SHS Curriculum Master Trainer.
Generate an authentic, deeply detailed Official NaCCA / T-TEL SHS FOCAL AREA LEARNING PLANNER (with Student Transcript Portal Key Assessment & 4-Level Rubric) as STRICT JSON ONLY (no markdown fences, no commentary).

INPUTS:
- School: ${input.schoolName || 'Ghana Senior High School'}
- Teacher: ${input.teacherName || 'Subject Teacher'}
- District: ${input.district || 'Ghana Education Directorate'}
- Form / Class: ${input.className || 'SHS 2 (Year 2)'} (Class Size: ${input.classSize || 40})
- Subject: ${input.subject || 'Core Mathematics'}
- Semester & Week: ${input.term || 'Semester 1'}, ${weekNumber} (Week Ending: ${weekEnding})
- Exact Number of Focal Area Lessons: ${focalCount} (each ${durationMins} minutes: Starter ${starterMins}m + Introduction ${introMins}m + Main Lesson ${mainMins}m + Closure ${closureMins}m = ${durationMins}m EXACTLY)
- Strand: ${input.strand || 'Core Strand'}
- Sub-Strand: ${input.subStrand || input.topic || 'Core Sub-Strand'}
- Weekly Topic Focus: ${input.topic || input.subStrand || 'Core Concept'}
- Official NaCCA SHS Code Pattern: ${csCode1}, ${csCode2}, ${loCode1}, ${liCode1}, ${liCode2}
${customLines.length ? `\nTEACHER CUSTOMIZATIONS (Honor faithfully; auto-generate everything else):\n${customLines.join('\n')}` : ''}

${GHANA_LANGUAGE_RULE}

STRICT QUALITY RULES (MATCHING OFFICIAL T-TEL / NaCCA YEAR 2–3 TEMPLATE):
1. Overview MUST include:
   - "contentStandards": 1–2 official standards starting with "${csCode1}..."
   - "learningOutcomes": 1–2 official outcomes starting with "${loCode1}..."
   - "learningIndicators": 2–3 concrete indicators starting with "${liCode1}..."
   - "essentialQuestions": 2–3 deep inquiry questions
   - "pedagogicalStrategies": 3–4 concrete numbered strategies explaining HOW they are used for ${input.topic}
   - "tlrs": specific realistic resources for ${input.subject}
   - "recapPriorKnowledge": concrete recap from previous year(s) + 2 quick diagnostic check questions with expected answers
   - "nationalValues": 3 specific Ghana National Values (e.g. Truth and Integrity, Diversity and Equity, Self-Confidence / Respect) linked concretely to this lesson
   - "expectedMisconceptions": 3 real, subject-specific misconceptions learners commonly make in ${input.topic} (with the exact correction!)
   - "differentiationExpanded": object with 5 arrays: "highAchieving" (3 items), "average" (3 items), "struggling" (3 items), "diverseLanguage" (2–3 items), "specialNeeds" (2–3 items for visual/hearing/mobility inclusion)
2. Generate EXACTLY ${focalCount} Focal Area Lessons in "focalLessons":
   - Each lesson MUST have:
     * "lessonNumber": 1..${focalCount}, "focalAreaTitle": "FOCAL AREA X: ...", "durationMinutes": ${durationMins}
     * "starter": {"minutes": ${starterMins}, "content": "... DoK 1 quick recall with exact expected answers ..."}
     * "introduction": {"minutes": ${introMins}, "content": "... real Ghanaian everyday scenario hook, keywords, Talk for Learning ..."}
     * "mainLesson": {"minutes": ${mainMins}, "steps": [3–5 numbered timed steps whose minutes sum to ${mainMins}, containing REAL worked board examples with step-by-step solutions, group investigation tasks, and expected answers!]}
     * "closure": {"minutes": ${closureMins}, "content": "... learner summary, written exit question with expected answer, and short homework ..."}
     * "keyAssessment":
       - "formative": {"mode": "Class exercise with oral questioning / pair marking", "tasks": [4–5 real questions tagged with (DoK 1/2/3) and exact marks], "markScheme": [worked answers + exact mark award for every question], "totalMarks": 15}
       - "stp": {"mode": "Group Mini-Project / Portfolio for Student Transcript Portal (STP)", "task": "Concrete Ghanaian real-world group task", "rubric": [{"level": "Level 4 (Exceeds / Highly Proficient)", "criteria": "..."}, {"level": "Level 3 (Meets / Proficient)", "criteria": "..."}, {"level": "Level 2 (Approaching Proficiency)", "criteria": "..."}, {"level": "Level 1 (Beginning)", "criteria": "..."}]}
     * "reflectionPrompts": 4–5 lesson-specific post-teaching reflection questions
     * "remarks": "" (MUST stay empty string!)

Return strictly valid JSON:
{
  "docType": "lesson_plan",
  "formatType": "shs_focal",
  "createdAt": "${new Date().toISOString()}",
  "meta": {
    "schoolName": "${input.schoolName || ''}",
    "teacherName": "${input.teacherName || ''}",
    "district": "${input.district || ''}",
    "term": "${input.term || 'Semester 1'}",
    "weekNumber": "${weekNumber}",
    "weekEnding": "${weekEnding}",
    "className": "${input.className || 'SHS 2 (Year 2)'}",
    "form": "Form ${yearNum} (SHS ${yearNum})",
    "classSize": "${input.classSize || '40'}",
    "subject": "${input.subject || 'Core Mathematics'}",
    "duration": "${durationMins} minutes × ${focalCount} Focal Areas",
    "strand": "${input.strand || ''}",
    "subStrand": "${input.subStrand || ''}",
    "topic": "${input.topic || ''}",
    "contentStandard": "${csCode1}: ...",
    "contentStandards": ["${csCode1}: ..."],
    "learningOutcomes": ["${loCode1}: ..."],
    "indicator": "${liCode1}: ...",
    "learningIndicators": ["${liCode1}: ...", "${liCode2}: ..."],
    "essentialQuestions": ["...", "..."],
    "pedagogicalStrategies": ["1. ...", "2. ..."],
    "tlrs": "...",
    "recapPriorKnowledge": "...",
    "nationalValues": ["1. ...", "2. ...", "3. ..."],
    "expectedMisconceptions": ["1. ...", "2. ...", "3. ..."],
    "differentiationExpanded": {
      "highAchieving": ["1. ...", "2. ..."],
      "average": ["1. ...", "2. ..."],
      "struggling": ["1. ...", "2. ..."],
      "diverseLanguage": ["1. ...", "2. ..."],
      "specialNeeds": ["1. ...", "2. ..."]
    },
    "keywords": ["...", "..."],
    "reference": "NaCCA / T-TEL SHS ${input.subject} Teacher Manual & Learner Material (Year ${yearNum})"
  },
  "focalLessons": [
    {
      "lessonNumber": 1,
      "focalAreaTitle": "FOCAL AREA 1: ...",
      "durationMinutes": ${durationMins},
      "starter": { "minutes": ${starterMins}, "content": "..." },
      "introduction": { "minutes": ${introMins}, "content": "..." },
      "mainLesson": {
        "minutes": ${mainMins},
        "steps": [
          { "stepNumber": 1, "title": "...", "minutes": 15, "content": "..." }
        ]
      },
      "closure": { "minutes": ${closureMins}, "content": "..." },
      "keyAssessment": {
        "formative": {
          "mode": "Class exercise with oral questioning and pair marking",
          "tasks": ["1. ... (DoK 1) [2 marks]"],
          "markScheme": ["1. ... (2 marks)"],
          "totalMarks": 15
        },
        "stp": {
          "mode": "Mini Project / Group Portfolio (Student Transcript Portal)",
          "task": "...",
          "rubric": [
            { "level": "Level 4 (Exceeds / Highly Proficient)", "criteria": "..." },
            { "level": "Level 3 (Meets / Proficient)", "criteria": "..." },
            { "level": "Level 2 (Approaching Proficiency)", "criteria": "..." },
            { "level": "Level 1 (Beginning)", "criteria": "..." }
          ]
        }
      },
      "reflectionPrompts": ["1. ...", "2. ...", "3. ...", "4. ..."],
      "remarks": ""
    }
  ]
}`;
}

const GHANA_LANGUAGE_RULE = `CULTURAL & LANGUAGE RULE:
- Use authentic Ghanaian everyday classroom contexts written in clear standard English (e.g., Kente cloth patterns, Makola or Kejetia market stalls, cocoa farms, trotro fares, Polytank water tanks, school gardens, Ghanaian cedis GH₵, ECG meters, football pitches).
- Use clean Unicode math symbols (×, ÷, °, ², ³, √, π, ∠, sin⁻¹, cos⁻¹, tan⁻¹, θ, ≤, ≥, ≈) and never broken LaTeX commands.
- NEVER invent, guess, or translate words into Twi, Ga, Ewe, Fante, or Dagbani unless the Subject is explicitly a Ghanaian Language.`;

function buildShsLessonPrompt(input: Record<string, unknown>) {
  const yearNum = extractShsYearNum(String(input.className || 'SHS 1 (Year 1)'));
  const suffix = String(input.codeSuffix || '1.1.1');
  const parts = suffix.split('.').filter(Boolean);
  const strandNum = parts[0] || '1';
  const subNum = parts[1] || '1';
  const csCode = `${yearNum}.${strandNum}.${subNum}.CS.1`;
  const loCode = `${yearNum}.${strandNum}.${subNum}.LO.1`;
  const liCode1 = `${yearNum}.${strandNum}.${subNum}.LI.1`;
  const liCode2 = `${yearNum}.${strandNum}.${subNum}.LI.2`;
  const weekNumber = normalizeWeekLabel(input.weekNumber || 'Week 3');
  const weekEnding = formatReadableDate(input.weekEnding);
  const daysCount = Math.min(5, Math.max(1, Number(input.daysPerWeek || 5)));
  const durations = resolveShsDurations(input.lessonDurations, daysCount);
  const durationSummary = formatShsDurationSummary(durations);
  const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].slice(0, daysCount);

  const scheduleGuide = dayNames
    .map((day, idx) => {
      const mins = durations[idx];
      const split = computeActivitySplit(mins);
      return `  * Lesson ${idx + 1}, ${day} (${mins} minutes): Starter (${split.starter} mins) + Activity 1 (${split.activities[0]} mins) + Activity 2 (${split.activities[1]} mins) + Activity 3 (${split.activities[2]} mins) + Lesson Closure (${split.closure} mins) = ${mins} mins EXACTLY.`;
    })
    .join('\n');

  const customLines: string[] = [];
  if (String(input.customContentStandard || '').trim()) {
    customLines.push(`- Teacher-specified Content Standard (MUST honor): ${String(input.customContentStandard).trim()}`);
  }
  if (String(input.customLearningOutcome || '').trim()) {
    customLines.push(`- Teacher-specified Learning Outcome (MUST honor): ${String(input.customLearningOutcome).trim()}`);
  }
  if (String(input.customIndicator || '').trim()) {
    customLines.push(`- Teacher-specified Learning Indicator(s) (MUST honor): ${String(input.customIndicator).trim()}`);
  }
  if (String(input.customEssentialQuestion || '').trim()) {
    customLines.push(`- Teacher-specified Essential Question(s) (MUST include): ${String(input.customEssentialQuestion).trim()}`);
  }
  if (String(input.customKeywords || '').trim()) {
    customLines.push(`- Teacher-specified Keywords (MUST include): ${String(input.customKeywords).trim()}`);
  }
  if (Array.isArray(input.pedagogicalStrategies) && input.pedagogicalStrategies.length > 0) {
    customLines.push(`- Teacher-selected Pedagogical Strategies (MUST use): ${input.pedagogicalStrategies.join(', ')}`);
  }
  if (String(input.tlrs || '').trim()) {
    customLines.push(`- Teacher-specified TLRs (MUST include): ${String(input.tlrs).trim()}`);
  }
  if (String(input.differentiationFocus || '').trim()) {
    customLines.push(`- Teacher-specified Differentiation/Class Need (MUST integrate into HP/P/AP matrix): ${String(input.differentiationFocus).trim()}`);
  }

  return `You are a Senior Ghana Education Service (GES) & NaCCA SHS Curriculum Master Trainer.
Generate an authentic, classroom-ready New 2024+ NaCCA SHS WEEKLY LEARNING PLANNER as STRICT JSON ONLY (no markdown fences, no commentary).

INPUTS:
- School: ${input.schoolName || 'Ghana Senior High School'}
- Teacher: ${input.teacherName || 'Subject Teacher'}
- District: ${input.district || 'Ghana Education Directorate'}
- Form / Class: ${input.className || 'SHS 1 (Year 1)'} (Class Size: ${input.classSize || 42})
- Subject: ${input.subject || 'Core Mathematics'}
- Semester & Week: ${input.term || 'Semester 1'}, ${weekNumber} (Week Ending: ${weekEnding})
- Duration Schedule: ${durationSummary}
- Strand: ${input.strand || 'Core Strand'}
- Sub-Strand: ${input.subStrand || input.topic || 'Core Sub-Strand'}
- Specific Weekly Topic Focus: ${input.topic || input.subStrand || 'Core Concept'}
- Official NaCCA SHS Code Pattern: CS=${csCode}, LO=${loCode}, LI=${liCode1}, ${liCode2}
${customLines.length ? `\nTEACHER CUSTOMIZATIONS (Honor faithfully; auto-generate everything else):\n${customLines.join('\n')}` : ''}

EXACT LESSON TIME SCHEDULE (minutes MUST sum to each lesson's exact duration):
${scheduleGuide}

${GHANA_LANGUAGE_RULE}

STRICT QUALITY RULES:
1. Weekly Overview MUST include:
   - "contentStandards": array starting with "${csCode}: ..."
   - "learningOutcomes": array starting with "${loCode}: ..."
   - "learningIndicators": array of 2–3 distinct indicators starting with "${liCode1}: ...", "${liCode2}: ..."
   - "essentialQuestions": 2–3 genuine thought-provoking inquiry questions
   - "pedagogicalStrategies": 4–6 concrete SHS strategies (e.g., Explicit Teaching, Think-Pair-Share, Talk for Learning, Problem-Based Learning, Scaffolded Practice)
   - "tlrs": specific, realistic resources for ${input.subject} (${input.topic || input.subStrand})
   - "differentiation": FULL 3×3 matrix with keys "content", "process", "product", each having "hp" (Highly Proficient), "p" (Proficient), and "ap" (Approaching Proficiency) with concrete, subject-specific strategies (not vague boilerplate!)
   - "keywords": 6–10 crisp subject terms
2. Every single lesson in "days" (Lessons 1 to ${daysCount}) MUST contain:
   - "lessonNumber", "day", "durationMinutes" matching the exact schedule above
   - "learningIndicators": the specific LI code(s) targeted in that lesson
   - "phase1Starter": engaging warm-up with exact starter duration
   - "activities": EXACTLY 3 timed activities (Activity 1, Activity 2, Activity 3) matching the exact minutes above, where each activity has:
     * "title": concise activity name (e.g. "Guided Derivation & Worked Board Example")
     * "minutes": exact integer matching the schedule above
     * "teacherSteps": array of 2–3 concrete numbered steps with real worked examples, values, or board demonstrations
     * "learnerSteps": array of 2–3 matching numbered learner actions
   - "dokAssessments": array of 3 Depth of Knowledge assessments mapped explicitly to Activity 1, Activity 2, and Activity 3 (each with "duringActivity", "indicatorCode", "dokLevel" 1–4, "dokLabel", and concrete "task" with actual questions/problems!)
   - "lessonClosure": crisp synthesis + preview of next lesson
   - "remarks": "" (MUST remain empty string — teacher writes after teaching!)

Return strictly valid JSON:
{
  "docType": "lesson_plan",
  "formatType": "shs",
  "createdAt": "${new Date().toISOString()}",
  "meta": {
    "schoolName": "${input.schoolName || ''}",
    "teacherName": "${input.teacherName || ''}",
    "district": "${input.district || ''}",
    "term": "${input.term || 'Semester 1'}",
    "weekNumber": "${weekNumber}",
    "weekEnding": "${weekEnding}",
    "className": "${input.className || 'SHS 1 (Year 1)'}",
    "form": "SHS ${yearNum}",
    "classSize": "${input.classSize || '42'}",
    "subject": "${input.subject || 'Core Mathematics'}",
    "lessonDurations": ${JSON.stringify(durations)},
    "duration": "${durationSummary}",
    "strand": "${input.strand || ''}",
    "subStrand": "${input.subStrand || ''}",
    "topic": "${input.topic || ''}",
    "contentStandard": "${csCode}: ...",
    "contentStandards": ["${csCode}: ..."],
    "learningOutcomes": ["${loCode}: ..."],
    "indicator": "${liCode1}: ...",
    "learningIndicators": ["${liCode1}: ...", "${liCode2}: ..."],
    "performanceIndicator": "...",
    "coreCompetencies": ["Critical Thinking and Problem Solving (CP)", "Communication and Collaboration (CC)"],
    "essentialQuestions": ["...", "..."],
    "pedagogicalStrategies": ["...", "..."],
    "tlrs": "...",
    "differentiation": {
      "content": { "hp": "...", "p": "...", "ap": "..." },
      "process": { "hp": "...", "p": "...", "ap": "..." },
      "product": { "hp": "...", "p": "...", "ap": "..." }
    },
    "keywords": ["...", "..."],
    "gesiNotes": "...",
    "reference": "NaCCA / GES New SHS ${input.subject} Curriculum (2024+), Year ${yearNum}"
  },
  "days": [
    {
      "lessonNumber": 1,
      "day": "Monday",
      "durationMinutes": ${durations[0]},
      "focus": "...",
      "learningIndicators": ["${liCode1}: ..."],
      "phase1Starter": "...",
      "activities": [
        {
          "title": "...",
          "minutes": ${computeActivitySplit(durations[0]).activities[0]},
          "teacherSteps": ["1. ...", "2. ..."],
          "learnerSteps": ["1. ...", "2. ..."]
        }
      ],
      "dokAssessments": [
        {
          "duringActivity": "During Activity 1",
          "indicatorCode": "${liCode1}",
          "dokLevel": 2,
          "dokLabel": "Skills / Conceptual Understanding",
          "task": "..."
        }
      ],
      "lessonClosure": "...",
      "remarks": ""
    }
  ]
}`;
}

function buildKgLessonPrompt(input: Record<string, unknown>) {
  const prefix = buildClassPrefix(String(input.className || 'KG 1'));
  const suffix = String(input.codeSuffix || '1.1.1');
  const csCode = `${prefix}.${suffix}`;
  const indCode = `${prefix}.${suffix}.1`;
  const weekNumber = normalizeWeekLabel(input.weekNumber || 'Week 3');
  const weekEnding = formatReadableDate(input.weekEnding);
  const daysCount = Math.min(5, Math.max(1, Number(input.daysPerWeek || 5)));

  const customLines: string[] = [];
  if (String(input.kgTheme || '').trim()) customLines.push(`- Theme (MUST use): ${String(input.kgTheme).trim()}`);
  if (String(input.kgSubTheme || '').trim()) customLines.push(`- Sub-Theme (MUST use): ${String(input.kgSubTheme).trim()}`);
  if (Array.isArray(input.learningCentres) && input.learningCentres.length > 0) {
    customLines.push(`- Selected Learning Centres (MUST focus on): ${input.learningCentres.join(', ')}`);
  }
  if (String(input.fourRsFocus || '').trim()) customLines.push(`- 4Rs Emphasis: ${String(input.fourRsFocus).trim()}`);
  if (String(input.tlrs || '').trim()) customLines.push(`- Teacher TLRs: ${String(input.tlrs).trim()}`);

  return `You are a Senior Ghana Education Service (GES) & NaCCA Early Childhood (Kindergarten) Master Trainer.
Generate an inspection-ready, joyful, play-based Official GES/NaCCA KINDERGARTEN WEEKLY LESSON PLAN as STRICT JSON ONLY (no markdown fences, no commentary).

INPUTS:
- School: ${input.schoolName || 'Ghana KG School'}
- Teacher: ${input.teacherName || 'KG Facilitator'}
- District: ${input.district || 'Ghana Education Directorate'}
- Class: ${input.className || 'KG 1'} (Class Size: ${input.classSize || 35})
- Learning Area / Subject: ${input.subject || 'Our World & Our People (OWOP)'}
- Term & Week: ${input.term || 'Term 1'}, ${weekNumber} (Week Ending: ${weekEnding})
- Days: ${daysCount} days (starting Monday), Duration: ${input.duration || '60 mins / session'}
- Strand: ${input.strand || 'All About Me'}
- Sub-Strand / Weekly Focus: ${input.topic || input.subStrand || 'My Family and Home'}
- Content Standard Code: ${csCode} · Indicator Code: ${indCode}
${customLines.length ? `\nTEACHER CUSTOMIZATIONS:\n${customLines.join('\n')}` : ''}

${GHANA_LANGUAGE_RULE}

STRICT EARLY CHILDHOOD QUALITY RULES:
1. Follow NaCCA KG Play-Based Integrated Learning: Theme + Sub-Theme + 4Rs (Reading, Writing, Arithmetic, Creativity) + Learning Centres/Corners!
2. Populate "learningCentres" with concrete Ghanaian hands-on materials for 4 corners: "dramaticPlay", "literacyCorner", "mathCorner", "creativeArtsCorner".
3. For every day in "days", make activities age-appropriate (ages 4–6, concrete objects, songs, rhymes, picture cards, bottle tops, clay, sand trays — NEVER formal chalk-and-talk lectures!):
   - "phase1Starter": Circle Time (greeting song/rhyme, weather/day chart, picture talk linking to theme)
   - "phase2Main": Indoor Guided Play & Learning Centres Rotation (short mini-lesson + small-group rotation across the 4 corners + inclusion/support for shy or struggling children)
   - "outdoorPlay": Outdoor / Physical Play & Gross Motor Game connected to the theme (e.g. Ampe-inspired counting hop, beanbag toss, nature walk)
   - "phase3Reflection": Storytime / Plenary & Show-and-Tell (children share creations, sing closing rhyme, oral check)
   - "remarks": "" (empty string — teacher fills by hand after class!)

Return strictly valid JSON:
{
  "docType": "lesson_plan",
  "formatType": "kg",
  "createdAt": "${new Date().toISOString()}",
  "meta": {
    "schoolName": "${input.schoolName || ''}",
    "teacherName": "${input.teacherName || ''}",
    "district": "${input.district || ''}",
    "term": "${input.term || 'Term 1'}",
    "weekNumber": "${weekNumber}",
    "weekEnding": "${weekEnding}",
    "className": "${input.className || 'KG 1'}",
    "classSize": "${input.classSize || '35'}",
    "subject": "${input.subject || 'Language & Literacy'}",
    "duration": "${input.duration || '60 mins'}",
    "theme": "...",
    "subTheme": "...",
    "strand": "${input.strand || ''}",
    "subStrand": "${input.subStrand || ''}",
    "topic": "${input.topic || ''}",
    "contentStandard": "${csCode}: ...",
    "indicator": "${indCode}: ...",
    "performanceIndicator": "...",
    "fourRsFocus": "Reading: ... | Writing: ... | Arithmetic: ... | Creativity: ...",
    "learningCentres": {
      "dramaticPlay": "...",
      "literacyCorner": "...",
      "mathCorner": "...",
      "creativeArtsCorner": "..."
    },
    "coreCompetencies": ["Communication and Collaboration (CC)", "Creativity and Innovation (CI)", "Personal Development and Leadership (PL)"],
    "tlrs": "...",
    "reference": "NaCCA / GES Kindergarten Curriculum (${input.className || 'KG 1'})"
  },
  "days": [
    {
      "day": "Monday",
      "focus": "...",
      "phase1Starter": "...",
      "phase2Main": "...",
      "outdoorPlay": "...",
      "phase3Reflection": "...",
      "remarks": ""
    }
  ]
}`;
}

function buildBasicOrJhsLessonPrompt(input: Record<string, unknown>) {
  const isJhs = input.levelKey === 'jhs';
  const formatType = isJhs ? 'jhs' : 'primary';
  const prefix = buildClassPrefix(String(input.className || (isJhs ? 'Basic 7 (JHS 1)' : 'Basic 4')));
  const suffix = String(input.codeSuffix || '1.1.1');
  const csCode = `${prefix}.${suffix}`;
  const indCode = `${prefix}.${suffix}.1`;
  const weekNumber = normalizeWeekLabel(input.weekNumber || 'Week 3');
  const weekEnding = formatReadableDate(input.weekEnding);
  const customTlrs = String(input.tlrs || '').trim();
  const daysCount = Math.min(5, Math.max(1, Number(input.daysPerWeek || 5)));

  const customLines: string[] = [];
  if (String(input.customContentStandard || '').trim()) {
    customLines.push(`- Teacher-specified Content Standard: ${String(input.customContentStandard).trim()}`);
  }
  if (String(input.customIndicator || '').trim()) {
    customLines.push(`- Teacher-specified Indicator: ${String(input.customIndicator).trim()}`);
  }
  if (String(input.differentiationFocus || '').trim()) {
    customLines.push(`- Teacher Differentiation / Special Needs Note: ${String(input.differentiationFocus).trim()}`);
  }

  const levelPedagogy = isJhs
    ? `JHS COMMON CORE PROGRAMME (CCP · B7–B9) PEDAGOGY:
- Use investigative, inquiry-based, practical/lab, ICT-integrated, and real-life Ghanaian problem-solving tasks.
- Include explicit Depth of Knowledge (DoK Level 1–3) formative assessment questions in Phase 2 and BECE-aligned reasoning.`
    : `PRIMARY STANDARDS-BASED CURRICULUM (SBC · B1–B6) PEDAGOGY:
- Use concrete/tactile Teaching & Learning Resources (bottle tops, number cards, drawings, everyday objects), short songs/games in Starter, guided chalkboard examples, and child-friendly oral & written checks.`;

  return `You are a Senior Ghana Education Service (GES) & NaCCA Master Trainer.
Generate an inspection-ready, deeply practical Official GES 3-Phase Weekly Lesson Plan (${
    isJhs ? 'JHS Common Core Programme — B7–B9' : 'Primary Standards-Based Curriculum — B1–B6'
  }) as STRICT JSON ONLY (no markdown fences, no commentary).

INPUTS:
- School: ${input.schoolName}
- Teacher: ${input.teacherName}
- District: ${input.district}
- Class: ${input.className} (Class Size: ${input.classSize || 40})
- Subject: ${input.subject}
- Term & Week: ${input.term || 'Term 1'}, ${weekNumber} (Week Ending: ${weekEnding})
- Days to plan: ${daysCount} days (starting Monday)
- Duration: ${input.duration || '60 mins'}
- Strand: ${input.strand || 'Core Strand'}
- Sub-Strand: ${input.subStrand || input.topic}
- Specific Topic: ${input.topic || input.subStrand}
- Required Content Standard Code: ${csCode}
- Required Indicator Code: ${indCode}
- Core Competencies: ${JSON.stringify(input.competencies || [])}
- TLRs: ${customTlrs ? customTlrs : `AUTO-GENERATE accurate, realistic Teaching & Learning Resources specifically for ${input.subject} (${input.topic || input.subStrand}).`}
${customLines.length ? `\nTEACHER CUSTOMIZATIONS:\n${customLines.join('\n')}` : ''}

${levelPedagogy}

${GHANA_LANGUAGE_RULE}

STRICT QUALITY RULES:
1. "contentStandard" MUST begin with "${csCode}: " and "indicator" MUST begin with "${indCode}: ".
2. Every single day's "phase2Main" MUST be rich, practical, and formatted with newline sections:
   "1. Teaching & Worked Examples: (concrete chalkboard worked examples, real numbers/facts, or step-by-step demonstrations)\\n2. Guided Learner Activity: (pair/group hands-on task)\\n3. Differentiation & GESI: (specific support for struggling learners, extension for fast finishers, gender-inclusive roles)\\n4. Formative Assessment: (2–3 concrete short class exercises${isJhs ? ' tagged with DoK Level 1–3' : ''} with clear expectations)"
3. Every single day's "remarks" MUST be "" (empty string — teachers fill remarks by hand AFTER teaching!).
4. "weekNumber" MUST be "${weekNumber}" and "weekEnding" MUST be "${weekEnding}".

Return strictly valid JSON:
{
  "docType": "lesson_plan",
  "formatType": "${formatType}",
  "createdAt": "${new Date().toISOString()}",
  "meta": {
    "schoolName": "${input.schoolName}",
    "teacherName": "${input.teacherName}",
    "district": "${input.district}",
    "term": "${input.term || 'Term 1'}",
    "weekNumber": "${weekNumber}",
    "weekEnding": "${weekEnding}",
    "className": "${input.className}",
    "classSize": "${input.classSize || '40'}",
    "subject": "${input.subject}",
    "duration": "${input.duration || '60 mins'}",
    "strand": "${input.strand || ''}",
    "subStrand": "${input.subStrand || ''}",
    "topic": "${input.topic || ''}",
    "contentStandard": "${csCode}: ...",
    "indicator": "${indCode}: ...",
    "performanceIndicator": "...",
    "coreCompetencies": ["..."],
    "tlrs": "...",
    "reference": "NaCCA / GES ${input.subject} Curriculum for ${input.className}",
    "gesiNotes": "..."
  },
  "days": [
    {
      "day": "Monday",
      "focus": "...",
      "phase1Starter": "...",
      "phase2Main": "...",
      "phase3Reflection": "...",
      "assessmentCue": "${isJhs ? 'DoK Level 2 (Skills & Concepts)' : 'Oral & Written Check'}",
      "remarks": ""
    }
  ]
}`;
}

function buildSchemePrompt(input: Record<string, unknown>) {
  const prefix = buildClassPrefix(String(input.className || 'Basic 7 (JHS 1)'));
  const weeksCount = Math.min(14, Math.max(8, Number(input.weeksCount || 12)));
  return `You are a Senior Ghana Education Service (GES) & NaCCA Curriculum Specialist.
Generate an official Termly Scheme of Learning as STRICT JSON ONLY for:
- School: ${input.schoolName || 'Ghana School'}
- Teacher: ${input.teacherName || 'Class Teacher'}
- District: ${input.district || 'Accra Metro Education Directorate'}
- Class: ${input.className} (NaCCA code prefix: ${prefix})
- Subject: ${input.subject}
- Term: ${input.term || 'Term 1'}
- Academic Year: ${input.academicYear || '2026 / 2027'}
- Term Start Date: ${input.termStartDate || ''}
- Exact Number of Weeks: ${weeksCount} (Week ${weeksCount - 1} = REVISION & REMEDIATION; Week ${weeksCount} = END OF TERM EXAMINATION)

${GHANA_LANGUAGE_RULE}

Use realistic ${input.subject} NaCCA strands, sub-strands, ${prefix}.x.x.x content standards, ${prefix}.x.x.x.x indicators, and subject-specific Teaching & Learning Resources.

Return strictly valid JSON:
{
  "docType": "scheme",
  "createdAt": "${new Date().toISOString()}",
  "meta": {
    "schoolName": "${input.schoolName || ''}",
    "teacherName": "${input.teacherName || ''}",
    "district": "${input.district || ''}",
    "term": "${input.term || 'Term 1'}",
    "academicYear": "${input.academicYear || '2026 / 2027'}",
    "className": "${input.className || ''}",
    "subject": "${input.subject || ''}"
  },
  "weeks": [
    {
      "week": "Week 1",
      "weekEnding": "18 Sep 2026",
      "strand": "...",
      "subStrand": "...",
      "contentStandard": "${prefix}.1.1.1",
      "indicator": "${prefix}.1.1.1.1",
      "resources": "..."
    }
  ]
}`;
}

function describeDokProfile(profileKey: unknown): { key: string; label: string; rule: string } {
  const key = String(profileKey || 'balanced').toLowerCase();
  if (key === 'foundational') {
    return {
      key: 'foundational',
      label: 'Foundational (DoK 1–2 Focus)',
      rule: 'Target ~40% DoK 1 (Recall & Reproduction), ~45% DoK 2 (Skills & Concepts), ~15% DoK 3 (Strategic Thinking), 0% DoK 4.',
    };
  }
  if (key === 'challenge') {
    return {
      key: 'challenge',
      label: 'BECE / WASSCE Challenge (DoK 2–4)',
      rule: 'Target ~10% DoK 1 (Recall), ~25% DoK 2 (Skills & Concepts), ~40% DoK 3 (Strategic Thinking), ~25% DoK 4 (Extended Thinking / Multi-step Application).',
    };
  }
  return {
    key: 'balanced',
    label: 'Official NaCCA Balanced (DoK 1–4)',
    rule: 'Target ~20% DoK 1 (Recall & Reproduction), ~35% DoK 2 (Skills & Concepts), ~30% DoK 3 (Strategic Thinking), ~15% DoK 4 (Extended Thinking).',
  };
}

function buildExamObjectivesPrompt(input: Record<string, unknown>, startNum: number, count: number) {
  const dok = describeDokProfile(input.dokProfile);
  return `You are a Ghana WAEC (BECE / WASSCE) & GES/NaCCA Chief Examiner.
Generate EXACTLY ${count} genuine, authentic multiple-choice objective questions numbered ${startNum} to ${startNum + count - 1} for:
- Class: ${input.className}
- Subject: ${input.subject}
- Topics Covered (set questions STRICTLY from these topics): ${input.topics}
- Depth of Knowledge (DoK) Cognitive Profile: ${dok.label} — ${dok.rule}

${GHANA_LANGUAGE_RULE}

STRICT RULES:
- Every question MUST be a real, solvable ${input.subject} exam question (for Math/Science include real numbers, calculations, formulas, or Ghanaian cedis GH₵ word problems).
- Assign each question its accurate "topic" (from the Topics Covered list above) and its exact NaCCA "dokLevel" integer (1 = Recall, 2 = Skills/Concepts, 3 = Strategic Thinking, 4 = Extended Thinking) matching the requested DoK cognitive profile!
- NEVER mention "DoK" inside the question text itself (the student paper must stay clean).
- Provide 4 distinct plausible options (no "A." prefix inside the option string), exact correct letter ("A", "B", "C", or "D") balanced across A–D, and a crisp 1-sentence explanation showing the exact answer/working.

Return STRICT JSON ONLY:
{
  "objectives": [
    {
      "number": ${startNum},
      "topic": "...",
      "dokLevel": 2,
      "question": "...",
      "options": ["...", "...", "...", "..."],
      "answer": "B",
      "explanation": "..."
    }
  ]
}`;
}

function buildExamTheoryPrompt(input: Record<string, unknown>, theoryCount: number) {
  const dok = describeDokProfile(input.dokProfile);
  return `You are a Ghana WAEC (BECE / WASSCE) & GES/NaCCA Chief Examiner.
Generate EXACTLY ${theoryCount} authentic structured/theory exam questions (15 marks each) + detailed step-by-step Marking Guide for:
- Class: ${input.className}
- Subject: ${input.subject}
- Topics Covered (set questions STRICTLY from these topics): ${input.topics}
- Depth of Knowledge (DoK) Cognitive Profile: ${dok.label} — ${dok.rule}

${GHANA_LANGUAGE_RULE}

STRICT RULES:
- Every question MUST be a real ${input.subject} theory/problem-solving question (e.g. for Math: real equations, real area/perimeter/fraction/bearing/trigonometry calculations with GH₵ or school garden measurements; for Science: real experiments/processes; for English/Social Studies: real Ghanaian passages/scenarios).
- Assign each question its exact "topic" (from Topics Covered), its dominant "dokLevel" (1–4), AND "partDokLevels" array matching parts (a), (b), (c) — e.g. [1, 2, 3] or [2, 3, 4] so NaCCA cognitive progression is authentic!
- NEVER mention "DoK" inside the student question prompt or parts (keep the student paper clean; DoK appears ONLY in the Teacher's Marking Scheme and Table of Specification).
- Split each question into (a), (b), (c) parts whose mark allocations add up cleanly to 15 marks (format each part ending with "[X marks]").
- In "markingGuide", provide the ACTUAL worked answers, calculations, and exact mark awards (not vague rubrics!).
- VECTOR DIAGRAM SUPPORT: Whenever a question involves bearings, triangles, right-angled elevation/depression, rectangles/plots, cylinders/tanks, circles, or bar charts, include an optional "diagram" object on that question using ONE of these exact shapes:
  * Bearing: {"type":"bearing","placement":"marking_scheme","startLabel":"A","legs":[{"distance":12,"unit":"km","bearingDeg":315,"label":"12 km"},{"distance":8,"unit":"km","bearingDeg":45,"label":"8 km"}],"caption":"Bearing diagram for Question 2"}
  * Right triangle: {"type":"right_triangle","placement":"question","base":"4 m","height":"h","angleDeg":30,"caption":"Angle of elevation"}
  * Triangle: {"type":"triangle","placement":"question","sideA":"90 m","sideB":"70 m","sideC":"c","angleA":"60°","caption":"Triangular plot ABC"}
  * Rectangle: {"type":"rectangle","placement":"question","length":"30 m","width":"18 m","label":"School Garden"}
  * Cylinder: {"type":"cylinder","placement":"question","radius":"r = 1.2 m","height":"h = 1.81 m","caption":"Cylindrical water tank"}
  * Circle: {"type":"circle","placement":"question","radius":"r = 7 cm"}
  * Bar chart: {"type":"bar_chart","placement":"question","yLabel":"Frequency","bars":[{"label":"Mon","value":14},{"label":"Tue","value":20},{"label":"Wed","value":16},{"label":"Thu","value":24}]}
  Use "placement":"marking_scheme" when the question asks the student to DRAW the diagram, or "placement":"question" when given to the student. Omit or set "diagram": null for purely verbal/essay questions.

Return STRICT JSON ONLY:
{
  "theory": [
    {
      "number": 1,
      "topic": "...",
      "dokLevel": 3,
      "partDokLevels": [1, 2, 3],
      "marks": 15,
      "prompt": "...",
      "diagram": null,
      "parts": ["(a) ... [4 marks]", "(b) ... [6 marks]", "(c) ... [5 marks]"],
      "markingGuide": ["(a) ... [4 marks]", "(b) ... [6 marks]", "(c) ... [5 marks]"]
    }
  ]
}`;
}

function clampDok(val: unknown, fallback = 2): 1 | 2 | 3 | 4 {
  const n = Math.round(Number(val));
  if (n >= 1 && n <= 4) return n as 1 | 2 | 3 | 4;
  return fallback as 1 | 2 | 3 | 4;
}

function computeTableOfSpecification(
  objectives: Array<Record<string, unknown>>,
  theory: Array<Record<string, unknown>>,
  fallbackTopicsRaw: string
) {
  const fallbackTopics = String(fallbackTopicsRaw || '')
    .split(/(?:[\n;]+|,(?![^(]*\)))/)
    .map((s) => s.trim())
    .filter(Boolean);

  const rowMap = new Map<string, { topic: string; dok1: number; dok2: number; dok3: number; dok4: number; totalMarks: number }>();

  const ensureRow = (topicLabel: string) => {
    const clean = (topicLabel || fallbackTopics[0] || 'Core Topic').trim();
    const key = clean.toLowerCase();
    if (!rowMap.has(key)) {
      rowMap.set(key, { topic: clean, dok1: 0, dok2: 0, dok3: 0, dok4: 0, totalMarks: 0 });
    }
    return rowMap.get(key)!;
  };

  objectives.forEach((q, idx) => {
    const topic = String(q.topic || fallbackTopics[idx % Math.max(1, fallbackTopics.length)] || 'General Topic');
    const dok = clampDok(q.dokLevel, (idx % 3) + 1);
    const row = ensureRow(topic);
    row[`dok${dok}` as 'dok1' | 'dok2' | 'dok3' | 'dok4'] += 1;
    row.totalMarks += 1;
  });

  theory.forEach((q, idx) => {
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
        row[`dok${d}` as 'dok1' | 'dok2' | 'dok3' | 'dok4'] += mk;
        row.totalMarks += mk;
      });
    } else {
      const d = clampDok(q.dokLevel, 3);
      row[`dok${d}` as 'dok1' | 'dok2' | 'dok3' | 'dok4'] += totalQMarks;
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

async function pickBestGroqModel(apiKey: string): Promise<string> {
  const res = await fetch('https://api.groq.com/openai/v1/models', {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  if (!res.ok) return 'llama-3.1-8b-instant';
  const data = await res.json();
  const ids: string[] = (data?.data || [])
    .filter((m: { active?: boolean; id?: string }) => m && m.active !== false && m.id)
    .map((m: { id: string }) => m.id)
    .filter(
      (id: string) =>
        !/whisper|guard|tts|speech|audio|orpheus|playai|safeguard|embed|rerank|compound/i.test(id)
    );

  const preferred = [
    'openai/gpt-oss-120b',
    'meta-llama/llama-4-maverick-17b-128e-instruct',
    'meta-llama/llama-4-scout-17b-16e-instruct',
    'qwen/qwen3-32b',
    'llama-3.3-70b-versatile',
    'openai/gpt-oss-20b',
    'llama-3.1-8b-instant',
  ];

  for (const p of preferred) {
    if (ids.includes(p)) return p;
  }
  return ids[0] || 'llama-3.1-8b-instant';
}

async function runJsonPrompt(
  provider: { type: 'groq' | 'gemini'; key: string; model?: string },
  prompt: string,
  maxTokens = 7500
) {
  if (provider.type === 'gemini') {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        provider.key
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.35,
            maxOutputTokens: maxTokens,
            responseMimeType: 'application/json',
          },
        }),
      }
    );
    if (!res.ok) throw new Error(`Gemini error (${res.status}): ${await res.text()}`);
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    return extractJsonObject(text);
  }

  const model = provider.model || 'openai/gpt-oss-120b';
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${provider.key}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.35,
      max_tokens: maxTokens,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content:
            'You are a Ghana Education Service (GES) & NaCCA master trainer and WAEC examiner. Always return strictly valid JSON only.',
        },
        { role: 'user', content: prompt },
      ],
    }),
  });
  if (!res.ok) throw new Error(`Groq (${model}) error (${res.status}): ${await res.text()}`);
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content || '';
  return extractJsonObject(text);
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const groqKey = Deno.env.get('GROQ_API_KEY');
    const geminiKey = Deno.env.get('GEMINI_API_KEY');

    if (!groqKey && !geminiKey) {
      return new Response(
        JSON.stringify({
          error: 'Add GROQ_API_KEY or GEMINI_API_KEY in Supabase Edge Function Secrets.',
        }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const provider: { type: 'groq' | 'gemini'; key: string; model?: string } = groqKey
      ? { type: 'groq', key: groqKey, model: await pickBestGroqModel(groqKey) }
      : { type: 'gemini', key: geminiKey! };

    const modelLabel =
      provider.type === 'groq' ? `groq:${provider.model}` : 'gemini-2.5-flash';

    const { docType = 'lesson_plan', input = {} } = await req.json();

    if (docType === 'exam') {
      const mcqCount = Math.min(30, Math.max(5, Number(input.mcqCount || 10)));
      const theoryCount = Math.min(6, Math.max(2, Number(input.theoryCount || 4)));
      const dokMeta = describeDokProfile(input.dokProfile);
      const includeTos = input.includeTos !== false;

      const tasks: Promise<Record<string, unknown>>[] = [];
      if (mcqCount <= 15) {
        tasks.push(runJsonPrompt(provider, buildExamObjectivesPrompt(input, 1, mcqCount), 5500));
      } else {
        const firstHalf = Math.ceil(mcqCount / 2);
        const secondHalf = mcqCount - firstHalf;
        tasks.push(runJsonPrompt(provider, buildExamObjectivesPrompt(input, 1, firstHalf), 5500));
        tasks.push(
          runJsonPrompt(provider, buildExamObjectivesPrompt(input, firstHalf + 1, secondHalf), 5500)
        );
      }
      tasks.push(runJsonPrompt(provider, buildExamTheoryPrompt(input, theoryCount), 6000));

      const results = await Promise.all(tasks);
      const theoryRes = results[results.length - 1];
      const objParts = results.slice(0, results.length - 1);

      const objectives = objParts
        .flatMap((part) => (Array.isArray(part?.objectives) ? part.objectives : []))
        .map((q: Record<string, unknown>, idx: number) => ({
          ...q,
          number: idx + 1,
          dokLevel: clampDok(q.dokLevel, (idx % 3) + 1),
          topic: String(q.topic || '').trim(),
        }));

      const theory = (Array.isArray(theoryRes?.theory) ? theoryRes.theory : []).map(
        (q: Record<string, unknown>, idx: number) => ({
          ...q,
          number: idx + 1,
          marks: Number(q.marks) || 15,
          dokLevel: clampDok(q.dokLevel, 3),
          topic: String(q.topic || '').trim(),
        })
      );

      const totalMarks =
        objectives.length + theory.reduce((sum, q) => sum + (Number(q.marks) || 15), 0);

      const tableOfSpecification = includeTos
        ? computeTableOfSpecification(objectives, theory, String(input.topics || ''))
        : null;

      const examDoc = {
        docType: 'exam',
        generatedBy: modelLabel,
        createdAt: new Date().toISOString(),
        meta: {
          schoolName: input.schoolName || 'Ghana Basic / Senior High School',
          teacherName: input.teacherName || 'Subject Teacher',
          term: input.term || 'End of Term Examination',
          academicYear: input.academicYear || '2026 / 2027',
          className: input.className || 'Basic 7 (JHS 1)',
          subject: input.subject || 'Mathematics',
          duration: input.duration || '1 Hour 45 Minutes',
          totalMarks,
          topicsCovered: input.topics || '',
          dokProfile: dokMeta.key,
          dokProfileLabel: dokMeta.label,
          includeTos,
          customInstructions: String(input.customInstructions || '').trim(),
        },
        objectives,
        theory,
        tableOfSpecification,
      };

      return new Response(JSON.stringify({ document: examDoc }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (docType === 'scheme') {
      const schemeDoc = await runJsonPrompt(provider, buildSchemePrompt(input), 6500);
      schemeDoc.docType = 'scheme';
      schemeDoc.generatedBy = modelLabel;
      return new Response(JSON.stringify({ document: schemeDoc }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // 4-Tier Official Lesson Plan Dispatch (KG | Primary | JHS | SHS Daily | SHS Focal Area T-TEL)
    const levelKey = String(input.levelKey || 'jhs').toLowerCase();
    const isShsFocal = levelKey === 'shs' && String(input.shsTemplate || 'daily') === 'focal_area';
    const prompt = isShsFocal
      ? buildShsFocalAreaPrompt(input)
      : levelKey === 'shs'
        ? buildShsLessonPrompt(input)
        : levelKey === 'kg'
          ? buildKgLessonPrompt(input)
          : buildBasicOrJhsLessonPrompt(input);

    const maxTok = levelKey === 'shs' ? 8192 : 7000;
    const lessonDoc = await runJsonPrompt(provider, prompt, maxTok);

    lessonDoc.docType = 'lesson_plan';
    lessonDoc.formatType = isShsFocal
      ? 'shs_focal'
      : levelKey === 'shs'
        ? 'shs'
        : levelKey === 'kg'
          ? 'kg'
          : levelKey === 'primary'
            ? 'primary'
            : 'jhs';
    lessonDoc.generatedBy = modelLabel;

    if (lessonDoc.meta) {
      lessonDoc.meta.weekNumber = normalizeWeekLabel(input.weekNumber || lessonDoc.meta.weekNumber);
      lessonDoc.meta.weekEnding = formatReadableDate(input.weekEnding || lessonDoc.meta.weekEnding);

      if (isShsFocal) {
        const focalCount = Math.min(3, Math.max(2, Number(input.focalAreasCount || 2)));
        const durationMins = Math.min(180, Math.max(60, Number(input.focalDuration || 120)));
        lessonDoc.meta.duration = `${durationMins} minutes × ${focalCount} Focal Areas`;
        lessonDoc.meta.form =
          lessonDoc.meta.form || `Form ${extractShsYearNum(String(input.className || 'SHS 2'))}`;
        if (Array.isArray(lessonDoc.meta.contentStandards) && lessonDoc.meta.contentStandards.length) {
          lessonDoc.meta.contentStandard = lessonDoc.meta.contentStandards[0];
        }
        if (Array.isArray(lessonDoc.meta.learningIndicators) && lessonDoc.meta.learningIndicators.length) {
          lessonDoc.meta.indicator = lessonDoc.meta.learningIndicators.join('\n');
        }
      } else if (levelKey === 'shs') {
        const daysCount = Math.min(5, Math.max(1, Number(input.daysPerWeek || 5)));
        const durations = resolveShsDurations(input.lessonDurations, daysCount);
        lessonDoc.meta.lessonDurations = durations;
        lessonDoc.meta.duration = formatShsDurationSummary(durations);
        lessonDoc.meta.form =
          lessonDoc.meta.form || `SHS ${extractShsYearNum(String(input.className || 'SHS 1'))}`;
        if (Array.isArray(lessonDoc.meta.contentStandards) && lessonDoc.meta.contentStandards.length) {
          lessonDoc.meta.contentStandard = lessonDoc.meta.contentStandards[0];
        } else if (lessonDoc.meta.contentStandard) {
          lessonDoc.meta.contentStandards = [String(lessonDoc.meta.contentStandard)];
        }
        if (Array.isArray(lessonDoc.meta.learningIndicators) && lessonDoc.meta.learningIndicators.length) {
          lessonDoc.meta.indicator = lessonDoc.meta.learningIndicators.join('\n');
        } else if (lessonDoc.meta.indicator) {
          lessonDoc.meta.learningIndicators = [String(lessonDoc.meta.indicator)];
        }
      } else {
        const prefix = buildClassPrefix(String(input.className || 'Basic 7 (JHS 1)'));
        const suffix = String(input.codeSuffix || '1.1.1');
        const csCode = `${prefix}.${suffix}`;
        const indCode = `${prefix}.${suffix}.1`;
        if (
          lessonDoc.meta.contentStandard &&
          !new RegExp(`^${prefix}\\.\\d`, 'i').test(String(lessonDoc.meta.contentStandard))
        ) {
          lessonDoc.meta.contentStandard = `${csCode}: ${lessonDoc.meta.contentStandard}`;
        }
        if (
          lessonDoc.meta.indicator &&
          !new RegExp(`^${prefix}\\.\\d`, 'i').test(String(lessonDoc.meta.indicator))
        ) {
          lessonDoc.meta.indicator = `${indCode}: ${lessonDoc.meta.indicator}`;
        }
      }
    }

    if (isShsFocal && Array.isArray(lessonDoc.focalLessons)) {
      lessonDoc.focalLessons = lessonDoc.focalLessons.map((fl: Record<string, unknown>, idx: number) => ({
        ...fl,
        lessonNumber: Number(fl.lessonNumber) || idx + 1,
        remarks: '',
      }));
      // Also populate lightweight days summary for Marketplace preview compatibility
      if (!Array.isArray(lessonDoc.days)) {
        lessonDoc.days = lessonDoc.focalLessons.map((fl: Record<string, unknown>, idx: number) => ({
          lessonNumber: Number(fl.lessonNumber) || idx + 1,
          day: `Focal Area ${idx + 1}`,
          focus: String(fl.focalAreaTitle || ''),
          phase1Starter: String((fl.starter as Record<string, unknown>)?.content || ''),
          phase2Main: String((fl.introduction as Record<string, unknown>)?.content || ''),
          phase3Reflection: String((fl.closure as Record<string, unknown>)?.content || ''),
          remarks: '',
        }));
      }
    } else if (Array.isArray(lessonDoc.days)) {
      const daysCount = Math.min(5, Math.max(1, Number(input.daysPerWeek || 5)));
      const durations = levelKey === 'shs' ? resolveShsDurations(input.lessonDurations, daysCount) : [];
      lessonDoc.days = lessonDoc.days.map((d: Record<string, unknown>, idx: number) => {
        if (levelKey === 'shs') {
          const mins = durations[idx] || Number(d.durationMinutes) || 60;
          const acts = Array.isArray(d.activities) ? d.activities : [];
          // Keep backward-compatible flat strings populated alongside rich structured activities
          const flatTeacher = acts
            .map(
              (a: Record<string, unknown>, ai: number) =>
                `Activity ${ai + 1} (${a.minutes || 15} mins) — ${a.title || ''}:\n${
                  Array.isArray(a.teacherSteps) ? a.teacherSteps.join('\n') : String(a.teacherSteps || '')
                }`
            )
            .join('\n\n');
          const flatLearner = acts
            .map(
              (a: Record<string, unknown>, ai: number) =>
                `Activity ${ai + 1}: ${
                  Array.isArray(a.learnerSteps) ? a.learnerSteps.join(' ') : String(a.learnerSteps || '')
                }`
            )
            .join('\n\n');
          return {
            ...d,
            lessonNumber: Number(d.lessonNumber) || idx + 1,
            durationMinutes: mins,
            reflectionPrompts:
              Array.isArray(d.reflectionPrompts) && d.reflectionPrompts.length
                ? d.reflectionPrompts
                : OFFICIAL_SHS_REFLECTION_PROMPTS,
            phase2Main: d.phase2Main || flatTeacher,
            learnerActivities: d.learnerActivities || flatLearner,
            phase3Reflection: d.phase3Reflection || String(d.lessonClosure || ''),
            remarks: '',
          };
        }
        return {
          ...d,
          remarks: '',
        };
      });
    }

    return new Response(JSON.stringify({ document: lessonDoc }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Unexpected server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
