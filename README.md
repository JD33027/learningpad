# LearningPad GH — Official GES & NaCCA Lesson Planner & Exam Studio

Mobile-first web application built for Ghanaian teachers (KG, Primary B1–B6, JHS B7–B9 CCP, and New 2024+ SHS Learning Planner).

## Core Features
- **Weekly Lesson Plan Generator**: Automatically switches between the official **GES 3-Phase Weekly Matrix** (Basic/JHS) and the **New NaCCA SHS Learning Planner** (Keywords, Essential Questions, Pedagogy, GESI, Teacher/Learner Activities, DoK).
- **12-Week Scheme of Learning**: Generates termly Week 1–12 tables including Revision and End-of-Term Examination weeks.
- **Exam & SBA Generator**: Creates Section A Objectives (A–D), Section B Theory questions, and a separate **Official Marking Scheme**.
- **Real Microsoft Word (`.docx`) & Print-Ready PDF Export**: Generated cleanly right inside the browser (zero server costs).
- **Paystack Ghana MoMo Top-Up**: Ready for MTN MoMo, Telecel Cash, AT Money, and cards starting from GHS 5.

## Zero-Cost Launch Stack (GHS 0 / Month)
1. **Frontend Hosting**: Netlify Free Tier (`npm run build` -> `dist`)
2. **Database & Auth**: Supabase Free Tier (run `supabase/schema.sql`)
3. **AI Engine**: Google Gemini 2.5 Flash Free Tier — get a free API key at [Google AI Studio](https://aistudio.google.com/apikey), add it as `GEMINI_API_KEY` in Supabase Edge Function Secrets, and deploy `supabase/functions/generate-lesson-doc/index.ts`.
4. **Payments**: Paystack Ghana (0 monthly fee; pay only standard transaction fee on MoMo payments).

## Run Locally
```bash
npm install
npm run dev
```
