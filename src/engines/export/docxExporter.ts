import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  ImageRun,
  Math as DocxMath,
  Packer,
  PageBreak,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { latexToMath } from 'docx/math';
import {
  getResolvedHeaderColumns,
  isGradedQuestion,
  resolveFontSizePt,
  resolvePageMarginsMm,
  type ExamDocument,
  type ExamFontSize,
  type HeaderAlign,
  type HeaderColumn,
  type HeaderLineSize,
  type McqAlphabet,
  type McqLabelStyle,
  type NotationMode,
  type NumeralSystem,
} from '../../types/exam';
import { computeSceneBounds, resolveGeometryScene } from '../geometry/scene';
import { generateGeometrySvg } from '../geometry/templates';
import { generateGraphSvg } from '../graph/plotSvg';
import {
  latexToReadableText,
  parseInlineMath,
} from '../math/inlineMath';
import { formatNumber, localizeLatex } from '../math/rtlMapper';
import { saveBinaryFile } from '../storage/fileAdapter';
import {
  encodeMathAltText,
  renderArabicMathToPng,
  type RenderedMathPng,
} from './mathImageRenderer';

export { latexToReadableText };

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
 * Format an MCQ option badge label according to numbering style, notation mode, numeral system, and optional MCQ alphabet override.
 */
export function formatMcqLabel(
  optIdx: number,
  labelStyle: McqLabelStyle,
  notationMode: NotationMode,
  numeralSystem: NumeralSystem,
  mcqAlphabet?: McqAlphabet,
): string {
  if (labelStyle === 'numeric') {
    return formatNumber(optIdx + 1, numeralSystem);
  }
  const effectiveAlphabet = mcqAlphabet ?? notationMode;
  const letters =
    effectiveAlphabet === 'arabic'
      ? ARABIC_OPTION_LETTERS
      : LATIN_OPTION_LETTERS;
  return letters[optIdx] ?? formatNumber(optIdx + 1, numeralSystem);
}

/**
 * Guarantee the root <svg> tag carries explicit xmlns, width, and height attributes
 * so WebView2 / Chromium can reliably measure and rasterize SVG strings.
 */
function ensureSvgDimensions(
  svgString: string,
  widthPx: number,
  heightPx: number,
): string {
  return svgString.replace(/<svg\b([^>]*)>/i, (match, attrs: string) => {
    let nextAttrs = attrs;
    if (!/\bxmlns\s*=/.test(nextAttrs)) {
      nextAttrs += ' xmlns="http://www.w3.org/2000/svg"';
    }
    if (!/\bwidth\s*=/.test(nextAttrs)) {
      nextAttrs += ` width="${Math.max(1, Math.round(widthPx))}"`;
    }
    if (!/\bheight\s*=/.test(nextAttrs)) {
      nextAttrs += ` height="${Math.max(1, Math.round(heightPx))}"`;
    }
    return nextAttrs === attrs ? match : `<svg${nextAttrs}>`;
  });
}

function loadImageFromSrc(src: string): Promise<HTMLImageElement> {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('تعذر تحميل الرسم لتحويله إلى صورة'));
    image.src = src;
  });
}

function decodeBase64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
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
  const safeW = Math.max(1, Math.round(widthPx));
  const safeH = Math.max(1, Math.round(heightPx));
  const normalizedSvg = ensureSvgDimensions(svgString, safeW, safeH);

  const blob = new Blob([normalizedSvg], {
    type: 'image/svg+xml;charset=utf-8',
  });
  const blobUrl = URL.createObjectURL(blob);

  let img: HTMLImageElement;
  try {
    try {
      img = await loadImageFromSrc(blobUrl);
    } catch {
      const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(normalizedSvg)}`;
      img = await loadImageFromSrc(dataUrl);
    }
  } finally {
    URL.revokeObjectURL(blobUrl);
  }

  const canvas = document.createElement('canvas');
  canvas.width = safeW * scale;
  canvas.height = safeH * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('تعذر تهيئة سياق الرسم 2D');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(scale, scale);
  ctx.drawImage(img, 0, 0, safeW, safeH);

  const pngBlob = await new Promise<Blob | null>((resolve) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob((b) => resolve(b), 'image/png');
    } else {
      resolve(null);
    }
  });

  if (pngBlob) {
    return new Uint8Array(await pngBlob.arrayBuffer());
  }

  const dataUri = canvas.toDataURL('image/png');
  const base64 = dataUri.split(',')[1];
  if (!base64) {
    throw new Error('فشل إنشاء ملف PNG');
  }
  return decodeBase64ToBytes(base64);
}

function makeRtlParagraph(
  children: (TextRun | ImageRun | DocxMath)[],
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

export type MathRasterizer = (
  latex: string,
  opts: {
    displayMode: boolean;
    numeralSystem: NumeralSystem;
    fontSizePt: number;
  },
) => Promise<RenderedMathPng>;

/**
 * Convert a LaTeX expression into a crisp 384-DPI PNG with Alt-Text metadata (Arabic mode)
 * or a native Microsoft Word OMML equation (Latin mode or DOM-less fallback).
 */
async function buildWordMathElement(
  latex: string,
  opts: {
    notationMode: NotationMode;
    mathNumeralSystem: NumeralSystem;
    displayMode: boolean;
    fontSizePt: number;
    rasterizeMath: MathRasterizer;
    fallbackStyle?: { bold?: boolean; size?: number; color?: string; font?: string };
  },
): Promise<DocxMath | ImageRun | TextRun> {
  const {
    notationMode,
    mathNumeralSystem,
    displayMode,
    fontSizePt,
    rasterizeMath,
    fallbackStyle,
  } = opts;

  if (notationMode === 'arabic' && latex.trim()) {
    try {
      const rendered = await rasterizeMath(latex, {
        displayMode,
        numeralSystem: mathNumeralSystem,
        fontSizePt,
      });
      const widthPt = Math.max(12, Math.round(rendered.widthPx * 0.78));
      const heightPt = Math.max(12, Math.round(rendered.heightPx * 0.78));
      return new ImageRun({
        type: 'png',
        data: rendered.bytes,
        transformation: { width: widthPt, height: heightPt },
        altText: {
          name: 'ArabicMathEquation',
          title: 'Arabic Math Studio Equation',
          description: encodeMathAltText({
            latex,
            notationMode,
            numeralSystem: mathNumeralSystem,
            displayMode,
            fontSizePt,
          }),
        },
      });
    } catch {
      // Fall back to OMML if DOM/Canvas rasterization is unavailable (e.g. headless Node tests)
    }
  }

  const localized = localizeLatex(latex, notationMode, mathNumeralSystem).trim();
  if (!localized) {
    return makeRun('', fallbackStyle);
  }
  try {
    const components = latexToMath(localized);
    return new DocxMath({ children: components });
  } catch {
    return makeRun(
      latexToReadableText(latex, notationMode, mathNumeralSystem),
      fallbackStyle,
    );
  }
}

/**
 * Split mixed Arabic text + `$...$` inline math into Word text runs and inline equations.
 */
async function buildRichInlineChildren(
  text: string,
  opts: {
    notationMode: NotationMode;
    mathNumeralSystem: NumeralSystem;
    textNumeralSystem: NumeralSystem;
    fontSizePt: number;
    rasterizeMath: MathRasterizer;
    runStyle?: { bold?: boolean; size?: number; color?: string; font?: string };
  },
): Promise<(TextRun | ImageRun | DocxMath)[]> {
  const segments = parseInlineMath(text);
  const children: (TextRun | ImageRun | DocxMath)[] = [];
  for (const seg of segments) {
    if (seg.kind === 'text') {
      if (seg.value) {
        children.push(
          makeRun(
            formatNumber(seg.value, opts.textNumeralSystem),
            opts.runStyle,
          ),
        );
      }
    } else if (seg.value.trim()) {
      children.push(
        await buildWordMathElement(seg.value, {
          notationMode: opts.notationMode,
          mathNumeralSystem: opts.mathNumeralSystem,
          displayMode: false,
          fontSizePt: opts.fontSizePt,
          rasterizeMath: opts.rasterizeMath,
          fallbackStyle: opts.runStyle,
        }),
      );
    }
  }
  return children.length > 0 ? children : [makeRun('', opts.runStyle)];
}

function decodeLogoDataUrl(
  dataUrl?: string,
): { bytes: Uint8Array; type: 'png' | 'jpg' | 'gif' | 'bmp' } | null {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return null;
  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|gif|bmp);base64,(.+)$/i);
  if (!match) return null;
  const rawType = match[1].toLowerCase();
  const type = rawType === 'jpeg' ? 'jpg' : (rawType as 'png' | 'jpg' | 'gif' | 'bmp');
  try {
    const bin = atob(match[2]);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return { bytes, type };
  } catch {
    return null;
  }
}

function buildHeaderDocxElements(
  headerColumns: HeaderColumn[],
  showHeaderBorders: boolean,
  showStudentStrip: boolean,
  totalPoints: number,
  numeralSystem: NumeralSystem,
  logoDataUrl?: string,
): Array<Paragraph | Table> {
  const result: Array<Paragraph | Table> = [];
  const logoPayload = decodeLogoDataUrl(logoDataUrl);
  if (logoPayload) {
    result.push(
      makeRtlParagraph(
        [
          new ImageRun({
            type: logoPayload.type,
            data: logoPayload.bytes,
            transformation: { width: 52, height: 52 },
          }),
        ],
        { alignment: AlignmentType.CENTER, spacingBefore: 40, spacingAfter: 80 },
      ),
    );
  }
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

export type SvgRasterizer = (
  svgString: string,
  widthPx: number,
  heightPx: number,
  scale?: number,
) => Promise<Uint8Array>;

export interface ExportDocxOptions {
  answerKey?: boolean;
  rasterizeSvg?: SvgRasterizer;
  rasterizeMath?: MathRasterizer;
}

/**
 * Build the binary .docx archive bytes for an ExamDocument without writing to disk.
 */
export async function buildExamDocxBytes(
  doc: ExamDocument,
  options?: ExportDocxOptions,
): Promise<Uint8Array> {
  const rasterizeSvg = options?.rasterizeSvg ?? svgToPngBytes;
  const rasterizeMath = options?.rasterizeMath ?? renderArabicMathToPng;
  const isAnswerKey = Boolean(options?.answerKey);
  const { notationMode, numeralSystem, showPoints, showAnswerLines } = doc.settings;
  const mcqAlphabet = doc.settings.mcqAlphabet ?? notationMode;
  const mathNumeralSystem = doc.settings.mathNumeralSystem ?? numeralSystem;
  const docFontFamily =
    doc.settings.fontFamily === 'serif' ? 'Amiri' : 'IBM Plex Sans Arabic';
  const docxFontSizeMap: Record<ExamFontSize, number> = {
    xs: 18,
    sm: 21,
    md: 24,
    lg: 28,
  };
  const baseBodySize = Math.round(resolveFontSizePt(doc.settings) * 2);
  const emitMath = (
    latex: string,
    displayMode: boolean,
    style?: { bold?: boolean; size?: number; color?: string; font?: string },
  ) =>
    buildWordMathElement(latex, {
      notationMode,
      mathNumeralSystem,
      displayMode,
      fontSizePt: Math.max(9, Math.round((style?.size ?? baseBodySize) / 2)),
      rasterizeMath,
      fallbackStyle: style,
    });
  const emitRichText = (
    text: string,
    style?: { bold?: boolean; size?: number; color?: string; font?: string },
  ) =>
    buildRichInlineChildren(text, {
      notationMode,
      mathNumeralSystem,
      textNumeralSystem: numeralSystem,
      fontSizePt: Math.max(9, Math.round((style?.size ?? baseBodySize) / 2)),
      rasterizeMath,
      runStyle: style,
    });
  const totalPoints = doc.questions.reduce((sum, q) => sum + (q.points || 0), 0);

  const children: Array<Paragraph | Table> = [];

  if (isAnswerKey) {
    children.push(
      makeRtlParagraph(
        [
          makeRun('نموذج الإجابة', {
            bold: true,
            size: 28,
            color: 'B91C1C',
          }),
        ],
        {
          alignment: AlignmentType.CENTER,
          spacingBefore: 60,
          spacingAfter: 140,
        },
      ),
    );
  }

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
        doc.header.logoDataUrl,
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
          q.logoDataUrl ?? doc.header.logoDataUrl,
        ),
      );
      continue;
    }

    if (q.type === 'grading-table') {
      const gradedQs = doc.questions.filter((item) =>
        isGradedQuestion(item.type),
      );
      const gtBorder = {
        style: BorderStyle.SINGLE,
        size: 6,
        color: '334155',
      };
      const gtBorders = {
        top: gtBorder,
        bottom: gtBorder,
        left: gtBorder,
        right: gtBorder,
      };
      const gtRows: TableRow[] = [
        new TableRow({
          children: [
            'السؤال',
            'الدرجة',
            'المستحقة رقماً',
            'الدرجة كتابة',
            'المصحح وتوقيعه',
            'المراجع وتوقيعه',
          ].map(
            (colTitle) =>
              new TableCell({
                borders: gtBorders,
                shading: { fill: 'F1F5F9' },
                children: [
                  makeRtlParagraph(
                    [makeRun(colTitle, { bold: true, size: 19 })],
                    { alignment: AlignmentType.CENTER },
                  ),
                ],
              }),
          ),
        }),
        ...gradedQs.map((gq, gIdx) => {
          const gOrdinal =
            ARABIC_ORDINALS[gIdx] ??
            `رقم ${formatNumber(gIdx + 1, numeralSystem)}`;
          return new TableRow({
            children: [
              new TableCell({
                borders: gtBorders,
                children: [
                  makeRtlParagraph(
                    [makeRun(gOrdinal, { bold: true, size: 20 })],
                    { alignment: AlignmentType.CENTER },
                  ),
                ],
              }),
              new TableCell({
                borders: gtBorders,
                children: [
                  makeRtlParagraph(
                    [
                      makeRun(formatNumber(gq.points, numeralSystem), {
                        size: 20,
                      }),
                    ],
                    { alignment: AlignmentType.CENTER },
                  ),
                ],
              }),
              ...Array.from({ length: 4 }).map(
                () =>
                  new TableCell({
                    borders: gtBorders,
                    children: [makeRtlParagraph([makeRun('', { size: 20 })])],
                  }),
              ),
            ],
          });
        }),
        new TableRow({
          children: [
            new TableCell({
              borders: gtBorders,
              shading: { fill: 'F8FAFC' },
              children: [
                makeRtlParagraph(
                  [makeRun('المجموع', { bold: true, size: 20 })],
                  { alignment: AlignmentType.CENTER },
                ),
              ],
            }),
            new TableCell({
              borders: gtBorders,
              shading: { fill: 'F8FAFC' },
              children: [
                makeRtlParagraph(
                  [
                    makeRun(formatNumber(totalPoints, numeralSystem), {
                      bold: true,
                      size: 20,
                      color: '0F766E',
                    }),
                  ],
                  { alignment: AlignmentType.CENTER },
                ),
              ],
            }),
            ...Array.from({ length: 4 }).map(
              () =>
                new TableCell({
                  borders: gtBorders,
                  shading: { fill: 'F8FAFC' },
                  children: [makeRtlParagraph([makeRun('', { size: 20 })])],
                }),
            ),
          ],
        }),
      ];

      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          visuallyRightToLeft: true,
          rows: gtRows,
        }),
      );
      continue;
    }

    if (q.type === 'custom-table' && q.tableData?.rows?.length) {
      if (q.groupTitle?.trim()) {
        children.push(
          makeRtlParagraph(
            await emitRichText(q.groupTitle, {
              bold: true,
              size: baseBodySize,
              font: docFontFamily,
            }),
            { spacingBefore: 100, spacingAfter: 60 },
          ),
        );
      }

      const ctBorder = {
        style: BorderStyle.SINGLE,
        size: 6,
        color: '334155',
      };
      const ctBorders = {
        top: ctBorder,
        bottom: ctBorder,
        left: ctBorder,
        right: ctBorder,
      };
      const hasHdr = q.tableData.hasHeaderRow !== false;
      const ctRows = await Promise.all(
        q.tableData.rows.map(async (row, rIdx) => {
          const isHdr = hasHdr && rIdx === 0;
          const cells = await Promise.all(
            row.map(
              async (cell) =>
                new TableCell({
                  borders: ctBorders,
                  shading: isHdr ? { fill: 'F1F5F9' } : undefined,
                  children: [
                    makeRtlParagraph(
                      await emitRichText(cell, {
                        bold: isHdr,
                        size: baseBodySize,
                        font: docFontFamily,
                      }),
                      { alignment: AlignmentType.CENTER },
                    ),
                  ],
                }),
            ),
          );
          return new TableRow({ children: cells });
        }),
      );

      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          visuallyRightToLeft: true,
          rows: ctRows,
        }),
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
    const headingText =
      q.titleText !== undefined
        ? formatNumber(q.titleText, numeralSystem)
        : `السؤال ${ordinal}:`;
    const headingSize = q.titleFontSizePt
      ? Math.round(q.titleFontSizePt * 2)
      : q.fontSizePt
        ? Math.round(q.fontSizePt * 2.06)
        : Math.max(24, baseBodySize + 2);
    const pointsText = showPoints
      ? `${headingText.trim() ? '  ' : ''}(${formatNumber(q.points, numeralSystem)} ${q.points === 1 ? 'درجة' : 'درجات'})`
      : '';

    const headingRuns: TextRun[] = [];
    if (headingText.trim() !== '') {
      headingRuns.push(
        makeRun(headingText, { bold: true, size: headingSize, color: '1E3A8A' }),
      );
    }
    if (pointsText) {
      headingRuns.push(
        makeRun(pointsText, { bold: true, size: 22, color: '0F766E' }),
      );
    }
    if (headingRuns.length > 0) {
      children.push(
        makeRtlParagraph(headingRuns, { spacingBefore: 220, spacingAfter: 80 }),
      );
    }

    for (const block of q.blocks) {
      if (block.type === 'text') {
        if (block.text.trim()) {
          const runSize = block.fontSizePt
            ? Math.round(block.fontSizePt * 2)
            : block.fontSize
              ? docxFontSizeMap[block.fontSize]
              : q.fontSizePt
                ? Math.round(q.fontSizePt * 2)
                : baseBodySize;
          children.push(
            makeRtlParagraph(
              await emitRichText(block.text, {
                size: runSize,
                font: docFontFamily,
              }),
            ),
          );
        }
      } else if (block.type === 'math') {
        const mathRunSize = block.fontSizePt
          ? Math.round(block.fontSizePt * 2)
          : q.fontSizePt
            ? Math.round(q.fontSizePt * 2)
            : Math.max(baseBodySize + 2, 26);
        children.push(
          makeRtlParagraph(
            [
              await emitMath(block.latex, block.display === 'block', {
                bold: true,
                size: mathRunSize,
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
        const { svg } = generateGraphSvg(block, notationMode, mathNumeralSystem);
        const pngBytes = await rasterizeSvg(svg, 460, 300, 3);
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
        const geomBounds = computeSceneBounds(
          resolveGeometryScene(block, notationMode),
        );
        const svgW = Math.max(140, Math.min(640, Math.round(block.widthPx ?? 340)));
        const svgH = Math.max(
          50,
          Math.round((svgW * geomBounds.height) / Math.max(1, geomBounds.width)),
        );
        const svg = generateGeometrySvg(
          { ...block, widthPx: svgW },
          notationMode,
          mathNumeralSystem,
        );
        const pngBytes = await rasterizeSvg(svg, svgW, svgH, 3);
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

      const buildOptionRuns = async (
        optIdx: number,
      ): Promise<(TextRun | ImageRun | DocxMath)[]> => {
        const opt = q.mcqOptions![optIdx];
        const isCorrectHighlight = isAnswerKey && Boolean(opt.isCorrect);
        const labelColor = isCorrectHighlight ? 'B91C1C' : '1E3A8A';
        const textColor = isCorrectHighlight ? 'B91C1C' : '0F172A';
        const label = formatMcqLabel(
          optIdx,
          labelStyle,
          notationMode,
          numeralSystem,
          mcqAlphabet,
        );
        const optRuns: (TextRun | ImageRun | DocxMath)[] = [
          makeRun(`(${label})  `, {
            bold: true,
            size: baseBodySize,
            color: labelColor,
          }),
        ];
        if (opt.text) {
          optRuns.push(
            ...(await emitRichText(opt.text, {
              size: baseBodySize,
              bold: isCorrectHighlight,
              color: textColor,
            })),
          );
        }
        if (opt.latex) {
          if (opt.text) {
            optRuns.push(makeRun(' ', { size: baseBodySize }));
          }
          optRuns.push(
            await emitMath(opt.latex, false, {
              bold: true,
              size: baseBodySize,
              color: textColor,
            }),
          );
        }
        if (isCorrectHighlight) {
          optRuns.push(
            makeRun('  ✓', {
              bold: true,
              size: baseBodySize,
              color: 'B91C1C',
            }),
          );
        }
        return optRuns;
      };

      if (layoutMode === 'flow') {
        const combinedRuns: (TextRun | ImageRun | DocxMath)[] = [];
        for (let optIdx = 0; optIdx < q.mcqOptions.length; optIdx++) {
          if (optIdx > 0) {
            combinedRuns.push(makeRun('      ', { size: 23 }));
          }
          combinedRuns.push(...(await buildOptionRuns(optIdx)));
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
                ? makeRtlParagraph(await buildOptionRuns(optIdx), {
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
                shading:
                  isAnswerKey &&
                  optIdx < q.mcqOptions.length &&
                  q.mcqOptions[optIdx].isCorrect
                    ? { fill: 'FEE2E2' }
                    : undefined,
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
            makeRtlParagraph(await buildOptionRuns(optIdx), {
              spacingBefore: 40,
              spacingAfter: 40,
            }),
          );
        }
      }
    }

    // True / False Table (single-col or two-col)
    if (
      q.type === 'true-false' &&
      q.trueFalseItems &&
      q.trueFalseItems.length > 0
    ) {
      const tfStyle = q.trueFalseStyle ?? 'two-col';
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

      const headerCells: TableCell[] = [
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
          width: {
            size: tfStyle === 'single-col' ? 76 : 68,
            type: WidthType.PERCENTAGE,
          },
          children: [
            makeRtlParagraph([
              makeRun('العبارة', { bold: true, size: 21 }),
            ]),
          ],
        }),
      ];

      if (tfStyle === 'single-col') {
        headerCells.push(
          new TableCell({
            borders: tfBorders,
            shading: { fill: 'F1F5F9' },
            width: { size: 16, type: WidthType.PERCENTAGE },
            children: [
              makeRtlParagraph([makeRun('الإجابة', { bold: true, size: 21 })], {
                alignment: AlignmentType.CENTER,
              }),
            ],
          }),
        );
      } else {
        headerCells.push(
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
        );
      }

      const tfRows: TableRow[] = [
        new TableRow({ children: headerCells }),
        ...(await Promise.all(
          q.trueFalseItems.map(async (item, tfIdx) => {
            const rowCells: TableCell[] = [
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
                  makeRtlParagraph(
                    await emitRichText(item.statement, { size: baseBodySize }),
                  ),
                ],
              }),
            ];

          if (tfStyle === 'single-col') {
            const singleTxt = isAnswerKey
              ? item.correctAnswer === true
                ? 'صح'
                : item.correctAnswer === false
                  ? 'خطأ'
                  : '(   )'
              : '(   )';
            rowCells.push(
              new TableCell({
                borders: tfBorders,
                children: [
                  makeRtlParagraph(
                    [
                      makeRun(singleTxt, {
                        size: 22,
                        bold: isAnswerKey && item.correctAnswer !== undefined,
                        color:
                          isAnswerKey && item.correctAnswer !== undefined
                            ? 'B91C1C'
                            : '0F172A',
                      }),
                    ],
                    { alignment: AlignmentType.CENTER },
                  ),
                ],
              }),
            );
          } else {
            rowCells.push(
              new TableCell({
                borders: tfBorders,
                children: [
                  makeRtlParagraph(
                    [
                      makeRun(
                        isAnswerKey && item.correctAnswer === true
                          ? '✓ صح'
                          : '☐',
                        {
                          size: 22,
                          bold: isAnswerKey && item.correctAnswer === true,
                          color:
                            isAnswerKey && item.correctAnswer === true
                              ? 'B91C1C'
                              : '0F172A',
                        },
                      ),
                    ],
                    { alignment: AlignmentType.CENTER },
                  ),
                ],
              }),
              new TableCell({
                borders: tfBorders,
                children: [
                  makeRtlParagraph(
                    [
                      makeRun(
                        isAnswerKey && item.correctAnswer === false
                          ? '✗ خطأ'
                          : '☐',
                        {
                          size: 22,
                          bold: isAnswerKey && item.correctAnswer === false,
                          color:
                            isAnswerKey && item.correctAnswer === false
                              ? 'B91C1C'
                              : '0F172A',
                        },
                      ),
                    ],
                    { alignment: AlignmentType.CENTER },
                  ),
                ],
              }),
            );
          }

          return new TableRow({ children: rowCells });
        }),
        )),
      ];

      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          visuallyRightToLeft: true,
          rows: tfRows,
        }),
      );
    }

    // Grouped MCQ Table
    if (q.type === 'mcq-group' && q.mcqGroupItems && q.mcqGroupItems.length > 0) {
      if (q.groupTitle?.trim()) {
        children.push(
          makeRtlParagraph(
            await emitRichText(q.groupTitle, {
              bold: true,
              size: baseBodySize,
            }),
            { spacingBefore: 40, spacingAfter: 80 },
          ),
        );
      }

      const tblBorder = {
        style: BorderStyle.SINGLE,
        size: 6,
        color: '334155',
      };
      const tblBorders = {
        top: tblBorder,
        bottom: tblBorder,
        left: tblBorder,
        right: tblBorder,
      };
      const labelStyle = q.mcqLabelStyle ?? 'alpha';
      const groupRows: TableRow[] = [];

      for (let itemIdx = 0; itemIdx < q.mcqGroupItems.length; itemIdx++) {
        const item = q.mcqGroupItems[itemIdx];
        const promptChildren: (TextRun | ImageRun | DocxMath)[] = [
          makeRun(`${formatNumber(itemIdx + 1, numeralSystem)} - `, {
            bold: true,
            size: baseBodySize,
          }),
          ...(await emitRichText(item.prompt, {
            bold: true,
            size: baseBodySize,
          })),
        ];

        const promptParagraphs: Paragraph[] = [
          makeRtlParagraph(promptChildren, {
            spacingBefore: 50,
            spacingAfter: 50,
          }),
        ];

        if (item.figure) {
          let w = 460;
          let h = 300;
          let figSvg: string;
          if (item.figure.type === 'geometry') {
            const gb = computeSceneBounds(
              resolveGeometryScene(item.figure, notationMode),
            );
            w = Math.max(140, Math.min(640, Math.round(item.figure.widthPx ?? 340)));
            h = Math.max(50, Math.round((w * gb.height) / Math.max(1, gb.width)));
            figSvg = generateGeometrySvg(
              { ...item.figure, widthPx: w },
              notationMode,
              mathNumeralSystem,
            );
          } else {
            figSvg = generateGraphSvg(
              item.figure,
              notationMode,
              mathNumeralSystem,
            ).svg;
          }
          const pngBytes = await rasterizeSvg(figSvg, w, h, 2);
          promptParagraphs.push(
            makeRtlParagraph(
              [
                new ImageRun({
                  type: 'png',
                  data: pngBytes,
                  transformation: { width: 150, height: Math.round((150 * h) / w) },
                }),
              ],
              { alignment: AlignmentType.CENTER, spacingBefore: 40, spacingAfter: 40 },
            ),
          );
        }

        groupRows.push(
          new TableRow({
            children: [
              new TableCell({
                columnSpan: 8,
                borders: tblBorders,
                shading: { fill: 'F8FAFC' },
                children: promptParagraphs,
              }),
            ],
          }),
        );

        const optCells: TableCell[] = [];
        for (let optIdx = 0; optIdx < item.options.length; optIdx++) {
          const opt = item.options[optIdx];
          const badge = formatMcqLabel(
            optIdx,
            labelStyle,
            notationMode,
            numeralSystem,
            mcqAlphabet,
          );
          const isCorrect = isAnswerKey && Boolean(opt.isCorrect);
          const optStyle = {
            bold: isCorrect,
            size: baseBodySize,
            color: isCorrect ? 'B91C1C' : '0F172A',
          };
          const optChildren: (TextRun | ImageRun | DocxMath)[] = opt.text
            ? await emitRichText(opt.text, optStyle)
            : opt.latex
              ? [await emitMath(opt.latex, false, optStyle)]
              : [makeRun('', optStyle)];

          optCells.push(
            new TableCell({
              borders: tblBorders,
              width: { size: 5, type: WidthType.PERCENTAGE },
              shading: isCorrect ? { fill: 'DC2626' } : { fill: 'F1F5F9' },
              children: [
                makeRtlParagraph(
                  [
                    makeRun(badge, {
                      bold: true,
                      size: 20,
                      color: isCorrect ? 'FFFFFF' : '0F172A',
                    }),
                  ],
                  { alignment: AlignmentType.CENTER, spacingBefore: 30, spacingAfter: 30 },
                ),
              ],
            }),
            new TableCell({
              borders: tblBorders,
              width: { size: 20, type: WidthType.PERCENTAGE },
              shading: isCorrect ? { fill: 'FEE2E2' } : undefined,
              children: [
                makeRtlParagraph(optChildren, {
                  alignment: AlignmentType.CENTER,
                  spacingBefore: 30,
                  spacingAfter: 30,
                }),
              ],
            }),
          );
        }
        groupRows.push(new TableRow({ children: optCells }));
      }

      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          visuallyRightToLeft: true,
          rows: groupRows,
        }),
      );
    }

    // Matching Table
    if (q.type === 'matching' && q.matchingItems && q.matchingItems.length > 0) {
      const mCols = q.matchingColumns ?? 3;
      if (q.groupTitle?.trim()) {
        children.push(
          makeRtlParagraph(
            await emitRichText(q.groupTitle, {
              bold: true,
              size: baseBodySize,
              font: docFontFamily,
            }),
            { spacingBefore: 40, spacingAfter: 80 },
          ),
        );
      }

      const tblBorder = {
        style: BorderStyle.SINGLE,
        size: 6,
        color: '334155',
      };
      const tblBorders = {
        top: tblBorder,
        bottom: tblBorder,
        left: tblBorder,
        right: tblBorder,
      };

      const matchHeaderCells: TableCell[] = [
        new TableCell({
          borders: tblBorders,
          shading: { fill: 'F1F5F9' },
          width: { size: mCols === 2 ? 55 : 50, type: WidthType.PERCENTAGE },
          children: [
            makeRtlParagraph([makeRun('الفقرة (العمود أ)', { bold: true, size: 21, font: docFontFamily })]),
          ],
        }),
      ];
      if (mCols === 3) {
        matchHeaderCells.push(
          new TableCell({
            borders: tblBorders,
            shading: { fill: 'F1F5F9' },
            width: { size: 12, type: WidthType.PERCENTAGE },
            children: [
              makeRtlParagraph([makeRun('الحرف', { bold: true, size: 21, font: docFontFamily })], {
                alignment: AlignmentType.CENTER,
              }),
            ],
          }),
        );
      }
      matchHeaderCells.push(
        new TableCell({
          borders: tblBorders,
          shading: { fill: 'F1F5F9' },
          width: { size: mCols === 2 ? 45 : 38, type: WidthType.PERCENTAGE },
          children: [
            makeRtlParagraph([makeRun('النواتج المتاحة (العمود ب)', { bold: true, size: 21, font: docFontFamily })]),
          ],
        }),
      );

      const matchRows: TableRow[] = [
        new TableRow({ children: matchHeaderCells }),
        ...(await Promise.all(
          q.matchingItems.map(async (item, mIdx) => {
            const cells: TableCell[] = [
              new TableCell({
                borders: tblBorders,
                children: [
                  makeRtlParagraph([
                    makeRun(`${formatNumber(mIdx + 1, numeralSystem)} - `, {
                      size: baseBodySize,
                      font: docFontFamily,
                    }),
                    ...(await emitRichText(item.leftText, {
                      size: baseBodySize,
                      font: docFontFamily,
                    })),
                  ]),
                ],
              }),
            ];
            if (mCols === 3) {
              cells.push(
                new TableCell({
                  borders: tblBorders,
                  children: [
                    makeRtlParagraph(
                      [
                        makeRun(
                          isAnswerKey && item.correctLabel
                            ? item.correctLabel
                            : '(   )',
                          {
                            bold: isAnswerKey && Boolean(item.correctLabel),
                            size: 22,
                            color:
                              isAnswerKey && item.correctLabel
                                ? 'B91C1C'
                                : '0F172A',
                          },
                        ),
                      ],
                      { alignment: AlignmentType.CENTER },
                    ),
                  ],
                }),
              );
            }
            cells.push(
              new TableCell({
                borders: tblBorders,
                children: [
                  makeRtlParagraph([
                    makeRun(`(${item.rightLabel}) `, {
                      size: baseBodySize,
                      font: docFontFamily,
                    }),
                    ...(await emitRichText(item.rightText, {
                      size: baseBodySize,
                      font: docFontFamily,
                    })),
                  ]),
                ],
              }),
            );
            return new TableRow({ children: cells });
          }),
        )),
      ];

      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          visuallyRightToLeft: true,
          rows: matchRows,
        }),
      );
    }

    // Fill in the Blank
    if (
      q.type === 'fill-blank' &&
      q.fillBlankItems &&
      q.fillBlankItems.length > 0
    ) {
      if (q.groupTitle?.trim()) {
        children.push(
          makeRtlParagraph(
            await emitRichText(q.groupTitle, {
              bold: true,
              size: baseBodySize,
            }),
            { spacingBefore: 40, spacingAfter: 80 },
          ),
        );
      }

      for (let fbIdx = 0; fbIdx < q.fillBlankItems.length; fbIdx++) {
        const fb = q.fillBlankItems[fbIdx];
        children.push(
          makeRtlParagraph(
            [
              makeRun(`${formatNumber(fbIdx + 1, numeralSystem)} - `, {
                size: baseBodySize,
              }),
              ...(await emitRichText(fb.prompt, { size: baseBodySize })),
            ],
            { spacingBefore: 50, spacingAfter: 30 },
          ),
        );
        if (isAnswerKey && fb.answer?.trim()) {
          children.push(
            makeRtlParagraph(
              [
                makeRun('الإجابة: ', { bold: true, size: 21, color: 'B91C1C' }),
                ...(await emitRichText(fb.answer, {
                  bold: true,
                  size: baseBodySize,
                  color: 'B91C1C',
                })),
              ],
              { spacingBefore: 20, spacingAfter: 60 },
            ),
          );
        }
      }
    }

    // Essay Answer Key or Student answer lines
    if (q.type === 'essay' && isAnswerKey) {
      if (q.modelAnswer?.trim()) {
        children.push(
          makeRtlParagraph(
            [
              makeRun('الإجابة النموذجية: ', {
                bold: true,
                size: baseBodySize,
                color: 'B91C1C',
              }),
              ...(await emitRichText(q.modelAnswer, {
                size: baseBodySize,
                color: '7F1D1D',
              })),
            ],
            { spacingBefore: 80, spacingAfter: 100 },
          ),
        );
      }
    } else if (
      q.type === 'essay' &&
      showAnswerLines &&
      (q.answerLines ?? 0) > 0
    ) {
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

  const { xMm, yMm } = resolvePageMarginsMm(doc.settings);
  const marginXTwips = Math.round(xMm * 56.7);
  const marginYTwips = Math.round(yMm * 56.7);

  const wordDoc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: marginYTwips,
              bottom: marginYTwips,
              left: marginXTwips,
              right: marginXTwips,
            },
          },
        },
        children,
      },
    ],
  });

  const arrayBuffer = await Packer.toArrayBuffer(wordDoc);
  return new Uint8Array(arrayBuffer);
}

/**
 * Convert an ExamDocument JSON model into a downloadable RTL Word (.docx) file.
 * Returns true if saved, or false if the user cancelled the native save dialog.
 */
export async function exportExamToDocx(
  doc: ExamDocument,
  options?: ExportDocxOptions,
): Promise<boolean> {
  const bytes = await buildExamDocxBytes(doc, options);
  const isAnswerKey = Boolean(options?.answerKey);
  const safeName =
    (doc.header.title || 'exam').replace(/[\\/:*?"<>|]/g, '-').trim() || 'exam';
  const fileSuffix = isAnswerKey ? ' - نموذج الإجابة' : '';

  const result = await saveBinaryFile({
    defaultName: `${safeName}${fileSuffix}.docx`,
    bytes,
    mimeType:
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    filterName: 'Word Document',
    extensions: ['docx'],
  });

  return result.saved;
}
