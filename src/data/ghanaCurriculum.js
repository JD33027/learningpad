/**
 * Official Ghana Education Service (GES) & NaCCA Curriculum Reference Matrix
 * Covers KG 1-2, Primary (Basic 1-6), JHS (Basic 7-9 CCP), and New SHS (SHS 1-3 Learning Planner).
 */

export const EDUCATION_LEVELS = [
  {
    key: 'kg',
    label: 'Kindergarten (KG)',
    classes: ['KG 1', 'KG 2'],
    formatType: 'basic_jhs',
    formatLabel: 'GES 3-Phase Weekly Lesson Plan',
  },
  {
    key: 'primary',
    label: 'Primary (Basic 1–6)',
    classes: ['Basic 1', 'Basic 2', 'Basic 3', 'Basic 4', 'Basic 5', 'Basic 6'],
    formatType: 'basic_jhs',
    formatLabel: 'GES 3-Phase Weekly Lesson Plan',
  },
  {
    key: 'jhs',
    label: 'JHS (Basic 7–9 CCP)',
    classes: ['Basic 7 (JHS 1)', 'Basic 8 (JHS 2)', 'Basic 9 (JHS 3)'],
    formatType: 'basic_jhs',
    formatLabel: 'GES Common Core Weekly Lesson Plan',
  },
  {
    key: 'shs',
    label: 'SHS (New NaCCA Curriculum)',
    classes: ['SHS 1 (Year 1)', 'SHS 2 (Year 2)', 'SHS 3 (Year 3)'],
    formatType: 'shs',
    formatLabel: 'NaCCA SHS Learning Planner (2024+)',
  },
];

export const SUBJECTS_BY_LEVEL = {
  kg: [
    'Numeracy',
    'Language & Literacy',
    'Our World & Our People (OWOP)',
    'Creative Arts',
    'Ghanaian Language',
  ],
  primary: [
    'Mathematics',
    'English Language',
    'Science',
    'Our World & Our People (OWOP)',
    'Religious & Moral Education (RME)',
    'History',
    'Computing (ICT)',
    'Creative Arts',
    'Ghanaian Language (Twi / Ga / Ewe / Fante)',
    'French',
  ],
  jhs: [
    'Mathematics',
    'English Language',
    'Integrated Science',
    'Social Studies',
    'Computing (ICT)',
    'Religious & Moral Education (RME)',
    'Career Technology',
    'Creative Arts & Design',
    'Ghanaian Language',
    'French',
  ],
  shs: [
    'Core Mathematics',
    'English Language',
    'General Science',
    'Social Studies',
    'Computing / ICT',
    'Economics',
    'Business Management',
    'Financial Accounting',
    'Biology',
    'Chemistry',
    'Physics',
    'Geography',
    'Government',
    'Literature-in-English',
    'Elective Mathematics',
    'Christian Religious Studies (CRS)',
  ],
};

// Popular pre-mapped Ghana NaCCA Strands, Sub-Strands & Official Coding Samples
export const NACCA_STRAND_PRESETS = {
  Mathematics: [
    {
      strand: 'Number',
      subStrand: 'Number and Numeration Systems',
      codeSuffix: '1.1.1',
      sampleIndicator: 'Model number quantities, place value, and compare numbers up to 1,000,000',
    },
    {
      strand: 'Number',
      subStrand: 'Number Operations (Fractions, Decimals & Percentages)',
      codeSuffix: '1.2.1',
      sampleIndicator: 'Solve multi-step real-life word problems involving fractions and percentages',
    },
    {
      strand: 'Algebra',
      subStrand: 'Patterns, Relations & Linear Equations',
      codeSuffix: '2.1.1',
      sampleIndicator: 'Represent linear relations and solve one-variable linear equations',
    },
    {
      strand: 'Geometry and Measurement',
      subStrand: '2D & 3D Shapes, Area and Perimeter',
      codeSuffix: '3.1.1',
      sampleIndicator: 'Calculate perimeter, area and volume of composite shapes in real contexts',
    },
    {
      strand: 'Handling Data',
      subStrand: 'Data Collection, Graphs & Probability',
      codeSuffix: '4.1.1',
      sampleIndicator: 'Organize, interpret bar charts/pie charts and calculate mean, median, and mode',
    },
  ],
  'Core Mathematics': [
    {
      strand: 'Number for Everyday Life',
      subStrand: 'Real Number System & Proportional Reasoning',
      codeSuffix: '1.1.1',
      sampleIndicator: 'Apply ratio, rates, percentages and financial math to Ghanaian business contexts',
    },
    {
      strand: 'Algebraic Reasoning',
      subStrand: 'Algebraic Expressions, Equations & Inequalities',
      codeSuffix: '2.1.1',
      sampleIndicator: 'Formulate and solve linear and quadratic equations modeling practical problems',
    },
    {
      strand: 'Geometry Around Us',
      subStrand: 'Mensuration, Bearings & Trigonometry',
      codeSuffix: '3.2.1',
      sampleIndicator: 'Apply trigonometric ratios and Pythagoras theorem to elevation and bearing problems',
    },
    {
      strand: 'Making Sense of Data',
      subStrand: 'Statistics & Probability',
      codeSuffix: '4.1.1',
      sampleIndicator: 'Analyze grouped data using histograms, cumulative frequency curves, and probability rules',
    },
  ],
  'Integrated Science': [
    {
      strand: 'Diversity of Matter',
      subStrand: 'Materials, Elements, Compounds & Mixtures',
      codeSuffix: '1.1.1',
      sampleIndicator: 'Classify materials and separate mixtures using filtration, distillation and evaporation',
    },
    {
      strand: 'Cycles',
      subStrand: 'Life Cycles, Crop Production & Water Cycle',
      codeSuffix: '2.1.1',
      sampleIndicator: 'Explain stages of crop production and soil nutrient management in Ghana',
    },
    {
      strand: 'Systems',
      subStrand: 'The Human Body Systems & Ecosystem',
      codeSuffix: '3.1.1',
      sampleIndicator: 'Describe the structure and functions of the digestive and circulatory systems',
    },
    {
      strand: 'Forces and Energy',
      subStrand: 'Energy Forms, Electricity & Simple Machines',
      codeSuffix: '4.2.1',
      sampleIndicator: 'Construct simple electric circuits and demonstrate energy transformation safely',
    },
    {
      strand: 'Humans and the Environment',
      subStrand: 'Waste Management, Climate Change & Sanitation',
      codeSuffix: '5.1.1',
      sampleIndicator: 'Design community-level waste reduction and clean-water practices',
    },
  ],
  Science: [
    {
      strand: 'Diversity of Matter',
      subStrand: 'Living and Non-Living Things',
      codeSuffix: '1.1.1',
      sampleIndicator: 'Classify living and non-living things in the school environment based on life processes',
    },
    {
      strand: 'Cycles',
      subStrand: 'Earth Science & Weather Patterns',
      codeSuffix: '2.1.1',
      sampleIndicator: 'Observe and explain day/night, rain formation, and dry/wet seasons in Ghana',
    },
    {
      strand: 'Forces and Energy',
      subStrand: 'Sources and Forms of Energy',
      codeSuffix: '4.1.1',
      sampleIndicator: 'Identify renewable energy sources (solar, wind, hydro) and safe energy conservation',
    },
  ],
  'English Language': [
    {
      strand: 'Oral Language',
      subStrand: 'Listening Comprehension & Speaking Skills',
      codeSuffix: '1.1.1',
      sampleIndicator: 'Listen attentively to texts, identify main ideas and participate in structured dialogue',
    },
    {
      strand: 'Reading',
      subStrand: 'Comprehension & Summary Skills',
      codeSuffix: '2.1.1',
      sampleIndicator: 'Read grade-level passages fluently, infer meaning and summarize key arguments',
    },
    {
      strand: 'Grammar Usage',
      subStrand: 'Parts of Speech, Tenses & Concord',
      codeSuffix: '3.1.1',
      sampleIndicator: 'Apply subject-verb agreement and active/passive voice accurately in speech and writing',
    },
    {
      strand: 'Writing',
      subStrand: 'Narrative, Formal Letters & Argumentative Essays',
      codeSuffix: '4.1.1',
      sampleIndicator: 'Plan, draft and edit coherent formal letters and structured essays with clear paragraphs',
    },
  ],
  'Social Studies': [
    {
      strand: 'Environment',
      subStrand: 'Environmental Issues & Sustainable Resource Use',
      codeSuffix: '1.1.1',
      sampleIndicator: 'Examine causes and sustainable solutions to illegal mining (galamsey) and sanitation in Ghana',
    },
    {
      strand: 'Family Life',
      subStrand: 'Socialization, Adolescent Reproductive Health & Family',
      codeSuffix: '2.1.1',
      sampleIndicator: 'Explain the roles of agencies of socialization in shaping responsible Ghanaian youth',
    },
    {
      strand: 'Law, Order and Nation Building',
      subStrand: 'Citizenship, Democracy & Human Rights',
      codeSuffix: '4.1.1',
      sampleIndicator: 'Discuss rights and responsibilities of citizens under the 1992 Constitution of Ghana',
    },
    {
      strand: 'Socio-Economic Development',
      subStrand: 'Entrepreneurship, Financial Literacy & Productivity',
      codeSuffix: '5.1.1',
      sampleIndicator: 'Analyze how entrepreneurship and savings contribute to national development',
    },
  ],
  'Computing (ICT)': [
    {
      strand: 'Introduction to Computing',
      subStrand: 'Components of Computers & Digital Devices',
      codeSuffix: '1.1.1',
      sampleIndicator: 'Identify input, processing, storage and output devices and safe lab practices',
    },
    {
      strand: 'Productivity Software',
      subStrand: 'Word Processing, Spreadsheets & Presentations',
      codeSuffix: '2.1.1',
      sampleIndicator: 'Create formatted documents and compute data using basic spreadsheet formulas',
    },
    {
      strand: 'Communication Networks',
      subStrand: 'Internet Safety, Digital Citizenship & Email',
      codeSuffix: '3.1.1',
      sampleIndicator: 'Demonstrate responsible online behavior, strong passwords and scam recognition',
    },
    {
      strand: 'Computational Thinking',
      subStrand: 'Algorithms, Coding & Web Basics',
      codeSuffix: '4.1.1',
      sampleIndicator: 'Design step-by-step flowcharts and simple block or HTML programs',
    },
  ],
  'Religious & Moral Education (RME)': [
    {
      strand: 'God, His Creation and Attributes',
      subStrand: 'Creation & Environmental Stewardship',
      codeSuffix: '1.1.1',
      sampleIndicator: 'Explain teachings of Christianity, Islam and ATR on protecting God’s creation',
    },
    {
      strand: 'Religious Practices',
      subStrand: 'Worship, Prayer & Religious Festivals in Ghana',
      codeSuffix: '2.1.1',
      sampleIndicator: 'Discuss the moral significance of Christmas, Eid-ul-Fitr, and traditional festivals',
    },
    {
      strand: 'The Family and the Community',
      subStrand: 'Obedience, Honesty & Substance Abuse Prevention',
      codeSuffix: '3.1.1',
      sampleIndicator: 'Demonstrate moral values of honesty, integrity and respect in school and home',
    },
  ],
};

export const CORE_COMPETENCIES = [
  'Critical Thinking and Problem Solving (CP)',
  'Communication and Collaboration (CC)',
  'Creativity and Innovation (CI)',
  'Cultural Identity and Global Citizenship (CG)',
  'Personal Development and Leadership (PL)',
  'Digital Literacy (DL)',
];

export const PRICING_PLANS = [
  {
    id: 'starter-pack',
    name: 'Sunday Starter',
    badge: 'TRY WITH MOMO',
    priceGHS: 5,
    credits: 8,
    period: 'One-time · Never expires',
    highlights: [
      '8 editable Word (.docx) & PDF documents',
      'Basic, JHS & SHS NaCCA templates',
      'No watermark on downloads',
    ],
  },
  {
    id: 'monthly-pass',
    name: 'Monthly Teacher',
    badge: 'POPULAR',
    priceGHS: 25,
    credits: 50,
    period: 'Per month',
    highlights: [
      '50 Lesson Plans, Schemes & Exam Papers',
      'BECE & WASSCE Marking Schemes',
      'Saved cloud notes library',
    ],
  },
  {
    id: 'term-pass',
    name: 'Full Term Pass',
    badge: 'BEST VALUE',
    priceGHS: 60,
    credits: 250,
    period: 'Full Term (4 months)',
    highlights: [
      'Up to 250 Lesson Plans, Schemes & Exams',
      '12-Week Scheme of Learning auto-tables',
      'Priority AI generation + zero watermark',
    ],
  },
  {
    id: 'school-pack',
    name: 'School Staff Pack',
    badge: 'FOR HEADTEACHERS',
    priceGHS: 350,
    credits: 1500,
    period: 'Per term · Up to 15 Teachers',
    highlights: [
      'Covers an entire school staff (15 accounts)',
      'Uniform GES/SISO inspection formatting',
      'Dedicated WhatsApp school onboarding',
    ],
  },
];

export function buildClassCodePrefix(className = 'Basic 7 (JHS 1)') {
  const mBasic = className.match(/Basic\s+(\d)/i);
  if (mBasic) return `B${mBasic[1]}`;
  const mKg = className.match(/KG\s+(\d)/i);
  if (mKg) return `K${mKg[1]}`;
  const mShs = className.match(/SHS\s+(\d)/i);
  if (mShs) return `SHS${mShs[1]}`;
  return 'B7';
}
