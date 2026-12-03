import { create } from 'zustand';
import {
  getResolvedHeaderColumns,
  isGradedQuestion,
  type BankQuestion,
  type ContentBlock,
  type ExamDocument,
  type ExamHeaderData,
  type ExamQuestion,
  type ExamSettings,
  type HeaderAlign,
  type HeaderColumn,
  type HeaderColumnCount,
  type HeaderLine,
  type McqColumnCount,
  type McqLabelStyle,
  type McqLayoutMode,
  type McqOption,
  type PageBlockPreset,
  type SelectedBlockRef,
} from '../types/exam';

export { getResolvedHeaderColumns, isGradedQuestion };

const DOC_STORAGE_KEY = 'amath_current_doc_v1';
const BANK_STORAGE_KEY = 'amath_question_bank_v1';

export type SidebarTab = 'add' | 'edit' | 'bank';

export function createId(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

export function createSampleExam(): ExamDocument {
  const baseHeader: ExamHeaderData = {
    ministry: 'وزارة التربية والتعليم — إدارة المناهج',
    school: 'ثانوية المستقبل النموذجية',
    title: 'اختبار منتصف الفصل الدراسي الثاني',
    subject: 'الرياضيات',
    grade: 'الثاني الثانوي (علمي)',
    duration: '45 دقيقة',
    date: '1447/08/15 هـ',
    teacher: 'أ. عبد الله العتيبي',
    showStudentStrip: true,
    showBorders: true,
    showLegacyHeader: false,
  };
  baseHeader.columns = getResolvedHeaderColumns(baseHeader);

  return {
    version: '1.0',
    id: 'exam_sample_1',
    updatedAt: new Date().toISOString(),
    header: baseHeader,
    settings: {
      notationMode: 'arabic',
      numeralSystem: 'eastern',
      showPoints: true,
      showAnswerLines: true,
      fontSize: 'sm',
      density: 'compact',
    },
    questions: [
      {
        id: 'q_header_1',
        type: 'exam-header',
        points: 0,
        blocks: [],
        showBorders: true,
        showStudentStrip: true,
        headerColumns: getResolvedHeaderColumns(baseHeader),
      },
      {
        id: 'q_1',
        type: 'essay',
        points: 5,
        answerLines: 3,
        blocks: [
          {
            id: 'b_1_1',
            type: 'text',
            text: 'أوجد مجموعة حل المعادلة التربيعية التالية باستخدام القانون العام، ثم احسب قيمة التكامل المحدد:',
          },
          {
            id: 'b_1_2',
            type: 'math',
            display: 'block',
            latex: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}',
          },
          {
            id: 'b_1_3',
            type: 'math',
            display: 'block',
            latex: '\\int_0^2 (3x^2 - 2x + 1)\\,dx',
          },
        ],
      },
      {
        id: 'q_2',
        type: 'essay',
        points: 5,
        answerLines: 2,
        blocks: [
          {
            id: 'b_2_1',
            type: 'text',
            text: 'تأمل التمثيل البياني للدالة التربيعية المجاورة، ثم أوجد إحداثيات رأس القطع المكافئ ونقاط تقاطع المنحنى مع المحورين:',
          },
          {
            id: 'b_2_2',
            type: 'math',
            display: 'inline',
            latex: 'f(x) = x^2 - 4x + 3',
          },
          {
            id: 'b_2_3',
            type: 'graph',
            expression: 'س^2 - 4س + 3',
            xMin: -2,
            xMax: 6,
            yMin: -3,
            yMax: 6,
            showGrid: true,
            showIntercepts: true,
            caption: 'الشكل (١): منحنى الدالة د(س) = س² - ٤س + ٣',
          },
        ],
      },
      {
        id: 'q_3',
        type: 'essay',
        points: 4,
        answerLines: 2,
        blocks: [
          {
            id: 'b_3_1',
            type: 'text',
            text: 'في المثلث القائم الزاوية المبين في الشكل أدناه، احسب طول الوتر، ثم أوجد قيمة النسبة المثلثية:',
          },
          {
            id: 'b_3_2',
            type: 'math',
            display: 'inline',
            latex: '\\sin(A) + \\cos(C)',
          },
          {
            id: 'b_3_3',
            type: 'geometry',
            template: 'right-triangle',
            params: { a: 6, b: 8 },
            showDimensions: true,
            showAngles: true,
            caption: 'الشكل (٢): مثلث قائم الزاوية في ب',
          },
        ],
      },
      {
        id: 'q_4',
        type: 'mcq',
        points: 6,
        blocks: [
          {
            id: 'b_4_1',
            type: 'text',
            text: 'اختر الإجابة الصحيحة: ما قيمة النهاية التالية عندما تقترب س من الصفر؟',
          },
          {
            id: 'b_4_2',
            type: 'math',
            display: 'block',
            latex: '\\lim_{x \\to 0} \\frac{\\sin(3x)}{x}',
          },
        ],
        mcqLabelStyle: 'alpha',
        mcqLayout: 'grid',
        mcqColumns: 2,
        mcqOptions: [
          { id: 'opt_1', text: '', latex: '0', isCorrect: false },
          { id: 'opt_2', text: '', latex: '1', isCorrect: false },
          { id: 'opt_3', text: '', latex: '3', isCorrect: true },
          { id: 'opt_4', text: 'غير موجودة', latex: '', isCorrect: false },
        ],
      },
    ],
  };
}

function createBlankExam(): ExamDocument {
  const baseHeader: ExamHeaderData = {
    ministry: 'وزارة التربية والتعليم',
    school: 'اسم المدرسة',
    title: 'امتحان جديد في الرياضيات',
    subject: 'الرياضيات',
    grade: 'الصف الثانوي',
    duration: '45 دقيقة',
    date: '2026/11/21',
    teacher: '',
    showStudentStrip: true,
    showBorders: true,
    showLegacyHeader: false,
  };
  baseHeader.columns = getResolvedHeaderColumns(baseHeader);

  return {
    version: '1.0',
    id: createId('exam'),
    updatedAt: new Date().toISOString(),
    header: baseHeader,
    settings: {
      notationMode: 'arabic',
      numeralSystem: 'eastern',
      showPoints: true,
      showAnswerLines: true,
      fontSize: 'sm',
      density: 'compact',
    },
    questions: [
      {
        id: createId('q'),
        type: 'essay',
        points: 5,
        answerLines: 3,
        blocks: [
          {
            id: createId('blk'),
            type: 'text',
            text: 'اكتب نص السؤال الأول هنا...',
          },
        ],
      },
    ],
  };
}

function createDefaultBank(): BankQuestion[] {
  return [
    {
      id: 'bank_quad_1',
      savedAt: new Date().toISOString(),
      label: 'حل معادلة تربيعية بالتحليل',
      question: {
        id: 'q_bank_1',
        type: 'essay',
        points: 4,
        answerLines: 3,
        blocks: [
          {
            id: 'b_bank_1',
            type: 'text',
            text: 'حلل المقدار الجبري التالي تحليلاً تاماً ثم أوجد الجذور:',
          },
          {
            id: 'b_bank_2',
            type: 'math',
            display: 'block',
            latex: 'x^2 - 5x + 6 = 0',
          },
        ],
      },
    },
    {
      id: 'bank_trig_1',
      savedAt: new Date().toISOString(),
      label: 'متطابقة مثلثية أساسية (اختيار من متعدد)',
      question: {
        id: 'q_bank_2',
        type: 'mcq',
        points: 2,
        blocks: [
          {
            id: 'b_bank_3',
            type: 'text',
            text: 'ما قيمة المقدار التالي لجميع قيم الزاوية س؟',
          },
          {
            id: 'b_bank_4',
            type: 'math',
            display: 'block',
            latex: '\\sin^2(x) + \\cos^2(x)',
          },
        ],
        mcqLabelStyle: 'alpha',
        mcqLayout: 'grid',
        mcqColumns: 2,
        mcqOptions: [
          { id: 'bo_1', text: '', latex: '0' },
          { id: 'bo_2', text: '', latex: '1', isCorrect: true },
          { id: 'bo_3', text: '', latex: '2' },
          { id: 'bo_4', text: '', latex: '-1' },
        ],
      },
    },
  ];
}

function loadStoredDocument(): ExamDocument {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createSampleExam();
    }
    const raw = window.localStorage.getItem(DOC_STORAGE_KEY);
    if (!raw) return createSampleExam();
    const parsed = JSON.parse(raw) as ExamDocument;
    if (parsed && parsed.version === '1.0' && Array.isArray(parsed.questions)) {
      return parsed;
    }
  } catch {
    // Fallback to default sample
  }
  return createSampleExam();
}

function loadStoredBank(): BankQuestion[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createDefaultBank();
    }
    const raw = window.localStorage.getItem(BANK_STORAGE_KEY);
    if (!raw) return createDefaultBank();
    const parsed = JSON.parse(raw) as BankQuestion[];
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // Fallback
  }
  return createDefaultBank();
}

function persistDocument(doc: ExamDocument): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(DOC_STORAGE_KEY, JSON.stringify(doc));
    }
  } catch {
    // Ignore quota errors
  }
}

function persistBank(bank: BankQuestion[]): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(BANK_STORAGE_KEY, JSON.stringify(bank));
    }
  } catch {
    // Ignore quota errors
  }
}

function cloneQuestionWithFreshIds(question: ExamQuestion): ExamQuestion {
  return {
    ...question,
    id: createId('q'),
    blocks: question.blocks.map((b) => ({ ...b, id: createId('blk') })),
    mcqOptions: question.mcqOptions?.map((o) => ({ ...o, id: createId('opt') })),
    trueFalseItems: question.trueFalseItems?.map((item) => ({
      ...item,
      id: createId('tf'),
    })),
    headerColumns: question.headerColumns?.map((col) => ({
      ...col,
      id: createId('hcol'),
      lines: col.lines.map((line) => ({ ...line, id: createId('hl') })),
    })),
  };
}

export function createPageBlock(preset: PageBlockPreset): ExamQuestion {
  const newQId = createId('q');

  switch (preset) {
    case 'mcq':
      return {
        id: newQId,
        type: 'mcq',
        points: 2,
        blocks: [
          {
            id: createId('blk'),
            type: 'text',
            text: 'اختر الإجابة الصحيحة للعبارة التالية:',
          },
          {
            id: createId('blk'),
            type: 'math',
            display: 'block',
            latex: '2x + 4 = 10',
          },
        ],
        mcqLabelStyle: 'alpha',
        mcqLayout: 'grid',
        mcqColumns: 2,
        mcqOptions: [
          { id: createId('opt'), text: '', latex: '2' },
          { id: createId('opt'), text: '', latex: '3', isCorrect: true },
          { id: createId('opt'), text: '', latex: '4' },
          { id: createId('opt'), text: '', latex: '5' },
        ],
      };

    case 'true-false':
      return {
        id: newQId,
        type: 'true-false',
        points: 4,
        blocks: [
          {
            id: createId('blk'),
            type: 'text',
            text: 'ضع علامة (✓) أمام العبارة الصحيحة وعلامة (✗) أمام العبارة الخاطئة:',
          },
        ],
        trueFalseItems: [
          {
            id: createId('tf'),
            statement: 'مجموع قياسات زوايا المثلث الداخلية يساوي ١٨٠°.',
          },
          {
            id: createId('tf'),
            statement: 'مشتقة الدالة الثابتة تساوي صفراً.',
          },
          {
            id: createId('tf'),
            statement: 'كل مستطيل هو مربع.',
          },
        ],
      };

    case 'two-column-geometry':
      return {
        id: newQId,
        type: 'essay',
        layout: 'two-column',
        points: 5,
        answerLines: 2,
        blocks: [
          {
            id: createId('blk'),
            type: 'text',
            text: 'تأمل الشكل الهندسي المقابل، ثم أوجد طول الوتر وقيمة النسبة المثلثية:',
          },
          {
            id: createId('blk'),
            type: 'math',
            display: 'inline',
            latex: '\\sin(A)',
          },
          {
            id: createId('blk'),
            type: 'geometry',
            template: 'right-triangle',
            params: { a: 6, b: 8 },
            showDimensions: true,
            showAngles: true,
            caption: 'مثلث قائم الزاوية',
          },
        ],
      };

    case 'exam-header':
      return {
        id: newQId,
        type: 'exam-header',
        points: 0,
        showBorders: true,
        showStudentStrip: true,
        blocks: [],
        headerColumns: [
          {
            id: createId('hcol'),
            align: 'right',
            lines: [
              {
                id: createId('hl'),
                text: 'اسم المدرسة / الوزارة',
                bold: true,
                size: 'sm',
              },
              { id: createId('hl'), text: 'المعلم:', size: 'sm' },
            ],
          },
        ],
      };

    case 'section-header':
      return {
        id: newQId,
        type: 'section-header',
        points: 0,
        sectionTitle: 'القسم الأول: الجبر والهندسة',
        sectionSubtitle: 'أجب عن الأسئلة التالية موضحاً خطوات الحل',
        blocks: [],
      };

    case 'instructions':
      return {
        id: newQId,
        type: 'instructions',
        points: 0,
        instructionsText:
          'ملاحظة: يُرجى كتابة خطوات الحل بوضوح، ويُمنع استخدام الآلة الحاسبة.',
        blocks: [],
      };

    case 'page-break':
      return {
        id: newQId,
        type: 'page-break',
        points: 0,
        blocks: [],
      };

    case 'essay':
    default:
      return {
        id: newQId,
        type: 'essay',
        points: 5,
        answerLines: 3,
        blocks: [
          {
            id: createId('blk'),
            type: 'text',
            text: 'أوجد ناتج ما يلي مع توضيح خطوات الحل:',
          },
        ],
      };
  }
}

export type DragPayload =
  | { kind: 'palette'; preset: PageBlockPreset }
  | { kind: 'question'; id: string };

export interface ExamStoreState {
  document: ExamDocument;
  questionBank: BankQuestion[];
  selectedQuestionId: string | null;
  selectedBlock: SelectedBlockRef | null;
  activeSidebarTab: SidebarTab;
  activeDrag: DragPayload | null;

  updateHeader: (patch: Partial<ExamHeaderData>) => void;
  setHeaderColumnCount: (count: HeaderColumnCount) => void;
  updateHeaderColumnAlign: (colId: string, align: HeaderAlign) => void;
  addHeaderLine: (colId: string, options?: { isTotalScore?: boolean }) => void;
  updateHeaderLine: (
    colId: string,
    lineId: string,
    patch: Partial<HeaderLine>,
  ) => void;
  deleteHeaderLine: (colId: string, lineId: string) => void;
  updateSettings: (patch: Partial<ExamSettings>) => void;
  toggleNotationMode: () => void;
  toggleNumeralSystem: () => void;

  addQuestion: (type: 'essay' | 'mcq') => void;
  insertPageBlock: (preset: PageBlockPreset, atIndex?: number) => void;
  reorderQuestion: (fromId: string, toIndex: number) => void;
  updateQuestionFields: (
    questionId: string,
    patch: Partial<
      Pick<
        ExamQuestion,
        | 'layout'
        | 'sectionTitle'
        | 'sectionSubtitle'
        | 'instructionsText'
        | 'showBorders'
        | 'showStudentStrip'
      >
    >,
  ) => void;
  updateQuestionSize: (
    questionId: string,
    patch: { widthPercent?: number; minHeightPx?: number },
  ) => void;
  addExamHeaderColumn: (questionId: string) => void;
  deleteExamHeaderColumn: (questionId: string, colId: string) => void;
  updateExamHeaderColumnAlign: (
    questionId: string,
    colId: string,
    align: HeaderAlign,
  ) => void;
  addExamHeaderLine: (
    questionId: string,
    colId: string,
    options?: { isTotalScore?: boolean },
  ) => void;
  updateExamHeaderLine: (
    questionId: string,
    colId: string,
    lineId: string,
    patch: Partial<HeaderLine>,
  ) => void;
  deleteExamHeaderLine: (
    questionId: string,
    colId: string,
    lineId: string,
  ) => void;
  deleteQuestion: (questionId: string) => void;
  duplicateQuestion: (questionId: string) => void;
  moveQuestion: (questionId: string, direction: 'up' | 'down') => void;
  updateQuestionPoints: (questionId: string, points: number) => void;
  updateQuestionAnswerLines: (questionId: string, lines: number) => void;

  addTrueFalseItem: (questionId: string) => void;
  updateTrueFalseItem: (
    questionId: string,
    itemId: string,
    statement: string,
  ) => void;
  deleteTrueFalseItem: (questionId: string, itemId: string) => void;

  addBlock: (questionId: string, block: ContentBlock) => void;
  updateBlock: (
    questionId: string,
    blockId: string,
    patch: Partial<ContentBlock>,
  ) => void;
  deleteBlock: (questionId: string, blockId: string) => void;

  updateMcqOption: (
    questionId: string,
    optionId: string,
    patch: Partial<McqOption>,
  ) => void;
  addMcqOption: (questionId: string) => void;
  deleteMcqOption: (questionId: string, optionId: string) => void;
  updateMcqConfig: (
    questionId: string,
    patch: {
      mcqLabelStyle?: McqLabelStyle;
      mcqLayout?: McqLayoutMode;
      mcqColumns?: McqColumnCount;
    },
  ) => void;
  setMcqOptionCount: (questionId: string, count: number) => void;

  selectQuestion: (questionId: string | null) => void;
  selectBlock: (ref: SelectedBlockRef | null, switchToEdit?: boolean) => void;
  setActiveSidebarTab: (tab: SidebarTab) => void;
  setActiveDrag: (payload: DragPayload | null) => void;

  loadDocument: (doc: ExamDocument) => void;
  resetSample: () => void;
  newBlankExam: () => void;

  saveQuestionToBank: (questionId: string) => void;
  insertQuestionFromBank: (bankId: string) => void;
  deleteBankQuestion: (bankId: string) => void;
}

const initialDoc = loadStoredDocument();
const initialBank = loadStoredBank();

export const useExamStore = create<ExamStoreState>((set, get) => {
  const commitDoc = (updater: (doc: ExamDocument) => ExamDocument) => {
    set((state) => {
      const nextDoc = {
        ...updater(state.document),
        updatedAt: new Date().toISOString(),
      };
      persistDocument(nextDoc);
      return { document: nextDoc };
    });
  };

  return {
    document: initialDoc,
    questionBank: initialBank,
    selectedQuestionId: initialDoc.questions[0]?.id ?? null,
    selectedBlock: initialDoc.questions[0]?.blocks[1]
      ? {
          questionId: initialDoc.questions[0].id,
          blockId: initialDoc.questions[0].blocks[1].id,
        }
      : null,
    activeSidebarTab: 'add',
    activeDrag: null,

    updateHeader: (patch) =>
      commitDoc((doc) => ({
        ...doc,
        header: { ...doc.header, ...patch },
      })),

    setHeaderColumnCount: (count) => {
      const clamped = Math.max(1, Math.min(4, Math.round(count))) as HeaderColumnCount;
      commitDoc((doc) => {
        const currentCols = getResolvedHeaderColumns(doc.header);
        let nextCols: HeaderColumn[];
        if (clamped < currentCols.length) {
          nextCols = currentCols.slice(0, clamped);
        } else if (clamped > currentCols.length) {
          nextCols = [...currentCols];
          for (let i = currentCols.length; i < clamped; i++) {
            nextCols.push({
              id: createId('hcol'),
              align: 'right',
              lines: [
                {
                  id: createId('hl'),
                  text: 'سطر جديد...',
                  size: 'sm',
                },
              ],
            });
          }
        } else {
          nextCols = currentCols;
        }
        return {
          ...doc,
          header: { ...doc.header, columns: nextCols },
        };
      });
    },

    updateHeaderColumnAlign: (colId, align) =>
      commitDoc((doc) => {
        const cols = getResolvedHeaderColumns(doc.header).map((col) =>
          col.id === colId ? { ...col, align } : col,
        );
        return {
          ...doc,
          header: { ...doc.header, columns: cols },
        };
      }),

    addHeaderLine: (colId, options) =>
      commitDoc((doc) => {
        const isTotal = Boolean(options?.isTotalScore);
        const cols = getResolvedHeaderColumns(doc.header).map((col) =>
          col.id === colId
            ? {
                ...col,
                lines: [
                  ...col.lines,
                  {
                    id: createId('hl'),
                    text: isTotal ? 'الدرجة الكلية:' : '',
                    bold: isTotal,
                    size: 'sm' as const,
                    isTotalScore: isTotal || undefined,
                  },
                ],
              }
            : col,
        );
        return {
          ...doc,
          header: { ...doc.header, columns: cols },
        };
      }),

    updateHeaderLine: (colId, lineId, patch) =>
      commitDoc((doc) => {
        const cols = getResolvedHeaderColumns(doc.header).map((col) =>
          col.id === colId
            ? {
                ...col,
                lines: col.lines.map((line) =>
                  line.id === lineId ? { ...line, ...patch } : line,
                ),
              }
            : col,
        );
        return {
          ...doc,
          header: { ...doc.header, columns: cols },
        };
      }),

    deleteHeaderLine: (colId, lineId) =>
      commitDoc((doc) => {
        const cols = getResolvedHeaderColumns(doc.header).map((col) => {
          if (col.id !== colId || col.lines.length <= 1) return col;
          return {
            ...col,
            lines: col.lines.filter((line) => line.id !== lineId),
          };
        });
        return {
          ...doc,
          header: { ...doc.header, columns: cols },
        };
      }),

    updateSettings: (patch) =>
      commitDoc((doc) => ({
        ...doc,
        settings: { ...doc.settings, ...patch },
      })),

    toggleNotationMode: () =>
      commitDoc((doc) => ({
        ...doc,
        settings: {
          ...doc.settings,
          notationMode:
            doc.settings.notationMode === 'arabic' ? 'latin' : 'arabic',
        },
      })),

    toggleNumeralSystem: () =>
      commitDoc((doc) => ({
        ...doc,
        settings: {
          ...doc.settings,
          numeralSystem:
            doc.settings.numeralSystem === 'eastern' ? 'western' : 'eastern',
        },
      })),

    addQuestion: (type) => {
      get().insertPageBlock(type);
    },

    insertPageBlock: (preset, atIndex) => {
      const newQuestion = createPageBlock(preset);

      commitDoc((doc) => {
        const next = [...doc.questions];
        const idx =
          typeof atIndex === 'number'
            ? Math.max(0, Math.min(next.length, atIndex))
            : next.length;
        next.splice(idx, 0, newQuestion);
        return { ...doc, questions: next };
      });

      const firstBlock = newQuestion.blocks[0];
      set({
        selectedQuestionId: newQuestion.id,
        selectedBlock: firstBlock
          ? { questionId: newQuestion.id, blockId: firstBlock.id }
          : null,
      });
    },

    reorderQuestion: (fromId, toIndex) =>
      commitDoc((doc) => {
        const fromIdx = doc.questions.findIndex((q) => q.id === fromId);
        if (fromIdx === -1) return doc;
        const next = [...doc.questions];
        const [item] = next.splice(fromIdx, 1);
        const adjustedIndex =
          fromIdx < toIndex ? Math.max(0, toIndex - 1) : toIndex;
        const clamped = Math.max(0, Math.min(next.length, adjustedIndex));
        next.splice(clamped, 0, item);
        return { ...doc, questions: next };
      }),

    updateQuestionFields: (questionId, patch) =>
      commitDoc((doc) => ({
        ...doc,
        questions: doc.questions.map((q) =>
          q.id === questionId ? { ...q, ...patch } : q,
        ),
      })),

    updateQuestionSize: (questionId, patch) =>
      commitDoc((doc) => ({
        ...doc,
        questions: doc.questions.map((q) => {
          if (q.id !== questionId) return q;
          const nextWidth =
            'widthPercent' in patch
              ? patch.widthPercent === undefined
                ? undefined
                : Math.max(35, Math.min(100, Math.round(patch.widthPercent)))
              : q.widthPercent;
          const nextHeight =
            'minHeightPx' in patch
              ? patch.minHeightPx === undefined
                ? undefined
                : Math.max(0, Math.min(600, Math.round(patch.minHeightPx)))
              : q.minHeightPx;
          return {
            ...q,
            widthPercent: nextWidth === 100 ? undefined : nextWidth,
            minHeightPx: nextHeight === 0 ? undefined : nextHeight,
          };
        }),
      })),

    addExamHeaderColumn: (questionId) =>
      commitDoc((doc) => ({
        ...doc,
        questions: doc.questions.map((q) => {
          if (q.id !== questionId || q.type !== 'exam-header') return q;
          const cols = q.headerColumns ?? [];
          if (cols.length >= 4) return q;
          return {
            ...q,
            headerColumns: [
              ...cols,
              {
                id: createId('hcol'),
                align: cols.length === 1 ? 'center' : 'right',
                lines: [
                  {
                    id: createId('hl'),
                    text: 'سطر جديد...',
                    size: 'sm',
                  },
                ],
              },
            ],
          };
        }),
      })),

    deleteExamHeaderColumn: (questionId, colId) =>
      commitDoc((doc) => ({
        ...doc,
        questions: doc.questions.map((q) => {
          if (q.id !== questionId || q.type !== 'exam-header') return q;
          const cols = q.headerColumns ?? [];
          if (cols.length <= 1) return q;
          return {
            ...q,
            headerColumns: cols.filter((c) => c.id !== colId),
          };
        }),
      })),

    updateExamHeaderColumnAlign: (questionId, colId, align) =>
      commitDoc((doc) => ({
        ...doc,
        questions: doc.questions.map((q) => {
          if (q.id !== questionId || q.type !== 'exam-header') return q;
          return {
            ...q,
            headerColumns: (q.headerColumns ?? []).map((c) =>
              c.id === colId ? { ...c, align } : c,
            ),
          };
        }),
      })),

    addExamHeaderLine: (questionId, colId, options) =>
      commitDoc((doc) => ({
        ...doc,
        questions: doc.questions.map((q) => {
          if (q.id !== questionId || q.type !== 'exam-header') return q;
          const isTotal = Boolean(options?.isTotalScore);
          return {
            ...q,
            headerColumns: (q.headerColumns ?? []).map((c) =>
              c.id === colId
                ? {
                    ...c,
                    lines: [
                      ...c.lines,
                      {
                        id: createId('hl'),
                        text: isTotal ? 'الدرجة الكلية:' : '',
                        bold: isTotal,
                        size: 'sm' as const,
                        isTotalScore: isTotal || undefined,
                      },
                    ],
                  }
                : c,
            ),
          };
        }),
      })),

    updateExamHeaderLine: (questionId, colId, lineId, patch) =>
      commitDoc((doc) => ({
        ...doc,
        questions: doc.questions.map((q) => {
          if (q.id !== questionId || q.type !== 'exam-header') return q;
          return {
            ...q,
            headerColumns: (q.headerColumns ?? []).map((c) =>
              c.id === colId
                ? {
                    ...c,
                    lines: c.lines.map((l) =>
                      l.id === lineId ? { ...l, ...patch } : l,
                    ),
                  }
                : c,
            ),
          };
        }),
      })),

    deleteExamHeaderLine: (questionId, colId, lineId) =>
      commitDoc((doc) => ({
        ...doc,
        questions: doc.questions.map((q) => {
          if (q.id !== questionId || q.type !== 'exam-header') return q;
          return {
            ...q,
            headerColumns: (q.headerColumns ?? []).map((c) =>
              c.id === colId && c.lines.length > 1
                ? { ...c, lines: c.lines.filter((l) => l.id !== lineId) }
                : c,
            ),
          };
        }),
      })),

    addTrueFalseItem: (questionId) =>
      commitDoc((doc) => ({
        ...doc,
        questions: doc.questions.map((q) =>
          q.id === questionId
            ? {
                ...q,
                trueFalseItems: [
                  ...(q.trueFalseItems ?? []),
                  { id: createId('tf'), statement: 'عبارة جديدة...' },
                ],
              }
            : q,
        ),
      })),

    updateTrueFalseItem: (questionId, itemId, statement) =>
      commitDoc((doc) => ({
        ...doc,
        questions: doc.questions.map((q) =>
          q.id === questionId
            ? {
                ...q,
                trueFalseItems: (q.trueFalseItems ?? []).map((item) =>
                  item.id === itemId ? { ...item, statement } : item,
                ),
              }
            : q,
        ),
      })),

    deleteTrueFalseItem: (questionId, itemId) =>
      commitDoc((doc) => ({
        ...doc,
        questions: doc.questions.map((q) =>
          q.id === questionId
            ? {
                ...q,
                trueFalseItems: (q.trueFalseItems ?? []).filter(
                  (item) => item.id !== itemId,
                ),
              }
            : q,
        ),
      })),

    deleteQuestion: (questionId) => {
      commitDoc((doc) => ({
        ...doc,
        questions: doc.questions.filter((q) => q.id !== questionId),
      }));
      const state = get();
      if (state.selectedQuestionId === questionId) {
        const remaining = state.document.questions;
        set({
          selectedQuestionId: remaining[0]?.id ?? null,
          selectedBlock: null,
        });
      }
    },

    duplicateQuestion: (questionId) => {
      const source = get().document.questions.find((q) => q.id === questionId);
      if (!source) return;
      const copy = cloneQuestionWithFreshIds(source);
      commitDoc((doc) => {
        const idx = doc.questions.findIndex((q) => q.id === questionId);
        const next = [...doc.questions];
        next.splice(idx + 1, 0, copy);
        return { ...doc, questions: next };
      });
      set({ selectedQuestionId: copy.id });
    },

    moveQuestion: (questionId, direction) =>
      commitDoc((doc) => {
        const idx = doc.questions.findIndex((q) => q.id === questionId);
        if (idx === -1) return doc;
        const target = direction === 'up' ? idx - 1 : idx + 1;
        if (target < 0 || target >= doc.questions.length) return doc;
        const next = [...doc.questions];
        const [item] = next.splice(idx, 1);
        next.splice(target, 0, item);
        return { ...doc, questions: next };
      }),

    updateQuestionPoints: (questionId, points) =>
      commitDoc((doc) => ({
        ...doc,
        questions: doc.questions.map((q) =>
          q.id === questionId
            ? { ...q, points: Math.max(0, Number.isFinite(points) ? points : 0) }
            : q,
        ),
      })),

    updateQuestionAnswerLines: (questionId, lines) =>
      commitDoc((doc) => ({
        ...doc,
        questions: doc.questions.map((q) =>
          q.id === questionId
            ? { ...q, answerLines: Math.max(0, Math.min(10, lines)) }
            : q,
        ),
      })),

    addBlock: (questionId, block) => {
      commitDoc((doc) => ({
        ...doc,
        questions: doc.questions.map((q) =>
          q.id === questionId ? { ...q, blocks: [...q.blocks, block] } : q,
        ),
      }));
      set({
        selectedQuestionId: questionId,
        selectedBlock: { questionId, blockId: block.id },
        activeSidebarTab: 'edit',
      });
    },

    updateBlock: (questionId, blockId, patch) =>
      commitDoc((doc) => ({
        ...doc,
        questions: doc.questions.map((q) =>
          q.id === questionId
            ? {
                ...q,
                blocks: q.blocks.map((b) =>
                  b.id === blockId ? ({ ...b, ...patch } as ContentBlock) : b,
                ),
              }
            : q,
        ),
      })),

    deleteBlock: (questionId, blockId) => {
      commitDoc((doc) => ({
        ...doc,
        questions: doc.questions.map((q) =>
          q.id === questionId
            ? { ...q, blocks: q.blocks.filter((b) => b.id !== blockId) }
            : q,
        ),
      }));
      const current = get().selectedBlock;
      if (current?.questionId === questionId && current.blockId === blockId) {
        set({ selectedBlock: null });
      }
    },

    updateMcqOption: (questionId, optionId, patch) =>
      commitDoc((doc) => ({
        ...doc,
        questions: doc.questions.map((q) =>
          q.id === questionId
            ? {
                ...q,
                mcqOptions: (q.mcqOptions ?? []).map((opt) =>
                  opt.id === optionId ? { ...opt, ...patch } : opt,
                ),
              }
            : q,
        ),
      })),

    addMcqOption: (questionId) =>
      commitDoc((doc) => ({
        ...doc,
        questions: doc.questions.map((q) =>
          q.id === questionId
            ? {
                ...q,
                mcqOptions: [
                  ...(q.mcqOptions ?? []),
                  { id: createId('opt'), text: 'خيار جديد', latex: '' },
                ],
              }
            : q,
        ),
      })),

    deleteMcqOption: (questionId, optionId) =>
      commitDoc((doc) => ({
        ...doc,
        questions: doc.questions.map((q) =>
          q.id === questionId
            ? {
                ...q,
                mcqOptions: (q.mcqOptions ?? []).filter(
                  (opt) => opt.id !== optionId,
                ),
              }
            : q,
        ),
      })),

    updateMcqConfig: (questionId, patch) =>
      commitDoc((doc) => ({
        ...doc,
        questions: doc.questions.map((q) =>
          q.id === questionId ? { ...q, ...patch } : q,
        ),
      })),

    setMcqOptionCount: (questionId, count) => {
      const clamped = Math.max(2, Math.min(6, Math.round(count)));
      commitDoc((doc) => ({
        ...doc,
        questions: doc.questions.map((q) => {
          if (q.id !== questionId) return q;
          const current = q.mcqOptions ?? [];
          if (clamped === current.length) return q;
          if (clamped < current.length) {
            return { ...q, mcqOptions: current.slice(0, clamped) };
          }
          const extras: McqOption[] = [];
          for (let i = current.length; i < clamped; i++) {
            extras.push({ id: createId('opt'), text: '', latex: '' });
          }
          return { ...q, mcqOptions: [...current, ...extras] };
        }),
      }));
    },

    selectQuestion: (questionId) => set({ selectedQuestionId: questionId }),

    selectBlock: (ref, switchToEdit = true) =>
      set((state) => ({
        selectedQuestionId: ref ? ref.questionId : state.selectedQuestionId,
        selectedBlock: ref,
        activeSidebarTab:
          ref && switchToEdit ? 'edit' : state.activeSidebarTab,
      })),

    setActiveSidebarTab: (tab) => set({ activeSidebarTab: tab }),

    setActiveDrag: (payload) => set({ activeDrag: payload }),

    loadDocument: (doc) => {
      persistDocument(doc);
      set({
        document: doc,
        selectedQuestionId: doc.questions[0]?.id ?? null,
        selectedBlock: null,
      });
    },

    resetSample: () => {
      const sample = createSampleExam();
      persistDocument(sample);
      set({
        document: sample,
        selectedQuestionId: sample.questions[0]?.id ?? null,
        selectedBlock: sample.questions[0]?.blocks[1]
          ? {
              questionId: sample.questions[0].id,
              blockId: sample.questions[0].blocks[1].id,
            }
          : null,
      });
    },

    newBlankExam: () => {
      const blank = createBlankExam();
      persistDocument(blank);
      set({
        document: blank,
        selectedQuestionId: blank.questions[0]?.id ?? null,
        selectedBlock: blank.questions[0]?.blocks[0]
          ? {
              questionId: blank.questions[0].id,
              blockId: blank.questions[0].blocks[0].id,
            }
          : null,
      });
    },

    saveQuestionToBank: (questionId) => {
      const question = get().document.questions.find(
        (q) => q.id === questionId,
      );
      if (!question) return;
      const firstText = question.blocks.find((b) => b.type === 'text');
      const label =
        firstText && firstText.type === 'text' && firstText.text.trim()
          ? firstText.text.trim().slice(0, 52)
          : `سؤال (${question.points} درجات)`;

      const entry: BankQuestion = {
        id: createId('bank'),
        savedAt: new Date().toISOString(),
        label,
        question: cloneQuestionWithFreshIds(question),
      };

      set((state) => {
        const nextBank = [entry, ...state.questionBank];
        persistBank(nextBank);
        return { questionBank: nextBank };
      });
    },

    insertQuestionFromBank: (bankId) => {
      const entry = get().questionBank.find((b) => b.id === bankId);
      if (!entry) return;
      const copy = cloneQuestionWithFreshIds(entry.question);
      commitDoc((doc) => ({
        ...doc,
        questions: [...doc.questions, copy],
      }));
      set({
        selectedQuestionId: copy.id,
        selectedBlock: copy.blocks[0]
          ? { questionId: copy.id, blockId: copy.blocks[0].id }
          : null,
      });
    },

    deleteBankQuestion: (bankId) =>
      set((state) => {
        const nextBank = state.questionBank.filter((b) => b.id !== bankId);
        persistBank(nextBank);
        return { questionBank: nextBank };
      }),
  };
});
