export type NotationMode = 'arabic' | 'latin';
export type McqAlphabet = 'arabic' | 'latin';
export type NumeralSystem = 'eastern' | 'western';
export type ExamViewMode = 'student' | 'answer-key';
export type ExamFontSize = 'xs' | 'sm' | 'md' | 'lg';
export type ExamFontFamily = 'sans' | 'serif';
export type ExamDensity = 'compact' | 'normal' | 'relaxed';

export type GeometryTemplateId =
  | 'right-triangle'
  | 'isosceles-triangle'
  | 'circle'
  | 'rectangle'
  | 'parallel-transversal'
  | 'coordinate-plane'
  | 'parallelogram'
  | 'rhombus'
  | 'trapezoid'
  | 'kite'
  | 'congruent-triangles';

export type GeometryStarterId =
  | 'right-triangle'
  | 'triangle'
  | 'isosceles-triangle'
  | 'rectangle'
  | 'parallelogram'
  | 'trapezoid'
  | 'rhombus'
  | 'circle'
  | 'parallel-transversal'
  | 'cube'
  | 'cylinder'
  | 'cone'
  | 'triangular-prism'
  | 'pyramid'
  | 'coordinate-plane';

export type GeometryStrokeStyle = 'solid' | 'dashed' | 'dotted';
export type GeometryArrowEnd = 'none' | 'start' | 'end' | 'both';
export type GeometryTickMark = 0 | 1 | 2 | 3;
export type GeometryParallelMark = 0 | 1 | 2;

export interface GeometryPoint {
  id: string;
  x: number;
  y: number;
  visible?: boolean;
}

export interface GeometrySegment {
  id: string;
  type: 'segment';
  p1: string;
  p2: string;
  stroke?: string;
  strokeWidth?: number;
  style?: GeometryStrokeStyle;
  arrows?: GeometryArrowEnd;
  ticks?: GeometryTickMark;
  parallel?: GeometryParallelMark;
  label?: string;
  labelOffset?: { dx: number; dy: number };
}

export interface GeometryPolygon {
  id: string;
  type: 'polygon';
  points: string[];
  stroke?: string;
  strokeWidth?: number;
  fill?: string;
  style?: GeometryStrokeStyle;
}

export interface GeometryCircle {
  id: string;
  type: 'circle';
  center: string;
  radius: number;
  stroke?: string;
  strokeWidth?: number;
  fill?: string;
  style?: GeometryStrokeStyle;
  showCenter?: boolean;
}

export interface GeometryEllipse {
  id: string;
  type: 'ellipse';
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  stroke?: string;
  strokeWidth?: number;
  fill?: string;
  style?: GeometryStrokeStyle;
  startDeg?: number;
  endDeg?: number;
}

export interface GeometryAngle {
  id: string;
  type: 'angle';
  p1: string;
  vertex: string;
  p2: string;
  kind: 'arc' | 'double-arc' | 'right' | 'sector';
  radius?: number;
  label?: string;
  labelOffset?: { dx: number; dy: number };
  color?: string;
}

export interface GeometryTextLabel {
  id: string;
  type: 'label';
  x: number;
  y: number;
  text: string;
  fontSize?: number;
  bold?: boolean;
  color?: string;
  anchorPointId?: string;
}

export interface GeometryAxes {
  id: string;
  type: 'axes';
  originX: number;
  originY: number;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  stepPx: number;
  showGrid: boolean;
  showNumbers: boolean;
  xLabel?: string;
  yLabel?: string;
}

export type GeometryElement =
  | GeometrySegment
  | GeometryPolygon
  | GeometryCircle
  | GeometryEllipse
  | GeometryAngle
  | GeometryTextLabel
  | GeometryAxes;

export interface GeometryScene {
  points: GeometryPoint[];
  elements: GeometryElement[];
  canvasWidth?: number;
  canvasHeight?: number;
  showGrid?: boolean;
  snapToGrid?: boolean;
}

export interface TextBlock {
  id: string;
  type: 'text';
  text: string;
  fontSize?: ExamFontSize;
  fontSizePt?: number;
  offsetX?: number;
  offsetY?: number;
}

export interface MathBlock {
  id: string;
  type: 'math';
  latex: string;
  display: 'block' | 'inline';
  fontSizePt?: number;
  offsetX?: number;
  offsetY?: number;
}

export interface GraphBlock {
  id: string;
  type: 'graph';
  expression: string;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  showGrid: boolean;
  showIntercepts: boolean;
  showEndArrows?: boolean;
  widthPx?: number;
  offsetX?: number;
  offsetY?: number;
  align?: 'right' | 'center' | 'left';
  caption?: string;
}

export type AngleSymbolKind = 'right' | 'acute' | 'obtuse' | 'sector';

export interface GeometryAngleMark {
  vertex: string;
  enabled: boolean;
  kind: AngleSymbolKind;
  label?: string;      // custom text (e.g. 'س' or '٦٠°'); undefined -> auto degree value; '' -> symbol only
  showValue?: boolean; // default true when label is undefined
}

export interface GeometryBlock {
  id: string;
  type: 'geometry';
  scene?: GeometryScene;
  template?: GeometryTemplateId;
  params?: Record<string, number>;
  showDimensions?: boolean;
  showAngles?: boolean;
  showLabels?: boolean;
  customLabels?: Record<string, string>;
  labelOffsets?: Record<string, { dx: number; dy: number }>;
  angleMarks?: GeometryAngleMark[];
  widthPx?: number;
  heightPx?: number;
  offsetX?: number;
  offsetY?: number;
  align?: 'right' | 'center' | 'left';
  caption?: string;
}

export type ContentBlock = TextBlock | MathBlock | GraphBlock | GeometryBlock;

export type McqLabelStyle = 'alpha' | 'numeric';
export type McqLayoutMode = 'grid' | 'flow';
export type McqColumnCount = 1 | 2 | 3 | 4;

export type QuestionType =
  | 'essay'
  | 'mcq'
  | 'mcq-group'
  | 'true-false'
  | 'matching'
  | 'fill-blank'
  | 'custom-table'
  | 'exam-header'
  | 'grading-table'
  | 'section-header'
  | 'instructions'
  | 'page-break';

export type QuestionLayout = 'stack' | 'two-column';

export type PageBlockPreset =
  | 'essay'
  | 'mcq'
  | 'mcq-group'
  | 'true-false'
  | 'matching'
  | 'fill-blank'
  | 'custom-table'
  | 'two-column-geometry'
  | 'exam-header'
  | 'grading-table'
  | 'section-header'
  | 'instructions'
  | 'page-break';

export interface TrueFalseItem {
  id: string;
  statement: string;
  correctAnswer?: boolean;
}

export interface McqOption {
  id: string;
  text: string;
  latex?: string;
  isCorrect?: boolean;
}

export interface McqGroupItem {
  id: string;
  prompt: string;
  options: McqOption[];
  figure?: GraphBlock | GeometryBlock;
}

export interface MatchingPair {
  id: string;
  leftText: string;
  rightLabel: string;
  rightText: string;
  correctLabel?: string;
}

export interface FillBlankItem {
  id: string;
  prompt: string;
  answer?: string;
}

export interface CustomTableData {
  rows: string[][];
  hasHeaderRow?: boolean;
}

export interface ExamQuestion {
  id: string;
  type: QuestionType;
  points: number;
  layout?: QuestionLayout;
  figureSide?: 'left' | 'right';
  widthPercent?: number;
  minHeightPx?: number;
  blocks: ContentBlock[];
  mcqOptions?: McqOption[];
  mcqLabelStyle?: McqLabelStyle;
  mcqLayout?: McqLayoutMode;
  mcqColumns?: McqColumnCount;
  groupTitle?: string;
  mcqGroupItems?: McqGroupItem[];
  trueFalseItems?: TrueFalseItem[];
  trueFalseStyle?: 'single-col' | 'two-col';
  matchingItems?: MatchingPair[];
  matchingColumns?: 2 | 3;
  fillBlankItems?: FillBlankItem[];
  fillBlankColumns?: 1 | 2;
  tableData?: CustomTableData;
  fontSizePt?: number;
  titleText?: string;
  titleFontSizePt?: number;
  headerColumns?: HeaderColumn[];
  showBorders?: boolean;
  showStudentStrip?: boolean;
  logoDataUrl?: string;
  logoHeightPx?: number;
  sectionTitle?: string;
  sectionSubtitle?: string;
  instructionsText?: string;
  answerLines?: number;
  modelAnswer?: string;
}

export function isGradedQuestion(type: QuestionType): boolean {
  return (
    type === 'essay' ||
    type === 'mcq' ||
    type === 'mcq-group' ||
    type === 'true-false' ||
    type === 'matching' ||
    type === 'fill-blank'
  );
}

export type HeaderAlign = 'right' | 'center' | 'left';
export type HeaderLineSize = 'sm' | 'md' | 'lg';
export type HeaderColumnCount = 1 | 2 | 3 | 4;

export interface HeaderLine {
  id: string;
  text: string;
  bold?: boolean;
  size?: HeaderLineSize;
  isTotalScore?: boolean;
}

export interface HeaderColumn {
  id: string;
  align: HeaderAlign;
  lines: HeaderLine[];
}

export interface ExamHeaderData {
  ministry: string;
  school: string;
  title: string;
  subject: string;
  grade: string;
  duration: string;
  date: string;
  teacher: string;
  columns?: HeaderColumn[];
  showStudentStrip?: boolean;
  showBorders?: boolean;
  showLegacyHeader?: boolean;
  logoDataUrl?: string;
  logoHeightPx?: number;
}

/**
 * Resolve customizable header columns, falling back cleanly to the default
 * 3-column Arabic exam layout derived from legacy header fields.
 */
export function getResolvedHeaderColumns(header: ExamHeaderData): HeaderColumn[] {
  if (header.columns && header.columns.length > 0) {
    return header.columns;
  }

  return [
    {
      id: 'hcol_1',
      align: 'right',
      lines: [
        { id: 'hl_1_1', text: header.ministry, bold: true, size: 'sm' },
        { id: 'hl_1_2', text: header.school, size: 'sm' },
        {
          id: 'hl_1_3',
          text: header.teacher ? `المعلم: ${header.teacher}` : 'المعلم:',
          size: 'sm',
        },
      ],
    },
    {
      id: 'hcol_2',
      align: 'center',
      lines: [
        { id: 'hl_2_1', text: header.title, bold: true, size: 'lg' },
        {
          id: 'hl_2_2',
          text: `${header.subject} — ${header.grade}`,
          bold: true,
          size: 'md',
        },
      ],
    },
    {
      id: 'hcol_3',
      align: 'right',
      lines: [
        { id: 'hl_3_1', text: `الزمن: ${header.duration}`, size: 'sm' },
        { id: 'hl_3_2', text: `التاريخ: ${header.date}`, size: 'sm' },
        {
          id: 'hl_3_3',
          text: 'الدرجة الكلية:',
          bold: true,
          size: 'sm',
          isTotalScore: true,
        },
      ],
    },
  ];
}

export interface ExamSettings {
  notationMode: NotationMode;
  mcqAlphabet?: McqAlphabet;
  numeralSystem: NumeralSystem;
  mathNumeralSystem?: NumeralSystem;
  showPoints: boolean;
  showAnswerLines: boolean;
  fontSize?: ExamFontSize;
  fontSizePt?: number;
  fontFamily?: ExamFontFamily;
  lineHeight?: number;
  density?: ExamDensity;
  pageMarginXMm?: number;
  pageMarginYMm?: number;
}

export interface PageMarginPreset {
  id: 'minimal' | 'narrow' | 'medium' | 'normal';
  label: string;
  xMm: number;
  yMm: number;
}

export const PAGE_MARGIN_PRESETS: PageMarginPreset[] = [
  { id: 'minimal', label: 'أدنى حد (أقصى اتساع)', xMm: 4, yMm: 4 },
  { id: 'narrow', label: 'ضيق (موصى به)', xMm: 8, yMm: 8 },
  { id: 'medium', label: 'متوسط', xMm: 12, yMm: 12 },
  { id: 'normal', label: 'عادي (Word)', xMm: 18, yMm: 18 },
];

export function resolvePageMarginsMm(
  settings: Pick<ExamSettings, 'pageMarginXMm' | 'pageMarginYMm'>,
): { xMm: number; yMm: number } {
  const clamp = (val: number | undefined, fallback: number) =>
    typeof val === 'number' && Number.isFinite(val)
      ? Math.max(3, Math.min(25, Math.round(val)))
      : fallback;
  return {
    xMm: clamp(settings.pageMarginXMm, 8),
    yMm: clamp(settings.pageMarginYMm, 8),
  };
}

export const LEGACY_FONT_SIZE_PT: Record<ExamFontSize, number> = {
  xs: 10,
  sm: 12,
  md: 14,
  lg: 16,
};

export function resolveFontSizePt(settings: Pick<ExamSettings, 'fontSize' | 'fontSizePt'>): number {
  if (typeof settings.fontSizePt === 'number' && Number.isFinite(settings.fontSizePt)) {
    return Math.max(9, Math.min(24, settings.fontSizePt));
  }
  return LEGACY_FONT_SIZE_PT[settings.fontSize ?? 'sm'];
}

export interface ExamDocument {
  version: '1.0';
  id: string;
  updatedAt: string;
  header: ExamHeaderData;
  settings: ExamSettings;
  questions: ExamQuestion[];
}

export interface BankQuestion {
  id: string;
  savedAt: string;
  label: string;
  question: ExamQuestion;
}

export interface SelectedBlockRef {
  questionId: string;
  blockId: string;
}
