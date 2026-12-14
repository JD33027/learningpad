import "jsr:@supabase/functions-js/edge-runtime.d.ts";

// LearningPad GH — Multi-Provider Free-Tier AI Edge Function (Auto-selecting Groq Free Tier OR Gemini 2.5 Flash)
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

function buildPrompt(docType: string, input: Record<string, unknown>) {
  const isShs = input.levelKey === 'shs';

  if (docType === 'scheme') {
    return `You are a Senior Ghana Education Service (GES) & NaCCA Curriculum Specialist.
Generate an official Termly Scheme of Learning as STRICT JSON ONLY (no markdown, no explanation) for:
- School: ${input.schoolName || 'Ghana School'}
- Teacher: ${input.teacherName || 'Class Teacher'}
- District: ${input.district || 'Accra Metro Education Directorate'}
- Class: ${input.className}
- Subject: ${input.subject}
- Term: ${input.term}
- Academic Year: ${input.academicYear}
- Number of Weeks: ${input.weeksCount || 12} (second-to-last week = REVISION & REMEDIATION; last week = END OF TERM EXAMINATION)

Return JSON matching this exact structure:
{
  "docType": "scheme",
  "generatedBy": "live_ai",
  "createdAt": "${new Date().toISOString()}",
  "meta": {
    "schoolName": "...",
    "teacherName": "...",
    "district": "...",
    "term": "...",
    "academicYear": "...",
    "className": "...",
    "subject": "..."
  },
  "weeks": [
    {
      "week": "Week 1",
      "weekEnding": "DD MMM YYYY",
      "strand": "...",
      "subStrand": "...",
      "contentStandard": "B7.1.1.1",
      "indicator": "B7.1.1.1.1",
      "resources": "NaCCA Curriculum, charts, local samples"
    }
  ]
}`;
  }

  if (docType === 'exam') {
    return `You are a Ghana WAEC (BECE / WASSCE) & GES Chief Examiner.
Generate a realistic, culturally Ghanaian, classroom-ready Examination Paper + Official Marking Scheme as STRICT JSON ONLY (no markdown, no explanation):
- School: ${input.schoolName || 'Ghana School'}
- Teacher: ${input.teacherName || 'Subject Teacher'}
- Class: ${input.className}
- Subject: ${input.subject}
- Exam Title: ${input.term || 'End of Term Examination'}
- Topics Covered: ${input.topics}
- Objective Questions Count: ${input.mcqCount || 10} (4 distinct options A-D each, real subject questions with real numbers/facts — NO generic placeholder text!)
- Theory Questions Count: ${input.theoryCount || 4} (each 15 marks, split into (a), (b), (c) parts with exact mark allocations)
- Duration: ${input.duration || '1 Hour 45 Minutes'}

Return JSON matching this exact structure:
{
  "docType": "exam",
  "generatedBy": "live_ai",
  "createdAt": "${new Date().toISOString()}",
  "meta": {
    "schoolName": "...",
    "teacherName": "...",
    "term": "...",
    "className": "...",
    "subject": "...",
    "duration": "...",
    "totalMarks": 70,
    "topicsCovered": "..."
  },
  "objectives": [
    {
      "number": 1,
      "question": "...",
      "options": ["Option A text", "Option B text", "Option C text", "Option D text"],
      "answer": "B",
      "explanation": "Brief accurate explanation"
    }
  ],
  "theory": [
    {
      "number": 1,
      "marks": 15,
      "prompt": "...",
      "parts": ["(a) ... [4 marks]", "(b) ... [6 marks]", "(c) ... [5 marks]"],
      "markingGuide": ["(a) ...", "(b) ...", "(c) ..."]
    }
  ]
}`;
  }

  return `You are a Senior Ghana Education Service (GES) & NaCCA Master Trainer.
Generate an inspection-ready, deeply practical ${
    isShs ? 'New 2024+ NaCCA SHS Weekly Learning Planner' : 'Official GES 3-Phase Weekly Lesson Plan'
  } as STRICT JSON ONLY (no markdown, no explanation) for:
- School: ${input.schoolName}
- Teacher: ${input.teacherName}
- District: ${input.district}
- Class: ${input.className} (Class Size: ${input.classSize || 40})
- Subject: ${input.subject}
- Term & Week: ${input.term}, ${input.weekNumber} (Week Ending: ${input.weekEnding})
- Days to plan: ${input.daysPerWeek || 5} days (starting Monday)
- Duration: ${input.duration || '60 mins'}
- Strand: ${input.strand}
- Sub-Strand: ${input.subStrand}
- Specific Topic: ${input.topic}
- Core Competencies: ${JSON.stringify(input.competencies || [])}
- TLRs: ${input.tlrs || 'NaCCA Curriculum, Manila cards, chalkboard'}

Include genuine Ghanaian everyday examples, real worked chalkboard examples/problems, concrete GESI differentiation, and specific assessment exercises — never generic filler.
Return JSON matching this exact structure:
{
  "docType": "lesson_plan",
  "formatType": "${isShs ? 'shs' : 'basic_jhs'}",
  "generatedBy": "live_ai",
  "createdAt": "${new Date().toISOString()}",
  "meta": {
    "schoolName": "...",
    "teacherName": "...",
    "district": "...",
    "term": "...",
    "weekNumber": "...",
    "weekEnding": "...",
    "className": "...",
    "classSize": "...",
    "subject": "...",
    "duration": "...",
    "strand": "...",
    "subStrand": "...",
    "topic": "...",
    "contentStandard": "...",
    "indicator": "...",
    "performanceIndicator": "...",
    "coreCompetencies": ["..."],
    "tlrs": "...",
    "reference": "...",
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
      "remarks": "Lesson delivered as planned."
    }
  ]
}`;
}

async function callGemini(apiKey: string, prompt: string) {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
      apiKey
    )}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.35,
          responseMimeType: 'application/json',
        },
      }),
    }
  );
  if (!res.ok) {
    throw new Error(`Gemini error (${res.status}): ${await res.text()}`);
  }
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  return { doc: extractJsonObject(text), modelUsed: 'gemini-2.5-flash' };
}

async function pickBestGroqModel(apiKey: string): Promise<string> {
  const res = await fetch('https://api.groq.com/openai/v1/models', {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  if (!res.ok) {
    return 'llama-3.1-8b-instant';
  }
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

async function callGroq(apiKey: string, prompt: string) {
  const model = await pickBestGroqModel(apiKey);
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.35,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content:
            'You are a Ghana Education Service (GES) & NaCCA master trainer. Always return a single strictly valid JSON object with no markdown fences.',
        },
        { role: 'user', content: prompt },
      ],
    }),
  });
  if (!res.ok) {
    throw new Error(`Groq (${model}) error (${res.status}): ${await res.text()}`);
  }
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content || '';
  return { doc: extractJsonObject(text), modelUsed: `groq:${model}` };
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
          error:
            'Add GROQ_API_KEY (free at console.groq.com) or GEMINI_API_KEY in Supabase Edge Function Secrets.',
        }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { docType = 'lesson_plan', input = {} } = await req.json();
    const prompt = buildPrompt(docType, input);

    let result;
    if (groqKey) {
      result = await callGroq(groqKey, prompt);
    } else if (geminiKey) {
      result = await callGemini(geminiKey, prompt);
    }

    if (!result) {
      throw new Error('No AI provider returned a document.');
    }

    result.doc.generatedBy = result.modelUsed;

    return new Response(JSON.stringify({ document: result.doc }), {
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
