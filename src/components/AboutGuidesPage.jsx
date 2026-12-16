import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  BookOpen,
  Compass,
  FileText,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  ShieldCheck,
  Users,
  Store,
  Smartphone,
  GraduationCap,
  Table2,
  Coins,
  ArrowRight,
  Lock,
} from 'lucide-react';

const SECTIONS = [
  { id: 'about', label: 'About', icon: GraduationCap },
  { id: 'guides', label: 'Guides', icon: Compass },
  { id: 'nacca', label: 'GES / NaCCA Ref', icon: Table2 },
  { id: 'faq', label: 'FAQ', icon: HelpCircle },
];

const GUIDES = [
  {
    id: 'lesson-plans',
    tag: 'Studio · 3 Taps',
    title: 'How to Draft Official Lesson Plans (KG, Primary, JHS & SHS 2024+)',
    summary:
      'Generate ready-to-print weekly notes matched to your exact Ghana Education Service level — or customize durations and codes step by step.',
    steps: [
      'Choose your level: KG (Play-Based), Primary (SBC B1–B6), JHS (CCP B7–B9), or SHS (New 2024+ Weekly Learning Planner).',
      'Pick your Class, Subject (or choose "Other / Type Any Subject"), and tap a NaCCA Strand chip or enter your weekly topic.',
      'Instant Auto-Draft: Tap "Draft Official Lesson Plan" right away to let LearningPad fill all standards, worked examples, differentiation, and activities cleanly.',
      'Optional Step-by-Step Customizer: Tap "Customize (Optional)" before drafting to set exact SHS lesson durations (e.g. 80, 80, 60, 60, 60 mins), custom CS/LO/LI codes, KG Learning Centres, Pedagogical Strategies, or local TLRs. Leave anything blank to auto-fill.',
      'Tap any text directly on the generated paper sheet to edit before downloading editable Microsoft Word (.docx) or printing to PDF.',
    ],
  },
  {
    id: 'dok-exams',
    tag: 'Exams & SBA',
    title: 'How to Set DoK 1–4 Exams & NaCCA Table of Specification',
    summary:
      'Build clean student exam papers with WAEC-style vector diagrams and an automatic Teacher Marking Scheme + Test Blueprint.',
    steps: [
      'Open the "Exams & SBA" tab, select your Level, Class, and Subject.',
      'Tap the topics you taught this term (or type your own list separated by commas or semicolons) — every question is set strictly from those topics.',
      'Pick your Depth of Knowledge (DoK) Cognitive Profile: Balanced (Official NaCCA DoK 1–4), Foundational (DoK 1–2), or Exam Rigour (BECE/WASSCE DoK 2–4).',
      'Optionally open "Customize (Optional)" to edit the exam heading, Academic Year, custom candidate instructions, or toggle the NaCCA Table of Specification (ON by default).',
      'The Student Paper stays 100% clean (no DoK spoilers). The Teacher Copy Marking Scheme prints on a separate page with [DoK 1]–[DoK 4] tags and the exact Topic × DoK marks & percentage table.',
    ],
  },
  {
    id: 'staffroom',
    tag: 'Schools & HODs',
    title: 'How to Run Your Digital School Staffroom & HOD Vetting',
    summary:
      'Link colleagues with one 6-character code for shared School Crest stationery, a Free Internal School Vault, Digital Vetting Stamps, Notices, and a Shared Credit Pool.',
    steps: [
      'Go to Profile → School & ID, upload your School Crest, select your Region & MMDA (all 261 districts), and save.',
      'Open Profile → Staffroom and click "Create School Staffroom Code". You become the School Lead / Headteacher and get a 6-character code (e.g. A7F3B9) to share in your staff WhatsApp group.',
      'When colleagues enter that code, they automatically inherit your School Crest, District, Circuit, and Headteacher letterhead.',
      'Free School Vault vs Private Vetting: Your personal Library is always 100% private. Click "School Vault" on any sheet to share it freely with co-staff, OR click "Submit Vetting" to send it privately to your Headteacher/HOD only.',
      'Digital Vetting Stamp: Headteachers and designated HODs inspect submissions on their phone, write remarks, and tap "Approve & Stamp" — printing an official "Digitally Vetted & Approved" box directly onto the Word & PDF sheet.',
      'Shared School Credit Pool: Top up a School Staff Pack via MoMo (e.g. 500 Shared Credits for GHS 350). Every connected teacher draws from the school pool automatically before touching personal credits.',
    ],
  },
  {
    id: 'market',
    tag: '80% MoMo Payouts',
    title: 'How to Sell Your Exams, Schemes & Notes on Staffroom Market',
    summary:
      'Turn your best vetted mock exams and term notes into direct MTN MoMo, Telecel Cash, or Ghana Bank income — you keep 80% of every sale.',
    steps: [
      'Connect Payout Wallet First: Open Market → My Store (or Profile → Wallet), pick MTN MoMo, Telecel Cash, AT Money, or any Ghana Bank, enter your number (your account name verifies automatically via Paystack), and link your subaccount.',
      'Tap "+ Sell" (or click "Sell (80%)" directly on any generated sheet or Library item).',
      'Choose "From My Library" to sell a LearningPad sheet (editable Word + PDF) OR "Upload Word / PDF" to sell your own prepared mock exam.',
      'Automatic Anti-Copy Previews: LearningPad automatically creates a watermarked, bottom-blurred Page 1 preview image hosted on fast CDN so buyers verify quality safely without stealing your full file.',
      'Set your price (GHS 5–500) and tap Publish. Share your direct "?listing=..." link on WhatsApp — when a colleague pays via MoMo, Paystack settles 80% straight to your wallet automatically.',
    ],
  },
  {
    id: 'install-phone',
    tag: 'Mobile App (PWA)',
    title: 'How to Install LearningPad GH on Your Android or iPhone',
    summary:
      'Pin LearningPad to your phone home screen so it opens full-screen like a native app and loads fast on MTN/Telecel data.',
    steps: [
      'Android (Chrome): Open learningpad.vercel.app → tap the "Install App" button in the top header (or tap Chrome menu ⋮ → "Install app" / "Add to Home screen").',
      'iPhone / iPad (Safari): Open learningpad.vercel.app in Safari → tap the Share icon (square with arrow) → scroll down and tap "Add to Home Screen".',
      'Sign in with Google or Email Magic Link so every Lesson Plan, Scheme, Exam, and School Crest syncs automatically between your phone and any printing café computer.',
    ],
  },
];

const FAQS = [
  {
    q: 'Will my Headteacher, HOD, or SISO accept LearningPad documents for inspection?',
    a: 'Yes. Every sheet follows official GES & NaCCA formats: KG Play-Based plans with 4Rs & Learning Centres, Primary SBC (B1–B6) and JHS CCP (B7–B9) 3-Phase Weekly Matrices with blank post-lesson Remarks, and the New 2024+ NaCCA SHS Weekly Learning Planner (CS/LO/LI codes, HP/P/AP Differentiation Matrix, parallel Teacher vs Learner Activities 1–3, DoK 1–4 Assessments, and 4 Official Reflection Prompts) plus Headteacher/HOD vetting blocks.',
  },
  {
    q: 'Can I edit the generated document on my phone or computer before printing?',
    a: 'Yes! First, you can tap any text directly on the live paper preview to edit before exporting. Second, every download exports as a clean, unlocked Microsoft Word (.docx) file that opens cleanly in Microsoft Word, WPS Office, or Google Docs so you can tweak anything anytime.',
  },
  {
    q: 'Can colleagues in my School Staffroom see my private files or files I am selling?',
    a: 'No. Your personal Library is 100% private. Co-staff only see documents you intentionally click "School Vault" on. Documents submitted via "Submit Vetting" are visible strictly to you and your Headteacher/HODs. Paid Marketplace listings remain locked behind Paystack MoMo so nobody can download them without paying.',
  },
  {
    q: 'What happens if my phone browser reloads while approving an MTN MoMo prompt?',
    a: 'You will never lose a payment. LearningPad uses both automatic browser recovery and a server-side Paystack webhook so your credits, School Pool, or purchased Marketplace file still unlock automatically even if your browser refreshes or closes mid-payment.',
  },
  {
    q: 'How do School Pool Credits work compared to personal credits?',
    a: 'When your school tops up a Shared School Pool (e.g. GHS 350 for 500 shared credits), every connected teacher at that school automatically draws from the school pool first when drafting Lesson Plans, Schemes, or Exams — leaving personal credits untouched and removing footer watermarks for the whole staff. When the pool hits 0, teachers seamlessly fall back to personal credits.',
  },
  {
    q: 'How much does LearningPad GH cost to start?',
    a: 'Every new teacher starts with free trial credits + 4 free sample sheets (0 credits) to test the Word & PDF quality first. Personal MoMo credit packs start from GHS 5 (8 credits), Monthly Pass is GHS 25 (50 credits), Full Term Pass is GHS 60 (250 credits), and you earn +5 free credits every time a colleague signs in through your referral link.',
  },
];

export default function AboutGuidesPage({
  initialSection = 'about',
  onBack,
  onOpenLegal,
  onNavigateTab,
}) {
  const [section, setSection] = useState(initialSection || 'about');
  const [openGuideId, setOpenGuideId] = useState(GUIDES[0].id);
  const [openFaqIdx, setOpenFaqIdx] = useState(0);

  useEffect(() => {
    if (initialSection) setSection(initialSection);
  }, [initialSection]);

  return (
    <div className="lp-desk-surface min-h-screen text-[var(--lp-text)]">
      <div className="lp-geo-ribbon w-full" />

      {/* Top Sticky Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--lp-border)] bg-[var(--lp-surface)]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-bg)] px-3 py-1.5 text-xs font-bold text-[var(--lp-text)] transition hover:border-emerald-600"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Studio</span>
            </button>
            <div className="hidden items-center gap-2 sm:flex">
              <img
                src="/logo.png"
                alt="LearningPad GH"
                className="h-7 w-7 rounded-lg border border-emerald-900/20 object-cover"
              />
              <span className="lp-display text-base text-[var(--lp-text)]">
                LearningPad GH
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onNavigateTab?.('lesson')}
              className="rounded-xl bg-emerald-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-600"
            >
              Start Drafting →
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 pb-16 sm:px-6 sm:py-8">
        {/* Clean Institutional Hero Header */}
        <section className="relative overflow-hidden rounded-2xl border border-emerald-700/35 bg-gradient-to-br from-[#062C22] via-[#093A2E] to-[#07261E] p-5 text-white shadow-lg sm:rounded-3xl sm:p-8">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-400/15 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-300">
            Official Educator Handbook · Ghana GES &amp; NaCCA
          </span>
          <h1 className="lp-display mt-3 text-2xl leading-tight sm:text-4xl">
            Built for Ghanaian Teachers, HODs &amp; Schools.
          </h1>
          <p className="mt-2 max-w-2xl text-xs leading-relaxed text-emerald-100/90 sm:text-sm">
            Prepare inspection-ready Lesson Plans (KG, Primary, JHS &amp; New 2024+ SHS), 12-Week Schemes of Learning, and DoK-aligned Examinations in editable Microsoft Word (`.docx`) &amp; PDF — then collaborate in your School Staffroom or earn 80% on the Staffroom Market.
          </p>

          {/* 4-Tab Pill Bar */}
          <div className="mt-5 grid grid-cols-2 gap-1.5 rounded-xl border border-white/15 bg-black/25 p-1.5 sm:grid-cols-4">
            {SECTIONS.map((s) => {
              const Icon = s.icon;
              const active = section === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSection(s.id)}
                  className={`relative flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
                    active ? 'text-slate-950' : 'text-emerald-100/80 hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="aboutSectionPill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-amber-400 shadow-xs"
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5" />
                  <span className="relative z-10">{s.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        <AnimatePresence mode="wait">
          {/* TAB 1: ABOUT LEARNINGPAD GH */}
          {section === 'about' && (
            <motion.div
              key="sec-about"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="space-y-5"
            >
              <div className="lp-panel space-y-4 rounded-2xl p-5 sm:p-7">
                <h2 className="lp-display text-xl text-[var(--lp-text)] sm:text-2xl">
                  Why LearningPad GH Exists
                </h2>
                <p className="text-sm leading-relaxed text-[var(--lp-muted)]">
                  Across Ghana&apos;s 16 regions and 261 MMDAs, dedicated teachers spend hours every Sunday night manually formatting NaCCA weekly lesson notes, schemes of learning, exam papers, and marking schemes — often re-typing tables from scratch before Monday morning vetting.
                </p>
                <p className="text-sm leading-relaxed text-[var(--lp-muted)]">
                  <strong className="text-[var(--lp-text)]">LearningPad GH</strong> is a purpose-built teacher studio engineered around real Ghana Education Service (GES) and NaCCA templates — giving educators clean, editable Microsoft Word (`.docx`) and print-ready PDF sheets in seconds, while empowering schools to collaborate digitally and teachers to monetize their best vetted resources.
                </p>

                <div className="grid gap-3 pt-2 sm:grid-cols-2 lg:grid-cols-3">
                  {[
                    {
                      icon: BookOpen,
                      title: '4-Tier Official Lesson Planners',
                      desc: 'Distinct formats for KG (Play-Based & 4Rs), Primary (SBC B1–B6), JHS (CCP B7–B9), and New 2024+ SHS (CS/LO/LI, HP/P/AP Matrix & DoK).',
                    },
                    {
                      icon: Table2,
                      title: 'DoK 1–4 Exams & Blueprints',
                      desc: 'Clean student question papers with WAEC vector diagrams, plus separate Marking Schemes with DoK tags & NaCCA Table of Specification.',
                    },
                    {
                      icon: FileText,
                      title: 'Editable Microsoft Word (.docx)',
                      desc: 'Every document exports as an unlocked Word file that opens cleanly in Microsoft Word, WPS Office, or printing cafés nationwide.',
                    },
                    {
                      icon: Users,
                      title: 'Digital School Staffroom',
                      desc: 'One 6-character code shares your School Crest, Free Internal Vault, Digital HOD/Headteacher Vetting Stamps, Notices & Shared Credit Pool.',
                    },
                    {
                      icon: Store,
                      title: 'Staffroom Market (80% Payouts)',
                      desc: 'Sell vetted exams & notes via Paystack MoMo. Automatic watermarked Page 1 previews protect your work; 80% settles directly to your wallet.',
                    },
                    {
                      icon: ShieldCheck,
                      title: 'Private & Secure by Design',
                      desc: 'Personal Libraries stay strictly private. Server-verified Paystack MoMo + webhooks protect every cedi and every download.',
                    },
                  ].map((card) => {
                    const Icon = card.icon;
                    return (
                      <div
                        key={card.title}
                        className="rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-subtle)] p-4"
                      >
                        <Icon className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
                        <h3 className="mt-2.5 text-sm font-bold text-[var(--lp-text)]">
                          {card.title}
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-[var(--lp-muted)]">
                          {card.desc}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Quick CTA Strip */}
              <div className="lp-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
                <div>
                  <p className="text-sm font-bold text-[var(--lp-text)]">
                    Want to see how every feature works step by step?
                  </p>
                  <p className="text-xs text-[var(--lp-muted)]">
                    Read our 5 plain-English teacher playbooks or jump straight into the Studio.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setSection('guides')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-bg)] px-4 py-2 text-xs font-bold text-[var(--lp-text)] hover:border-emerald-600"
                  >
                    <Compass className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Open Teacher Guides</span>
                  </button>
                  <button
                    type="button"
                    onClick={onBack}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-600"
                  >
                    <span>Open Studio</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {/* TAB 2: STEP-BY-STEP TEACHER GUIDES */}
          {section === 'guides' && (
            <motion.div
              key="sec-guides"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="space-y-3"
            >
              {GUIDES.map((g, idx) => {
                const isOpen = openGuideId === g.id;
                return (
                  <div
                    key={g.id}
                    className="lp-panel overflow-hidden rounded-2xl transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenGuideId(isOpen ? '' : g.id)}
                      className="flex w-full items-start justify-between gap-3 p-4 text-left sm:p-5"
                    >
                      <div className="min-w-0">
                        <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                          Guide {idx + 1} · {g.tag}
                        </span>
                        <h3 className="mt-1.5 text-sm font-bold text-[var(--lp-text)] sm:text-base">
                          {g.title}
                        </h3>
                        <p className="mt-0.5 text-xs text-[var(--lp-muted)]">{g.summary}</p>
                      </div>
                      <span className="mt-1 shrink-0 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-bg)] p-1.5 text-[var(--lp-muted)]">
                        {isOpen ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </span>
                    </button>

                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.22 }}
                          className="overflow-hidden"
                        >
                          <ol className="space-y-2.5 border-t border-[var(--lp-border)] bg-[var(--lp-subtle)] p-4 sm:p-5">
                            {g.steps.map((st, si) => (
                              <li key={si} className="flex items-start gap-2.5 text-xs leading-relaxed text-[var(--lp-text)] sm:text-sm">
                                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-[10px] font-bold text-white">
                                  {si + 1}
                                </span>
                                <span>{st}</span>
                              </li>
                            ))}
                          </ol>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </motion.div>
          )}

          {/* TAB 3: GES / NaCCA & DoK QUICK REFERENCE */}
          {section === 'nacca' && (
            <motion.div
              key="sec-nacca"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="space-y-5"
            >
              {/* 4-Tier Structure Comparison */}
              <div className="lp-panel space-y-4 rounded-2xl p-5 sm:p-6">
                <div>
                  <h2 className="lp-display text-xl text-[var(--lp-text)]">
                    Official 4-Tier GES / NaCCA Lesson Formats
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--lp-muted)]">
                    LearningPad automatically switches your sheet structure to match the exact class level you choose.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    {
                      level: 'Kindergarten (KG 1 – KG 2)',
                      codes: 'K1.x.x.x.x / K2.x.x.x.x',
                      points: [
                        'Theme & Sub-Theme + 4Rs (Reading, Writing, Arithmetic, Creativity)',
                        '4 Learning Centres / Corners (Dramatic Play, Literacy, Math, Creative Arts)',
                        'Circle Time Songs → Centres Rotation → Outdoor Play → Storytime',
                      ],
                    },
                    {
                      level: 'Primary (Basic 1 – Basic 6 · SBC)',
                      codes: 'B1.x.x.x.x – B6.x.x.x.x',
                      points: [
                        'Standards-Based Curriculum (SBC) 3-Phase Weekly Matrix',
                        'Songs/games starter + concrete/tactile local TLRs & board examples',
                        'Differentiation & GESI + oral/written checks + blank Remarks',
                      ],
                    },
                    {
                      level: 'Junior High School (B7 – B9 · CCP)',
                      codes: 'B7.x.x.x.x – B9.x.x.x.x',
                      points: [
                        'Common Core Programme (CCP) 3-Phase Weekly Matrix',
                        'Investigative, lab, ICT & real-life Ghanaian problem-solving tasks',
                        'DoK Level 1–3 formative class exercises + BECE readiness',
                      ],
                    },
                    {
                      level: 'Senior High School (SHS 1 – 3 · 2024+)',
                      codes: 'Year.x.x.CS.# · LO.# · LI.#',
                      points: [
                        'Semester schedule + variable daily durations (e.g. 80, 80, 60, 60, 60 mins)',
                        'Full 3×3 Differentiation Matrix (Content · Process · Product × HP / P / AP)',
                        'Parallel Teacher vs Learner Activities 1–3 + DoK 1–4 + 4 Official Reflection Prompts',
                      ],
                    },
                  ].map((tier) => (
                    <div
                      key={tier.level}
                      className="rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-subtle)] p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-[var(--lp-text)]">{tier.level}</h3>
                        <span className="font-mono-code rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                          {tier.codes}
                        </span>
                      </div>
                      <ul className="space-y-1.5 text-xs text-[var(--lp-muted)]">
                        {tier.points.map((pt, i) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>

              {/* DoK Levels 1-4 Guide */}
              <div className="lp-panel space-y-4 rounded-2xl p-5 sm:p-6">
                <div>
                  <h2 className="lp-display text-xl text-[var(--lp-text)]">
                    NaCCA Depth of Knowledge (DoK Levels 1–4) Guide
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--lp-muted)]">
                    Used across LearningPad Exams, Marking Schemes, and automatic Tables of Specification (Test Blueprints).
                  </p>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    {
                      level: 'DoK 1',
                      name: 'Recall & Reproduction',
                      target: '~20% Balanced',
                      desc: 'Define, state, list, identify facts, recall basic formulas or vocabulary.',
                      tint: 'border-slate-400/30 bg-slate-500/8',
                    },
                    {
                      level: 'DoK 2',
                      name: 'Skills & Concepts',
                      target: '~35% Balanced',
                      desc: 'Classify, compare, summarize, apply formulas to routine 2-step problems.',
                      tint: 'border-emerald-500/30 bg-emerald-500/8',
                    },
                    {
                      level: 'DoK 3',
                      name: 'Strategic Thinking',
                      target: '~30% Balanced',
                      desc: 'Analyse, justify, critique, solve non-routine multi-step BECE/WASSCE tasks.',
                      tint: 'border-amber-500/30 bg-amber-500/8',
                    },
                    {
                      level: 'DoK 4',
                      name: 'Extended Thinking',
                      target: '~15% Balanced',
                      desc: 'Synthesize across topics, design real-world Ghanaian community solutions, prove.',
                      tint: 'border-purple-500/30 bg-purple-500/8',
                    },
                  ].map((d) => (
                    <div key={d.level} className={`rounded-xl border p-3.5 ${d.tint}`}>
                      <div className="flex items-center justify-between">
                        <span className="font-mono-code text-xs font-extrabold text-[var(--lp-text)]">
                          {d.level}
                        </span>
                        <span className="text-[10px] font-bold text-[var(--lp-muted)]">
                          {d.target}
                        </span>
                      </div>
                      <p className="mt-1 text-xs font-bold text-[var(--lp-text)]">{d.name}</p>
                      <p className="mt-1 text-[11px] leading-relaxed text-[var(--lp-muted)]">
                        {d.desc}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {/* TAB 4: FAQ */}
          {section === 'faq' && (
            <motion.div
              key="sec-faq"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="space-y-2.5"
            >
              {FAQS.map((item, idx) => {
                const open = openFaqIdx === idx;
                return (
                  <div key={idx} className="lp-panel overflow-hidden rounded-2xl">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(open ? -1 : idx)}
                      className="flex w-full items-center justify-between gap-3 p-4 text-left sm:px-5"
                    >
                      <span className="text-xs font-bold text-[var(--lp-text)] sm:text-sm">
                        {item.q}
                      </span>
                      <span className="shrink-0 text-[var(--lp-muted)]">
                        {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      </span>
                    </button>
                    <AnimatePresence initial={false}>
                      {open && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2 }}
                          className="overflow-hidden"
                        >
                          <p className="border-t border-[var(--lp-border)] bg-[var(--lp-subtle)] p-4 text-xs leading-relaxed text-[var(--lp-muted)] sm:px-5 sm:text-sm">
                            {item.a}
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}

              {/* Privacy & Terms Links */}
              <div className="lp-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 text-xs">
                <span className="inline-flex items-center gap-1.5 text-[var(--lp-muted)]">
                  <Lock className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Need legal details for your school or district directorate?</span>
                </span>
                <div className="flex items-center gap-3 font-bold text-emerald-700 dark:text-emerald-400">
                  <button type="button" onClick={() => onOpenLegal?.('privacy')} className="hover:underline">
                    Privacy Policy
                  </button>
                  <button type="button" onClick={() => onOpenLegal?.('terms')} className="hover:underline">
                    Terms of Service
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
