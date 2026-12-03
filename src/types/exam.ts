export type NotationMode = 'arabic' | 'latin';
export type NumeralSystem = 'eastern' | 'western';
export type ExamFontSize = 'xs' | 'sm' | 'md' | 'lg';
export type ExamDensity = 'compact' | 'normal' | 'relaxed';

export type GeometryTemplateId =
  | 'right-triangle'
  | 'isosceles-triangle'
  | 'circle'
  | 'rectangle'
  | 'parallel-transversal'
  | 'coordinate-plane';

export interface TextBlock {
  id: string;
  type: 'text';
  text: string;
  fontSize?: ExamFontSize;
}

export interface MathBlock {
  id: string;
  type: 'math';
  latex: string;
  display: 'block' | 'inline';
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
  template: GeometryTemplateId;
  params: Record<string, number>;
  showDimensions: boolean;
  showAngles: boolean;
  showLabels?: boolean;                  // default true
  customLabels?: Record<string, string>; // key -> custom label ('' hides that label)
  angleMarks?: GeometryAngleMark[];      // per-angle config; undefined falls back to template defaults
  widthPx?: number;                      // 160..600, default 380
  heightPx?: number;                     // 110..460, default 250
  caption?: string;
}

export type ContentBlock = TextBlock | MathBlock | GraphBlock | GeometryBlock;

export type McqLabelStyle = 'alpha' | 'numeric';
export type McqLayoutMode = 'grid' | 'flow';
export type McqColumnCount = 1 | 2 | 3 | 4;

export type QuestionType =
  | 'essay'
  | 'mcq'
  | 'true-false'
  | 'exam-header'
  | 'section-header'
  | 'instructions'
  | 'page-break';

export type QuestionLayout = 'stack' | 'two-column';

export type PageBlockPreset =
  | 'essay'
  | 'mcq'
  | 'true-false'
  | 'two-column-geometry'
  | 'exam-header'
  | 'section-header'
  | 'instructions'
  | 'page-break';

export interface TrueFalseItem {
  id: string;
  statement: string;
}

export interface McqOption {
  id: string;
  text: string;
  latex?: string;
  isCorrect?: boolean;
}

export interface ExamQuestion {
  id: string;
  type: QuestionType;
  points: number;
  layout?: QuestionLayout;
  widthPercent?: number;
  minHeightPx?: number;
  blocks: ContentBlock[];
  mcqOptions?: McqOption[];
  mcqLabelStyle?: McqLabelStyle;
  mcqLayout?: McqLayoutMode;
  mcqColumns?: McqColumnCount;
  trueFalseItems?: TrueFalseItem[];
  headerColumns?: HeaderColumn[];
  showBorders?: boolean;
  showStudentStrip?: boolean;
  sectionTitle?: string;
  sectionSubtitle?: string;
  instructionsText?: string;
  answerLines?: number;
}

export function isGradedQuestion(type: QuestionType): boolean {
  return type === 'essay' || type === 'mcq' || type === 'true-false';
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
  numeralSystem: NumeralSystem;
  showPoints: boolean;
  showAnswerLines: boolean;
  fontSize?: ExamFontSize;
  density?: ExamDensity;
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
