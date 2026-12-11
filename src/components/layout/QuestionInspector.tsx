import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  Copy,
  FunctionSquare,
  ImagePlus,
  LineChart,
  Plus,
  RotateCcw,
  Trash2,
  Triangle,
  Type,
  X,
} from 'lucide-react';
import { createStarterScene } from '../../engines/geometry/scene';
import { formatNumber } from '../../engines/math/rtlMapper';
import {
  createId,
  isGradedQuestion,
  useExamStore,
} from '../../store/useExamStore';
import {
  resolveFontSizePt,
  type ContentBlock,
  type ExamQuestion,
  type McqColumnCount,
  type QuestionType,
} from '../../types/exam';

const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  essay: 'سؤال مقالي',
  mcq: 'اختيار من متعدد',
  'mcq-group': 'مجموعة اختيار من متعدد',
  'true-false': 'صح وخطأ',
  matching: 'سؤال مزاوجة',
  'fill-blank': 'أكمل الفراغ',
  'custom-table': 'جدول مخصص',
  'exam-header': 'ترويسة الامتحان',
  'grading-table': 'جدول رصد الدرجات',
  'section-header': 'عنوان قسم',
  instructions: 'مربع تعليمات',
  'page-break': 'فاصل صفحة A4',
};

const BLOCK_TYPE_LABEL: Record<ContentBlock['type'], string> = {
  text: 'نص',
  math: 'معادلة',
  graph: 'دالة',
  geometry: 'هندسة',
};

const MCQ_COUNT_CHOICES = [2, 3, 4, 5, 6] as const;
const MCQ_COLUMN_CHOICES: McqColumnCount[] = [1, 2, 3, 4];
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

function describeBlock(block: ContentBlock): string {
  if (block.type === 'text') {
    const clean = block.text.replace(/\s+/g, ' ').trim();
    return clean ? clean.slice(0, 34) + (clean.length > 34 ? '…' : '') : 'فقرة فارغة';
  }
  if (block.type === 'math') {
    return block.latex ? block.latex.slice(0, 28) : 'معادلة فارغة';
  }
  if (block.type === 'graph') {
    return block.expression || 'تمثيل بياني';
  }
  return block.caption || 'رسم هندسي حر';
}

interface QuestionInspectorProps {
  question: ExamQuestion;
}

export const QuestionInspector: React.FC<QuestionInspectorProps> = ({
  question,
}) => {
  const doc = useExamStore((s) => s.document);
  const selectedBlock = useExamStore((s) => s.selectedBlock);
  const selectBlock = useExamStore((s) => s.selectBlock);
  const selectQuestionHeading = useExamStore((s) => s.selectQuestionHeading);
  const moveQuestion = useExamStore((s) => s.moveQuestion);
  const duplicateQuestion = useExamStore((s) => s.duplicateQuestion);
  const deleteQuestion = useExamStore((s) => s.deleteQuestion);
  const saveQuestionToBank = useExamStore((s) => s.saveQuestionToBank);
  const updateQuestionPoints = useExamStore((s) => s.updateQuestionPoints);
  const updateQuestionAnswerLines = useExamStore(
    (s) => s.updateQuestionAnswerLines,
  );
  const updateQuestionFields = useExamStore((s) => s.updateQuestionFields);
  const updateQuestionSize = useExamStore((s) => s.updateQuestionSize);
  const addBlock = useExamStore((s) => s.addBlock);
  const reorderBlock = useExamStore((s) => s.reorderBlock);
  const deleteBlock = useExamStore((s) => s.deleteBlock);
  const setMcqOptionCount = useExamStore((s) => s.setMcqOptionCount);
  const updateMcqConfig = useExamStore((s) => s.updateMcqConfig);
  const addTrueFalseItem = useExamStore((s) => s.addTrueFalseItem);
  const deleteTrueFalseItem = useExamStore((s) => s.deleteTrueFalseItem);
  const addExamHeaderColumn = useExamStore((s) => s.addExamHeaderColumn);
  const openGeometryEditor = useExamStore((s) => s.openGeometryEditor);
  const openEquationEditor = useExamStore((s) => s.openEquationEditor);

  const { notationMode, numeralSystem } = doc.settings;
  const mcqAlphabet = doc.settings.mcqAlphabet ?? notationMode;
  const questions = doc.questions;
  const qIdx = questions.findIndex((q) => q.id === question.id);
  const gradedList = questions.filter((q) => isGradedQuestion(q.type));
  const gradedNum = gradedList.findIndex((q) => q.id === question.id) + 1;
  const isGraded = isGradedQuestion(question.type);
  const defaultOrdinal =
    ARABIC_ORDINALS[gradedNum - 1] ??
    `رقم ${formatNumber(gradedNum, numeralSystem)}`;
  const defaultHeading = `السؤال ${defaultOrdinal}:`;
  const pageFontPt = resolveFontSizePt(doc.settings);
  const hasCustomSize =
    (question.widthPercent !== undefined && question.widthPercent < 100) ||
    (question.minHeightPx !== undefined && question.minHeightPx > 0);

  const quickAddBlock = (type: ContentBlock['type']) => {
    if (type === 'text') {
      addBlock(question.id, {
        id: createId('blk'),
        type: 'text',
        text: 'نص إضافي...',
      });
    } else if (type === 'math') {
      openEquationEditor({
        kind: 'new-math-block',
        questionId: question.id,
      });
    } else if (type === 'graph') {
      addBlock(question.id, {
        id: createId('blk'),
        type: 'graph',
        expression: 'س^2 - 4',
        xMin: -4,
        xMax: 4,
        yMin: -5,
        yMax: 6,
        showGrid: true,
        showIntercepts: true,
        caption: 'الشكل البياني للدالة',
      });
    } else {
      const blkId = createId('blk');
      addBlock(question.id, {
        id: blkId,
        type: 'geometry',
        scene: createStarterScene('right-triangle', notationMode),
        widthPx: 260,
      });
      if (
        question.layout !== 'two-column' &&
        question.blocks.some((b) => b.type === 'text' || b.type === 'math')
      ) {
        updateQuestionFields(question.id, {
          layout: 'two-column',
          figureSide: question.figureSide ?? 'left',
        });
      }
      openGeometryEditor({ questionId: question.id, blockId: blkId });
    }
  };

  const handleHeaderLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateQuestionFields(question.id, {
          logoDataUrl: reader.result,
          logoHeightPx: 46,
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const supportsContentBlocks =
    question.type === 'essay' || question.type === 'mcq';
  const figureSide = question.figureSide ?? 'left';

  return (
    <div className="space-y-3 border border-slate-200 bg-slate-50/70 p-3">
      {/* Header + Quick Question Actions */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
        <div className="min-w-0">
          <div className="text-[11px] font-bold text-blue-800">
            {isGraded
              ? `تحرير السؤال ${formatNumber(gradedNum, numeralSystem)}`
              : 'تحرير العنصر'}
          </div>
          <div className="truncate text-xs font-bold text-slate-900">
            {QUESTION_TYPE_LABELS[question.type]}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            title="تحريك لأعلى"
            disabled={qIdx <= 0}
            onClick={() => moveQuestion(question.id, 'up')}
            className="border border-slate-300 bg-white p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-35"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="تحريك لأسفل"
            disabled={qIdx === -1 || qIdx >= questions.length - 1}
            onClick={() => moveQuestion(question.id, 'down')}
            className="border border-slate-300 bg-white p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-35"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
          {question.type !== 'page-break' && (
            <>
              <button
                type="button"
                title="تكرار"
                onClick={() => duplicateQuestion(question.id)}
                className="border border-slate-300 bg-white p-1 text-slate-600 hover:bg-slate-100"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
              {isGraded && (
                <button
                  type="button"
                  title="حفظ في بنك أسئلتي"
                  onClick={() => saveQuestionToBank(question.id)}
                  className="border border-slate-300 bg-white p-1 text-teal-700 hover:bg-teal-50"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                </button>
              )}
            </>
          )}
          <button
            type="button"
            title="حذف"
            onClick={() => deleteQuestion(question.id)}
            className="border border-slate-300 bg-white p-1 text-rose-600 hover:bg-rose-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* General Settings (Points, Font Size, Card Size Reset) */}
      {question.type !== 'page-break' && (
        <div className="space-y-2">
          {isGraded && (
            <>
              <div className="flex items-center justify-between gap-2 border border-slate-200 bg-white px-2 py-1.5 text-xs">
                <span className="min-w-0 truncate font-bold text-slate-800">
                  {question.titleText ?? defaultHeading}
                </span>
                <button
                  type="button"
                  onClick={() => selectQuestionHeading(question.id)}
                  className="shrink-0 border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700 hover:bg-blue-100"
                >
                  تعديل العنوان
                </button>
              </div>

              <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-600">
                الدرجة:
              </span>
              <div className="flex items-center border border-slate-300 bg-white text-xs">
                <button
                  type="button"
                  onClick={() =>
                    updateQuestionPoints(
                      question.id,
                      Math.max(0, (question.points || 0) - 1),
                    )
                  }
                  className="px-2 py-0.5 font-bold text-slate-700 hover:bg-slate-100"
                >
                  −
                </button>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={question.points}
                  onChange={(e) =>
                    updateQuestionPoints(question.id, Number(e.target.value))
                  }
                  className="w-12 border-x border-slate-200 py-0.5 text-center font-bold text-slate-900 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    updateQuestionPoints(question.id, (question.points || 0) + 1)
                  }
                  className="px-2 py-0.5 font-bold text-slate-700 hover:bg-slate-100"
                >
                  +
                </button>
              </div>
            </div>
            </>
          )}

          <div>
            <span className="mb-1 block text-[11px] font-semibold text-slate-600">
              حجم خط السؤال:
            </span>
            <div className="flex items-center gap-1 border border-slate-300 bg-white p-1 text-xs">
              <button
                type="button"
                title="تصغير خط السؤال"
                onClick={() =>
                  updateQuestionFields(question.id, {
                    fontSizePt: Math.max(
                      8,
                      (question.fontSizePt ?? pageFontPt) - 1,
                    ),
                  })
                }
                className="border border-slate-200 bg-slate-50 px-2 py-0.5 font-bold text-slate-700 hover:bg-slate-100"
              >
                أ−
              </button>
              <select
                value={question.fontSizePt ?? ''}
                onChange={(e) =>
                  updateQuestionFields(question.id, {
                    fontSizePt: e.target.value
                      ? Number(e.target.value)
                      : undefined,
                  })
                }
                className="min-w-0 flex-1 border border-slate-300 bg-white px-1.5 py-0.5 text-[11px] font-bold text-slate-900"
              >
                <option value="">تلقائي (خط الصفحة: {pageFontPt}pt)</option>
                {[8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24].map(
                  (pt) => (
                    <option key={pt} value={pt}>
                      {pt}pt
                    </option>
                  ),
                )}
              </select>
              <button
                type="button"
                title="تكبير خط السؤال"
                onClick={() =>
                  updateQuestionFields(question.id, {
                    fontSizePt: Math.min(
                      24,
                      (question.fontSizePt ?? pageFontPt) + 1,
                    ),
                  })
                }
                className="border border-slate-200 bg-slate-50 px-2 py-0.5 font-bold text-slate-700 hover:bg-slate-100"
              >
                أ+
              </button>
              {question.fontSizePt !== undefined && (
                <button
                  type="button"
                  title="إرجاع لحجم خط الصفحة"
                  onClick={() =>
                    updateQuestionFields(question.id, { fontSizePt: undefined })
                  }
                  className="border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-rose-600 hover:bg-rose-100"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>

          {hasCustomSize && (
            <button
              type="button"
              onClick={() =>
                updateQuestionSize(question.id, {
                  widthPercent: undefined,
                  minHeightPx: undefined,
                })
              }
              className="flex w-full items-center justify-center gap-1.5 border border-blue-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-50"
            >
              <RotateCcw className="h-3 w-3" />
              <span>إعادة أبعاد البطاقة للوضع الافتراضي</span>
            </button>
          )}
        </div>
      )}

      {/* Essay & MCQ Content, Layout, and Blocks List */}
      {supportsContentBlocks && (
        <div className="space-y-2.5 border-t border-slate-200 pt-2.5">
          {/* Layout & Figure Position */}
          <div>
            <span className="mb-1 block text-[11px] font-semibold text-slate-600">
              تخطيط السؤال وموضع الشكل:
            </span>
            <div className="grid grid-cols-3 border border-slate-300 bg-white text-[11px] font-semibold">
              <button
                type="button"
                onClick={() =>
                  updateQuestionFields(question.id, { layout: 'stack' })
                }
                className={`py-1 transition ${
                  question.layout !== 'two-column'
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                عمود واحد
              </button>
              <button
                type="button"
                onClick={() =>
                  updateQuestionFields(question.id, {
                    layout: 'two-column',
                    figureSide: 'left',
                  })
                }
                className={`border-x border-slate-200 py-1 transition ${
                  question.layout === 'two-column' && figureSide === 'left'
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                الشكل يسار
              </button>
              <button
                type="button"
                onClick={() =>
                  updateQuestionFields(question.id, {
                    layout: 'two-column',
                    figureSide: 'right',
                  })
                }
                className={`py-1 transition ${
                  question.layout === 'two-column' && figureSide === 'right'
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                الشكل يمين
              </button>
            </div>
          </div>

          {/* Essay Answer Lines */}
          {question.type === 'essay' && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-600">
                أسطر الإجابة:
              </span>
              <div className="flex items-center border border-slate-300 bg-white text-xs">
                <button
                  type="button"
                  onClick={() =>
                    updateQuestionAnswerLines(
                      question.id,
                      Math.max(0, (question.answerLines ?? 2) - 1),
                    )
                  }
                  className="px-2 py-0.5 font-bold text-slate-700 hover:bg-slate-100"
                >
                  −
                </button>
                <span className="min-w-[28px] border-x border-slate-200 px-2 py-0.5 text-center font-bold text-slate-900">
                  {formatNumber(question.answerLines ?? 2, numeralSystem)}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    updateQuestionAnswerLines(
                      question.id,
                      (question.answerLines ?? 2) + 1,
                    )
                  }
                  className="px-2 py-0.5 font-bold text-slate-700 hover:bg-slate-100"
                >
                  +
                </button>
              </div>
            </div>
          )}

          {/* Add Content Blocks into This Question */}
          <div>
            <span className="mb-1 block text-[11px] font-semibold text-slate-600">
              إضافة عنصر داخل السؤال:
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => quickAddBlock('text')}
                className="flex items-center justify-center gap-1 border border-slate-300 bg-white px-2 py-1.5 text-[11px] font-semibold text-slate-800 hover:border-blue-600 hover:bg-blue-50"
              >
                <Type className="h-3.5 w-3.5 text-slate-600" />
                <span>+ نص</span>
              </button>
              <button
                type="button"
                onClick={() => quickAddBlock('math')}
                className="flex items-center justify-center gap-1 border border-slate-300 bg-white px-2 py-1.5 text-[11px] font-semibold text-slate-800 hover:border-blue-600 hover:bg-blue-50"
              >
                <FunctionSquare className="h-3.5 w-3.5 text-blue-700" />
                <span>+ معادلة</span>
              </button>
              <button
                type="button"
                onClick={() => quickAddBlock('graph')}
                className="flex items-center justify-center gap-1 border border-slate-300 bg-white px-2 py-1.5 text-[11px] font-semibold text-slate-800 hover:border-teal-700 hover:bg-teal-50"
              >
                <LineChart className="h-3.5 w-3.5 text-teal-700" />
                <span>+ راسم دالة</span>
              </button>
              <button
                type="button"
                onClick={() => quickAddBlock('geometry')}
                className="flex items-center justify-center gap-1 border border-slate-300 bg-white px-2 py-1.5 text-[11px] font-semibold text-slate-800 hover:border-teal-700 hover:bg-teal-50"
              >
                <Triangle className="h-3.5 w-3.5 text-teal-700" />
                <span>+ شكل هندسي</span>
              </button>
            </div>
          </div>

          {/* Blocks List & Reorder */}
          {question.blocks.length > 0 && (
            <div>
              <span className="mb-1 block text-[11px] font-semibold text-slate-600">
                عناصر السؤال ({formatNumber(question.blocks.length, numeralSystem)}):
              </span>
              <div className="space-y-1">
                {question.blocks.map((blk, bIdx) => {
                  const isActiveBlk =
                    selectedBlock?.questionId === question.id &&
                    selectedBlock?.blockId === blk.id;
                  return (
                    <div
                      key={blk.id}
                      onClick={() =>
                        selectBlock(
                          { questionId: question.id, blockId: blk.id },
                          true,
                        )
                      }
                      className={`flex cursor-pointer items-center justify-between gap-1.5 border px-2 py-1 text-[11px] transition ${
                        isActiveBlk
                          ? 'border-blue-600 bg-blue-50 text-blue-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-1.5">
                        <span
                          className={`shrink-0 px-1.5 py-0.5 text-[10px] font-bold ${
                            blk.type === 'geometry' || blk.type === 'graph'
                              ? 'bg-teal-100 text-teal-800'
                              : blk.type === 'math'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {BLOCK_TYPE_LABEL[blk.type]}
                        </span>
                        <span className="truncate font-medium">
                          {describeBlock(blk)}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        {question.blocks.length > 1 && (
                          <>
                            <button
                              type="button"
                              title="تحريك لأعلى"
                              disabled={bIdx === 0}
                              onClick={(e) => {
                                e.stopPropagation();
                                const prev = question.blocks[bIdx - 1];
                                if (prev) {
                                  reorderBlock(question.id, blk.id, prev.id);
                                }
                              }}
                              className="p-0.5 text-slate-500 hover:text-slate-900 disabled:opacity-30"
                            >
                              <ArrowUp className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              title="تحريك لأسفل"
                              disabled={bIdx === question.blocks.length - 1}
                              onClick={(e) => {
                                e.stopPropagation();
                                const next = question.blocks[bIdx + 1];
                                if (next) {
                                  reorderBlock(question.id, blk.id, next.id);
                                }
                              }}
                              className="p-0.5 text-slate-500 hover:text-slate-900 disabled:opacity-30"
                            >
                              <ArrowDown className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              title="حذف العنصر"
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteBlock(question.id, blk.id);
                              }}
                              className="p-0.5 text-rose-500 hover:text-rose-700"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* MCQ Specific Controls */}
      {question.type === 'mcq' && question.mcqOptions && (
        <div className="space-y-2 border-t border-slate-200 pt-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-600">
              عدد الخيارات:
            </span>
            <div className="flex border border-slate-300 bg-white text-xs">
              {MCQ_COUNT_CHOICES.map((count) => {
                const active = question.mcqOptions!.length === count;
                return (
                  <button
                    key={count}
                    type="button"
                    onClick={() => setMcqOptionCount(question.id, count)}
                    className={`px-2 py-0.5 font-bold transition ${
                      active
                        ? 'bg-blue-700 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {formatNumber(count, numeralSystem)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-600">
              الترقيم:
            </span>
            <div className="flex border border-slate-300 bg-white text-[11px]">
              <button
                type="button"
                onClick={() =>
                  updateMcqConfig(question.id, { mcqLabelStyle: 'alpha' })
                }
                className={`px-2 py-0.5 font-semibold transition ${
                  (question.mcqLabelStyle ?? 'alpha') === 'alpha'
                    ? 'bg-blue-700 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {mcqAlphabet === 'arabic' ? 'أ، ب، ج' : 'A, B, C'}
              </button>
              <button
                type="button"
                onClick={() =>
                  updateMcqConfig(question.id, { mcqLabelStyle: 'numeric' })
                }
                className={`px-2 py-0.5 font-semibold transition ${
                  question.mcqLabelStyle === 'numeric'
                    ? 'bg-blue-700 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {numeralSystem === 'eastern' ? '١، ٢، ٣' : '1, 2, 3'}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-600">
              التوزيع:
            </span>
            <div className="flex border border-slate-300 bg-white text-[11px]">
              <button
                type="button"
                onClick={() =>
                  updateMcqConfig(question.id, { mcqLayout: 'grid' })
                }
                className={`px-2 py-0.5 font-semibold transition ${
                  (question.mcqLayout ?? 'grid') === 'grid'
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                شبكة
              </button>
              <button
                type="button"
                onClick={() =>
                  updateMcqConfig(question.id, { mcqLayout: 'flow' })
                }
                className={`px-2 py-0.5 font-semibold transition ${
                  question.mcqLayout === 'flow'
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                أفقي مرن
              </button>
            </div>
          </div>

          {(question.mcqLayout ?? 'grid') === 'grid' && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-600">
                الأعمدة:
              </span>
              <div className="flex border border-slate-300 bg-white text-xs">
                {MCQ_COLUMN_CHOICES.map((cols) => {
                  const active = (question.mcqColumns ?? 2) === cols;
                  return (
                    <button
                      key={cols}
                      type="button"
                      onClick={() =>
                        updateMcqConfig(question.id, { mcqColumns: cols })
                      }
                      className={`px-2 py-0.5 font-bold transition ${
                        active
                          ? 'bg-teal-700 text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {formatNumber(cols, numeralSystem)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* True/False Specific Controls */}
      {question.type === 'true-false' && question.trueFalseItems && (
        <div className="space-y-2 border-t border-slate-200 pt-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-600">
              عدد العبارات:
            </span>
            <div className="flex items-center border border-slate-300 bg-white text-xs">
              <button
                type="button"
                disabled={question.trueFalseItems.length <= 1}
                onClick={() => {
                  const last =
                    question.trueFalseItems![
                      question.trueFalseItems!.length - 1
                    ];
                  if (last) deleteTrueFalseItem(question.id, last.id);
                }}
                className="px-2 py-0.5 font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-35"
              >
                −
              </button>
              <span className="min-w-[28px] border-x border-slate-200 px-2 py-0.5 text-center font-bold text-slate-900">
                {formatNumber(question.trueFalseItems.length, numeralSystem)}
              </span>
              <button
                type="button"
                onClick={() => addTrueFalseItem(question.id)}
                className="px-2 py-0.5 font-bold text-slate-700 hover:bg-slate-100"
              >
                +
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-600">
              أعمدة الإجابة:
            </span>
            <div className="flex border border-slate-300 bg-white text-[11px]">
              <button
                type="button"
                onClick={() =>
                  updateQuestionFields(question.id, {
                    trueFalseStyle: 'two-col',
                  })
                }
                className={`px-2 py-0.5 font-semibold transition ${
                  (question.trueFalseStyle ?? 'two-col') === 'two-col'
                    ? 'bg-blue-700 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                ٢ (صح | خطأ)
              </button>
              <button
                type="button"
                onClick={() =>
                  updateQuestionFields(question.id, {
                    trueFalseStyle: 'single-col',
                  })
                }
                className={`px-2 py-0.5 font-semibold transition ${
                  question.trueFalseStyle === 'single-col'
                    ? 'bg-blue-700 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                ١ (عمود واحد)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Group Title + Matching/Fill-Blank Columns */}
      {(question.type === 'mcq-group' ||
        question.type === 'matching' ||
        question.type === 'fill-blank') && (
        <div className="space-y-2 border-t border-slate-200 pt-2.5">
          <div>
            <span className="mb-1 block text-[11px] font-semibold text-slate-600">
              عنوان المجموعة / السؤال:
            </span>
            <input
              type="text"
              value={question.groupTitle ?? ''}
              onChange={(e) =>
                updateQuestionFields(question.id, { groupTitle: e.target.value })
              }
              placeholder="رأس السؤال..."
              className="w-full border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          {question.type === 'matching' && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-600">
                أعمدة المزاوجة:
              </span>
              <div className="flex border border-slate-300 bg-white text-[11px]">
                <button
                  type="button"
                  onClick={() =>
                    updateQuestionFields(question.id, { matchingColumns: 3 })
                  }
                  className={`px-2 py-0.5 font-semibold ${
                    (question.matchingColumns ?? 3) === 3
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  ٣ أعمدة
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateQuestionFields(question.id, { matchingColumns: 2 })
                  }
                  className={`px-2 py-0.5 font-semibold ${
                    question.matchingColumns === 2
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  عمودان
                </button>
              </div>
            </div>
          )}

          {question.type === 'fill-blank' && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-600">
                توزيع الفقرات:
              </span>
              <div className="flex border border-slate-300 bg-white text-[11px]">
                <button
                  type="button"
                  onClick={() =>
                    updateQuestionFields(question.id, { fillBlankColumns: 1 })
                  }
                  className={`px-2 py-0.5 font-semibold ${
                    (question.fillBlankColumns ?? 1) === 1
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  عمود واحد
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateQuestionFields(question.id, { fillBlankColumns: 2 })
                  }
                  className={`px-2 py-0.5 font-semibold ${
                    question.fillBlankColumns === 2
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  عمودان
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Exam Header Settings */}
      {question.type === 'exam-header' && (
        <div className="space-y-2 border-t border-slate-200 pt-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {(question.headerColumns?.length ?? 0) < 4 && (
              <button
                type="button"
                onClick={() => addExamHeaderColumn(question.id)}
                className="inline-flex items-center gap-1 border border-blue-300 bg-white px-2 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-50"
              >
                <Plus className="h-3 w-3" />
                <span>إضافة عمود</span>
              </button>
            )}
            <label className="inline-flex cursor-pointer items-center gap-1 border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-blue-600 hover:text-blue-700">
              <ImagePlus className="h-3 w-3" />
              <span>{question.logoDataUrl ? 'تغيير الشعار' : 'إدراج شعار'}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleHeaderLogoUpload}
                className="hidden"
              />
            </label>
            {question.logoDataUrl && (
              <button
                type="button"
                onClick={() =>
                  updateQuestionFields(question.id, { logoDataUrl: undefined })
                }
                className="inline-flex items-center gap-0.5 border border-rose-200 bg-white px-2 py-1 text-[11px] text-rose-600 hover:bg-rose-50"
              >
                <X className="h-3 w-3" />
                <span>إزالة الشعار</span>
              </button>
            )}
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-[11px] text-slate-700">
            <input
              type="checkbox"
              checked={question.showBorders !== false}
              onChange={(e) =>
                updateQuestionFields(question.id, {
                  showBorders: e.target.checked,
                })
              }
              className="accent-blue-700"
            />
            <span>حدود وإطار الترويسة</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-[11px] text-slate-700">
            <input
              type="checkbox"
              checked={question.showStudentStrip !== false}
              onChange={(e) =>
                updateQuestionFields(question.id, {
                  showStudentStrip: e.target.checked,
                })
              }
              className="accent-teal-700"
            />
            <span>إظهار شريط اسم الطالب والشعبة</span>
          </label>
        </div>
      )}

      {/* Section Header Settings */}
      {question.type === 'section-header' && (
        <div className="space-y-2 border-t border-slate-200 pt-2.5">
          <div>
            <span className="mb-1 block text-[11px] font-semibold text-slate-600">
              عنوان القسم:
            </span>
            <input
              type="text"
              value={question.sectionTitle ?? ''}
              onChange={(e) =>
                updateQuestionFields(question.id, {
                  sectionTitle: e.target.value,
                })
              }
              placeholder="عنوان القسم..."
              className="w-full border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <span className="mb-1 block text-[11px] font-semibold text-slate-600">
              الوصف الفرعي:
            </span>
            <input
              type="text"
              value={question.sectionSubtitle ?? ''}
              onChange={(e) =>
                updateQuestionFields(question.id, {
                  sectionSubtitle: e.target.value,
                })
              }
              placeholder="وصف فرعي (اختياري)..."
              className="w-full border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* Instructions Box Settings */}
      {question.type === 'instructions' && (
        <div className="border-t border-slate-200 pt-2.5">
          <span className="mb-1 block text-[11px] font-semibold text-slate-600">
            نص التعليمات:
          </span>
          <textarea
            rows={3}
            value={question.instructionsText ?? ''}
            onChange={(e) =>
              updateQuestionFields(question.id, {
                instructionsText: e.target.value,
              })
            }
            placeholder="اكتب تعليمات الامتحان هنا..."
            className="w-full border border-slate-300 bg-white p-2 text-xs leading-relaxed text-slate-900 focus:border-blue-600 focus:outline-none"
          />
        </div>
      )}
    </div>
  );
};
