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

const BORDER_COLOR = '334155';
const HEADER_FILL = 'E2E8F0';
const SUBHEADER_FILL = 'F1F5F9';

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

function vettingSignatureBlock(isShs, headteacherName = '') {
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

function buildLessonPlanDocx(doc, isFreeUser, crestAsset) {
  const m = doc.meta;
  const isShs = doc.formatType === 'shs';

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
          ...vettingSignatureBlock(isShs, m.headteacherName),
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
          ...vettingSignatureBlock(false, m.headteacherName),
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

  const markingSchemeParagraphs = [
    new Paragraph({ children: [new PageBreak()] }),
    p(`${m.schoolName.toUpperCase()} — OFFICIAL MARKING SCHEME`, {
      align: AlignmentType.CENTER,
      bold: true,
      size: 26,
      color: '0F766E',
      after: 40,
    }),
    p(`${m.subject} · ${m.className} · ${m.term}`, {
      align: AlignmentType.CENTER,
      size: 20,
      color: '475569',
      after: 120,
    }),
    p('SECTION A — OBJECTIVES ANSWER KEY (1 Mark Each)', { bold: true, size: 22, before: 80, after: 60 }),
    ...doc.objectives.map((q) =>
      p(`${q.number}. ${q.answer}  —  ${q.explanation}`, { size: 19, after: 25 })
    ),
    p('SECTION B — THEORY MARKING GUIDE', { bold: true, size: 22, before: 160, after: 60 }),
    ...doc.theory.flatMap((q) => {
      const placement = q.diagram?.placement || 'question';
      const msVisual =
        q.diagram && (placement === 'marking_scheme' || placement === 'both')
          ? diagramParagraph(diagramMap[`theory_${q.number}`])
          : [];
      return [
        p(`Question ${q.number} (${q.marks} Marks):`, { bold: true, size: 20, before: 80, after: 25 }),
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
          p(`TIME ALLOWED: ${m.duration}    |    TOTAL MARKS: ${m.totalMarks}`, {
            align: AlignmentType.CENTER,
            size: 19,
            color: '475569',
            after: 100,
          }),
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
