import {
  getResolvedHeaderColumns,
  type ExamDocument,
  type ExamHeaderData,
} from '../../types/exam';

export type ExamPresetId =
  | 'general-arabic'
  | 'general-latin'
  | 'saudi-masarat'
  | 'blank';

export interface ExamPresetMeta {
  id: ExamPresetId;
  label: string;
  description: string;
}

export const EXAM_PRESETS: ExamPresetMeta[] = [
  {
    id: 'general-arabic',
    label: 'قالب عام (رموز عربية: س، ص)',
    description: 'رموز عربية أصيلة وأرقام هندية مع أسئلة متنوعة',
  },
  {
    id: 'general-latin',
    label: 'قالب عام (رموز لاتينية: x, f(x))',
    description: 'نص عربي مع معادلات لاتينية وخيارات أ، ب، ج، د',
  },
  {
    id: 'saudi-masarat',
    label: 'قالب المنهج السعودي (مسارات)',
    description: 'ترويسة رسمية + اختيار من متعدد جدولي + صح/خطأ + مزاوجة + مقالي + جدول رصد',
  },
  {
    id: 'blank',
    label: 'ورقة امتحان فارغة',
    description: 'ترويسة أساسية مع ورقة A4 جاهزة للبناء من الصفر',
  },
];

let presetCounter = 1;
function pid(prefix: string): string {
  presetCounter += 1;
  return `${prefix}_p_${presetCounter}_${Date.now().toString(36)}`;
}

export function createExamFromPreset(presetId: ExamPresetId): ExamDocument {
  const now = new Date().toISOString();

  if (presetId === 'blank') {
    const baseHeader: ExamHeaderData = {
      ministry: 'وزارة التربية والتعليم',
      school: 'اسم المدرسة',
      title: 'اختبار مادة الرياضيات',
      subject: 'الرياضيات',
      grade: 'الصف الدراسي',
      duration: '٤٥ دقيقة',
      date: '١٤٤٨/٠١/٠١ هـ',
      teacher: '',
      showBorders: true,
      showStudentStrip: true,
      showLegacyHeader: false,
    };
    baseHeader.columns = getResolvedHeaderColumns(baseHeader);

    return {
      version: '1.0',
      id: pid('exam'),
      updatedAt: now,
      header: baseHeader,
      settings: {
        notationMode: 'arabic',
        mcqAlphabet: 'arabic',
        numeralSystem: 'eastern',
        mathNumeralSystem: 'eastern',
        showPoints: true,
        showAnswerLines: true,
        fontSize: 'sm',
        density: 'compact',
      },
      questions: [
        {
          id: pid('q'),
          type: 'exam-header',
          points: 0,
          blocks: [],
          showBorders: true,
          showStudentStrip: true,
          headerColumns: getResolvedHeaderColumns(baseHeader),
        },
      ],
    };
  }

  if (presetId === 'general-latin') {
    const baseHeader: ExamHeaderData = {
      ministry: 'إدارة التعليم — قسم الرياضيات',
      school: 'المدرسة الثانوية النموذجية',
      title: 'اختبار منتصف الفصل الدراسي',
      subject: 'الرياضيات',
      grade: 'الثاني الثانوي',
      duration: '45 دقيقة',
      date: '2026 / 1448',
      teacher: 'أ. المعلم',
      showBorders: true,
      showStudentStrip: true,
      showLegacyHeader: false,
    };
    baseHeader.columns = getResolvedHeaderColumns(baseHeader);

    return {
      version: '1.0',
      id: pid('exam'),
      updatedAt: now,
      header: baseHeader,
      settings: {
        notationMode: 'latin',
        mcqAlphabet: 'arabic',
        numeralSystem: 'western',
        mathNumeralSystem: 'western',
        showPoints: true,
        showAnswerLines: true,
        fontSize: 'sm',
        density: 'compact',
      },
      questions: [
        {
          id: pid('q'),
          type: 'exam-header',
          points: 0,
          blocks: [],
          showBorders: true,
          showStudentStrip: true,
          headerColumns: getResolvedHeaderColumns(baseHeader),
        },
        {
          id: pid('q'),
          type: 'mcq-group',
          points: 6,
          groupTitle: 'اختر الإجابة الصحيحة لكل فقرة مما يلي:',
          mcqLabelStyle: 'alpha',
          blocks: [],
          mcqGroupItems: [
            {
              id: pid('mcqi'),
              prompt: 'ما قيمة العدد الحقيقي $x$ إذا كان $3 + (x - 1)i = 3 + 4i$؟',
              options: [
                { id: pid('opt'), text: '$5$', isCorrect: true },
                { id: pid('opt'), text: '$4$' },
                { id: pid('opt'), text: '$3$' },
                { id: pid('opt'), text: '$1$' },
              ],
            },
            {
              id: pid('mcqi'),
              prompt: 'أي مما يأتي عامل لكثيرة الحدود $x^2 - 5x + 6$؟',
              options: [
                { id: pid('opt'), text: '$x + 2$' },
                { id: pid('opt'), text: '$x + 3$' },
                { id: pid('opt'), text: '$x - 2$', isCorrect: true },
                { id: pid('opt'), text: '$x - 4$' },
              ],
            },
          ],
        },
        {
          id: pid('q'),
          type: 'essay',
          points: 4,
          answerLines: 3,
          modelAnswer: 'بالقسمة التركيبية على $x + 1$ يكون الباقي $3$.',
          blocks: [
            {
              id: pid('blk'),
              type: 'text',
              text: 'استعمل القسمة التركيبية لإيجاد باقي قسمة $x^2 + 3x + 5$ على $x + 1$:',
            },
          ],
        },
      ],
    };
  }

  if (presetId === 'saudi-masarat') {
    const headerColumns = [
      {
        id: pid('hcol'),
        align: 'right' as const,
        lines: [
          { id: pid('hl'), text: 'المملكة العربية السعودية', bold: true, size: 'sm' as const },
          { id: pid('hl'), text: 'وزارة التعليم', bold: true, size: 'sm' as const },
          { id: pid('hl'), text: 'إدارة التعليم ........................', size: 'sm' as const },
          { id: pid('hl'), text: 'المدرسة الثانوية ....................', size: 'sm' as const },
        ],
      },
      {
        id: pid('hcol'),
        align: 'center' as const,
        lines: [
          { id: pid('hl'), text: 'اختبار الفترة الثانية — رياضيات ٢-١', bold: true, size: 'lg' as const },
          { id: pid('hl'), text: 'الصف: الثاني الثانوي (مسارات)', bold: true, size: 'md' as const },
          { id: pid('hl'), text: 'الفصل الدراسي الأول — ١٤٤٨ هـ', size: 'sm' as const },
        ],
      },
      {
        id: pid('hcol'),
        align: 'right' as const,
        lines: [
          { id: pid('hl'), text: 'المادة: الرياضيات', size: 'sm' as const },
          { id: pid('hl'), text: 'الزمن: 45 دقيقة', size: 'sm' as const },
          { id: pid('hl'), text: 'الدرجة الكلية:', bold: true, size: 'sm' as const, isTotalScore: true },
        ],
      },
    ];

    const baseHeader: ExamHeaderData = {
      ministry: 'المملكة العربية السعودية — وزارة التعليم',
      school: 'المدرسة الثانوية',
      title: 'اختبار الفترة الثانية — رياضيات ٢-١',
      subject: 'الرياضيات',
      grade: 'الثاني الثانوي (مسارات)',
      duration: '45 دقيقة',
      date: '1448 هـ',
      teacher: 'معلم المادة',
      columns: headerColumns,
      showBorders: true,
      showStudentStrip: true,
      showLegacyHeader: false,
    };

    return {
      version: '1.0',
      id: pid('exam'),
      updatedAt: now,
      header: baseHeader,
      settings: {
        notationMode: 'latin',
        mcqAlphabet: 'arabic',
        numeralSystem: 'western',
        mathNumeralSystem: 'western',
        showPoints: true,
        showAnswerLines: true,
        fontSize: 'sm',
        density: 'compact',
      },
      questions: [
        {
          id: pid('q'),
          type: 'exam-header',
          points: 0,
          blocks: [],
          showBorders: true,
          showStudentStrip: true,
          headerColumns,
        },
        {
          id: pid('q'),
          type: 'mcq-group',
          points: 10,
          groupTitle: 'اختر الإجابة الصحيحة لكل فقرة مما يأتي:',
          mcqLabelStyle: 'alpha',
          blocks: [],
          mcqGroupItems: [
            {
              id: pid('mcqi'),
              prompt: 'ما حاصل ضرب العددين المركّبين $(3 - 2i)(3 + 2i)$؟',
              options: [
                { id: pid('opt'), text: '$5$' },
                { id: pid('opt'), text: '$13i$' },
                { id: pid('opt'), text: '$13$', isCorrect: true },
                { id: pid('opt'), text: '$5i$' },
              ],
            },
            {
              id: pid('mcqi'),
              prompt: 'أي وصف ينطبق على جذري المعادلة $x^2 + 2x + 5 = 0$؟',
              options: [
                { id: pid('opt'), text: 'حقيقيان نسبيان' },
                { id: pid('opt'), text: 'حقيقي مكرّر' },
                { id: pid('opt'), text: 'حقيقيان غير نسبيين' },
                { id: pid('opt'), text: 'مركبان مترافقان', isCorrect: true },
              ],
            },
            {
              id: pid('mcqi'),
              prompt: 'ما نوع درجة الدالة وإشارة معاملها الرئيس بحسب سلوك طرفي الرسم المقابل؟',
              figure: {
                id: pid('fig'),
                type: 'graph',
                expression: 'x^2 - 4',
                xMin: -4,
                xMax: 4,
                yMin: -5,
                yMax: 5,
                showGrid: true,
                showIntercepts: false,
                showEndArrows: true,
              },
              options: [
                { id: pid('opt'), text: 'فردية، موجب' },
                { id: pid('opt'), text: 'زوجية، موجب', isCorrect: true },
                { id: pid('opt'), text: 'زوجية، سالب' },
                { id: pid('opt'), text: 'فردية، سالب' },
              ],
            },
            {
              id: pid('mcqi'),
              prompt: 'كم جذراً للمعادلة $-2x^4 + x - 7 = 0$ في مجموعة الأعداد المركبة مع احتساب التكرار؟',
              options: [
                { id: pid('opt'), text: '$4$', isCorrect: true },
                { id: pid('opt'), text: '$3$' },
                { id: pid('opt'), text: '$2$' },
                { id: pid('opt'), text: '$1$' },
              ],
            },
          ],
        },
        {
          id: pid('q'),
          type: 'true-false',
          points: 4,
          trueFalseStyle: 'single-col',
          blocks: [
            {
              id: pid('blk'),
              type: 'text',
              text: 'ضع كلمة «صح» أو «خطأ» أمام كل عبارة:',
            },
          ],
          trueFalseItems: [
            {
              id: pid('tf'),
              statement: 'قيمة $i^2$ تساوي $1$.',
              correctAnswer: false,
            },
            {
              id: pid('tf'),
              statement: 'المعامل الرئيس للدالة $f(x) = -2x^5 + 6x^2 + 1$ هو $-2$.',
              correctAnswer: true,
            },
            {
              id: pid('tf'),
              statement: 'إذا كان $3 + i$ صفراً لدالة كثيرة حدود معاملاتها حقيقية، فإن $-3 - i$ صفر لها بالضرورة.',
              correctAnswer: false,
            },
          ],
        },
        {
          id: pid('q'),
          type: 'matching',
          points: 3,
          groupTitle: 'اكتب حرف الناتج المناسب لكل فقرة:',
          blocks: [],
          matchingItems: [
            {
              id: pid('mp'),
              leftText: 'حاصل الجمع $(x + 4) + (x - 2)$',
              rightLabel: 'أ',
              rightText: '$x + 3$',
              correctLabel: 'ج',
            },
            {
              id: pid('mp'),
              leftText: 'خارج قسمة $x^2 + 4x + 3$ على $x + 1$',
              rightLabel: 'ب',
              rightText: '$2x$',
              correctLabel: 'أ',
            },
            {
              id: pid('mp'),
              leftText: 'العامل المشترك الأكبر لوحيدتي الحد $4x^2$ و $6x$',
              rightLabel: 'ج',
              rightText: '$2x + 2$',
              correctLabel: 'ب',
            },
          ],
        },
        {
          id: pid('q'),
          type: 'essay',
          points: 3,
          answerLines: 2,
          modelAnswer: 'التحليل: $(2x - 1)(4x^2 + 2x + 1)$.',
          blocks: [
            {
              id: pid('blk'),
              type: 'text',
              text: 'حلّل كثيرة الحدود $8x^3 - 1$ إلى عوامل بمعاملات صحيحة:',
            },
          ],
        },
        {
          id: pid('q'),
          type: 'grading-table',
          points: 0,
          blocks: [],
        },
      ],
    };
  }

  // Default: 'general-arabic'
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
    id: pid('exam'),
    updatedAt: now,
    header: baseHeader,
    settings: {
      notationMode: 'arabic',
      mcqAlphabet: 'arabic',
      numeralSystem: 'eastern',
      mathNumeralSystem: 'eastern',
      showPoints: true,
      showAnswerLines: true,
      fontSize: 'sm',
      density: 'compact',
    },
    questions: [
      {
        id: pid('q'),
        type: 'exam-header',
        points: 0,
        blocks: [],
        showBorders: true,
        showStudentStrip: true,
        headerColumns: getResolvedHeaderColumns(baseHeader),
      },
      {
        id: pid('q'),
        type: 'essay',
        points: 5,
        answerLines: 3,
        modelAnswer: 'جذور المعادلة بالقانون العام، ثم ناتج التكامل $= ٨ - ٢ + ٢ = ٨$.',
        blocks: [
          {
            id: pid('blk'),
            type: 'text',
            text: 'أوجد مجموعة حل المعادلة التربيعية $x^2 - 5x + 6 = 0$ ثم احسب قيمة التكامل المحدد:',
          },
          {
            id: pid('blk'),
            type: 'math',
            display: 'block',
            latex: '\\int_0^2 (3x^2 - 2x + 1)\\,dx',
          },
        ],
      },
      {
        id: pid('q'),
        type: 'essay',
        points: 5,
        answerLines: 2,
        modelAnswer: 'رأس القطع $(٢، -١)$ ونقاط التقاطع $(١، ٠)$ و $(٣، ٠)$ و $(٠، ٣)$.',
        blocks: [
          {
            id: pid('blk'),
            type: 'text',
            text: 'تأمل التمثيل البياني للدالة $f(x) = x^2 - 4x + 3$ وأوجد رأس القطع ونقاط التقاطع:',
          },
          {
            id: pid('blk'),
            type: 'graph',
            expression: 'س^2 - 4س + 3',
            xMin: -2,
            xMax: 6,
            yMin: -3,
            yMax: 6,
            showGrid: true,
            showIntercepts: true,
            showEndArrows: true,
            caption: 'الشكل (١): منحنى الدالة د(س) = س² - ٤س + ٣',
          },
        ],
      },
      {
        id: pid('q'),
        type: 'mcq',
        points: 2,
        mcqLabelStyle: 'alpha',
        mcqLayout: 'grid',
        mcqColumns: 4,
        blocks: [
          {
            id: pid('blk'),
            type: 'text',
            text: 'إذا كان $\\sin(\\theta) = \\frac{3}{5}$ حيث $\\theta$ زاوية حادة، فما قيمة $\\cos(\\theta)$؟',
          },
        ],
        mcqOptions: [
          { id: pid('opt'), text: '', latex: '\\frac{4}{5}', isCorrect: true },
          { id: pid('opt'), text: '', latex: '\\frac{3}{4}' },
          { id: pid('opt'), text: '', latex: '\\frac{5}{4}' },
          { id: pid('opt'), text: '', latex: '\\frac{2}{5}' },
        ],
      },
    ],
  };
}
