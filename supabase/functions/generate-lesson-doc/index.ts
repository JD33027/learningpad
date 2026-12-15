import "jsr:@supabase/functions-js/edge-runtime.d.ts";

// LearningPad GH v4 — Production GES/NaCCA AI Engine
// Fixes: 2-part parallel generation for 20-30Q exams, strict NaCCA codes, authentic Ghanaian English (no guessed local words),
// structured Phase 2 (Teaching + Worked Examples + GESI + Class Exercises), subject-specific auto-TLRs, and blank post-lesson Remarks.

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

const GHANA_LANGUAGE_RULE = `CULTURAL & LANGUAGE RULE:
- Use authentic Ghanaian everyday classroom contexts written in clear standard English (e.g., Kente cloth patterns, Makola or Kejetia market stalls, cocoa farms, trotro fares, Polytank water tanks, school gardens, Ghanaian cedis GH₵, ECG meters, football pitches).
- NEVER invent, guess, or translate words into Twi, Ga, Ewe, Fante, or Dagbani unless the Subject is explicitly a Ghanaian Language.`;

function buildLessonPrompt(input: Record<string, unknown>) {
  const isShs = input.levelKey === 'shs';
  const prefix = buildClassPrefix(String(input.className || 'Basic 7 (JHS 1)'));
  const suffix = String(input.codeSuffix || '1.1.1');
  const csCode = `${prefix}.${suffix}`;
  const indCode = `${prefix}.${suffix}.1`;
  const weekNumber = normalizeWeekLabel(input.weekNumber || 'Week 3');
  const weekEnding = formatReadableDate(input.weekEnding);
  const customTlrs = String(input.tlrs || '').trim();
  const daysCount = Math.min(5, Math.max(1, Number(input.daysPerWeek || 5)));

  return `You are a Senior Ghana Education Service (GES) & NaCCA Master Trainer.
Generate an inspection-ready, deeply practical ${
    isShs ? 'New 2024+ NaCCA SHS Weekly Learning Planner' : 'Official GES 3-Phase Weekly Lesson Plan'
  } as STRICT JSON ONLY (no markdown fences, no commentary).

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

${GHANA_LANGUAGE_RULE}

STRICT QUALITY RULES:
1. "contentStandard" MUST begin with "${csCode}: " and "indicator" MUST begin with "${indCode}: ".
2. Every single day's "phase2Main" MUST be rich, practical, and formatted with newline sections:
   "1. Teaching & Worked Examples: (include concrete chalkboard worked examples, real numbers/facts, or step-by-step demonstrations)\n2. Guided Learner Activity: (pair/group hands-on task)\n3. Differentiation & GESI: (specific support for struggling learners, extension for fast finishers, gender-inclusive roles)\n4. Formative Assessment: (2–3 concrete short class exercises with clear expectations)"
3. Every single day's "remarks" MUST be "" (empty string — teachers fill remarks by hand AFTER teaching!).
4. "weekNumber" MUST be "${weekNumber}" and "weekEnding" MUST be "${weekEnding}".

Return strictly valid JSON:
{
  "docType": "lesson_plan",
  "formatType": "${isShs ? 'shs' : 'basic_jhs'}",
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
    "keywords": ["..."],
    "essentialQuestions": ["..."],
    "pedagogicalStrategies": ["..."],
    "gesiNotes": "..."
  },
  "days": [
    {
      "day": "Monday",
      "focus": "...",
      "phase1Starter": "...",
      "phase2Main": "...",
      "learnerActivities": "...",
      "phase3Reflection": "...",
      "assessmentCue": "DoK Level 2 (...)",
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
    "schoolName": "${input.schoolName}",
    "teacherName": "${input.teacherName}",
    "district": "${input.district}",
    "term": "${input.term || 'Term 1'}",
    "academicYear": "${input.academicYear || '2026 / 2027'}",
    "className": "${input.className}",
    "subject": "${input.subject}"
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

function buildExamObjectivesPrompt(input: Record<string, unknown>, startNum: number, count: number) {
  return `You are a Ghana WAEC (BECE / WASSCE) & GES Chief Examiner.
Generate EXACTLY ${count} genuine, authentic multiple-choice objective questions numbered ${startNum} to ${startNum + count - 1} for:
- Class: ${input.className}
- Subject: ${input.subject}
- Topics Covered: ${input.topics}

${GHANA_LANGUAGE_RULE}

STRICT RULES:
- Every question MUST be a real, solvable ${input.subject} exam question (for Math/Science include real numbers, calculations, formulas, diagrams-in-words, or Ghanaian cedis GH₵ word problems).
- NEVER write meta/placeholder questions like "Which best defines a core principle of X?" or "Unrelated concept outside X".
- Provide 4 distinct plausible options (no "A." prefix inside the option string), exact correct letter ("A", "B", "C", or "D") balanced across A–D, and a crisp 1-sentence explanation showing the exact answer/working.

Return STRICT JSON ONLY:
{
  "objectives": [
    {
      "number": ${startNum},
      "question": "...",
      "options": ["...", "...", "...", "..."],
      "answer": "B",
      "explanation": "..."
    }
  ]
}`;
}

function buildExamTheoryPrompt(input: Record<string, unknown>, theoryCount: number) {
  return `You are a Ghana WAEC (BECE / WASSCE) & GES Chief Examiner.
Generate EXACTLY ${theoryCount} authentic structured/theory exam questions (15 marks each) + detailed step-by-step Marking Guide for:
- Class: ${input.className}
- Subject: ${input.subject}
- Topics Covered: ${input.topics}

${GHANA_LANGUAGE_RULE}

STRICT RULES:
- Every question MUST be a real ${input.subject} theory/problem-solving question (e.g. for Math: real equations, real area/perimeter/fraction/bearing/trigonometry calculations with GH₵ or school garden measurements; for Science: real experiments/processes; for English/Social Studies: real Ghanaian passages/scenarios).
- NEVER write generic boilerplate like "Clearly define the main concept of X" repeated across questions.
- Split each question into (a), (b), (c) parts whose mark allocations add up cleanly to 15 marks.
- In "markingGuide", provide the ACTUAL worked answers, calculations, and exact mark awards (not vague rubrics!).
- VECTOR DIAGRAM SUPPORT: Whenever a question involves bearings, triangles, right-angled elevation/depression, rectangles/plots, cylinders/tanks, circles, or bar charts, include an optional "diagram" object on that question using ONE of these exact shapes:
  * Bearing: {"type":"bearing","placement":"marking_scheme","startLabel":"A","legs":[{"distance":12,"unit":"km","bearingDeg":315,"label":"12 km"},{"distance":8,"unit":"km","bearingDeg":45,"label":"8 km"}],"caption":"Bearing diagram for Question 2"}
  * Right triangle: {"type":"right_triangle","placement":"question","base":"4 m","height":"h","angleDeg":30,"caption":"Angle of elevation"}
  * Triangle: {"type":"triangle","placement":"question","sideA":"90 m","sideB":"70 m","sideC":"c","angleA":"60°","caption":"Triangular plot ABC"}
  * Rectangle: {"type":"rectangle","placement":"question","length":"30 m","width":"18 m","label":"School Garden"}
  * Cylinder: {"type":"cylinder","placement":"question","radius":"r = 1.2 m","height":"h = 1.81 m","caption":"Cylindrical water tank"}
  * Circle: {"type":"circle","placement":"question","radius":"r = 7 cm"}
  * Bar chart: {"type":"bar_chart","placement":"question","yLabel":"Frequency","bars":[{"label":"Mon","value":14},{"label":"Tue","value":20},{"label":"Wed","value":16},{"label":"Thu","value":24}]}
  Use "placement":"marking_scheme" when the question asks the student to DRAW the diagram (so the student sees a blank sketch box and the Marking Scheme displays the exact solved diagram), or "placement":"question" when the diagram is given to the student. Omit "diagram" for purely verbal/essay questions.

Return STRICT JSON ONLY:
{
  "theory": [
    {
      "number": 1,
      "marks": 15,
      "prompt": "...",
      "diagram": null,
      "parts": ["(a) ... [4 marks]", "(b) ... [6 marks]", "(c) ... [5 marks]"],
      "markingGuide": ["(a) ... [4 marks]", "(b) ... [6 marks]", "(c) ... [5 marks]"]
    }
  ]
}`;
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
  maxTokens = 7000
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

    // EXAMS: Run Objectives (batched up to 15/call) + Theory in parallel so 30-question exams NEVER truncate!
    if (docType === 'exam') {
      const mcqCount = Math.min(30, Math.max(5, Number(input.mcqCount || 10)));
      const theoryCount = Math.min(6, Math.max(2, Number(input.theoryCount || 4)));

      const tasks: Promise<Record<string, unknown>>[] = [];
      if (mcqCount <= 15) {
        tasks.push(runJsonPrompt(provider, buildExamObjectivesPrompt(input, 1, mcqCount), 5000));
      } else {
        const firstHalf = Math.ceil(mcqCount / 2);
        const secondHalf = mcqCount - firstHalf;
        tasks.push(runJsonPrompt(provider, buildExamObjectivesPrompt(input, 1, firstHalf), 5000));
        tasks.push(
          runJsonPrompt(provider, buildExamObjectivesPrompt(input, firstHalf + 1, secondHalf), 5000)
        );
      }
      tasks.push(runJsonPrompt(provider, buildExamTheoryPrompt(input, theoryCount), 5500));

      const results = await Promise.all(tasks);
      const theoryRes = results[results.length - 1];
      const objParts = results.slice(0, results.length - 1);

      const objectives = objParts
        .flatMap((part) => (Array.isArray(part?.objectives) ? part.objectives : []))
        .map((q: Record<string, unknown>, idx: number) => ({
          ...q,
          number: idx + 1,
        }));

      const theory = (Array.isArray(theoryRes?.theory) ? theoryRes.theory : []).map(
        (q: Record<string, unknown>, idx: number) => ({
          ...q,
          number: idx + 1,
          marks: Number(q.marks) || 15,
        })
      );

      const totalMarks =
        objectives.length + theory.reduce((sum, q) => sum + (Number(q.marks) || 15), 0);

      const examDoc = {
        docType: 'exam',
        generatedBy: modelLabel,
        createdAt: new Date().toISOString(),
        meta: {
          schoolName: input.schoolName || 'Ghana Basic / Senior High School',
          teacherName: input.teacherName || 'Subject Teacher',
          term: input.term || 'End of Term Examination',
          className: input.className || 'Basic 7 (JHS 1)',
          subject: input.subject || 'Mathematics',
          duration: input.duration || '1 Hour 45 Minutes',
          totalMarks,
          topicsCovered: input.topics || '',
        },
        objectives,
        theory,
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

    // LESSON PLAN (Basic/JHS or SHS)
    const lessonDoc = await runJsonPrompt(provider, buildLessonPrompt(input), 7000);
    const prefix = buildClassPrefix(String(input.className || 'Basic 7 (JHS 1)'));
    const suffix = String(input.codeSuffix || '1.1.1');
    const csCode = `${prefix}.${suffix}`;
    const indCode = `${prefix}.${suffix}.1`;

    lessonDoc.docType = 'lesson_plan';
    lessonDoc.formatType = input.levelKey === 'shs' ? 'shs' : 'basic_jhs';
    lessonDoc.generatedBy = modelLabel;

    if (lessonDoc.meta) {
      lessonDoc.meta.weekNumber = normalizeWeekLabel(input.weekNumber || lessonDoc.meta.weekNumber);
      lessonDoc.meta.weekEnding = formatReadableDate(input.weekEnding || lessonDoc.meta.weekEnding);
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

    if (Array.isArray(lessonDoc.days)) {
      lessonDoc.days = lessonDoc.days.map((d: Record<string, unknown>) => ({
        ...d,
        remarks: '',
      }));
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
