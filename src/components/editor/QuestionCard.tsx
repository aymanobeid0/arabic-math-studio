import React, { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  Columns2,
  Copy,
  FunctionSquare,
  GripVertical,
  LineChart,
  Plus,
  RotateCcw,
  Scissors,
  Trash2,
  Triangle,
  Type,
  X,
} from 'lucide-react';
import { formatMcqLabel } from '../../engines/export/docxExporter';
import { generateGeometrySvg } from '../../engines/geometry/templates';
import { generateGraphSvg } from '../../engines/graph/plotSvg';
import { renderMathToHtml } from '../../engines/math/mathRenderer';
import { formatNumber } from '../../engines/math/rtlMapper';
import { createId, useExamStore } from '../../store/useExamStore';
import type {
  ContentBlock,
  ExamDensity,
  ExamFontSize,
  ExamQuestion,
  GeometryBlock,
  HeaderAlign,
  HeaderColumnCount,
  HeaderLineSize,
  McqColumnCount,
} from '../../types/exam';

const TEXT_FONT_OVERRIDE_CLASS: Record<ExamFontSize, string> = {
  xs: 'text-[11px]',
  sm: 'text-[13px]',
  md: 'text-[15px]',
  lg: 'text-[17px]',
};

const DENSITY_CARD_PAD: Record<ExamDensity, string> = {
  compact: 'p-2 print:p-1',
  normal: 'p-3 print:p-2',
  relaxed: 'p-4 print:p-2.5',
};

const DENSITY_HEADER_MB: Record<ExamDensity, string> = {
  compact: 'mb-1.5',
  normal: 'mb-2.5',
  relaxed: 'mb-3',
};

const DENSITY_BLOCK_SPACE: Record<ExamDensity, string> = {
  compact: 'space-y-1.5',
  normal: 'space-y-2.5',
  relaxed: 'space-y-3',
};

const DENSITY_ANSWER_SPACE: Record<ExamDensity, string> = {
  compact: 'mt-2 space-y-2.5',
  normal: 'mt-3 space-y-4',
  relaxed: 'mt-3.5 space-y-5',
};

const DENSITY_FIGURE_WIDTH: Record<ExamDensity, string> = {
  compact: 'max-w-[300px]',
  normal: 'max-w-[380px]',
  relaxed: 'max-w-[420px]',
};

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

const GRID_COLS_CLASS: Record<McqColumnCount, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
};

const HEADER_GRID_CLASS: Record<HeaderColumnCount, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
};

const LINE_SIZE_CLASS: Record<HeaderLineSize, string> = {
  sm: 'text-xs',
  md: 'text-sm',
  lg: 'text-base',
};

const ALIGN_TEXT_CLASS: Record<HeaderAlign, string> = {
  right: 'text-right',
  center: 'text-center',
  left: 'text-left',
};

const ALIGN_FLEX_CLASS: Record<HeaderAlign, string> = {
  right: 'justify-start',
  center: 'justify-center',
  left: 'justify-end',
};

const NEXT_SIZE: Record<HeaderLineSize, HeaderLineSize> = {
  sm: 'md',
  md: 'lg',
  lg: 'sm',
};

const MCQ_COUNT_CHOICES = [2, 3, 4, 5, 6] as const;
const MCQ_COLUMN_CHOICES: McqColumnCount[] = [1, 2, 3, 4];

interface QuestionCardProps {
  question: ExamQuestion;
  index: number;
  totalQuestions: number;
  questionNumber?: number;
  onDragStart?: (e: React.DragEvent<HTMLElement>) => void;
  onDragOver?: (e: React.DragEvent<HTMLElement>) => void;
  onDrop?: (e: React.DragEvent<HTMLElement>) => void;
  onDragEnd?: () => void;
  isDropTarget?: boolean;
}

export const QuestionCard: React.FC<QuestionCardProps> = ({
  question,
  index,
  totalQuestions,
  questionNumber,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  isDropTarget = false,
}) => {
  const settings = useExamStore((s) => s.document.settings);
  const allQuestions = useExamStore((s) => s.document.questions);
  const selectedQuestionId = useExamStore((s) => s.selectedQuestionId);
  const selectedBlock = useExamStore((s) => s.selectedBlock);

  const selectQuestion = useExamStore((s) => s.selectQuestion);
  const selectBlock = useExamStore((s) => s.selectBlock);
  const addBlock = useExamStore((s) => s.addBlock);
  const updateBlock = useExamStore((s) => s.updateBlock);
  const moveQuestion = useExamStore((s) => s.moveQuestion);
  const duplicateQuestion = useExamStore((s) => s.duplicateQuestion);
  const deleteQuestion = useExamStore((s) => s.deleteQuestion);
  const updateQuestionPoints = useExamStore((s) => s.updateQuestionPoints);
  const updateQuestionAnswerLines = useExamStore(
    (s) => s.updateQuestionAnswerLines,
  );
  const updateQuestionFields = useExamStore((s) => s.updateQuestionFields);
  const updateQuestionSize = useExamStore((s) => s.updateQuestionSize);
  const addExamHeaderColumn = useExamStore((s) => s.addExamHeaderColumn);
  const deleteExamHeaderColumn = useExamStore((s) => s.deleteExamHeaderColumn);
  const updateExamHeaderColumnAlign = useExamStore(
    (s) => s.updateExamHeaderColumnAlign,
  );
  const addExamHeaderLine = useExamStore((s) => s.addExamHeaderLine);
  const updateExamHeaderLine = useExamStore((s) => s.updateExamHeaderLine);
  const deleteExamHeaderLine = useExamStore((s) => s.deleteExamHeaderLine);
  const updateMcqOption = useExamStore((s) => s.updateMcqOption);
  const deleteMcqOption = useExamStore((s) => s.deleteMcqOption);
  const updateMcqConfig = useExamStore((s) => s.updateMcqConfig);
  const setMcqOptionCount = useExamStore((s) => s.setMcqOptionCount);
  const addTrueFalseItem = useExamStore((s) => s.addTrueFalseItem);
  const updateTrueFalseItem = useExamStore((s) => s.updateTrueFalseItem);
  const deleteTrueFalseItem = useExamStore((s) => s.deleteTrueFalseItem);
  const saveQuestionToBank = useExamStore((s) => s.saveQuestionToBank);

  const { notationMode, numeralSystem, showPoints, showAnswerLines } = settings;
  const density = settings.density ?? 'compact';
  const isQuestionSelected = selectedQuestionId === question.id;

  const articleRef = useRef<HTMLElement>(null);
  const [resizePreview, setResizePreview] = useState<{
    widthPercent?: number;
    minHeightPx?: number;
  } | null>(null);
  const [figureResizePreview, setFigureResizePreview] = useState<{
    blockId: string;
    widthPx: number;
    heightPx: number;
  } | null>(null);

  const labelStyle = question.mcqLabelStyle ?? 'alpha';
  const layoutMode = question.mcqLayout ?? 'grid';
  const columns = question.mcqColumns ?? 2;

  const [editingOptionId, setEditingOptionId] = useState<string | null>(null);
  const textInputRef = useRef<HTMLInputElement>(null);
  const latexInputRef = useRef<HTMLInputElement>(null);

  const editingOptionIndex =
    question.type === 'mcq' && question.mcqOptions && editingOptionId
      ? question.mcqOptions.findIndex((o) => o.id === editingOptionId)
      : -1;
  const editingOption =
    editingOptionIndex >= 0 && question.mcqOptions
      ? question.mcqOptions[editingOptionIndex]
      : null;

  useEffect(() => {
    if (editingOptionId && editingOptionIndex === -1) {
      setEditingOptionId(null);
    }
  }, [editingOptionId, editingOptionIndex]);

  useEffect(() => {
    if (!editingOption) return;
    requestAnimationFrame(() => {
      if (editingOption.latex && !editingOption.text) {
        latexInputRef.current?.focus();
      } else {
        textInputRef.current?.focus();
      }
    });
  }, [editingOptionId]); // eslint-disable-line react-hooks/exhaustive-deps

  const startResize = (
    e: React.PointerEvent<HTMLDivElement>,
    mode: 'width' | 'height' | 'both',
  ) => {
    e.preventDefault();
    e.stopPropagation();

    const el = articleRef.current;
    if (!el) return;

    const startRect = el.getBoundingClientRect();
    const parentWidth =
      el.parentElement?.getBoundingClientRect().width ?? startRect.width;
    const startX = e.clientX;
    const startY = e.clientY;

    let latestWidth = question.widthPercent;
    let latestHeight = question.minHeightPx;

    const onPointerMove = (ev: PointerEvent) => {
      if (mode === 'width' || mode === 'both') {
        // In RTL layout, dragging the left edge further left expands width
        const dx = startX - ev.clientX;
        const nextPx = startRect.width + dx;
        const pct = Math.max(
          35,
          Math.min(100, Math.round((nextPx / Math.max(100, parentWidth)) * 100)),
        );
        latestWidth = pct === 100 ? undefined : pct;
      }

      if (mode === 'height' || mode === 'both') {
        const dy = ev.clientY - startY;
        const h = Math.max(40, Math.min(600, Math.round(startRect.height + dy)));
        latestHeight = h;
      }

      setResizePreview({
        widthPercent: latestWidth,
        minHeightPx: latestHeight,
      });
    };

    const onPointerUp = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      setResizePreview(null);
      updateQuestionSize(question.id, {
        widthPercent: latestWidth,
        minHeightPx: latestHeight,
      });
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  const startGeometryResize = (
    e: React.PointerEvent<HTMLDivElement>,
    block: GeometryBlock,
    mode: 'width' | 'height' | 'both',
  ) => {
    e.preventDefault();
    e.stopPropagation();

    const startW = block.widthPx ?? 380;
    const startH = block.heightPx ?? 250;
    const startX = e.clientX;
    const startY = e.clientY;

    let latestW = startW;
    let latestH = startH;

    const onPointerMove = (ev: PointerEvent) => {
      if (mode === 'width' || mode === 'both') {
        const dx = startX - ev.clientX;
        latestW = Math.max(160, Math.min(600, Math.round(startW + dx)));
      }
      if (mode === 'height' || mode === 'both') {
        const dy = ev.clientY - startY;
        latestH = Math.max(110, Math.min(460, Math.round(startH + dy)));
      }
      setFigureResizePreview({
        blockId: block.id,
        widthPx: latestW,
        heightPx: latestH,
      });
    };

    const onPointerUp = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      setFigureResizePreview(null);
      updateBlock(question.id, block.id, {
        widthPx: latestW,
        heightPx: latestH,
      });
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  const activeWidthPercent = resizePreview
    ? resizePreview.widthPercent
    : question.widthPercent;
  const activeMinHeightPx = resizePreview
    ? resizePreview.minHeightPx
    : question.minHeightPx;

  const hasCustomSize =
    (question.widthPercent !== undefined && question.widthPercent < 100) ||
    (question.minHeightPx !== undefined && question.minHeightPx > 0);

  const sizeStyle: React.CSSProperties = {
    width:
      activeWidthPercent !== undefined && activeWidthPercent < 100
        ? `${activeWidthPercent}%`
        : undefined,
    minHeight:
      activeMinHeightPx !== undefined && activeMinHeightPx > 0
        ? `${activeMinHeightPx}px`
        : undefined,
  };

  const resizeHandles = (
    <>
      {/* Left edge handle (horizontal resize) */}
      <div
        onPointerDown={(e) => startResize(e, 'width')}
        onClick={(e) => e.stopPropagation()}
        title="اسحب لتغيير العرض أفقياً"
        className="no-print absolute bottom-2 left-0 top-2 z-10 w-1.5 cursor-ew-resize opacity-0 transition hover:bg-blue-500/70 group-hover:opacity-100"
      />
      {/* Bottom edge handle (vertical resize) */}
      <div
        onPointerDown={(e) => startResize(e, 'height')}
        onClick={(e) => e.stopPropagation()}
        title="اسحب لتغيير الارتفاع عمودياً"
        className="no-print absolute bottom-0 left-2 right-2 z-10 h-1.5 cursor-ns-resize opacity-0 transition hover:bg-blue-500/70 group-hover:opacity-100"
      />
      {/* Bottom-left corner handle (both width & height) */}
      <div
        onPointerDown={(e) => startResize(e, 'both')}
        onClick={(e) => e.stopPropagation()}
        title="اسحب لتغيير العرض والارتفاع معاً"
        className="no-print absolute bottom-0 left-0 z-20 h-3 w-3 cursor-nesw-resize bg-blue-600/80 opacity-0 transition group-hover:opacity-100"
      />
      {resizePreview && (
        <div className="no-print pointer-events-none absolute -top-5 left-0 z-20 bg-slate-900 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
          {activeWidthPercent ?? 100}% ×{' '}
          {activeMinHeightPx ? `${activeMinHeightPx}px` : 'auto'}
        </div>
      )}
    </>
  );

  const resetSizeBtn = hasCustomSize ? (
    <button
      type="button"
      title="إعادة الحجم الافتراضي"
      onClick={(e) => {
        e.stopPropagation();
        updateQuestionSize(question.id, {
          widthPercent: undefined,
          minHeightPx: undefined,
        });
      }}
      className="border border-slate-200 bg-white p-1 text-blue-700 hover:bg-blue-50"
    >
      <RotateCcw className="h-3.5 w-3.5" />
    </button>
  ) : null;

  const dragProps = {
    onDragOver: (e: React.DragEvent<HTMLElement>) => {
      onDragOver?.(e);
    },
    onDrop: (e: React.DragEvent<HTMLElement>) => {
      onDrop?.(e);
    },
  };

  const dragHandle = (
    <div
      draggable
      onDragStart={(e) => {
        e.stopPropagation();
        onDragStart?.(e);
      }}
      onDragEnd={() => {
        onDragEnd?.();
      }}
      title="اسحب لإعادة الترتيب"
      className="no-print inline-flex cursor-grab select-none items-center justify-center p-1 text-slate-400 hover:text-slate-700 active:cursor-grabbing"
    >
      <GripVertical className="h-4 w-4" />
    </div>
  );

  // 1. Page Break Block
  if (question.type === 'page-break') {
    return (
      <article
        onClick={() => selectQuestion(question.id)}
        {...dragProps}
        className={`relative ${
          isDropTarget ? 'border-t-2 border-t-blue-600 pt-1' : ''
        }`}
      >
        <div className="no-print group flex items-center justify-between gap-3 border border-dashed border-blue-300 bg-blue-50/40 px-3 py-1.5 text-xs text-blue-800">
          <div className="flex items-center gap-1.5">
            {dragHandle}
            <Scissors className="h-3.5 w-3.5 text-blue-700" />
            <span className="font-semibold">
              فاصل صفحة A4 — تبدأ الصفحة التالية هنا عند الطباعة والتصدير
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              title="تحريك لأعلى"
              disabled={index === 0}
              onClick={(e) => {
                e.stopPropagation();
                moveQuestion(question.id, 'up');
              }}
              className="border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="تحريك لأسفل"
              disabled={index === totalQuestions - 1}
              onClick={(e) => {
                e.stopPropagation();
                moveQuestion(question.id, 'down');
              }}
              className="border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="حذف الفاصل"
              onClick={(e) => {
                e.stopPropagation();
                deleteQuestion(question.id);
              }}
              className="border border-slate-200 bg-white p-1 text-rose-600 hover:bg-rose-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <div className="page-break-print hidden print:block" />
      </article>
    );
  }

  // 2. Customizable Exam Header Block
  if (question.type === 'exam-header') {
    const headerCols = question.headerColumns ?? [];
    const colCount = Math.min(4, Math.max(1, headerCols.length)) as HeaderColumnCount;
    const showBorders = question.showBorders !== false;
    const showStudentStrip = question.showStudentStrip !== false;
    const totalPoints = allQuestions.reduce((sum, q) => sum + (q.points || 0), 0);
    const hasAnyTotalScore = headerCols.some((c) =>
      c.lines.some((l) => l.isTotalScore),
    );

    const widthBoxClass =
      colCount === 1
        ? 'w-60 max-w-full'
        : colCount === 2
          ? 'w-[74%] max-w-full'
          : 'flex-1';

    return (
      <article
        ref={articleRef}
        style={sizeStyle}
        onClick={() => selectQuestion(question.id)}
        {...dragProps}
        className={`question-card group relative border-b-2 border-slate-900 pb-4 pt-1 transition ${
          isDropTarget ? 'border-t-2 border-t-blue-600' : ''
        } ${
          isQuestionSelected ? 'ring-1 ring-blue-400 print:ring-0' : ''
        }`}
      >
        {resizeHandles}

        {/* Header Block Controls (screen only) */}
        <div className="no-print mb-2 flex flex-wrap items-center justify-between gap-2 border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-700">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 font-bold text-slate-700">
              {dragHandle}
              <span>ترويسة الامتحان</span>
            </div>
            <label className="flex cursor-pointer items-center gap-1 font-medium">
              <input
                type="checkbox"
                checked={showBorders}
                onChange={(e) =>
                  updateQuestionFields(question.id, {
                    showBorders: e.target.checked,
                  })
                }
                className="accent-blue-700"
              />
              <span>حدود وإطار</span>
            </label>
            <label className="flex cursor-pointer items-center gap-1 font-medium">
              <input
                type="checkbox"
                checked={showStudentStrip}
                onChange={(e) =>
                  updateQuestionFields(question.id, {
                    showStudentStrip: e.target.checked,
                  })
                }
                className="accent-teal-700"
              />
              <span>شريط اسم الطالب</span>
            </label>
          </div>

          <div className="flex items-center gap-1">
            {resetSizeBtn}
            <button
              type="button"
              title="تحريك لأعلى"
              disabled={index === 0}
              onClick={(e) => {
                e.stopPropagation();
                moveQuestion(question.id, 'up');
              }}
              className="border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="تحريك لأسفل"
              disabled={index === totalQuestions - 1}
              onClick={(e) => {
                e.stopPropagation();
                moveQuestion(question.id, 'down');
              }}
              className="border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="حذف الترويسة"
              onClick={(e) => {
                e.stopPropagation();
                deleteQuestion(question.id);
              }}
              className="border border-slate-200 bg-white p-1 text-rose-600 hover:bg-rose-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Columns Box + Adjacent "إدراج عمود" Button */}
        <div className="flex items-stretch gap-2">
          <div
            className={`${widthBoxClass} grid ${HEADER_GRID_CLASS[colCount]} items-start print:w-full ${
              showBorders
                ? 'border border-slate-800'
                : 'border border-dashed border-slate-300 print:border-transparent'
            } ${
              showBorders && headerCols.length > 1
                ? 'divide-x divide-x-reverse divide-slate-300'
                : ''
            }`}
          >
            {headerCols.map((col) => (
              <div
                key={col.id}
                className="group/hcol flex min-w-0 flex-col justify-between p-2.5"
              >
                {/* Column Hover Controls */}
                <div className="no-print mb-1 flex items-center justify-between opacity-0 transition group-hover/hcol:opacity-100">
                  <div className="flex border border-slate-200 bg-white">
                    <button
                      type="button"
                      title="محاذاة لليمين"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateExamHeaderColumnAlign(
                          question.id,
                          col.id,
                          'right',
                        );
                      }}
                      className={`p-0.5 ${
                        col.align === 'right'
                          ? 'bg-blue-700 text-white'
                          : 'text-slate-500 hover:bg-slate-100'
                      }`}
                    >
                      <AlignRight className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      title="توسيط"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateExamHeaderColumnAlign(
                          question.id,
                          col.id,
                          'center',
                        );
                      }}
                      className={`p-0.5 ${
                        col.align === 'center'
                          ? 'bg-blue-700 text-white'
                          : 'text-slate-500 hover:bg-slate-100'
                      }`}
                    >
                      <AlignCenter className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      title="محاذاة لليسار"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateExamHeaderColumnAlign(question.id, col.id, 'left');
                      }}
                      className={`p-0.5 ${
                        col.align === 'left'
                          ? 'bg-blue-700 text-white'
                          : 'text-slate-500 hover:bg-slate-100'
                      }`}
                    >
                      <AlignLeft className="h-3 w-3" />
                    </button>
                  </div>

                  {headerCols.length > 1 && (
                    <button
                      type="button"
                      title="حذف العمود"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteExamHeaderColumn(question.id, col.id);
                      }}
                      className="p-0.5 text-rose-500 hover:bg-rose-50 hover:text-rose-700"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>

                {/* Lines */}
                <div className="space-y-1">
                  {col.lines.map((line) => {
                    const lineSize = line.size ?? 'sm';
                    const sizeClass = LINE_SIZE_CLASS[lineSize];
                    const alignClass = ALIGN_TEXT_CLASS[col.align];
                    const boldClass = line.bold
                      ? 'font-bold text-slate-950'
                      : 'text-slate-800';

                    return (
                      <div
                        key={line.id}
                        className={`group/hline flex min-w-0 items-center gap-1 ${ALIGN_FLEX_CLASS[col.align]}`}
                      >
                        <input
                          type="text"
                          value={line.text}
                          onChange={(e) =>
                            updateExamHeaderLine(
                              question.id,
                              col.id,
                              line.id,
                              { text: e.target.value },
                            )
                          }
                          placeholder="اكتب نصاً..."
                          className={`no-print min-w-0 flex-1 bg-transparent px-0.5 py-0.5 focus:bg-blue-50/50 focus:outline-none ${sizeClass} ${alignClass} ${boldClass}`}
                        />

                        {line.isTotalScore ? (
                          <span className="no-print shrink-0 border border-slate-700 px-1.5 py-0.5 text-xs font-bold text-slate-950">
                            {formatNumber(totalPoints, numeralSystem)}
                          </span>
                        ) : null}

                        <p
                          className={`hidden w-full print:block ${sizeClass} ${alignClass} ${boldClass}`}
                        >
                          {formatNumber(line.text, numeralSystem)}
                          {line.isTotalScore ? (
                            <span className="mr-1.5 inline-block border border-slate-700 px-1.5 py-0.5 text-xs font-bold text-slate-950">
                              {formatNumber(totalPoints, numeralSystem)}
                            </span>
                          ) : null}
                        </p>

                        <div className="no-print flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover/hline:opacity-100">
                          <button
                            type="button"
                            title="خط عريض"
                            onClick={(e) => {
                              e.stopPropagation();
                              updateExamHeaderLine(
                                question.id,
                                col.id,
                                line.id,
                                { bold: !line.bold },
                              );
                            }}
                            className={`border px-1 text-[10px] font-bold ${
                              line.bold
                                ? 'border-blue-600 bg-blue-50 text-blue-800'
                                : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-100'
                            }`}
                          >
                            B
                          </button>
                          <button
                            type="button"
                            title="تغيير حجم الخط"
                            onClick={(e) => {
                              e.stopPropagation();
                              updateExamHeaderLine(
                                question.id,
                                col.id,
                                line.id,
                                { size: NEXT_SIZE[lineSize] },
                              );
                            }}
                            className="border border-slate-200 bg-white px-1 text-[10px] font-semibold text-slate-600 hover:bg-slate-100"
                          >
                            A
                          </button>
                          {col.lines.length > 1 && (
                            <button
                              type="button"
                              title="حذف السطر"
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteExamHeaderLine(
                                  question.id,
                                  col.id,
                                  line.id,
                                );
                              }}
                              className="border border-slate-200 bg-white p-0.5 text-rose-500 hover:bg-rose-50 hover:text-rose-700"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Add Line Controls */}
                <div className="no-print mt-2 flex flex-wrap items-center gap-2 pt-1 opacity-0 transition group-hover/hcol:opacity-100">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      addExamHeaderLine(question.id, col.id);
                    }}
                    className="flex items-center gap-0.5 text-[11px] font-semibold text-blue-700 hover:underline"
                  >
                    <Plus className="h-3 w-3" />
                    <span>سطر</span>
                  </button>
                  {!hasAnyTotalScore && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        addExamHeaderLine(question.id, col.id, {
                          isTotalScore: true,
                        });
                      }}
                      className="flex items-center gap-0.5 text-[11px] font-semibold text-teal-700 hover:underline"
                    >
                      <Plus className="h-3 w-3" />
                      <span>الدرجة الكلية</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Adjacent "إدراج عمود" Button */}
          {colCount < 4 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                addExamHeaderColumn(question.id);
              }}
              className="no-print flex shrink-0 flex-col items-center justify-center gap-1 border border-dashed border-slate-400 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-600 transition hover:border-blue-600 hover:bg-blue-50 hover:text-blue-700"
            >
              <Plus className="h-4 w-4" />
              <span>إدراج عمود</span>
            </button>
          )}
        </div>

        {showStudentStrip && (
          <div className="mt-3 flex items-center justify-between gap-6 px-1 text-xs font-semibold text-slate-800">
            <div className="flex flex-1 items-center gap-2">
              <span className="shrink-0">اسم الطالب / الطالبة:</span>
              <span className="flex-1 border-b border-dotted border-slate-500 pt-2" />
            </div>
            <div className="flex w-44 items-center gap-2">
              <span className="shrink-0">الصف / الشعبة:</span>
              <span className="flex-1 border-b border-dotted border-slate-500 pt-2" />
            </div>
          </div>
        )}
      </article>
    );
  }

  // 3. Section Header Block
  if (question.type === 'section-header') {
    return (
      <article
        ref={articleRef}
        style={sizeStyle}
        onClick={() => selectQuestion(question.id)}
        {...dragProps}
        className={`question-card group relative border-y-2 border-slate-800 bg-slate-50/70 px-4 py-2.5 text-center transition print:bg-white ${
          isDropTarget ? 'ring-2 ring-blue-600' : ''
        } ${isQuestionSelected ? 'ring-1 ring-blue-500 print:ring-0' : ''}`}
      >
        {resizeHandles}
        <div className="no-print absolute left-2 top-2 flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
          {dragHandle}
          {resetSizeBtn}
          <button
            type="button"
            title="تحريك لأعلى"
            disabled={index === 0}
            onClick={(e) => {
              e.stopPropagation();
              moveQuestion(question.id, 'up');
            }}
            className="border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="تحريك لأسفل"
            disabled={index === totalQuestions - 1}
            onClick={(e) => {
              e.stopPropagation();
              moveQuestion(question.id, 'down');
            }}
            className="border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="حذف عنوان القسم"
            onClick={(e) => {
              e.stopPropagation();
              deleteQuestion(question.id);
            }}
            className="border border-slate-200 bg-white p-1 text-rose-600 hover:bg-rose-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>

        <input
          type="text"
          value={question.sectionTitle ?? ''}
          onChange={(e) =>
            updateQuestionFields(question.id, { sectionTitle: e.target.value })
          }
          placeholder="عنوان القسم..."
          className="no-print w-full bg-transparent text-center text-base font-bold text-slate-950 focus:bg-blue-50/40 focus:outline-none"
        />
        <p className="hidden text-center text-base font-bold text-slate-950 print:block">
          {formatNumber(question.sectionTitle ?? '', numeralSystem)}
        </p>

        <input
          type="text"
          value={question.sectionSubtitle ?? ''}
          onChange={(e) =>
            updateQuestionFields(question.id, {
              sectionSubtitle: e.target.value,
            })
          }
          placeholder="وصف فرعي للقسم (اختياري)..."
          className="no-print mt-0.5 w-full bg-transparent text-center text-xs font-medium text-slate-600 focus:bg-blue-50/40 focus:outline-none"
        />
        {question.sectionSubtitle && (
          <p className="mt-0.5 hidden text-center text-xs font-medium text-slate-600 print:block">
            {formatNumber(question.sectionSubtitle, numeralSystem)}
          </p>
        )}
      </article>
    );
  }

  // 4. Instructions Box Block
  if (question.type === 'instructions') {
    return (
      <article
        ref={articleRef}
        style={sizeStyle}
        onClick={() => selectQuestion(question.id)}
        {...dragProps}
        className={`question-card group relative border border-slate-300 border-r-4 border-r-slate-800 bg-slate-50 p-3 transition print:bg-white ${
          isDropTarget ? 'ring-2 ring-blue-600' : ''
        } ${isQuestionSelected ? 'ring-1 ring-blue-500 print:ring-0' : ''}`}
      >
        {resizeHandles}
        <div className="no-print mb-1 flex items-center justify-between">
          <div className="flex items-center gap-1 text-[11px] font-bold text-slate-500">
            {dragHandle}
            <span>مربع تعليمات</span>
          </div>
          <div className="flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
            {resetSizeBtn}
            <button
              type="button"
              title="تحريك لأعلى"
              disabled={index === 0}
              onClick={(e) => {
                e.stopPropagation();
                moveQuestion(question.id, 'up');
              }}
              className="border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="تحريك لأسفل"
              disabled={index === totalQuestions - 1}
              onClick={(e) => {
                e.stopPropagation();
                moveQuestion(question.id, 'down');
              }}
              className="border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="حذف مربع التعليمات"
              onClick={(e) => {
                e.stopPropagation();
                deleteQuestion(question.id);
              }}
              className="border border-slate-200 bg-white p-1 text-rose-600 hover:bg-rose-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <textarea
          rows={Math.max(
            1,
            Math.ceil((question.instructionsText ?? '').length / 72),
          )}
          value={question.instructionsText ?? ''}
          onChange={(e) =>
            updateQuestionFields(question.id, {
              instructionsText: e.target.value,
            })
          }
          placeholder="اكتب تعليمات الامتحان هنا..."
          className="no-print w-full resize-none bg-transparent text-[1em] font-medium leading-snug text-slate-800 focus:bg-blue-50/30 focus:outline-none"
        />
        <p className="hidden whitespace-pre-wrap text-[1em] font-medium leading-snug text-slate-900 print:block">
          {formatNumber(question.instructionsText ?? '', numeralSystem)}
        </p>
      </article>
    );
  }

  // 5. Graded Questions (essay, mcq, true-false)
  const displayNumber = questionNumber ?? index + 1;
  const ordinal =
    ARABIC_ORDINALS[displayNumber - 1] ??
    `رقم ${formatNumber(displayNumber, numeralSystem)}`;

  const quickAdd = (type: ContentBlock['type']) => {
    if (type === 'text') {
      addBlock(question.id, {
        id: createId('blk'),
        type: 'text',
        text: 'نص إضافي...',
      });
    } else if (type === 'math') {
      addBlock(question.id, {
        id: createId('blk'),
        type: 'math',
        display: 'block',
        latex: '\\frac{a}{b} = c',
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
      addBlock(question.id, {
        id: createId('blk'),
        type: 'geometry',
        template: 'right-triangle',
        params: { a: 6, b: 8 },
        showDimensions: true,
        showAngles: true,
        caption: 'شكل هندسي',
      });
    }
  };

  const renderContentBlock = (block: ContentBlock) => {
    const isBlockSelected =
      selectedBlock?.questionId === question.id &&
      selectedBlock?.blockId === block.id;

    if (block.type === 'text') {
      const textSizeClass = block.fontSize
        ? TEXT_FONT_OVERRIDE_CLASS[block.fontSize]
        : 'text-[1em]';
      return (
        <div key={block.id} className="relative">
          <textarea
            rows={Math.max(1, Math.ceil(block.text.length / 78))}
            value={block.text}
            onFocus={() =>
              selectBlock({ questionId: question.id, blockId: block.id }, false)
            }
            onChange={(e) =>
              updateBlock(question.id, block.id, { text: e.target.value })
            }
            className={`no-print w-full resize-none border border-transparent bg-transparent px-1 py-0.5 leading-snug text-slate-900 focus:border-blue-300 focus:bg-blue-50/30 focus:outline-none ${textSizeClass}`}
          />
          <p
            className={`hidden whitespace-pre-wrap leading-snug text-slate-900 print:block ${textSizeClass}`}
          >
            {formatNumber(block.text, numeralSystem)}
          </p>
        </div>
      );
    }

    if (block.type === 'math') {
      const rendered = renderMathToHtml(block.latex, {
        displayMode: block.display === 'block',
        notationMode,
        numeralSystem,
      });
      return (
        <div
          key={block.id}
          onClick={(e) => {
            e.stopPropagation();
            selectBlock({ questionId: question.id, blockId: block.id }, true);
          }}
          title="انقر لتحرير المعادلة باللوحة العربية"
          className={`cursor-pointer border px-3 py-1.5 transition print:border-transparent print:bg-transparent ${
            block.display === 'block' ? 'text-center' : 'mx-1 inline-block'
          } ${
            isBlockSelected
              ? 'border-blue-600 bg-blue-50/40 ring-1 ring-blue-600 print:ring-0'
              : 'border-transparent hover:border-blue-300 hover:bg-slate-50/70'
          }`}
        >
          <div
            className={notationMode === 'arabic' ? 'math-rtl' : 'math-ltr'}
            dangerouslySetInnerHTML={{ __html: rendered.html }}
          />
        </div>
      );
    }

    if (block.type === 'graph') {
      const graph = generateGraphSvg(block, notationMode, numeralSystem);
      return (
        <figure
          key={block.id}
          onClick={(e) => {
            e.stopPropagation();
            selectBlock({ questionId: question.id, blockId: block.id }, true);
          }}
          title="انقر لتعديل الدالة أو حدود المحاور"
          className={`mx-auto ${DENSITY_FIGURE_WIDTH[density]} cursor-pointer border p-1.5 transition print:border-transparent print:bg-transparent ${
            isBlockSelected
              ? 'border-teal-700 bg-teal-50/20 ring-1 ring-teal-700 print:ring-0'
              : 'border-slate-200 hover:border-teal-500'
          }`}
        >
          <div
            className="[&>svg]:mx-auto [&>svg]:h-auto [&>svg]:max-w-full"
            dangerouslySetInnerHTML={{ __html: graph.svg }}
          />
          {block.caption && (
            <figcaption className="mt-1 text-center text-xs font-medium text-slate-600">
              {formatNumber(block.caption, numeralSystem)}
            </figcaption>
          )}
        </figure>
      );
    }

    const isResizingThisFig = figureResizePreview?.blockId === block.id;
    const previewBlock: GeometryBlock = isResizingThisFig
      ? {
          ...block,
          widthPx: figureResizePreview.widthPx,
          heightPx: figureResizePreview.heightPx,
        }
      : block;
    const geomSvg = generateGeometrySvg(previewBlock, notationMode, numeralSystem);
    const hasCustomFigWidth = previewBlock.widthPx !== undefined;

    return (
      <figure
        key={block.id}
        onClick={(e) => {
          e.stopPropagation();
          selectBlock({ questionId: question.id, blockId: block.id }, true);
        }}
        title="انقر لتعديل الشكل أو اسحب الحواف لتغيير الحجم"
        style={{
          width: hasCustomFigWidth ? `${previewBlock.widthPx}px` : undefined,
          maxWidth: '100%',
        }}
        className={`group/fig relative mx-auto ${
          hasCustomFigWidth ? '' : DENSITY_FIGURE_WIDTH[density]
        } cursor-pointer border p-1.5 transition print:border-transparent print:bg-transparent ${
          isBlockSelected
            ? 'border-teal-700 bg-teal-50/20 ring-1 ring-teal-700 print:ring-0'
            : 'border-slate-200 hover:border-teal-500'
        }`}
      >
        <div
          className="[&>svg]:mx-auto [&>svg]:h-auto [&>svg]:max-w-full"
          dangerouslySetInnerHTML={{ __html: geomSvg }}
        />
        {block.caption && (
          <figcaption className="mt-1 text-center text-xs font-medium text-slate-600">
            {formatNumber(block.caption, numeralSystem)}
          </figcaption>
        )}

        {/* Horizontal & vertical drag-resize handles for geometry figure */}
        <div
          onPointerDown={(e) => startGeometryResize(e, block, 'width')}
          onClick={(e) => e.stopPropagation()}
          title="اسحب لتغيير عرض الشكل أفقياً"
          className={`no-print absolute bottom-3 left-0 top-3 z-10 w-1.5 cursor-ew-resize transition hover:bg-teal-600/80 ${
            isBlockSelected
              ? 'bg-teal-500/40 opacity-100'
              : 'opacity-0 group-hover/fig:opacity-100'
          }`}
        />
        <div
          onPointerDown={(e) => startGeometryResize(e, block, 'height')}
          onClick={(e) => e.stopPropagation()}
          title="اسحب لتغيير ارتفاع الشكل عمودياً"
          className={`no-print absolute bottom-0 left-3 right-3 z-10 h-1.5 cursor-ns-resize transition hover:bg-teal-600/80 ${
            isBlockSelected
              ? 'bg-teal-500/40 opacity-100'
              : 'opacity-0 group-hover/fig:opacity-100'
          }`}
        />
        <div
          onPointerDown={(e) => startGeometryResize(e, block, 'both')}
          onClick={(e) => e.stopPropagation()}
          title="اسحب لتغيير العرض والارتفاع معاً"
          className={`no-print absolute bottom-0 left-0 z-20 h-3 w-3 cursor-nesw-resize border-b-2 border-l-2 border-teal-700 bg-white transition ${
            isBlockSelected
              ? 'opacity-100'
              : 'opacity-0 group-hover/fig:opacity-100'
          }`}
        />

        {isResizingThisFig && (
          <div className="no-print absolute bottom-1 right-1 z-20 bg-teal-800 px-1.5 py-0.5 text-[10px] font-bold text-white shadow">
            {formatNumber(previewBlock.widthPx ?? 380, numeralSystem)} ×{' '}
            {formatNumber(previewBlock.heightPx ?? 250, numeralSystem)}
          </div>
        )}
      </figure>
    );
  };

  const visualBlocks = question.blocks.filter(
    (b) => b.type === 'graph' || b.type === 'geometry',
  );
  const textMathBlocks = question.blocks.filter(
    (b) => b.type === 'text' || b.type === 'math',
  );
  const useTwoColumn =
    question.layout === 'two-column' && visualBlocks.length > 0;

  const interactiveSection = (
    <>
      {/* MCQ Settings & Options */}
      {question.type === 'mcq' && question.mcqOptions && (
        <div className="mt-3 space-y-2.5">
          <div className="no-print flex flex-wrap items-center gap-x-4 gap-y-1.5 border border-slate-200 bg-slate-50/90 px-2.5 py-1.5 text-[11px] text-slate-700">
            <div className="flex items-center gap-1">
              <span className="font-semibold text-slate-600">الخيارات:</span>
              <div className="flex border border-slate-300 bg-white">
                {MCQ_COUNT_CHOICES.map((count) => {
                  const active = question.mcqOptions!.length === count;
                  return (
                    <button
                      key={count}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMcqOptionCount(question.id, count);
                      }}
                      className={`px-1.5 py-0.5 font-bold transition ${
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

            <div className="flex items-center gap-1">
              <span className="font-semibold text-slate-600">الترقيم:</span>
              <div className="flex border border-slate-300 bg-white">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    updateMcqConfig(question.id, { mcqLabelStyle: 'alpha' });
                  }}
                  className={`px-2 py-0.5 font-semibold transition ${
                    labelStyle === 'alpha'
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {notationMode === 'arabic' ? 'أ، ب، ج' : 'A, B, C'}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    updateMcqConfig(question.id, { mcqLabelStyle: 'numeric' });
                  }}
                  className={`px-2 py-0.5 font-semibold transition ${
                    labelStyle === 'numeric'
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {numeralSystem === 'eastern' ? '١، ٢، ٣' : '1, 2, 3'}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <span className="font-semibold text-slate-600">التوزيع:</span>
              <div className="flex border border-slate-300 bg-white">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    updateMcqConfig(question.id, { mcqLayout: 'grid' });
                  }}
                  className={`px-2 py-0.5 font-semibold transition ${
                    layoutMode === 'grid'
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  شبكة
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    updateMcqConfig(question.id, { mcqLayout: 'flow' });
                  }}
                  className={`px-2 py-0.5 font-semibold transition ${
                    layoutMode === 'flow'
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  أفقي مرن
                </button>
              </div>
            </div>

            {layoutMode === 'grid' && (
              <div className="flex items-center gap-1">
                <span className="font-semibold text-slate-600">الأعمدة:</span>
                <div className="flex border border-slate-300 bg-white">
                  {MCQ_COLUMN_CHOICES.map((cols) => {
                    const active = columns === cols;
                    return (
                      <button
                        key={cols}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          updateMcqConfig(question.id, { mcqColumns: cols });
                        }}
                        className={`px-1.5 py-0.5 font-bold transition ${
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

          {editingOption && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="no-print flex flex-wrap items-center gap-2 border border-blue-300 bg-blue-50/40 p-2.5 text-xs"
            >
              <span className="font-bold text-blue-900">
                تحرير الخيار (
                {formatMcqLabel(
                  editingOptionIndex,
                  labelStyle,
                  notationMode,
                  numeralSystem,
                )}
                ):
              </span>

              <div className="flex min-w-[140px] flex-1 items-center gap-1.5">
                <label className="shrink-0 font-semibold text-slate-600">
                  نص الخيار:
                </label>
                <input
                  ref={textInputRef}
                  type="text"
                  value={editingOption.text}
                  onChange={(e) =>
                    updateMcqOption(question.id, editingOption.id, {
                      text: e.target.value,
                    })
                  }
                  placeholder="أدخل نص الخيار..."
                  className="min-w-0 flex-1 border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1.5">
                <label className="shrink-0 font-semibold text-slate-600">
                  قيمة رياضية / LaTeX:
                </label>
                <input
                  ref={latexInputRef}
                  type="text"
                  dir="ltr"
                  value={editingOption.latex ?? ''}
                  onChange={(e) =>
                    updateMcqOption(question.id, editingOption.id, {
                      latex: e.target.value,
                    })
                  }
                  placeholder="مثال: 3 أو \frac{1}{2}"
                  className="w-32 border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    updateMcqOption(question.id, editingOption.id, {
                      text: '',
                      latex: '',
                    })
                  }
                  className="border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  مسح
                </button>

                {question.mcqOptions.length > 2 && (
                  <button
                    type="button"
                    onClick={() => {
                      deleteMcqOption(question.id, editingOption.id);
                      setEditingOptionId(null);
                    }}
                    className="flex items-center gap-1 border border-rose-300 bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>حذف الخيار</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setEditingOptionId(null)}
                  className="bg-blue-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  تم
                </button>
              </div>
            </div>
          )}

          <div
            className={
              layoutMode === 'flow'
                ? 'flex flex-wrap items-center gap-x-6 gap-y-2 pr-2'
                : `grid ${GRID_COLS_CLASS[columns]} gap-x-4 gap-y-2 pr-2`
            }
          >
            {question.mcqOptions.map((opt, optIdx) => {
              const badge = formatMcqLabel(
                optIdx,
                labelStyle,
                notationMode,
                numeralSystem,
              );
              const mathHtml = opt.latex
                ? renderMathToHtml(opt.latex, {
                    displayMode: false,
                    notationMode,
                    numeralSystem,
                  }).html
                : '';
              const isEditing = editingOptionId === opt.id;
              const hasContent = Boolean(opt.text || opt.latex);

              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    selectQuestion(question.id);
                    setEditingOptionId(opt.id);
                  }}
                  title="انقر لتعديل أو حذف هذا الخيار"
                  className={`min-w-0 cursor-pointer overflow-hidden border px-2 py-1.5 text-right transition print:border-transparent print:bg-transparent print:px-0 print:py-0.5 ${
                    layoutMode === 'flow'
                      ? 'inline-flex items-center gap-2'
                      : 'flex items-center gap-2'
                  } ${
                    isEditing
                      ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-600 print:ring-0'
                      : 'border-slate-200/80 hover:border-blue-400 hover:bg-slate-50/70'
                  }`}
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center border border-slate-400 text-xs font-bold text-slate-900">
                    {badge}
                  </span>

                  <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-[1em] text-slate-900">
                    {opt.text ? (
                      <span>{formatNumber(opt.text, numeralSystem)}</span>
                    ) : null}

                    {opt.latex ? (
                      <span
                        className={
                          notationMode === 'arabic' ? 'math-rtl' : 'math-ltr'
                        }
                        dangerouslySetInnerHTML={{ __html: mathHtml }}
                      />
                    ) : null}

                    {!hasContent && (
                      <span className="no-print text-xs text-slate-400">
                        انقر للتحرير...
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* True / False Table */}
      {question.type === 'true-false' && question.trueFalseItems && (
        <div className="mt-3 space-y-2">
          <table className="w-full border-collapse border border-slate-800 text-[0.92em]">
            <thead>
              <tr className="bg-slate-100 text-slate-900 print:bg-white">
                <th className="w-10 border border-slate-800 px-2 py-1.5 text-center font-bold">
                  م
                </th>
                <th className="border border-slate-800 px-3 py-1.5 text-right font-bold">
                  العبارة
                </th>
                <th className="w-14 border border-slate-800 px-2 py-1.5 text-center font-bold">
                  صح
                </th>
                <th className="w-14 border border-slate-800 px-2 py-1.5 text-center font-bold">
                  خطأ
                </th>
                <th className="no-print w-8 border border-slate-800 px-1 py-1.5 text-center" />
              </tr>
            </thead>
            <tbody>
              {question.trueFalseItems.map((item, tfIdx) => (
                <tr key={item.id}>
                  <td className="border border-slate-800 px-2 py-1.5 text-center font-bold text-slate-800">
                    {formatNumber(tfIdx + 1, numeralSystem)}
                  </td>
                  <td className="border border-slate-800 px-2 py-1 text-right">
                    <input
                      type="text"
                      value={item.statement}
                      onChange={(e) =>
                        updateTrueFalseItem(
                          question.id,
                          item.id,
                          e.target.value,
                        )
                      }
                      className="no-print w-full bg-transparent text-[1em] text-slate-900 focus:bg-blue-50/40 focus:outline-none"
                    />
                    <span className="hidden text-[1em] text-slate-900 print:inline">
                      {formatNumber(item.statement, numeralSystem)}
                    </span>
                  </td>
                  <td className="border border-slate-800 px-2 py-1.5 text-center text-sm text-slate-800">
                    ☐
                  </td>
                  <td className="border border-slate-800 px-2 py-1.5 text-center text-sm text-slate-800">
                    ☐
                  </td>
                  <td className="no-print border border-slate-800 px-1 py-1 text-center">
                    {question.trueFalseItems!.length > 1 && (
                      <button
                        type="button"
                        title="حذف العبارة"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteTrueFalseItem(question.id, item.id);
                        }}
                        className="text-rose-500 hover:text-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              addTrueFalseItem(question.id);
            }}
            className="no-print flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>إضافة عبارة</span>
          </button>
        </div>
      )}

      {/* Dotted Answer Lines for Essay Questions */}
      {question.type === 'essay' && showAnswerLines && (
        <div className={DENSITY_ANSWER_SPACE[density]}>
          {Array.from({ length: question.answerLines ?? 2 }).map((_, i) => (
            <div
              key={i}
              className="h-3 border-b border-dotted border-slate-400"
            />
          ))}
          <div className="no-print flex items-center gap-2 text-[11px] text-slate-400 opacity-0 transition group-hover:opacity-100">
            <span>أسطر الإجابة:</span>
            <button
              type="button"
              onClick={() =>
                updateQuestionAnswerLines(
                  question.id,
                  (question.answerLines ?? 2) - 1,
                )
              }
              className="border border-slate-300 px-1.5 text-slate-700 hover:bg-slate-100"
            >
              −
            </button>
            <span className="text-slate-700">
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
              className="border border-slate-300 px-1.5 text-slate-700 hover:bg-slate-100"
            >
              +
            </button>
          </div>
        </div>
      )}
    </>
  );

  return (
    <article
      ref={articleRef}
      style={sizeStyle}
      onClick={() => selectQuestion(question.id)}
      {...dragProps}
      className={`question-card group relative border ${DENSITY_CARD_PAD[density]} transition print:border-transparent ${
        isDropTarget ? 'border-t-2 border-t-blue-600' : ''
      } ${
        isQuestionSelected
          ? 'border-blue-400 bg-blue-50/10'
          : 'border-transparent hover:border-slate-300'
      }`}
    >
      {resizeHandles}

      {/* Question Header Row */}
      <div className={`${DENSITY_HEADER_MB[density]} flex flex-wrap items-center justify-between gap-2`}>
        <div className="flex items-center gap-2">
          {dragHandle}
          <h3 className="text-[1.03em] font-bold text-slate-950">
            السؤال {ordinal}:
          </h3>
          {showPoints && (
            <div className="flex items-center gap-1 border border-slate-300 bg-slate-50 px-2 py-0.5 text-xs font-semibold text-slate-700 print:border-slate-500 print:bg-white">
              <span className="print:hidden">(</span>
              <input
                type="number"
                min={0}
                max={100}
                value={question.points}
                onChange={(e) =>
                  updateQuestionPoints(question.id, Number(e.target.value))
                }
                aria-label="درجة السؤال"
                className="w-8 bg-transparent text-center font-bold text-slate-900 focus:outline-none print:hidden"
              />
              <span className="hidden font-bold print:inline">
                ({formatNumber(question.points, numeralSystem)}
              </span>
              <span>{question.points === 1 ? 'درجة' : 'درجات'})</span>
            </div>
          )}
        </div>

        {/* Question Action Toolbar (screen only) */}
        <div className="no-print flex flex-wrap items-center gap-1 opacity-85 transition group-hover:opacity-100">
          {resetSizeBtn}
          <button
            type="button"
            title="إضافة نص"
            onClick={(e) => {
              e.stopPropagation();
              quickAdd('text');
            }}
            className="border border-slate-200 bg-white p-1 text-slate-600 hover:border-blue-500 hover:text-blue-700"
          >
            <Type className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="إضافة معادلة"
            onClick={(e) => {
              e.stopPropagation();
              quickAdd('math');
            }}
            className="border border-slate-200 bg-white p-1 text-slate-600 hover:border-blue-500 hover:text-blue-700"
          >
            <FunctionSquare className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="إضافة رسم دالة"
            onClick={(e) => {
              e.stopPropagation();
              quickAdd('graph');
            }}
            className="border border-slate-200 bg-white p-1 text-slate-600 hover:border-teal-600 hover:text-teal-700"
          >
            <LineChart className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="إضافة شكل هندسي"
            onClick={(e) => {
              e.stopPropagation();
              quickAdd('geometry');
            }}
            className="border border-slate-200 bg-white p-1 text-slate-600 hover:border-teal-600 hover:text-teal-700"
          >
            <Triangle className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            title={
              question.layout === 'two-column'
                ? 'التبديل إلى عرض متتابع (عمود واحد)'
                : 'تخطيط عمودين (النص يميناً والرسم يساراً)'
            }
            onClick={(e) => {
              e.stopPropagation();
              updateQuestionFields(question.id, {
                layout:
                  question.layout === 'two-column' ? 'stack' : 'two-column',
              });
            }}
            className={`border p-1 transition ${
              question.layout === 'two-column'
                ? 'border-teal-700 bg-teal-50 text-teal-800'
                : 'border-slate-200 bg-white text-slate-600 hover:border-teal-600 hover:text-teal-700'
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" />
          </button>

          <span className="mx-0.5 h-4 w-px bg-slate-300" />

          <button
            type="button"
            title="تحريك لأعلى"
            disabled={index === 0}
            onClick={(e) => {
              e.stopPropagation();
              moveQuestion(question.id, 'up');
            }}
            className="border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="تحريك لأسفل"
            disabled={index === totalQuestions - 1}
            onClick={(e) => {
              e.stopPropagation();
              moveQuestion(question.id, 'down');
            }}
            className="border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="تكرار السؤال"
            onClick={(e) => {
              e.stopPropagation();
              duplicateQuestion(question.id);
            }}
            className="border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="حفظ في بنك أسئلتي"
            onClick={(e) => {
              e.stopPropagation();
              saveQuestionToBank(question.id);
            }}
            className="border border-slate-200 bg-white p-1 text-teal-700 hover:bg-teal-50"
          >
            <BookmarkPlus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="حذف السؤال"
            onClick={(e) => {
              e.stopPropagation();
              deleteQuestion(question.id);
            }}
            className="border border-slate-200 bg-white p-1 text-rose-600 hover:bg-rose-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Content Blocks (2-Column vs Stacked) */}
      {useTwoColumn ? (
        <div className="flex flex-col items-start gap-4 md:flex-row">
          <div className={`min-w-0 flex-1 ${DENSITY_BLOCK_SPACE[density]}`}>
            {textMathBlocks.map(renderContentBlock)}
            {interactiveSection}
          </div>
          <div
            className={`w-full shrink-0 md:w-auto md:max-w-[65%] ${DENSITY_BLOCK_SPACE[density]}`}
          >
            {visualBlocks.map(renderContentBlock)}
          </div>
        </div>
      ) : (
        <>
          <div className={DENSITY_BLOCK_SPACE[density]}>
            {question.blocks.map(renderContentBlock)}
          </div>
          {interactiveSection}
        </>
      )}
    </article>
  );
};
