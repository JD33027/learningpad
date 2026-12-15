/**
 * Official Ghana Education Service (GES) & NaCCA Curriculum Reference Matrix
 * Covers KG 1-2, Primary (Basic 1-6), JHS (Basic 7-9 CCP), and New SHS (SHS 1-3 Learning Planner)
 * plus conflict-free 3-layer curriculum merge helpers (Official NaCCA + Teacher Profile + Verified Community Pool).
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
    'Physical Development & Health',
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
    'Physical Education',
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
    'Arabic',
    'Physical & Health Education',
  ],
  shs: [
    // Core Subjects
    'Core Mathematics',
    'English Language',
    'General Science',
    'Social Studies',
    'Computing / ICT',
    'Physical Education & Health',
    // General Science Electives
    'Elective Mathematics',
    'Biology',
    'Chemistry',
    'Physics',
    // Business Electives
    'Economics',
    'Business Management',
    'Financial Accounting',
    'Cost Accounting',
    'Principles of Costing',
    // General Arts Electives
    'Geography',
    'Government',
    'History',
    'Literature-in-English',
    'Christian Religious Studies (CRS)',
    'Islamic Religious Studies (IRS)',
    'French',
    'Ghanaian Language',
    // Home Economics Electives
    'Food & Nutrition',
    'Management in Living',
    'Clothing & Textiles',
    // Visual Arts Electives
    'General Knowledge in Art (GKA)',
    'Graphic Design',
    'Picture Making',
    'Sculpture',
    'Ceramics',
    'Textiles',
    'Leatherwork',
    'Basketry',
    'Jewellery',
    // Agriculture & Technical Electives
    'General Agriculture',
    'Animal Husbandry',
    'Crop Husbandry & Horticulture',
    'Technical Drawing',
    'Building Construction',
    'Woodwork',
    'Metalwork',
    'Applied Electricity',
    'Electronics',
    'Auto Mechanics',
    'Music',
  ],
};

// Comprehensive pre-mapped Ghana NaCCA Strands, Sub-Strands & Official Coding Samples
export const NACCA_STRAND_PRESETS = {
  Numeracy: [
    { strand: 'Number', subStrand: 'Counting, Representation & Cardinality (1–20)', codeSuffix: '1.1.1' },
    { strand: 'Number', subStrand: 'Simple Addition & Subtraction with Concrete Objects', codeSuffix: '1.2.1' },
    { strand: 'Geometry', subStrand: '2D Shapes, Colours & Sorting by Size', codeSuffix: '3.1.1' },
    { strand: 'Measurement', subStrand: 'Comparing Length, Weight & Capacity', codeSuffix: '3.2.1' },
  ],
  'Language & Literacy': [
    { strand: 'Oral Language', subStrand: 'Songs, Rhymes, Storytelling & Conversation', codeSuffix: '1.1.1' },
    { strand: 'Print Concepts', subStrand: 'Letter Sounds, Phonics & Picture Reading', codeSuffix: '2.1.1' },
    { strand: 'Writing', subStrand: 'Pre-Writing Strokes, Tracing & Letter Formation', codeSuffix: '4.1.1' },
  ],
  'Our World & Our People (OWOP)': [
    { strand: 'All About Us', subStrand: 'Myself, Family, Home & School Community', codeSuffix: '1.1.1' },
    { strand: 'All Around Us', subStrand: 'The Environment, Plants, Animals & Weather', codeSuffix: '2.1.1' },
    { strand: 'Our Beliefs and Values', subStrand: 'Worship, Festivals & Good Manners', codeSuffix: '3.1.1' },
    { strand: 'Our Nation Ghana', subStrand: 'National Symbols, Citizenship & Leaders', codeSuffix: '4.1.1' },
    { strand: 'My Global Community', subStrand: 'Technology, Communication & Neighbouring Countries', codeSuffix: '5.1.1' },
  ],
  'Creative Arts': [
    { strand: 'Visual Arts', subStrand: 'Drawing, Painting, Colouring & Pattern Making', codeSuffix: '1.1.1' },
    { strand: 'Visual Arts', subStrand: 'Modelling, Weaving & Local Craft Objects', codeSuffix: '1.2.1' },
    { strand: 'Performing Arts', subStrand: 'Ghanaian Traditional Songs, Rhythm & Dance', codeSuffix: '2.1.1' },
    { strand: 'Performing Arts', subStrand: 'Role-Play, Drama & Storytelling Performance', codeSuffix: '2.2.1' },
  ],
  'Creative Arts & Design': [
    { strand: 'Design', subStrand: 'Design in Nature, Elements & Principles of Design', codeSuffix: '1.1.1' },
    { strand: 'Creative Arts (Visual)', subStrand: 'Drawing, Shading, Printmaking & Ghanaian Crafts', codeSuffix: '2.1.1' },
    { strand: 'Creative Arts (Music & Dance)', subStrand: 'Ghanaian Rhythms, Choreography & Drama', codeSuffix: '2.2.1' },
    { strand: 'Connections in Local & Global Cultures', subStrand: 'Indigenous Artists, Heritage & Exhibitions', codeSuffix: '2.3.1' },
  ],
  'Career Technology': [
    { strand: 'Health and Safety', subStrand: 'Personal Hygiene, Food Hygiene & Workshop Safety', codeSuffix: '1.1.1' },
    { strand: 'Materials for Production', subStrand: 'Compliant & Resistant Materials (Wood, Metal, Fabric, Food)', codeSuffix: '2.1.1' },
    { strand: 'Tools, Equipment & Processes', subStrand: 'Measuring, Marking Out, Cutting & Joining Techniques', codeSuffix: '3.1.1' },
    { strand: 'Technology', subStrand: 'Simple Structures, Mechanisms & Sewing/Cooking Skills', codeSuffix: '4.1.1' },
    { strand: 'Designing and Making of Artefacts', subStrand: 'Design Process, Sketching & Entrepreneurial Skills', codeSuffix: '5.1.1' },
  ],
  Mathematics: [
    { strand: 'Number', subStrand: 'Number and Numeration Systems (Place Value & Ordering)', codeSuffix: '1.1.1' },
    { strand: 'Number', subStrand: 'Number Operations (Fractions, Decimals & Percentages)', codeSuffix: '1.2.1' },
    { strand: 'Number', subStrand: 'Ratios, Proportions & Financial Arithmetic', codeSuffix: '1.4.1' },
    { strand: 'Algebra', subStrand: 'Patterns, Algebraic Expressions & Linear Equations', codeSuffix: '2.1.1' },
    { strand: 'Geometry and Measurement', subStrand: '2D & 3D Shapes, Perimeter, Area & Volume', codeSuffix: '3.1.1' },
    { strand: 'Geometry and Measurement', subStrand: 'Angles, Bearings, Construction & Pythagoras Theorem', codeSuffix: '3.2.1' },
    { strand: 'Handling Data', subStrand: 'Data Collection, Graphs, Mean/Median/Mode & Probability', codeSuffix: '4.1.1' },
  ],
  'Core Mathematics': [
    { strand: 'Number for Everyday Life', subStrand: 'Real Number System, Sets & Proportional Reasoning', codeSuffix: '1.1.1' },
    { strand: 'Number for Everyday Life', subStrand: 'Commercial & Financial Mathematics (Simple/Compound Interest)', codeSuffix: '1.2.1' },
    { strand: 'Algebraic Reasoning', subStrand: 'Algebraic Expressions, Linear & Quadratic Equations', codeSuffix: '2.1.1' },
    { strand: 'Algebraic Reasoning', subStrand: 'Simultaneous Equations, Inequalities & Relations/Functions', codeSuffix: '2.2.1' },
    { strand: 'Geometry Around Us', subStrand: 'Mensuration (Plane Shapes, Cylinders, Cones & Spheres)', codeSuffix: '3.1.1' },
    { strand: 'Geometry Around Us', subStrand: 'Trigonometry, Angles of Elevation & Bearings', codeSuffix: '3.2.1' },
    { strand: 'Geometry Around Us', subStrand: 'Circle Theorems, Vectors & Rigid Transformations', codeSuffix: '3.3.1' },
    { strand: 'Making Sense of Data', subStrand: 'Statistics (Grouped Data, Ogive) & Probability', codeSuffix: '4.1.1' },
  ],
  'Elective Mathematics': [
    { strand: 'Algebra', subStrand: 'Polynomials, Surds, Indices & Logarithms', codeSuffix: '1.1.1' },
    { strand: 'Algebra', subStrand: 'Sequences, Series & Binomial Expansion', codeSuffix: '1.2.1' },
    { strand: 'Coordinate Geometry', subStrand: 'Straight Lines, Circles & Conic Sections', codeSuffix: '2.1.1' },
    { strand: 'Calculus', subStrand: 'Differentiation, Rates of Change & Integration', codeSuffix: '3.1.1' },
    { strand: 'Vectors & Mechanics', subStrand: 'Vectors in 2D, Kinematics & Dynamics', codeSuffix: '4.1.1' },
    { strand: 'Statistics & Probability', subStrand: 'Permutations, Combinations & Probability Distributions', codeSuffix: '5.1.1' },
  ],
  'Integrated Science': [
    { strand: 'Diversity of Matter', subStrand: 'Materials, Elements, Compounds & Separation of Mixtures', codeSuffix: '1.1.1' },
    { strand: 'Diversity of Matter', subStrand: 'Living Cells, Acids, Bases & Salts', codeSuffix: '1.2.1' },
    { strand: 'Cycles', subStrand: 'Life Cycles, Crop Production, Soil & Water Cycle', codeSuffix: '2.1.1' },
    { strand: 'Systems', subStrand: 'The Human Body Systems (Digestive, Circulatory & Respiratory)', codeSuffix: '3.1.1' },
    { strand: 'Systems', subStrand: 'Solar System, Ecosystems & Farming Systems', codeSuffix: '3.2.1' },
    { strand: 'Forces and Energy', subStrand: 'Energy Forms, Heat Transfer, Electricity & Simple Machines', codeSuffix: '4.2.1' },
    { strand: 'Humans and the Environment', subStrand: 'Waste Management, Climate Change & Sanitation', codeSuffix: '5.1.1' },
  ],
  Science: [
    { strand: 'Diversity of Matter', subStrand: 'Living and Non-Living Things', codeSuffix: '1.1.1' },
    { strand: 'Diversity of Matter', subStrand: 'Materials, Mixtures & States of Matter', codeSuffix: '1.2.1' },
    { strand: 'Cycles', subStrand: 'Earth Science, Weather & Life Cycles of Plants', codeSuffix: '2.1.1' },
    { strand: 'Systems', subStrand: 'Human Body Parts, Sense Organs & Ecosystems', codeSuffix: '3.1.1' },
    { strand: 'Forces and Energy', subStrand: 'Sources & Forms of Energy, Light & Simple Circuits', codeSuffix: '4.1.1' },
    { strand: 'Humans and the Environment', subStrand: 'Personal Hygiene, Water Purification & Diseases', codeSuffix: '5.1.1' },
  ],
  'General Science': [
    { strand: 'Exploring Materials', subStrand: 'Atomic Structure, Bonding, Acids, Bases & Salts', codeSuffix: '1.1.1' },
    { strand: 'Processes for Living', subStrand: 'Diffusion, Osmosis, Photosynthesis & Human Systems', codeSuffix: '2.1.1' },
    { strand: 'Vigour Behind Life', subStrand: 'Force, Motion, Work, Power & Electrical Energy', codeSuffix: '3.1.1' },
    { strand: 'Relationships with the Environment', subStrand: 'Ecology, Pollution, Climate Change & Agriculture', codeSuffix: '4.1.1' },
  ],
  Biology: [
    { strand: 'Cell Biology', subStrand: 'Cell Structure, Microscopy, Diffusion & Osmosis', codeSuffix: '1.1.1' },
    { strand: 'Diversity of Living Things', subStrand: 'Classification of Plants, Animals & Microorganisms', codeSuffix: '2.1.1' },
    { strand: 'Anatomy & Physiology', subStrand: 'Nutrition, Respiration, Transport & Excretion', codeSuffix: '3.1.1' },
    { strand: 'Genetics & Evolution', subStrand: 'Cell Division (Mitosis/Meiosis), Heredity & Variation', codeSuffix: '4.1.1' },
    { strand: 'Ecology', subStrand: 'Ecosystems, Food Webs, Nutrient Cycles & Conservation', codeSuffix: '5.1.1' },
  ],
  Chemistry: [
    { strand: 'Physical Chemistry', subStrand: 'Atomic Structure, Periodic Table & Chemical Bonding', codeSuffix: '1.1.1' },
    { strand: 'Quantitative Chemistry', subStrand: 'Mole Concept, Stoichiometry & Titration', codeSuffix: '2.1.1' },
    { strand: 'Inorganic Chemistry', subStrand: 'Acids, Bases, Salts, Redox & Electrochemistry', codeSuffix: '3.1.1' },
    { strand: 'Organic Chemistry', subStrand: 'Hydrocarbons (Alkanes, Alkenes, Alkynes) & Functional Groups', codeSuffix: '4.1.1' },
    { strand: 'Chemical Energetics & Kinetics', subStrand: 'Rates of Reaction, Equilibrium & Enthalpy', codeSuffix: '5.1.1' },
  ],
  Physics: [
    { strand: 'Mechanics', subStrand: 'Measurements, Kinematics, Newton’s Laws & Work/Energy', codeSuffix: '1.1.1' },
    { strand: 'Thermal Physics', subStrand: 'Temperature, Heat Capacity & Thermal Expansion', codeSuffix: '2.1.1' },
    { strand: 'Waves & Optics', subStrand: 'Wave Properties, Reflection, Refraction & Sound', codeSuffix: '3.1.1' },
    { strand: 'Electricity & Magnetism', subStrand: 'Ohm’s Law, Circuits, Electromagnetism & Electronics', codeSuffix: '4.1.1' },
    { strand: 'Atomic & Nuclear Physics', subStrand: 'Radioactivity, Half-Life & Photoelectric Effect', codeSuffix: '5.1.1' },
  ],
  'English Language': [
    { strand: 'Oral Language', subStrand: 'Listening Comprehension, Pronunciation & Debate', codeSuffix: '1.1.1' },
    { strand: 'Reading', subStrand: 'Comprehension, Inference & Summary Writing', codeSuffix: '2.1.1' },
    { strand: 'Grammar Usage', subStrand: 'Parts of Speech, Tenses, Clauses & Concord', codeSuffix: '3.1.1' },
    { strand: 'Writing', subStrand: 'Narrative, Formal/Informal Letters, Reports & Essays', codeSuffix: '4.1.1' },
    { strand: 'Literature', subStrand: 'Prose, Poetry & Drama Appreciation', codeSuffix: '5.1.1' },
  ],
  'Literature-in-English': [
    { strand: 'Literary Appreciation', subStrand: 'Figures of Speech, Genres & Literary Devices', codeSuffix: '1.1.1' },
    { strand: 'Prose Fiction', subStrand: 'African & Non-African Prose Analysis (Plot, Character, Theme)', codeSuffix: '2.1.1' },
    { strand: 'Drama', subStrand: 'Dramatic Techniques, Conflict & Set Play Analysis', codeSuffix: '3.1.1' },
    { strand: 'Poetry', subStrand: 'African & Non-African Poetry (Tone, Imagery, Rhythm)', codeSuffix: '4.1.1' },
  ],
  'Social Studies': [
    { strand: 'Environment', subStrand: 'Environmental Issues, Sanitation & Sustainable Resource Use', codeSuffix: '1.1.1' },
    { strand: 'Family Life', subStrand: 'Socialization, Adolescent Reproductive Health & Family Systems', codeSuffix: '2.1.1' },
    { strand: 'Sense of Purpose', subStrand: 'Self-Identity, Goal Setting & National Heritage', codeSuffix: '3.1.1' },
    { strand: 'Law, Order and Nation Building', subStrand: '1992 Constitution, Democracy, Citizenship & Human Rights', codeSuffix: '4.1.1' },
    { strand: 'Socio-Economic Development', subStrand: 'Entrepreneurship, Financial Literacy, Population & Productivity', codeSuffix: '5.1.1' },
  ],
  History: [
    { strand: 'History as a Subject', subStrand: 'Sources of History & Historical Methods in Ghana', codeSuffix: '1.1.1' },
    { strand: 'My Country Ghana', subStrand: 'Major Ethnic Groups, Kingdoms & Pre-Colonial Trade', codeSuffix: '2.1.1' },
    { strand: 'Europeans in Ghana', subStrand: 'European Arrival, Forts/Castles & Colonisation', codeSuffix: '3.1.1' },
    { strand: 'Journey to Independence', subStrand: 'Nationalism, UGCC, CPP & 1957 Independence', codeSuffix: '4.1.1' },
    { strand: 'Independent Ghana', subStrand: 'Post-Independence Governance & Republics', codeSuffix: '5.1.1' },
  ],
  Geography: [
    { strand: 'Practical Geography', subStrand: 'Map Reading, Scale, Bearings & Statistical Diagrams', codeSuffix: '1.1.1' },
    { strand: 'Physical Geography', subStrand: 'Rocks, Landforms, Weathering, Climate & Vegetation', codeSuffix: '2.1.1' },
    { strand: 'Human Geography', subStrand: 'Population Dynamics, Settlement, Migration & Urbanisation', codeSuffix: '3.1.1' },
    { strand: 'Regional Geography of Ghana & West Africa', subStrand: 'Agriculture, Mining, Tourism & ECOWAS Trade', codeSuffix: '4.1.1' },
  ],
  Government: [
    { strand: 'Concepts of Government', subStrand: 'Power, Authority, Sovereignty, Democracy & Rule of Law', codeSuffix: '1.1.1' },
    { strand: 'Organs of Government', subStrand: 'Legislature, Executive, Judiciary & Separation of Powers', codeSuffix: '2.1.1' },
    { strand: 'Constitutional Development', subStrand: 'Ghana’s Constitutions (1960–1992) & Electoral Systems', codeSuffix: '3.1.1' },
    { strand: 'International Relations', subStrand: 'Foreign Policy, AU, ECOWAS, Commonwealth & UN', codeSuffix: '4.1.1' },
  ],
  Economics: [
    { strand: 'Microeconomics', subStrand: 'Scarcity, Opportunity Cost, Demand, Supply & Elasticity', codeSuffix: '1.1.1' },
    { strand: 'Theory of Production & Market Structures', subStrand: 'Costs, Revenue, Perfect Competition & Monopoly', codeSuffix: '2.1.1' },
    { strand: 'Macroeconomics', subStrand: 'National Income, Money, Banking & Inflation in Ghana', codeSuffix: '3.1.1' },
    { strand: 'Public Finance & International Trade', subStrand: 'Taxation, Government Budget, Exchange Rates & Balance of Payments', codeSuffix: '4.1.1' },
  ],
  'Business Management': [
    { strand: 'Nature of Management', subStrand: 'Functions of Management, Forms of Business & Entrepreneurship', codeSuffix: '1.1.1' },
    { strand: 'Business Environment & Law', subStrand: 'Law of Contract, Agency, Sale of Goods & Insurance', codeSuffix: '2.1.1' },
    { strand: 'Functional Areas', subStrand: 'Human Resource Management, Marketing Mix & Operations', codeSuffix: '3.1.1' },
    { strand: 'Finance & Communication', subStrand: 'Sources of Finance, Stock Exchange & Business Communication', codeSuffix: '4.1.1' },
  ],
  'Financial Accounting': [
    { strand: 'Accounting Foundations', subStrand: 'Accounting Equation, Double Entry & Books of Original Entry', codeSuffix: '1.1.1' },
    { strand: 'Trial Balance & Corrections', subStrand: 'Trial Balance, Bank Reconciliation & Correction of Errors', codeSuffix: '2.1.1' },
    { strand: 'Financial Statements', subStrand: 'Income Statement, Balance Sheet, Depreciation & Accruals', codeSuffix: '3.1.1' },
    { strand: 'Special Accounts', subStrand: 'Control Accounts, Partnerships, Incomplete Records & Companies', codeSuffix: '4.1.1' },
  ],
  'Computing (ICT)': [
    { strand: 'Introduction to Computing', subStrand: 'Components of Computers, Hardware & Digital Devices', codeSuffix: '1.1.1' },
    { strand: 'Productivity Software', subStrand: 'Word Processing, Spreadsheets & Presentations', codeSuffix: '2.1.1' },
    { strand: 'Communication Networks', subStrand: 'Internet Safety, Networking, Email & Digital Citizenship', codeSuffix: '3.1.1' },
    { strand: 'Computational Thinking', subStrand: 'Algorithms, Flowcharts, Coding & Web Design (HTML/CSS)', codeSuffix: '4.1.1' },
  ],
  'Computing / ICT': [
    { strand: 'Computer Architecture & Systems', subStrand: 'Data Representation (Binary/Hex), Hardware & Operating Systems', codeSuffix: '1.1.1' },
    { strand: 'Computational Thinking & Programming', subStrand: 'Algorithms, Flowcharts, Python/Web Development & Databases', codeSuffix: '2.1.1' },
    { strand: 'Networks & Cybersecurity', subStrand: 'Network Topologies, Protocols, Cloud Computing & Cyber Safety', codeSuffix: '3.1.1' },
    { strand: 'Productivity & Digital Design', subStrand: 'Advanced Spreadsheets, Desktop Publishing & Presentations', codeSuffix: '4.1.1' },
  ],
  'Religious & Moral Education (RME)': [
    { strand: 'God, His Creation and Attributes', subStrand: 'Creation Stories & Environmental Stewardship', codeSuffix: '1.1.1' },
    { strand: 'Religious Practices', subStrand: 'Worship, Prayer, Rites of Passage & Festivals in Ghana', codeSuffix: '2.1.1' },
    { strand: 'The Family and the Community', subStrand: 'Obedience, Honesty, Decency & Substance Abuse Prevention', codeSuffix: '3.1.1' },
    { strand: 'Religious Leaders & Moral Teachings', subStrand: 'Life & Teachings of Jesus, Prophet Muhammad (SAW) & Traditional Leaders', codeSuffix: '4.1.1' },
  ],
  'Christian Religious Studies (CRS)': [
    { strand: 'Old Testament', subStrand: 'Creation, Covenant, Leadership (Moses, Joshua, Deborah, David)', codeSuffix: '1.1.1' },
    { strand: 'Prophets & Social Justice', subStrand: 'Elijah, Amos, Hosea & True Religion', codeSuffix: '2.1.1' },
    { strand: 'Synoptic Gospels', subStrand: 'Birth, Baptism, Miracles, Parables & Passion of Jesus', codeSuffix: '3.1.1' },
    { strand: 'Acts & Epistles', subStrand: 'Early Church, Pentecost, Faith & Christian Living', codeSuffix: '4.1.1' },
  ],
  'Food & Nutrition': [
    { strand: 'Nutrition & Health', subStrand: 'Classes of Nutrients, Balanced Diets & Deficiency Diseases', codeSuffix: '1.1.1' },
    { strand: 'Food Commodities & Storage', subStrand: 'Cereals, Legumes, Meat/Fish, Preservation & Food Safety', codeSuffix: '2.1.1' },
    { strand: 'Food Preparation & Meal Planning', subStrand: 'Cooking Methods, Flour Mixtures & Meal Planning for Vulnerable Groups', codeSuffix: '3.1.1' },
  ],
  'Management in Living': [
    { strand: 'Resource Management', subStrand: 'Decision Making, Time, Energy & Family Budgeting', codeSuffix: '1.1.1' },
    { strand: 'Family Life & Parenting', subStrand: 'Marriage, Parenthood, Child Development & Adolescent Issues', codeSuffix: '2.1.1' },
    { strand: 'Housing & Consumer Education', subStrand: 'Home Sanitation, Interior Furnishing & Consumer Rights', codeSuffix: '3.1.1' },
  ],
  'Clothing & Textiles': [
    { strand: 'Fibres & Fabrics', subStrand: 'Natural & Man-Made Fibres, Fabric Construction & Care', codeSuffix: '1.1.1' },
    { strand: 'Sewing Equipment & Processes', subStrand: 'Sewing Machine Care, Stitches, Seams & Disposal of Fullness', codeSuffix: '2.1.1' },
    { strand: 'Garment Construction & Design', subStrand: 'Body Measurements, Pattern Drafting & Garment Finishing', codeSuffix: '3.1.1' },
  ],
  'General Knowledge in Art (GKA)': [
    { strand: 'Elements & Principles of Design', subStrand: 'Line, Shape, Colour Theory, Balance & Rhythm', codeSuffix: '1.1.1' },
    { strand: 'History & Appreciation of Art', subStrand: 'Ghanaian Indigenous Art (Kente, Adinkra, Goldweights) & African Art', codeSuffix: '2.1.1' },
    { strand: 'Studio Practice', subStrand: 'Still Life, Figure Drawing, Printmaking & Exhibition', codeSuffix: '3.1.1' },
  ],
  'Graphic Design': [
    { strand: 'Typography & Lettering', subStrand: 'Anatomy of Type, Calligraphy & Layout Hierarchy', codeSuffix: '1.1.1' },
    { strand: 'Visual Communication', subStrand: 'Posters, Logos, Packaging & Advertising Design', codeSuffix: '2.1.1' },
    { strand: 'Printmaking & Digital Graphics', subStrand: 'Screen Printing, Colour Separation & Vector Illustration', codeSuffix: '3.1.1' },
  ],
  'General Agriculture': [
    { strand: 'Soil Science & Crop Production', subStrand: 'Soil Formation, Fertility, Tillage & Major Ghanaian Crops', codeSuffix: '1.1.1' },
    { strand: 'Animal Production', subStrand: 'Poultry, Ruminants, Livestock Nutrition & Disease Control', codeSuffix: '2.1.1' },
    { strand: 'Agricultural Economics & Mechanisation', subStrand: 'Farm Records, Marketing, Farm Tools & Irrigation', codeSuffix: '3.1.1' },
  ],
  'Technical Drawing': [
    { strand: 'Plane Geometry', subStrand: 'Lines, Angles, Polygons, Tangents & Conic Sections', codeSuffix: '1.1.1' },
    { strand: 'Orthographic Projection', subStrand: 'First & Third Angle Projections and Sectional Views', codeSuffix: '2.1.1' },
    { strand: 'Pictorial & Building Drawing', subStrand: 'Isometric, Oblique Projections & Simple Floor Plans', codeSuffix: '3.1.1' },
  ],
  French: [
    { strand: 'Compréhension et Expression Orale', subStrand: 'Salutations, Présentations, Famille et École', codeSuffix: '1.1.1' },
    { strand: 'Grammaire et Vocabulaire', subStrand: 'Les Articles, Verbes au Présent/Passé Composé & Adjectifs', codeSuffix: '2.1.1' },
    { strand: 'Expression Écrite', subStrand: 'Lettres Amicales, Dialogues et Rédactions Simples', codeSuffix: '3.1.1' },
  ],
  'Ghanaian Language': [
    { strand: 'Customs and Institutions', subStrand: 'Greetings, Naming Ceremony, Festivals & Chieftaincy', codeSuffix: '1.1.1' },
    { strand: 'Listening & Speaking', subStrand: 'Proverbs, Folktales, Riddles & Formal Conversation', codeSuffix: '2.1.1' },
    { strand: 'Reading & Grammar', subStrand: 'Comprehension, Parts of Speech & Sentence Construction', codeSuffix: '3.1.1' },
    { strand: 'Composition Writing', subStrand: 'Narrative Essays, Informal & Formal Letters', codeSuffix: '4.1.1' },
  ],
  'Ghanaian Language (Twi / Ga / Ewe / Fante)': [
    { strand: 'Customs and Institutions', subStrand: 'Greetings, Family Relations, Naming Ceremony & Festivals', codeSuffix: '1.1.1' },
    { strand: 'Oral Language', subStrand: 'Folktales, Rhymes, Proverbs & Polite Requests', codeSuffix: '2.1.1' },
    { strand: 'Reading & Writing', subStrand: 'Alphabets, Sight Words, Short Passages & Simple Sentences', codeSuffix: '3.1.1' },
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

/* ============ CONFLICT-FREE 3-LAYER CURRICULUM MERGE HELPERS ============ */

export function slugifyCurriculumKey(str = '') {
  return String(str || '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Merges subjects for a given level without duplicates or conflicts:
 * 1) Pinned "My Teaching Subjects" from the teacher's profile (if applicable)
 * 2) Official NaCCA subjects for the level (protected ground truth)
 * 3) Teacher's personal custom subjects for the level
 * 4) Community-verified / Admin-approved subjects from Supabase
 */
export function getMergedSubjectsForLevel(
  levelKey,
  { teachingSubjects = [], customSubjects = [], communityItems = [] } = {}
) {
  const official = SUBJECTS_BY_LEVEL[levelKey] || [];
  const seen = new Set();
  const pinned = [];
  const officialList = [];
  const extraList = [];

  const teachingSlugs = new Set(
    (teachingSubjects || []).map((s) => slugifyCurriculumKey(s)).filter(Boolean)
  );

  // Layer 1: Official NaCCA subjects
  for (const subj of official) {
    const slug = slugifyCurriculumKey(subj);
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    if (teachingSlugs.has(slug)) {
      pinned.push(subj);
    } else {
      officialList.push(subj);
    }
  }

  // Layer 2: Teacher's personal custom subjects
  for (const item of customSubjects || []) {
    if (item?.levelKey && item.levelKey !== levelKey) continue;
    const name = (item?.subjectName || '').trim();
    const slug = slugifyCurriculumKey(name);
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    if (teachingSlugs.has(slug)) {
      pinned.push(name);
    } else {
      extraList.push(name);
    }
  }

  // Layer 3: Approved / Community-verified shared subjects from Supabase
  for (const row of communityItems || []) {
    if (row?.level_key !== levelKey) continue;
    if (!['approved', 'community_verified'].includes(row?.status)) continue;
    const name = (row?.subject_name || '').trim();
    const slug = slugifyCurriculumKey(name);
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    extraList.push(name);
  }

  return {
    pinned,
    official: officialList,
    community: extraList,
    all: [...pinned, ...officialList, ...extraList],
  };
}

/**
 * Merges NaCCA official presets + Teacher's custom topics + Approved/Community topics
 * for a given subject, deduplicated by canonical slug so zero conflicts occur.
 */
export function getMergedPresetsForSubject(
  subjectName,
  levelKey,
  { customSubjects = [], communityItems = [] } = {}
) {
  const subjSlug = slugifyCurriculumKey(subjectName);
  if (!subjSlug) return [];

  const seenTopics = new Set();
  const merged = [];

  // Layer 1: Official NaCCA presets (exact or slug match)
  const officialKey = Object.keys(NACCA_STRAND_PRESETS).find(
    (k) => slugifyCurriculumKey(k) === subjSlug
  );
  const basePresets = officialKey ? NACCA_STRAND_PRESETS[officialKey] : [];

  for (const p of basePresets) {
    const tSlug = slugifyCurriculumKey(p.subStrand);
    if (!tSlug || seenTopics.has(tSlug)) continue;
    seenTopics.add(tSlug);
    merged.push({ ...p, source: 'official' });
  }

  // Layer 2: Teacher's personal custom topics for this subject
  for (const item of customSubjects || []) {
    if (item?.levelKey && levelKey && item.levelKey !== levelKey) continue;
    if (slugifyCurriculumKey(item?.subjectName) !== subjSlug) continue;
    const topic = (item?.subStrand || '').trim();
    if (!topic) continue;
    const tSlug = slugifyCurriculumKey(topic);
    if (!tSlug || seenTopics.has(tSlug)) continue;
    seenTopics.add(tSlug);
    merged.push({
      strand: (item?.strand || 'Custom Strand').trim(),
      subStrand: topic,
      codeSuffix: '1.1.1',
      source: 'personal',
    });
  }

  // Layer 3: Approved / Community-verified topics from Supabase
  for (const row of communityItems || []) {
    if (levelKey && row?.level_key && row.level_key !== levelKey) continue;
    if (!['approved', 'community_verified'].includes(row?.status)) continue;
    if (slugifyCurriculumKey(row?.subject_name) !== subjSlug) continue;
    const topic = (row?.sub_strand || '').trim();
    if (!topic) continue;
    const tSlug = slugifyCurriculumKey(topic);
    if (!tSlug || seenTopics.has(tSlug)) continue;
    seenTopics.add(tSlug);
    merged.push({
      strand: (row?.strand || 'Community Strand').trim(),
      subStrand: topic,
      codeSuffix: '1.1.1',
      source: row.status === 'approved' ? 'approved' : 'community',
    });
  }

  return merged;
}
