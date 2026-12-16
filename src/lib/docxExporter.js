import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  ImageRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
  AlignmentType,
  ShadingType,
  PageOrientation,
  PageBreak,
} from 'docx';
import {
  renderDiagramSvg,
  svgStringToPngBytes,
  imageUrlToPngBytes,
} from './diagramEngine';
import {
  computeTableOfSpecification,
  OFFICIAL_SHS_REFLECTION_PROMPTS,
} from './generatorEngine';

const BORDER_COLOR = '334155';
const HEADER_FILL = 'E2E8F0';
const SUBHEADER_FILL = 'F1F5F9';
const EMERALD_DARK = '0F3D31';
const EMERALD_SOFT = 'EAF2EE';
const PLUM_DARK = '6B2158';
const PLUM_SOFT = 'F5EBF3';

const TABLE_BORDERS = {
  top: { style: BorderStyle.SINGLE, size: 6, color: BORDER_COLOR },
  bottom: { style: BorderStyle.SINGLE, size: 6, color: BORDER_COLOR },
  left: { style: BorderStyle.SINGLE, size: 6, color: BORDER_COLOR },
  right: { style: BorderStyle.SINGLE, size: 6, color: BORDER_COLOR },
  insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: '94A3B8' },
  insideVertical: { style: BorderStyle.SINGLE, size: 4, color: '94A3B8' },
};

function p(text, opts = {}) {
  const lines = String(text ?? '').split('\n');
  const children = [];
  lines.forEach((line, idx) => {
    if (idx > 0) children.push(new TextRun({ break: 1 }));
    children.push(
      new TextRun({
        text: line,
        bold: Boolean(opts.bold),
        italics: Boolean(opts.italics),
        size: opts.size || 20, // 10pt default (docx uses half-points)
        color: opts.color || '0F172A',
        font: 'Calibri',
      })
    );
  });
  return new Paragraph({
    alignment: opts.align || AlignmentType.LEFT,
    spacing: { before: opts.before ?? 40, after: opts.after ?? 60 },
    children,
  });
}

function cell(content, opts = {}) {
  const children = Array.isArray(content) ? content : [p(content, opts.textOpts || {})];
  return new TableCell({
    width: opts.widthPct ? { size: opts.widthPct, type: WidthType.PERCENTAGE } : undefined,
    columnSpan: opts.colSpan,
    shading: opts.fill ? { type: ShadingType.CLEAR, fill: opts.fill } : undefined,
    margins: { top: 90, bottom: 90, left: 110, right: 110 },
    children,
  });
}

function kvPairRow(k1, v1, k2, v2) {
  return new TableRow({
    children: [
      cell(k1, { widthPct: 18, fill: SUBHEADER_FILL, textOpts: { bold: true, size: 19 } }),
      cell(v1, { widthPct: 32, textOpts: { size: 19 } }),
      cell(k2, { widthPct: 18, fill: SUBHEADER_FILL, textOpts: { bold: true, size: 19 } }),
      cell(v2, { widthPct: 32, textOpts: { size: 19 } }),
    ],
  });
}

function fullSpanRow(label, value) {
  return new TableRow({
    children: [
      cell(label, { widthPct: 22, fill: SUBHEADER_FILL, textOpts: { bold: true, size: 19 } }),
      cell(value, { widthPct: 78, colSpan: 3, textOpts: { size: 19 } }),
    ],
  });
}

function vettingSignatureBlock(isShs, headteacherName = '', vettingStamp = null) {
  if (vettingStamp?.status === 'approved') {
    return [
      p('', { before: 120, after: 40 }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: TABLE_BORDERS,
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              cell(
                [
                  p(
                    `DIGITALLY VETTED & APPROVED — ${String(
                      vettingStamp.vettedByRole || (isShs ? 'HOD / ACADEMIC SUPERVISOR' : 'HEADTEACHER / SISO')
                    ).toUpperCase()}`,
                    { bold: true, size: 18, color: '0F766E' }
                  ),
                  p(
                    `Vetted By: ${vettingStamp.vettedByName || headteacherName || 'School Supervisor'}    |    Date: ${
                      vettingStamp.vettedDate || ''
                    }`,
                    { bold: true, size: 18 }
                  ),
                  ...(vettingStamp.remarks
                    ? [p(`Remarks: ${vettingStamp.remarks}`, { size: 18 })]
                    : []),
                ],
                { widthPct: 100, fill: EMERALD_SOFT }
              ),
            ],
          }),
        ],
      }),
    ];
  }

  const supervisorLine = headteacherName
    ? `${isShs ? 'HOD / ACADEMIC SUPERVISOR' : 'HEADTEACHER / SISO'}: ${headteacherName}`
    : isShs
      ? 'HOD / ACADEMIC SUPERVISOR VETTING:'
      : 'HEADTEACHER / SISO VETTING:';

  return [
    p('', { before: 120, after: 40 }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: TABLE_BORDERS,
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            cell(
              [
                p(supervisorLine, {
                  bold: true,
                  size: 18,
                }),
                p('Remarks: ____________________________________________________', { size: 18 }),
                p('Signature: ________________________    Date: ___________________', { size: 18 }),
              ],
              { widthPct: 100 }
            ),
          ],
        }),
      ],
    }),
  ];
}

function crestParagraph(crestAsset) {
  if (!crestAsset?.data) return [];
  return [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 80 },
      children: [
        new ImageRun({
          data: crestAsset.data,
          transformation: { width: 54, height: 54 },
          type: 'png',
        }),
      ],
    }),
  ];
}

function diagramParagraph(asset) {
  if (!asset?.data) return [];
  const targetW = Math.min(340, asset.width || 340);
  const ratio = targetW / (asset.width || 340);
  const targetH = Math.round((asset.height || 200) * ratio);
  return [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 80, after: 100 },
      children: [
        new ImageRun({
          data: asset.data,
          transformation: { width: targetW, height: targetH },
          type: 'png',
        }),
      ],
    }),
  ];
}

function watermarkParagraph(isFreeUser) {
  if (!isFreeUser) return [];
  return [
    p(
      'Generated in seconds with LearningPad GH (Official NaCCA/GES Lesson & Exam Studio) — Upgrade to remove footer.',
      { align: AlignmentType.CENTER, italics: true, size: 16, color: '64748B', before: 160 }
    ),
  ];
}

function buildShsLearningPlannerDocx(doc, isFreeUser, crestAsset) {
  const m = doc.meta || {};
  const diff = m.differentiation || {};
  const csList =
    Array.isArray(m.contentStandards) && m.contentStandards.length
      ? m.contentStandards
      : m.contentStandard
        ? [m.contentStandard]
        : [];
  const loList = Array.isArray(m.learningOutcomes) ? m.learningOutcomes : [];
  const liList =
    Array.isArray(m.learningIndicators) && m.learningIndicators.length
      ? m.learningIndicators
      : m.indicator
        ? [m.indicator]
        : [];

  const overviewRows = [
    kvPairRow('SCHOOL:', m.schoolName || '', 'DISTRICT:', m.district || ''),
    kvPairRow('TEACHER:', m.teacherName || '', 'SEMESTER / WEEK:', `${m.term || 'Semester 1'} · ${m.weekNumber || ''}`),
    kvPairRow('SUBJECT:', m.subject || '', 'WEEK ENDING:', m.weekEnding || ''),
    kvPairRow('FORM / CLASS:', `${m.className || ''} (${m.classSize || ''} learners)`, 'DURATION:', m.duration || ''),
    kvPairRow('STRAND:', m.strand || '', 'SUB-STRAND:', m.subStrand || m.topic || ''),
    fullSpanRow('CONTENT STANDARD(S):', csList.join('\n')),
    ...(loList.length ? [fullSpanRow('LEARNING OUTCOME(S):', loList.join('\n'))] : []),
    fullSpanRow('LEARNING INDICATOR(S):', liList.map((l) => `• ${l}`).join('\n')),
    fullSpanRow('ESSENTIAL QUESTION(S):', (m.essentialQuestions || []).map((q) => `• ${q}`).join('\n')),
    fullSpanRow('PEDAGOGICAL STRATEGIES:', (m.pedagogicalStrategies || []).join(' · ')),
    fullSpanRow('TEACHING & LEARNING RESOURCES:', m.tlrs || ''),
    fullSpanRow('KEYWORDS:', (m.keywords || []).join(', ')),
  ];

  const diffRows = [
    new TableRow({
      tableHeader: true,
      children: [
        cell('DIMENSION', { widthPct: 14, fill: HEADER_FILL, textOpts: { bold: true, size: 17 } }),
        cell('HIGHLY PROFICIENT (HP)', { widthPct: 29, fill: HEADER_FILL, textOpts: { bold: true, size: 17 } }),
        cell('PROFICIENT (P)', { widthPct: 29, fill: HEADER_FILL, textOpts: { bold: true, size: 17 } }),
        cell('APPROACHING PROFICIENCY (AP)', { widthPct: 28, fill: HEADER_FILL, textOpts: { bold: true, size: 17 } }),
      ],
    }),
    ...['content', 'process', 'product']
      .filter((dim) => diff[dim])
      .map(
        (dim) =>
          new TableRow({
            cantSplit: true,
            children: [
              cell(dim.toUpperCase(), { widthPct: 14, fill: SUBHEADER_FILL, textOpts: { bold: true, size: 17 } }),
              cell(diff[dim].hp || '', { widthPct: 29, textOpts: { size: 17 } }),
              cell(diff[dim].p || '', { widthPct: 29, textOpts: { size: 17 } }),
              cell(diff[dim].ap || '', { widthPct: 28, textOpts: { size: 17 } }),
            ],
          })
      ),
  ];

  const lessonBlocks = (doc.days || []).flatMap((lesson, idx) => {
    const prompts =
      Array.isArray(lesson.reflectionPrompts) && lesson.reflectionPrompts.length
        ? lesson.reflectionPrompts
        : OFFICIAL_SHS_REFLECTION_PROMPTS;

    const lessonRows = [
      new TableRow({
        cantSplit: true,
        children: [
          cell(
            [
              p(
                `LESSON ${lesson.lessonNumber || idx + 1}, ${String(lesson.day || '').toUpperCase()} (${
                  lesson.durationMinutes || 60
                } MINUTES)`,
                { bold: true, size: 20, color: 'FFFFFF', before: 20, after: 20 }
              ),
              ...(lesson.focus
                ? [p(lesson.focus, { italics: true, size: 17, color: 'D1FAE5', before: 0, after: 20 })]
                : []),
            ],
            { widthPct: 100, colSpan: 2, fill: EMERALD_DARK }
          ),
        ],
      }),
      ...(Array.isArray(lesson.learningIndicators) && lesson.learningIndicators.length
        ? [
            new TableRow({
              cantSplit: true,
              children: [
                cell(
                  [
                    p('LEARNING INDICATOR(S):', { bold: true, size: 17, color: '0F766E', after: 20 }),
                    ...lesson.learningIndicators.map((li) => p(`• ${li}`, { size: 17, after: 20 })),
                  ],
                  { widthPct: 100, colSpan: 2, fill: SUBHEADER_FILL }
                ),
              ],
            }),
          ]
        : []),
      new TableRow({
        cantSplit: true,
        children: [
          cell(
            [
              p('STARTER:', { bold: true, size: 17, color: '0F766E', after: 20 }),
              p(lesson.phase1Starter || '', { size: 18, after: 20 }),
            ],
            { widthPct: 100, colSpan: 2 }
          ),
        ],
      }),
      new TableRow({
        tableHeader: true,
        children: [
          cell('TEACHER ACTIVITIES', { widthPct: 50, fill: HEADER_FILL, textOpts: { bold: true, size: 18 } }),
          cell('LEARNER ACTIVITIES', { widthPct: 50, fill: HEADER_FILL, textOpts: { bold: true, size: 18 } }),
        ],
      }),
      ...(lesson.activities || []).flatMap((act, ai) => [
        new TableRow({
          cantSplit: true,
          children: [
            cell(
              `Activity ${ai + 1} (${act.minutes || 15} minutes)${act.title ? ` — ${act.title}` : ''}`,
              { widthPct: 100, colSpan: 2, fill: EMERALD_SOFT, textOpts: { bold: true, size: 17 } }
            ),
          ],
        }),
        new TableRow({
          cantSplit: true,
          children: [
            cell(
              (act.teacherSteps || []).map((st) => p(st, { size: 17, after: 30 })),
              { widthPct: 50 }
            ),
            cell(
              (act.learnerSteps || []).map((st) => p(st, { size: 17, after: 30 })),
              { widthPct: 50 }
            ),
          ],
        }),
      ]),
      ...(Array.isArray(lesson.dokAssessments) && lesson.dokAssessments.length
        ? [
            new TableRow({
              cantSplit: true,
              children: [
                cell(
                  [
                    p('ASSESSMENT (Depth of Knowledge Levels — done during the named timed parts):', {
                      bold: true,
                      size: 17,
                      color: '0F766E',
                      after: 30,
                    }),
                    ...lesson.dokAssessments.map((a) =>
                      p(
                        `• [DoK ${a.dokLevel || 2}] ${a.duringActivity || ''}${
                          a.indicatorCode ? ` (${a.indicatorCode})` : ''
                        }: ${a.task || ''}`,
                        { size: 17, after: 25 }
                      )
                    ),
                  ],
                  { widthPct: 100, colSpan: 2, fill: 'FAF9F5' }
                ),
              ],
            }),
          ]
        : []),
      new TableRow({
        cantSplit: true,
        children: [
          cell(
            [
              p('LESSON CLOSURE:', { bold: true, size: 17, color: '0F766E', after: 20 }),
              p(lesson.lessonClosure || lesson.phase3Reflection || '', { size: 18, after: 20 }),
            ],
            { widthPct: 100, colSpan: 2 }
          ),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          cell(
            [
              p('REFLECTION & REMARKS (To be completed after teaching):', {
                bold: true,
                size: 17,
                color: '475569',
                after: 30,
              }),
              ...prompts.map((pr, pi) =>
                p(`${pi + 1}. ${pr}   ________________________________________`, {
                  italics: true,
                  size: 16,
                  color: '475569',
                  after: 35,
                })
              ),
            ],
            { widthPct: 100, colSpan: 2, fill: SUBHEADER_FILL }
          ),
        ],
      }),
    ];

    return [
      new Paragraph({ children: [new PageBreak()] }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: TABLE_BORDERS,
        rows: lessonRows,
      }),
    ];
  });

  return new Document({
    sections: [
      {
        properties: {
          page: {
            margin: { top: 560, bottom: 560, left: 600, right: 600 },
          },
        },
        children: [
          ...crestParagraph(crestAsset),
          p(String(m.schoolName || '').toUpperCase(), {
            align: AlignmentType.CENTER,
            bold: true,
            size: 26,
            after: 20,
          }),
          p('GHANA EDUCATION SERVICE (GES / NaCCA) — NEW SHS WEEKLY LEARNING PLANNER (2024+)', {
            align: AlignmentType.CENTER,
            bold: true,
            size: 20,
            color: '0F766E',
            after: 100,
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: TABLE_BORDERS,
            rows: overviewRows,
          }),
          ...(diffRows.length > 1
            ? [
                p('DIFFERENTIATION & GESI MATRIX (CONTENT · PROCESS · PRODUCT)', {
                  bold: true,
                  size: 18,
                  color: '0F766E',
                  before: 110,
                  after: 40,
                }),
                new Table({
                  width: { size: 100, type: WidthType.PERCENTAGE },
                  borders: TABLE_BORDERS,
                  rows: diffRows,
                }),
              ]
            : []),
          ...lessonBlocks,
          ...vettingSignatureBlock(true, m.headteacherName, m.vettingStamp),
          ...watermarkParagraph(isFreeUser),
        ],
      },
    ],
  });
}

function buildKgLessonPlanDocx(doc, isFreeUser, crestAsset) {
  const m = doc.meta || {};
  const centres = m.learningCentres || {};

  const headerRows = [
    kvPairRow('SCHOOL:', m.schoolName || '', 'DISTRICT:', m.district || ''),
    kvPairRow('FACILITATOR:', m.teacherName || '', 'TERM / WEEK:', `${m.term || ''} · ${m.weekNumber || ''}`),
    kvPairRow('CLASS & SIZE:', `${m.className || 'KG 1'} (${m.classSize || ''} learners)`, 'WEEK ENDING:', m.weekEnding || ''),
    kvPairRow('LEARNING AREA:', m.subject || '', 'DURATION:', m.duration || ''),
    kvPairRow('THEME:', m.theme || m.strand || '', 'SUB-THEME:', m.subTheme || m.topic || ''),
    fullSpanRow('CONTENT STANDARD:', m.contentStandard || ''),
    fullSpanRow('INDICATOR:', m.indicator || ''),
    ...(m.fourRsFocus ? [fullSpanRow('4Rs INTEGRATED FOCUS:', m.fourRsFocus)] : []),
    fullSpanRow('TEACHING & LEARNING RESOURCES:', m.tlrs || ''),
  ];

  const centresTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: TABLE_BORDERS,
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          cell('DRAMATIC PLAY CORNER', { widthPct: 25, fill: EMERALD_SOFT, textOpts: { bold: true, size: 17 } }),
          cell('LITERACY & BOOK CORNER', { widthPct: 25, fill: EMERALD_SOFT, textOpts: { bold: true, size: 17 } }),
          cell('MATH & MANIPULATIVES', { widthPct: 25, fill: EMERALD_SOFT, textOpts: { bold: true, size: 17 } }),
          cell('CREATIVE ARTS & CLAY', { widthPct: 25, fill: EMERALD_SOFT, textOpts: { bold: true, size: 17 } }),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          cell(centres.dramaticPlay || '', { widthPct: 25, textOpts: { size: 17 } }),
          cell(centres.literacyCorner || '', { widthPct: 25, textOpts: { size: 17 } }),
          cell(centres.mathCorner || '', { widthPct: 25, textOpts: { size: 17 } }),
          cell(centres.creativeArtsCorner || '', { widthPct: 25, textOpts: { size: 17 } }),
        ],
      }),
    ],
  });

  const playRows = [
    new TableRow({
      tableHeader: true,
      children: [
        cell('DAY & FOCUS', { widthPct: 14, fill: HEADER_FILL, textOpts: { bold: true, size: 17 } }),
        cell('CIRCLE TIME / STARTER', { widthPct: 21, fill: HEADER_FILL, textOpts: { bold: true, size: 17 } }),
        cell('INDOOR GUIDED PLAY & LEARNING CENTRES', { widthPct: 30, fill: HEADER_FILL, textOpts: { bold: true, size: 17 } }),
        cell('OUTDOOR / PHYSICAL PLAY', { widthPct: 17, fill: HEADER_FILL, textOpts: { bold: true, size: 17 } }),
        cell('STORYTIME, PLENARY & REMARKS', { widthPct: 18, fill: HEADER_FILL, textOpts: { bold: true, size: 17 } }),
      ],
    }),
    ...(doc.days || []).map(
      (d) =>
        new TableRow({
          cantSplit: true,
          children: [
            cell([p(d.day, { bold: true, size: 18 }), p(d.focus || '', { italics: true, size: 16 })], { widthPct: 14 }),
            cell(d.phase1Starter || '', { widthPct: 21, textOpts: { size: 17 } }),
            cell(d.phase2Main || '', { widthPct: 30, textOpts: { size: 17 } }),
            cell(d.outdoorPlay || '', { widthPct: 17, textOpts: { size: 17 } }),
            cell(
              [
                p(d.phase3Reflection || '', { size: 17 }),
                p(`Remarks: ${d.remarks || '__________________'}`, { italics: true, size: 16, before: 60 }),
              ],
              { widthPct: 18 }
            ),
          ],
        })
    ),
  ];

  return new Document({
    sections: [
      {
        properties: {
          page: {
            size: { orientation: PageOrientation.LANDSCAPE },
            margin: { top: 560, bottom: 560, left: 560, right: 560 },
          },
        },
        children: [
          ...crestParagraph(crestAsset),
          p(String(m.schoolName || '').toUpperCase(), { align: AlignmentType.CENTER, bold: true, size: 26, after: 20 }),
          p('GHANA EDUCATION SERVICE (GES / NaCCA) — KINDERGARTEN PLAY-BASED WEEKLY PLAN', {
            align: AlignmentType.CENTER,
            bold: true,
            size: 20,
            color: '0F766E',
            after: 100,
          }),
          new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, borders: TABLE_BORDERS, rows: headerRows }),
          p('LEARNING CENTRES / CLASSROOM CORNERS SETUP', { bold: true, size: 18, color: '0F766E', before: 100, after: 40 }),
          centresTable,
          p('', { before: 80, after: 20 }),
          new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, borders: TABLE_BORDERS, rows: playRows }),
          ...vettingSignatureBlock(false, m.headteacherName, m.vettingStamp),
          ...watermarkParagraph(isFreeUser),
        ],
      },
    ],
  });
}

function buildShsFocalAreaDocx(doc, isFreeUser, crestAsset) {
  const m = doc.meta || {};
  const diff = m.differentiationExpanded || {};
  const csList = Array.isArray(m.contentStandards) ? m.contentStandards : m.contentStandard ? [m.contentStandard] : [];
  const loList = Array.isArray(m.learningOutcomes) ? m.learningOutcomes : [];
  const liList = Array.isArray(m.learningIndicators) ? m.learningIndicators : m.indicator ? [m.indicator] : [];

  const overviewRows = [
    kvPairRow('SCHOOL:', m.schoolName || '', 'DISTRICT:', m.district || ''),
    kvPairRow('TEACHER:', m.teacherName || '', 'FORM / CLASS SIZE:', `${m.form || m.className || ''} (${m.classSize || ''} learners)`),
    kvPairRow('SUBJECT:', m.subject || '', 'SEMESTER / WEEK:', `${m.term || 'Semester 1'} · ${m.weekNumber || ''}`),
    kvPairRow('DURATION:', m.duration || '', 'WEEK ENDING:', m.weekEnding || ''),
    kvPairRow('STRAND:', m.strand || '', 'SUB-STRAND:', m.subStrand || m.topic || ''),
    fullSpanRow('CONTENT STANDARD(S):', csList.join('\n')),
    ...(loList.length ? [fullSpanRow('LEARNING OUTCOME(S):', loList.join('\n'))] : []),
    fullSpanRow('LEARNING INDICATOR(S):', liList.map((l) => `• ${l}`).join('\n')),
    fullSpanRow('ESSENTIAL QUESTION(S):', (m.essentialQuestions || []).map((q) => `• ${q}`).join('\n')),
    fullSpanRow('PEDAGOGICAL STRATEGIES:', (m.pedagogicalStrategies || []).join('\n')),
    fullSpanRow('TEACHING & LEARNING RESOURCES:', m.tlrs || ''),
    ...(m.recapPriorKnowledge ? [fullSpanRow('RECAP FROM PREVIOUS YEAR(S):', m.recapPriorKnowledge)] : []),
    ...(Array.isArray(m.nationalValues) && m.nationalValues.length
      ? [fullSpanRow('NATIONAL VALUES:', m.nationalValues.join('\n'))]
      : []),
    ...(Array.isArray(m.expectedMisconceptions) && m.expectedMisconceptions.length
      ? [fullSpanRow('MISCONCEPTIONS EXPECTED:', m.expectedMisconceptions.join('\n'))]
      : []),
  ];

  const diffBlocks = [
    { key: 'highAchieving', label: 'High-Achieving Learners' },
    { key: 'average', label: 'Average Learners' },
    { key: 'struggling', label: 'Struggling Learners' },
    { key: 'diverseLanguage', label: 'Diverse Language Backgrounds' },
    { key: 'specialNeeds', label: 'Learners with Visual / Hearing / Special Needs' },
  ]
    .filter((g) => Array.isArray(diff[g.key]) && diff[g.key].length > 0)
    .map(
      (g) =>
        new TableRow({
          cantSplit: true,
          children: [
            cell(g.label, { widthPct: 26, fill: PLUM_SOFT, textOpts: { bold: true, size: 17, color: PLUM_DARK } }),
            cell(diff[g.key].join('\n'), { widthPct: 74, textOpts: { size: 17 } }),
          ],
        })
    );

  const focalBlocks = (doc.focalLessons || []).flatMap((fl, idx) => {
    const lessonRows = [
      new TableRow({
        cantSplit: true,
        children: [
          cell(
            [
              p(`LESSON ${fl.lessonNumber || idx + 1} — ${String(fl.focalAreaTitle || '').toUpperCase()}`, {
                bold: true,
                size: 20,
                color: 'FFFFFF',
                align: AlignmentType.CENTER,
                after: 20,
              }),
              p(`Duration: ${fl.durationMinutes || 120} minutes · Refer to Teacher Manual & Learner Material`, {
                italics: true,
                size: 16,
                color: 'F5EBF3',
                align: AlignmentType.CENTER,
                before: 0,
                after: 20,
              }),
            ],
            { widthPct: 100, colSpan: 2, fill: PLUM_DARK }
          ),
        ],
      }),
      ...(fl.starter
        ? [
            new TableRow({
              cantSplit: true,
              children: [
                cell(
                  [
                    p(`STARTER (${fl.starter.minutes || 10} minutes):`, { bold: true, size: 17, color: PLUM_DARK }),
                    p(fl.starter.content || '', { size: 17 }),
                  ],
                  { widthPct: 100, colSpan: 2 }
                ),
              ],
            }),
          ]
        : []),
      ...(fl.introduction
        ? [
            new TableRow({
              cantSplit: true,
              children: [
                cell(
                  [
                    p(`INTRODUCTION (${fl.introduction.minutes || 20} minutes):`, { bold: true, size: 17, color: PLUM_DARK }),
                    p(fl.introduction.content || '', { size: 17 }),
                  ],
                  { widthPct: 100, colSpan: 2 }
                ),
              ],
            }),
          ]
        : []),
      ...(fl.mainLesson?.steps || []).map(
        (st, si) =>
          new TableRow({
            cantSplit: true,
            children: [
              cell(
                [
                  p(`MAIN LESSON — STEP ${st.stepNumber || si + 1} (${st.minutes || 15} mins): ${st.title || ''}`, {
                    bold: true,
                    size: 17,
                    color: PLUM_DARK,
                  }),
                  p(st.content || '', { size: 17 }),
                ],
                { widthPct: 100, colSpan: 2, fill: si % 2 === 0 ? 'FCF9FB' : undefined }
              ),
            ],
          })
      ),
      ...(fl.closure
        ? [
            new TableRow({
              cantSplit: true,
              children: [
                cell(
                  [
                    p(`CLOSURE (${fl.closure.minutes || 20} minutes):`, { bold: true, size: 17, color: PLUM_DARK }),
                    p(fl.closure.content || '', { size: 17 }),
                  ],
                  { widthPct: 100, colSpan: 2 }
                ),
              ],
            }),
          ]
        : []),
      ...(fl.keyAssessment?.formative
        ? [
            new TableRow({
              cantSplit: true,
              children: [
                cell(
                  [
                    p(
                      `KEY ASSESSMENT 1 — FORMATIVE ASSESSMENT (${fl.keyAssessment.formative.totalMarks || 15} Marks)`,
                      { bold: true, size: 18, color: PLUM_DARK }
                    ),
                    p(`Assessment Mode: ${fl.keyAssessment.formative.mode || ''}`, { italics: true, size: 17 }),
                    p('Task:', { bold: true, size: 17, before: 50 }),
                    ...(fl.keyAssessment.formative.tasks || []).map((t) => p(t, { size: 17, after: 20 })),
                    p('Mark Scheme:', { bold: true, size: 17, color: '0F766E', before: 60 }),
                    ...(fl.keyAssessment.formative.markScheme || []).map((ms) => p(ms, { size: 17, after: 20 })),
                  ],
                  { widthPct: 100, colSpan: 2, fill: PLUM_SOFT }
                ),
              ],
            }),
          ]
        : []),
      ...(fl.keyAssessment?.stp
        ? [
            new TableRow({
              cantSplit: true,
              children: [
                cell(
                  [
                    p('KEY ASSESSMENT 2 — STUDENT TRANSCRIPT PORTAL (STP)', { bold: true, size: 18, color: PLUM_DARK }),
                    p(`Assessment Mode: ${fl.keyAssessment.stp.mode || ''}`, { italics: true, size: 17 }),
                    p(fl.keyAssessment.stp.task || '', { size: 17, before: 40 }),
                  ],
                  { widthPct: 100, colSpan: 2 }
                ),
              ],
            }),
            ...(fl.keyAssessment.stp.rubric || []).map(
              (r) =>
                new TableRow({
                  cantSplit: true,
                  children: [
                    cell(r.level || '', { widthPct: 30, fill: PLUM_SOFT, textOpts: { bold: true, size: 16 } }),
                    cell(r.criteria || '', { widthPct: 70, textOpts: { size: 16 } }),
                  ],
                })
            ),
          ]
        : []),
      new TableRow({
        cantSplit: true,
        children: [
          cell(
            [
              p('REFLECTION & REMARKS (To be completed after teaching):', { bold: true, size: 17, color: PLUM_DARK }),
              ...(fl.reflectionPrompts || OFFICIAL_SHS_REFLECTION_PROMPTS).map((rp) =>
                p(`${rp}   ______________________________________`, { italics: true, size: 16, color: '475569', after: 35 })
              ),
            ],
            { widthPct: 100, colSpan: 2, fill: SUBHEADER_FILL }
          ),
        ],
      }),
    ];

    return [
      new Paragraph({ children: [new PageBreak()] }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: TABLE_BORDERS,
        rows: lessonRows,
      }),
    ];
  });

  return new Document({
    sections: [
      {
        properties: {
          page: {
            margin: { top: 560, bottom: 560, left: 600, right: 600 },
          },
        },
        children: [
          ...crestParagraph(crestAsset),
          p(String(m.schoolName || '').toUpperCase(), { align: AlignmentType.CENTER, bold: true, size: 26, after: 20 }),
          p('GES / NaCCA / T-TEL — SHS FOCAL AREA LEARNING PLANNER (WITH STP RUBRIC)', {
            align: AlignmentType.CENTER,
            bold: true,
            size: 20,
            color: PLUM_DARK,
            after: 100,
          }),
          new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, borders: TABLE_BORDERS, rows: overviewRows }),
          ...(diffBlocks.length
            ? [
                p('KEY NOTES ON DIFFERENTIATION (INCLUSIVE CLASSROOM SUPPORT)', {
                  bold: true,
                  size: 18,
                  color: PLUM_DARK,
                  before: 100,
                  after: 40,
                }),
                new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, borders: TABLE_BORDERS, rows: diffBlocks }),
              ]
            : []),
          ...focalBlocks,
          ...vettingSignatureBlock(true, m.headteacherName, m.vettingStamp),
          ...watermarkParagraph(isFreeUser),
        ],
      },
    ],
  });
}

function buildLessonPlanDocx(doc, isFreeUser, crestAsset) {
  const m = doc.meta;
  if (
    doc.formatType === 'shs_focal' &&
    Array.isArray(doc.focalLessons) &&
    doc.focalLessons.length > 0
  ) {
    return buildShsFocalAreaDocx(doc, isFreeUser, crestAsset);
  }
  const isShs = doc.formatType === 'shs';
  if (
    isShs &&
    Array.isArray(doc.days) &&
    doc.days.some((d) => Array.isArray(d.activities) && d.activities.length > 0)
  ) {
    return buildShsLearningPlannerDocx(doc, isFreeUser, crestAsset);
  }
  if (doc.formatType === 'kg') {
    return buildKgLessonPlanDocx(doc, isFreeUser, crestAsset);
  }

  const headerRows = [
    kvPairRow('SCHOOL:', m.schoolName, 'DISTRICT:', m.district),
    kvPairRow('TEACHER:', m.teacherName, 'TERM / WEEK:', `${m.term} · ${m.weekNumber}`),
    kvPairRow('SUBJECT:', m.subject, 'WEEK ENDING:', m.weekEnding),
    kvPairRow('CLASS:', m.className, 'CLASS SIZE:', String(m.classSize)),
    kvPairRow('DURATION:', m.duration, 'STRAND:', m.strand),
    fullSpanRow(
      'SUB-STRAND / TOPIC:',
      m.subStrand &&
        m.topic &&
        m.subStrand.trim().toLowerCase() !== m.topic.trim().toLowerCase()
        ? `${m.subStrand} — ${m.topic}`
        : m.topic || m.subStrand || ''
    ),
    fullSpanRow('CONTENT STANDARD:', m.contentStandard),
    fullSpanRow('INDICATOR(S):', m.indicator),
    fullSpanRow('PERFORMANCE INDICATOR:', m.performanceIndicator),
    fullSpanRow('CORE COMPETENCIES:', (m.coreCompetencies || []).join('; ')),
    fullSpanRow('TEACHING & LEARNING RESOURCES (TLRs):', m.tlrs),
    fullSpanRow('REFERENCE:', m.reference),
  ];

  if (isShs) {
    headerRows.push(
      fullSpanRow('KEYWORDS:', (m.keywords || []).join(', ')),
      fullSpanRow('ESSENTIAL QUESTIONS:', (m.essentialQuestions || []).join('\n')),
      fullSpanRow('PEDAGOGICAL STRATEGIES:', (m.pedagogicalStrategies || []).join(', ')),
      fullSpanRow('DIFFERENTIATION & GESI:', m.gesiNotes || '')
    );
  }

  const phaseTableRows = isShs
    ? [
        new TableRow({
          tableHeader: true,
          children: [
            cell('DAY & FOCUS', { widthPct: 16, fill: HEADER_FILL, textOpts: { bold: true, size: 18 } }),
            cell('PHASE 1: STARTER (10 mins)', { widthPct: 20, fill: HEADER_FILL, textOpts: { bold: true, size: 18 } }),
            cell('PHASE 2: MAIN — TEACHER & LEARNER ACTIVITIES (40 mins)', {
              widthPct: 40,
              fill: HEADER_FILL,
              textOpts: { bold: true, size: 18 },
            }),
            cell('PHASE 3: PLENARY, DoK & REMARKS (10 mins)', {
              widthPct: 24,
              fill: HEADER_FILL,
              textOpts: { bold: true, size: 18 },
            }),
          ],
        }),
        ...doc.days.map(
          (d) =>
            new TableRow({
              cantSplit: true,
              children: [
                cell([p(d.day, { bold: true, size: 18 }), p(d.focus, { italics: true, size: 17 })], {
                  widthPct: 16,
                }),
                cell(d.phase1Starter, { widthPct: 20, textOpts: { size: 18 } }),
                cell(
                  [
                    p('Teacher Activities:', { bold: true, size: 18 }),
                    p(d.phase2Main, { size: 18 }),
                    p('Learner Activities:', { bold: true, size: 18, before: 80 }),
                    p(d.learnerActivities || '', { size: 18 }),
                  ],
                  { widthPct: 40 }
                ),
                cell(
                  [
                    p(d.phase3Reflection, { size: 18 }),
                    p(`Assessment Cue: ${d.assessmentCue || ''}`, { bold: true, size: 17, before: 80 }),
                    p(`Remarks: ${d.remarks || '__________________________'}`, { italics: true, size: 17, before: 60 }),
                  ],
                  { widthPct: 24 }
                ),
              ],
            })
        ),
      ]
    : [
        new TableRow({
          tableHeader: true,
          children: [
            cell('DAY / DURATION', { widthPct: 14, fill: HEADER_FILL, textOpts: { bold: true, size: 18 } }),
            cell('PHASE 1: STARTER\n(Preparing the brain · 10 mins)', {
              widthPct: 22,
              fill: HEADER_FILL,
              textOpts: { bold: true, size: 18 },
            }),
            cell('PHASE 2: MAIN\n(New learning, Differentiation & Assessment · 40 mins)', {
              widthPct: 42,
              fill: HEADER_FILL,
              textOpts: { bold: true, size: 18 },
            }),
            cell('PHASE 3: PLENARY / REFLECTION\n(Closure & Remarks · 10 mins)', {
              widthPct: 22,
              fill: HEADER_FILL,
              textOpts: { bold: true, size: 18 },
            }),
          ],
        }),
        ...doc.days.map(
          (d) =>
            new TableRow({
              cantSplit: true,
              children: [
                cell(
                  [
                    p(d.day, { bold: true, size: 19 }),
                    p(m.duration, { size: 17, color: '475569' }),
                    p(d.focus, { italics: true, size: 17, before: 40 }),
                  ],
                  { widthPct: 14 }
                ),
                cell(d.phase1Starter, { widthPct: 22, textOpts: { size: 18 } }),
                cell(d.phase2Main, { widthPct: 42, textOpts: { size: 18 } }),
                cell(
                  [
                    p(d.phase3Reflection, { size: 18 }),
                    p(`Remarks: ${d.remarks || '__________________________'}`, { italics: true, size: 17, before: 80 }),
                  ],
                  { widthPct: 22 }
                ),
              ],
            })
        ),
      ];

  return new Document({
    sections: [
      {
        properties: {
          page: {
            size: { orientation: PageOrientation.LANDSCAPE },
            margin: { top: 600, bottom: 600, left: 600, right: 600 },
          },
        },
        children: [
          ...crestParagraph(crestAsset),
          p(m.schoolName.toUpperCase(), {
            align: AlignmentType.CENTER,
            bold: true,
            size: 28,
            after: 20,
          }),
          p(
            isShs
              ? `GHANA EDUCATION SERVICE (GES / NaCCA) — SHS WEEKLY LEARNING PLANNER`
              : `GHANA EDUCATION SERVICE (GES / NaCCA) — WEEKLY LESSON PLAN`,
            {
              align: AlignmentType.CENTER,
              bold: true,
              size: 22,
              color: '0F766E',
              after: 120,
            }
          ),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: TABLE_BORDERS,
            rows: headerRows,
          }),
          p('', { before: 100, after: 40 }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: TABLE_BORDERS,
            rows: phaseTableRows,
          }),
          ...vettingSignatureBlock(isShs, m.headteacherName, m.vettingStamp),
          ...watermarkParagraph(isFreeUser),
        ],
      },
    ],
  });
}

function buildSchemeDocx(doc, isFreeUser, crestAsset) {
  const m = doc.meta;
  return new Document({
    sections: [
      {
        properties: {
          page: {
            size: { orientation: PageOrientation.LANDSCAPE },
            margin: { top: 600, bottom: 600, left: 600, right: 600 },
          },
        },
        children: [
          ...crestParagraph(crestAsset),
          p(m.schoolName.toUpperCase(), { align: AlignmentType.CENTER, bold: true, size: 28, after: 20 }),
          p(`TERMLY SCHEME OF LEARNING — ${m.subject.toUpperCase()} (${m.className})`, {
            align: AlignmentType.CENTER,
            bold: true,
            size: 22,
            color: '0F766E',
            after: 40,
          }),
          p(`${m.term} · Academic Year: ${m.academicYear} · Teacher: ${m.teacherName} · ${m.district}`, {
            align: AlignmentType.CENTER,
            size: 19,
            color: '475569',
            after: 140,
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: TABLE_BORDERS,
            rows: [
              new TableRow({
                tableHeader: true,
                children: [
                  cell('WEEK', { widthPct: 8, fill: HEADER_FILL, textOpts: { bold: true, size: 18 } }),
                  cell('WEEK ENDING', { widthPct: 12, fill: HEADER_FILL, textOpts: { bold: true, size: 18 } }),
                  cell('STRAND', { widthPct: 18, fill: HEADER_FILL, textOpts: { bold: true, size: 18 } }),
                  cell('SUB-STRAND', { widthPct: 24, fill: HEADER_FILL, textOpts: { bold: true, size: 18 } }),
                  cell('CONTENT STD.', { widthPct: 11, fill: HEADER_FILL, textOpts: { bold: true, size: 18 } }),
                  cell('INDICATOR', { widthPct: 12, fill: HEADER_FILL, textOpts: { bold: true, size: 18 } }),
                  cell('RESOURCES', { widthPct: 15, fill: HEADER_FILL, textOpts: { bold: true, size: 18 } }),
                ],
              }),
              ...doc.weeks.map(
                (w) =>
                  new TableRow({
                    cantSplit: true,
                    children: [
                      cell(w.week, { widthPct: 8, textOpts: { bold: true, size: 18 } }),
                      cell(w.weekEnding, { widthPct: 12, textOpts: { size: 18 } }),
                      cell(w.strand, { widthPct: 18, textOpts: { size: 18 } }),
                      cell(w.subStrand, { widthPct: 24, textOpts: { size: 18 } }),
                      cell(w.contentStandard, { widthPct: 11, textOpts: { size: 18 } }),
                      cell(w.indicator, { widthPct: 12, textOpts: { size: 18 } }),
                      cell(w.resources, { widthPct: 15, textOpts: { size: 17 } }),
                    ],
                  })
              ),
            ],
          }),
          ...vettingSignatureBlock(false, m.headteacherName, m.vettingStamp),
          ...watermarkParagraph(isFreeUser),
        ],
      },
    ],
  });
}

function buildExamDocx(doc, isFreeUser, crestAsset, diagramMap = {}) {
  const m = doc.meta;
  const letters = ['A', 'B', 'C', 'D'];

  const objParagraphs = doc.objectives.flatMap((q) => [
    p(`${q.number}. ${q.question}`, { bold: true, size: 21, before: 100, after: 30 }),
    ...(q.diagram && (q.diagram.placement || 'question') !== 'marking_scheme'
      ? diagramParagraph(diagramMap[`obj_${q.number}`])
      : []),
    ...q.options.map((opt, idx) => p(`    ${letters[idx]}. ${opt}`, { size: 20, after: 20 })),
  ]);

  const theoryParagraphs = doc.theory.flatMap((q) => {
    const placement = q.diagram?.placement || 'question';
    const qVisual = q.diagram
      ? placement === 'marking_scheme'
        ? [
            p('[ Candidate Diagram Space — Draw and label your diagram neatly below ]', {
              italics: true,
              size: 18,
              color: '64748B',
              before: 60,
              after: 180,
            }),
          ]
        : diagramParagraph(diagramMap[`theory_${q.number}`])
      : [];

    return [
      p(`QUESTION ${q.number} (${q.marks} Marks)`, { bold: true, size: 21, before: 140, after: 30 }),
      p(q.prompt, { size: 20, after: 40 }),
      ...qVisual,
      ...q.parts.map((pt) => p(`    ${pt}`, { size: 20, after: 30 })),
    ];
  });

  const tos =
    m.includeTos !== false
      ? doc.tableOfSpecification ||
        computeTableOfSpecification(doc.objectives, doc.theory, m.topicsCovered || '')
      : null;

  const tosBlock =
    tos?.rows?.length
      ? [
          p('OFFICIAL NaCCA TABLE OF SPECIFICATION (TEST BLUEPRINT — DoK 1–4)', {
            bold: true,
            size: 20,
            color: '0F766E',
            before: 80,
            after: 50,
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: TABLE_BORDERS,
            rows: [
              new TableRow({
                tableHeader: true,
                children: [
                  cell('TOPIC / SUB-STRAND', { widthPct: 34, fill: HEADER_FILL, textOpts: { bold: true, size: 17 } }),
                  cell('DoK 1\nRecall', { widthPct: 11, fill: HEADER_FILL, textOpts: { bold: true, size: 16, align: AlignmentType.CENTER } }),
                  cell('DoK 2\nSkills', { widthPct: 11, fill: HEADER_FILL, textOpts: { bold: true, size: 16, align: AlignmentType.CENTER } }),
                  cell('DoK 3\nStrategic', { widthPct: 11, fill: HEADER_FILL, textOpts: { bold: true, size: 16, align: AlignmentType.CENTER } }),
                  cell('DoK 4\nExtended', { widthPct: 11, fill: HEADER_FILL, textOpts: { bold: true, size: 16, align: AlignmentType.CENTER } }),
                  cell('TOTAL', { widthPct: 11, fill: HEADER_FILL, textOpts: { bold: true, size: 16, align: AlignmentType.CENTER } }),
                  cell('WEIGHT', { widthPct: 11, fill: HEADER_FILL, textOpts: { bold: true, size: 16, align: AlignmentType.CENTER } }),
                ],
              }),
              ...tos.rows.map(
                (r) =>
                  new TableRow({
                    cantSplit: true,
                    children: [
                      cell(r.topic, { widthPct: 34, textOpts: { size: 17 } }),
                      cell(String(r.dok1), { widthPct: 11, textOpts: { size: 17, align: AlignmentType.CENTER } }),
                      cell(String(r.dok2), { widthPct: 11, textOpts: { size: 17, align: AlignmentType.CENTER } }),
                      cell(String(r.dok3), { widthPct: 11, textOpts: { size: 17, align: AlignmentType.CENTER } }),
                      cell(String(r.dok4), { widthPct: 11, textOpts: { size: 17, align: AlignmentType.CENTER } }),
                      cell(String(r.totalMarks), { widthPct: 11, textOpts: { bold: true, size: 17, align: AlignmentType.CENTER } }),
                      cell(`${r.percent}%`, { widthPct: 11, textOpts: { size: 17, align: AlignmentType.CENTER } }),
                    ],
                  })
              ),
              new TableRow({
                cantSplit: true,
                children: [
                  cell('TOTAL MARKS (%)', { widthPct: 34, fill: EMERALD_SOFT, textOpts: { bold: true, size: 17 } }),
                  cell(`${tos.totals.dok1} (${tos.totals.pctDok1}%)`, { widthPct: 11, fill: EMERALD_SOFT, textOpts: { bold: true, size: 16, align: AlignmentType.CENTER } }),
                  cell(`${tos.totals.dok2} (${tos.totals.pctDok2}%)`, { widthPct: 11, fill: EMERALD_SOFT, textOpts: { bold: true, size: 16, align: AlignmentType.CENTER } }),
                  cell(`${tos.totals.dok3} (${tos.totals.pctDok3}%)`, { widthPct: 11, fill: EMERALD_SOFT, textOpts: { bold: true, size: 16, align: AlignmentType.CENTER } }),
                  cell(`${tos.totals.dok4} (${tos.totals.pctDok4}%)`, { widthPct: 11, fill: EMERALD_SOFT, textOpts: { bold: true, size: 16, align: AlignmentType.CENTER } }),
                  cell(String(tos.totals.totalMarks), { widthPct: 11, fill: EMERALD_SOFT, textOpts: { bold: true, size: 17, align: AlignmentType.CENTER } }),
                  cell('100%', { widthPct: 11, fill: EMERALD_SOFT, textOpts: { bold: true, size: 17, align: AlignmentType.CENTER } }),
                ],
              }),
            ],
          }),
          p('', { before: 80, after: 20 }),
        ]
      : [];

  const markingSchemeParagraphs = [
    new Paragraph({ children: [new PageBreak()] }),
    p(`${m.schoolName.toUpperCase()} — OFFICIAL MARKING SCHEME`, {
      align: AlignmentType.CENTER,
      bold: true,
      size: 26,
      color: '0F766E',
      after: 40,
    }),
    p(`${m.subject} · ${m.className} · ${m.term}${m.dokProfileLabel ? ` · ${m.dokProfileLabel}` : ''}`, {
      align: AlignmentType.CENTER,
      size: 19,
      color: '475569',
      after: 100,
    }),
    ...tosBlock,
    p('SECTION A — OBJECTIVES ANSWER KEY (1 Mark Each)', { bold: true, size: 22, before: 80, after: 60 }),
    ...doc.objectives.map((q) =>
      p(`${q.number}. ${q.answer}${q.dokLevel ? ` [DoK ${q.dokLevel}]` : ''}  —  ${q.explanation}`, {
        size: 19,
        after: 25,
      })
    ),
    p('SECTION B — THEORY MARKING GUIDE', { bold: true, size: 22, before: 160, after: 60 }),
    ...doc.theory.flatMap((q) => {
      const placement = q.diagram?.placement || 'question';
      const msVisual =
        q.diagram && (placement === 'marking_scheme' || placement === 'both')
          ? diagramParagraph(diagramMap[`theory_${q.number}`])
          : [];
      return [
        p(
          `Question ${q.number} (${q.marks} Marks)${q.dokLevel ? ` [DoK ${q.dokLevel}]` : ''}${
            q.topic ? ` — ${q.topic}` : ''
          }:`,
          { bold: true, size: 20, before: 80, after: 25 }
        ),
        ...msVisual,
        ...q.markingGuide.map((line) => p(`  • ${line}`, { size: 19, after: 20 })),
      ];
    }),
  ];

  return new Document({
    sections: [
      {
        properties: {
          page: { margin: { top: 720, bottom: 720, left: 820, right: 820 } },
        },
        children: [
          ...crestParagraph(crestAsset),
          p(m.schoolName.toUpperCase(), { align: AlignmentType.CENTER, bold: true, size: 28, after: 20 }),
          p(m.term.toUpperCase(), { align: AlignmentType.CENTER, bold: true, size: 22, after: 20 }),
          p(`${m.subject.toUpperCase()}  ·  ${m.className.toUpperCase()}`, {
            align: AlignmentType.CENTER,
            bold: true,
            size: 22,
            color: '0F766E',
            after: 40,
          }),
          p(`TIME ALLOWED: ${m.duration}    |    TOTAL MARKS: ${m.totalMarks}${m.academicYear ? `    |    ${m.academicYear}` : ''}`, {
            align: AlignmentType.CENTER,
            size: 19,
            color: '475569',
            after: m.customInstructions ? 40 : 100,
          }),
          ...(m.customInstructions
            ? [
                p(`Instructions: ${m.customInstructions}`, {
                  align: AlignmentType.CENTER,
                  italics: true,
                  size: 18,
                  color: '334155',
                  after: 90,
                }),
              ]
            : []),
          p(
            'CANDIDATE NAME: ____________________________________    INDEX NO.: ______________',
            { size: 20, bold: true, after: 120 }
          ),
          p('SECTION A — OBJECTIVE TEST (Answer ALL questions by circling A, B, C, or D)', {
            bold: true,
            size: 22,
            color: '0F172A',
            before: 80,
            after: 60,
          }),
          ...objParagraphs,
          p('SECTION B — THEORY / STRUCTURED QUESTIONS (Answer ALL questions clearly)', {
            bold: true,
            size: 22,
            color: '0F172A',
            before: 200,
            after: 60,
          }),
          ...theoryParagraphs,
          ...markingSchemeParagraphs,
          ...(m.vettingStamp ? vettingSignatureBlock(false, m.headteacherName, m.vettingStamp) : []),
          ...watermarkParagraph(isFreeUser),
        ],
      },
    ],
  });
}

export async function downloadDocumentAsDocx(doc, isFreeUser = true) {
  let wordDoc;
  let filename = 'LearningPad-Document.docx';

  // Convert optional uploaded School Crest to PNG bytes
  const crestAsset = doc?.meta?.schoolCrestUrl
    ? await imageUrlToPngBytes(doc.meta.schoolCrestUrl)
    : null;

  if (doc.docType === 'scheme') {
    wordDoc = buildSchemeDocx(doc, isFreeUser, crestAsset);
    filename = `Scheme-${doc.meta.className}-${doc.meta.subject}-${doc.meta.term}.docx`;
  } else if (doc.docType === 'exam') {
    // Rasterize any mathematical/science SVG diagrams to crisp PNGs for Word embedding
    const diagramMap = {};
    const rasterTasks = [];
    (doc.objectives || []).forEach((q) => {
      if (q.diagram) {
        const svg = renderDiagramSvg(q.diagram);
        if (svg) {
          rasterTasks.push(
            svgStringToPngBytes(svg).then((png) => {
              if (png) diagramMap[`obj_${q.number}`] = png;
            })
          );
        }
      }
    });
    (doc.theory || []).forEach((q) => {
      if (q.diagram) {
        const svg = renderDiagramSvg(q.diagram);
        if (svg) {
          rasterTasks.push(
            svgStringToPngBytes(svg).then((png) => {
              if (png) diagramMap[`theory_${q.number}`] = png;
            })
          );
        }
      }
    });
    if (rasterTasks.length) {
      await Promise.all(rasterTasks);
    }
    wordDoc = buildExamDocx(doc, isFreeUser, crestAsset, diagramMap);
    filename = `Exam-${doc.meta.className}-${doc.meta.subject}.docx`;
  } else {
    wordDoc = buildLessonPlanDocx(doc, isFreeUser, crestAsset);
    filename = `LessonPlan-${doc.meta.className}-${doc.meta.subject}-${doc.meta.weekNumber}.docx`;
  }

  const safeFilename = filename.replace(/[^a-zA-Z0-9._-]+/g, '_');
  const blob = await Packer.toBlob(wordDoc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeFilename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
