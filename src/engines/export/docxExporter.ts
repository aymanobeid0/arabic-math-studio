import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  PageBreak,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import {
  getResolvedHeaderColumns,
  isGradedQuestion,
  type ExamDocument,
  type ExamFontSize,
  type HeaderAlign,
  type HeaderColumn,
  type HeaderLineSize,
  type McqLabelStyle,
  type NotationMode,
  type NumeralSystem,
} from '../../types/exam';
import { generateGeometrySvg } from '../geometry/templates';
import { generateGraphSvg } from '../graph/plotSvg';
import { formatNumber, localizeLatex } from '../math/rtlMapper';
import { saveBinaryFile } from '../storage/fileAdapter';

const ARABIC_ORDINALS = [
  'الأول',
  'الثاني',
  'الثالث',
  'الرابع',
  'الخامس',
  'السادس',
  'السابع',
  'الثامن',
  'التاسع',
  'العاشر',
];

const ARABIC_OPTION_LETTERS = ['أ', 'ب', 'ج', 'د', 'هـ', 'و'];
const LATIN_OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

/**
 * Format an MCQ option badge label according to numbering style, notation mode, and numeral system.
 */
export function formatMcqLabel(
  optIdx: number,
  labelStyle: McqLabelStyle,
  notationMode: NotationMode,
  numeralSystem: NumeralSystem,
): string {
  if (labelStyle === 'numeric') {
    return formatNumber(optIdx + 1, numeralSystem);
  }
  const letters =
    notationMode === 'arabic' ? ARABIC_OPTION_LETTERS : LATIN_OPTION_LETTERS;
  return letters[optIdx] ?? formatNumber(optIdx + 1, numeralSystem);
}

/**
 * Convert a localized LaTeX string into clean Unicode mathematical text for Word paragraphs.
 */
export function latexToReadableText(
  latex: string,
  mode: NotationMode,
  numerals: NumeralSystem,
): string {
  let s = localizeLatex(latex, mode, numerals);

  // Unwrap \text{...}, \mathrm{...}, \operatorname{...}
  s = s.replace(/\\(?:text|mathrm|textbf|operatorname)\{([^{}]*)\}/g, '$1');

  // Unwrap simple \frac{a}{b} -> (a)/(b)
  for (let pass = 0; pass < 3; pass++) {
    s = s.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '($1 / $2)');
  }

  // Unwrap \sqrt{a} -> √(a)
  s = s.replace(/\\sqrt\[([^\]]+)\]\{([^{}]*)\}/g, '$1√($2)');
  s = s.replace(/\\sqrt\{([^{}]*)\}/g, '√($1)');

  const symbolMap: Array<[RegExp, string]> = [
    [/\\left\(/g, '('],
    [/\\right\)/g, ')'],
    [/\\left\[/g, '['],
    [/\\right\]/g, ']'],
    [/\\left\|/g, '|'],
    [/\\right\|/g, '|'],
    [/\\pm/g, '±'],
    [/\\mp/g, '∓'],
    [/\\times/g, '×'],
    [/\\div/g, '÷'],
    [/\\cdot/g, '·'],
    [/\\leq?/g, '≤'],
    [/\\geq?/g, '≥'],
    [/\\neq?/g, '≠'],
    [/\\approx/g, '≈'],
    [/\\infty/g, '∞'],
    [/\\pi/g, mode === 'arabic' ? 'ط' : 'π'],
    [/\\theta/g, 'θ'],
    [/\\alpha/g, 'α'],
    [/\\beta/g, 'β'],
    [/\\int/g, '∫'],
    [/\\sum/g, '∑'],
    [/\\leftarrow/g, '←'],
    [/\\rightarrow/g, '→'],
    [/\\,/g, ' '],
    [/\\;/g, ' '],
    [/\\quad/g, '  '],
  ];

  for (const [pattern, rep] of symbolMap) {
    s = s.replace(pattern, rep);
  }

  s = s
    .replace(/\^2\b|\^\{2\}|\^\{٢\}/g, '²')
    .replace(/\^3\b|\^\{3\}|\^\{٣\}/g, '³')
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  return s;
}

/**
 * Render an SVG markup string into a high-resolution PNG byte array via offscreen canvas.
 */
async function svgToPngBytes(
  svgString: string,
  widthPx: number,
  heightPx: number,
  scale = 3,
): Promise<Uint8Array> {
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('تعذر تحويل الرسم إلى صورة PNG'));
      image.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = widthPx * scale;
    canvas.height = heightPx * scale;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('تعذر تهيئة سياق الرسم 2D');
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, widthPx, heightPx);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => {
        if (b) resolve(b);
        else reject(new Error('فشل إنشاء ملف PNG'));
      }, 'image/png');
    });

    return new Uint8Array(await pngBlob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}

function makeRtlParagraph(
  children: (TextRun | ImageRun)[],
  options?: {
    alignment?: (typeof AlignmentType)[keyof typeof AlignmentType];
    spacingBefore?: number;
    spacingAfter?: number;
    heading?: (typeof HeadingLevel)[keyof typeof HeadingLevel];
  },
): Paragraph {
  return new Paragraph({
    bidirectional: true,
    alignment: options?.alignment ?? AlignmentType.START,
    heading: options?.heading,
    spacing: {
      before: options?.spacingBefore ?? 80,
      after: options?.spacingAfter ?? 80,
    },
    children,
  });
}

function makeRun(
  text: string,
  opts?: { bold?: boolean; size?: number; color?: string; font?: string },
): TextRun {
  return new TextRun({
    text,
    bold: opts?.bold,
    size: opts?.size ?? 24,
    color: opts?.color ?? '0F172A',
    font: opts?.font ?? 'IBM Plex Sans Arabic',
    rightToLeft: true,
  });
}

function buildHeaderDocxElements(
  headerColumns: HeaderColumn[],
  showHeaderBorders: boolean,
  showStudentStrip: boolean,
  totalPoints: number,
  numeralSystem: NumeralSystem,
): Array<Paragraph | Table> {
  const result: Array<Paragraph | Table> = [];
  const headerBorder = showHeaderBorders
    ? {
        style: BorderStyle.SINGLE,
        size: 6,
        color: 'CBD5E1',
      }
    : {
        style: BorderStyle.NONE,
        size: 0,
        color: 'FFFFFF',
      };

  const alignMap: Record<
    HeaderAlign,
    (typeof AlignmentType)[keyof typeof AlignmentType]
  > = {
    right: AlignmentType.START,
    center: AlignmentType.CENTER,
    left: AlignmentType.END,
  };

  const sizeMap: Record<HeaderLineSize, number> = {
    sm: 20,
    md: 23,
    lg: 28,
  };

  const colWidthPct = Math.floor(100 / Math.max(1, headerColumns.length));

  const headerTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    visuallyRightToLeft: true,
    rows: [
      new TableRow({
        children: headerColumns.map((col) => {
          const alignment = alignMap[col.align] ?? AlignmentType.START;
          const cellParagraphs = col.lines.map((line) => {
            const lineText = formatNumber(line.text, numeralSystem);
            const fullText = line.isTotalScore
              ? `${lineText} ${formatNumber(totalPoints, numeralSystem)}`.trim()
              : lineText;
            return makeRtlParagraph(
              [
                makeRun(fullText, {
                  bold: line.bold,
                  size: sizeMap[line.size ?? 'sm'],
                  color: line.isTotalScore
                    ? '0F766E'
                    : line.size === 'lg'
                      ? '1E3A8A'
                      : '0F172A',
                }),
              ],
              { alignment, spacingBefore: 40, spacingAfter: 40 },
            );
          });

          return new TableCell({
            width: { size: colWidthPct, type: WidthType.PERCENTAGE },
            borders: {
              top: headerBorder,
              bottom: headerBorder,
              left: headerBorder,
              right: headerBorder,
            },
            children:
              cellParagraphs.length > 0
                ? cellParagraphs
                : [makeRtlParagraph([makeRun('', { size: 20 })])],
          });
        }),
      }),
    ],
  });

  result.push(headerTable);

  if (showStudentStrip) {
    result.push(
      makeRtlParagraph(
        [
          makeRun(
            'اسم الطالب: ........................................................',
            { size: 22 },
          ),
          makeRun('        الشعبة: ................', { size: 22 }),
        ],
        { spacingBefore: 180, spacingAfter: 200 },
      ),
    );
  }

  return result;
}

/**
 * Convert an ExamDocument JSON model into a downloadable RTL Word (.docx) file.
 * Returns true if saved, or false if the user cancelled the native save dialog.
 */
export async function exportExamToDocx(doc: ExamDocument): Promise<boolean> {
  const { notationMode, numeralSystem, showPoints, showAnswerLines } = doc.settings;
  const docxFontSizeMap: Record<ExamFontSize, number> = {
    xs: 18,
    sm: 21,
    md: 24,
    lg: 28,
  };
  const baseBodySize = docxFontSizeMap[doc.settings.fontSize ?? 'sm'];
  const totalPoints = doc.questions.reduce((sum, q) => sum + (q.points || 0), 0);

  const children: Array<Paragraph | Table> = [];

  const cellBorder = {
    style: BorderStyle.SINGLE,
    size: 6,
    color: 'CBD5E1',
  };

  // Legacy top header (only when document does not use an exam-header page block)
  const hasHeaderBlock = doc.questions.some((q) => q.type === 'exam-header');
  if (doc.header.showLegacyHeader !== false && !hasHeaderBlock) {
    children.push(
      ...buildHeaderDocxElements(
        getResolvedHeaderColumns(doc.header),
        doc.header.showBorders !== false,
        doc.header.showStudentStrip !== false,
        totalPoints,
        numeralSystem,
      ),
    );
  }

  // Questions & Page Blocks
  let gradedIdx = 0;
  for (let idx = 0; idx < doc.questions.length; idx++) {
    const q = doc.questions[idx];

    if (q.type === 'exam-header') {
      children.push(
        ...buildHeaderDocxElements(
          q.headerColumns ?? [],
          q.showBorders !== false,
          q.showStudentStrip !== false,
          totalPoints,
          numeralSystem,
        ),
      );
      continue;
    }

    if (q.type === 'page-break') {
      children.push(new Paragraph({ children: [new PageBreak()] }));
      continue;
    }

    if (q.type === 'section-header') {
      children.push(
        makeRtlParagraph(
          [
            makeRun(formatNumber(q.sectionTitle ?? '', numeralSystem), {
              bold: true,
              size: 28,
              color: '0F172A',
            }),
          ],
          {
            alignment: AlignmentType.CENTER,
            spacingBefore: 220,
            spacingAfter: q.sectionSubtitle ? 40 : 120,
          },
        ),
      );
      if (q.sectionSubtitle) {
        children.push(
          makeRtlParagraph(
            [
              makeRun(formatNumber(q.sectionSubtitle, numeralSystem), {
                size: 21,
                color: '475569',
              }),
            ],
            { alignment: AlignmentType.CENTER, spacingBefore: 0, spacingAfter: 120 },
          ),
        );
      }
      continue;
    }

    if (q.type === 'instructions') {
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          visuallyRightToLeft: true,
          rows: [
            new TableRow({
              children: [
                new TableCell({
                  borders: {
                    top: cellBorder,
                    bottom: cellBorder,
                    left: cellBorder,
                    right: {
                      style: BorderStyle.SINGLE,
                      size: 18,
                      color: '1E293B',
                    },
                  },
                  shading: { fill: 'F8FAFC' },
                  children: [
                    makeRtlParagraph(
                      [
                        makeRun(
                          formatNumber(q.instructionsText ?? '', numeralSystem),
                          { size: 22, color: '1E293B' },
                        ),
                      ],
                      { spacingBefore: 80, spacingAfter: 80 },
                    ),
                  ],
                }),
              ],
            }),
          ],
        }),
      );
      continue;
    }

    const currentNumber = isGradedQuestion(q.type) ? ++gradedIdx : idx + 1;
    const ordinal =
      ARABIC_ORDINALS[currentNumber - 1] ??
      `رقم ${formatNumber(currentNumber, numeralSystem)}`;
    const pointsText = showPoints
      ? `  (${formatNumber(q.points, numeralSystem)} ${q.points === 1 ? 'درجة' : 'درجات'})`
      : '';

    children.push(
      makeRtlParagraph(
        [
          makeRun(`السؤال ${ordinal}:`, { bold: true, size: 26, color: '1E3A8A' }),
          makeRun(pointsText, { bold: true, size: 22, color: '0F766E' }),
        ],
        { spacingBefore: 220, spacingAfter: 80 },
      ),
    );

    for (const block of q.blocks) {
      if (block.type === 'text') {
        if (block.text.trim()) {
          const runSize = block.fontSize
            ? docxFontSizeMap[block.fontSize]
            : baseBodySize;
          children.push(
            makeRtlParagraph([
              makeRun(formatNumber(block.text, numeralSystem), { size: runSize }),
            ]),
          );
        }
      } else if (block.type === 'math') {
        const readable = latexToReadableText(
          block.latex,
          notationMode,
          numeralSystem,
        );
        children.push(
          makeRtlParagraph(
            [
              makeRun(readable, {
                bold: true,
                size: 26,
                color: '0F172A',
              }),
            ],
            {
              alignment:
                block.display === 'block'
                  ? AlignmentType.CENTER
                  : AlignmentType.START,
              spacingBefore: 100,
              spacingAfter: 100,
            },
          ),
        );
      } else if (block.type === 'graph') {
        const { svg } = generateGraphSvg(block, notationMode, numeralSystem);
        const pngBytes = await svgToPngBytes(svg, 460, 300, 3);
        children.push(
          makeRtlParagraph(
            [
              new ImageRun({
                type: 'png',
                data: pngBytes,
                transformation: { width: 390, height: 254 },
              }),
            ],
            { alignment: AlignmentType.CENTER, spacingBefore: 100, spacingAfter: 60 },
          ),
        );
        if (block.caption) {
          children.push(
            makeRtlParagraph(
              [makeRun(formatNumber(block.caption, numeralSystem), { size: 20, color: '475569' })],
              { alignment: AlignmentType.CENTER },
            ),
          );
        }
      } else if (block.type === 'geometry') {
        const svgW = Math.max(160, Math.min(600, Math.round(block.widthPx ?? 380)));
        const svgH = Math.max(110, Math.min(460, Math.round(block.heightPx ?? 250)));
        const svg = generateGeometrySvg(block, notationMode, numeralSystem);
        const pngBytes = await svgToPngBytes(svg, svgW, svgH, 3);
        const docW = Math.round(svgW * 0.87);
        const docH = Math.round(svgH * 0.87);
        children.push(
          makeRtlParagraph(
            [
              new ImageRun({
                type: 'png',
                data: pngBytes,
                transformation: { width: docW, height: docH },
              }),
            ],
            { alignment: AlignmentType.CENTER, spacingBefore: 100, spacingAfter: 60 },
          ),
        );
        if (block.caption) {
          children.push(
            makeRtlParagraph(
              [makeRun(formatNumber(block.caption, numeralSystem), { size: 20, color: '475569' })],
              { alignment: AlignmentType.CENTER },
            ),
          );
        }
      }
    }

    // MCQ Options
    if (q.type === 'mcq' && q.mcqOptions && q.mcqOptions.length > 0) {
      const labelStyle = q.mcqLabelStyle ?? 'alpha';
      const layoutMode = q.mcqLayout ?? 'grid';
      const columns = q.mcqColumns ?? 2;

      const buildOptionRuns = (optIdx: number): TextRun[] => {
        const opt = q.mcqOptions![optIdx];
        const label = formatMcqLabel(
          optIdx,
          labelStyle,
          notationMode,
          numeralSystem,
        );
        const optRuns: TextRun[] = [
          makeRun(`(${label})  `, { bold: true, size: baseBodySize, color: '1E3A8A' }),
        ];
        if (opt.text) {
          optRuns.push(
            makeRun(formatNumber(opt.text, numeralSystem), { size: baseBodySize }),
          );
        }
        if (opt.latex) {
          const mathTxt = latexToReadableText(
            opt.latex,
            notationMode,
            numeralSystem,
          );
          optRuns.push(makeRun(` ${mathTxt}`, { bold: true, size: baseBodySize }));
        }
        return optRuns;
      };

      if (layoutMode === 'flow') {
        const combinedRuns: TextRun[] = [];
        for (let optIdx = 0; optIdx < q.mcqOptions.length; optIdx++) {
          if (optIdx > 0) {
            combinedRuns.push(makeRun('      ', { size: 23 }));
          }
          combinedRuns.push(...buildOptionRuns(optIdx));
        }
        children.push(
          makeRtlParagraph(combinedRuns, {
            spacingBefore: 60,
            spacingAfter: 60,
          }),
        );
      } else if (columns > 1) {
        const noBorder = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
        const cellBorders = {
          top: noBorder,
          bottom: noBorder,
          left: noBorder,
          right: noBorder,
        };
        const rows: TableRow[] = [];
        for (let start = 0; start < q.mcqOptions.length; start += columns) {
          const cells: TableCell[] = [];
          for (let col = 0; col < columns; col++) {
            const optIdx = start + col;
            const cellParagraph =
              optIdx < q.mcqOptions.length
                ? makeRtlParagraph(buildOptionRuns(optIdx), {
                    spacingBefore: 40,
                    spacingAfter: 40,
                  })
                : makeRtlParagraph([makeRun('', { size: 23 })], {
                    spacingBefore: 40,
                    spacingAfter: 40,
                  });
            cells.push(
              new TableCell({
                borders: cellBorders,
                width: {
                  size: Math.floor(100 / columns),
                  type: WidthType.PERCENTAGE,
                },
                children: [cellParagraph],
              }),
            );
          }
          rows.push(new TableRow({ children: cells }));
        }

        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            visuallyRightToLeft: true,
            borders: {
              top: noBorder,
              bottom: noBorder,
              left: noBorder,
              right: noBorder,
              insideHorizontal: noBorder,
              insideVertical: noBorder,
            },
            rows,
          }),
        );
      } else {
        for (let optIdx = 0; optIdx < q.mcqOptions.length; optIdx++) {
          children.push(
            makeRtlParagraph(buildOptionRuns(optIdx), {
              spacingBefore: 40,
              spacingAfter: 40,
            }),
          );
        }
      }
    }

    // True / False Table
    if (
      q.type === 'true-false' &&
      q.trueFalseItems &&
      q.trueFalseItems.length > 0
    ) {
      const tfBorder = {
        style: BorderStyle.SINGLE,
        size: 6,
        color: '334155',
      };
      const tfBorders = {
        top: tfBorder,
        bottom: tfBorder,
        left: tfBorder,
        right: tfBorder,
      };

      const tfRows: TableRow[] = [
        new TableRow({
          children: [
            new TableCell({
              borders: tfBorders,
              shading: { fill: 'F1F5F9' },
              width: { size: 8, type: WidthType.PERCENTAGE },
              children: [
                makeRtlParagraph([makeRun('م', { bold: true, size: 21 })], {
                  alignment: AlignmentType.CENTER,
                }),
              ],
            }),
            new TableCell({
              borders: tfBorders,
              shading: { fill: 'F1F5F9' },
              width: { size: 68, type: WidthType.PERCENTAGE },
              children: [
                makeRtlParagraph([
                  makeRun('العبارة', { bold: true, size: 21 }),
                ]),
              ],
            }),
            new TableCell({
              borders: tfBorders,
              shading: { fill: 'F1F5F9' },
              width: { size: 12, type: WidthType.PERCENTAGE },
              children: [
                makeRtlParagraph([makeRun('صح', { bold: true, size: 21 })], {
                  alignment: AlignmentType.CENTER,
                }),
              ],
            }),
            new TableCell({
              borders: tfBorders,
              shading: { fill: 'F1F5F9' },
              width: { size: 12, type: WidthType.PERCENTAGE },
              children: [
                makeRtlParagraph([makeRun('خطأ', { bold: true, size: 21 })], {
                  alignment: AlignmentType.CENTER,
                }),
              ],
            }),
          ],
        }),
        ...q.trueFalseItems.map(
          (item, tfIdx) =>
            new TableRow({
              children: [
                new TableCell({
                  borders: tfBorders,
                  children: [
                    makeRtlParagraph(
                      [
                        makeRun(formatNumber(tfIdx + 1, numeralSystem), {
                          bold: true,
                          size: 21,
                        }),
                      ],
                      { alignment: AlignmentType.CENTER },
                    ),
                  ],
                }),
                new TableCell({
                  borders: tfBorders,
                  children: [
                    makeRtlParagraph([
                      makeRun(formatNumber(item.statement, numeralSystem), {
                        size: baseBodySize,
                      }),
                    ]),
                  ],
                }),
                new TableCell({
                  borders: tfBorders,
                  children: [
                    makeRtlParagraph([makeRun('☐', { size: 22 })], {
                      alignment: AlignmentType.CENTER,
                    }),
                  ],
                }),
                new TableCell({
                  borders: tfBorders,
                  children: [
                    makeRtlParagraph([makeRun('☐', { size: 22 })], {
                      alignment: AlignmentType.CENTER,
                    }),
                  ],
                }),
              ],
            }),
        ),
      ];

      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          visuallyRightToLeft: true,
          rows: tfRows,
        }),
      );
    }

    // Student answer lines for essay questions
    if (q.type === 'essay' && showAnswerLines && (q.answerLines ?? 0) > 0) {
      const linesCount = Math.min(8, q.answerLines ?? 2);
      for (let l = 0; l < linesCount; l++) {
        children.push(
          makeRtlParagraph(
            [
              makeRun(
                '........................................................................................................................................',
                { size: 20, color: '94A3B8' },
              ),
            ],
            { spacingBefore: 50, spacingAfter: 50 },
          ),
        );
      }
    }
  }

  // Footer teacher line
  if (doc.header.teacher) {
    children.push(
      makeRtlParagraph(
        [makeRun(`معلم المادة: ${doc.header.teacher}`, { size: 21, color: '475569' })],
        { alignment: AlignmentType.END, spacingBefore: 280 },
      ),
    );
  }

  const wordDoc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 720,
              bottom: 720,
              left: 720,
              right: 720,
            },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(wordDoc);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const safeName =
    (doc.header.title || 'exam').replace(/[\\/:*?"<>|]/g, '-').trim() || 'exam';

  const result = await saveBinaryFile({
    defaultName: `${safeName}.docx`,
    bytes,
    mimeType:
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    filterName: 'Word Document',
    extensions: ['docx'],
  });

  return result.saved;
}
