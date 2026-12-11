import React, { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Check,
  FunctionSquare,
  GripVertical,
  Move,
  PencilRuler,
  Plus,
  Scissors,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { formatMcqLabel } from '../../engines/export/docxExporter';
import { generateGeometrySvg } from '../../engines/geometry/templates';
import { generateGraphSvg } from '../../engines/graph/plotSvg';
import { renderMathToHtml } from '../../engines/math/mathRenderer';
import { formatNumber } from '../../engines/math/rtlMapper';
import { useExamStore } from '../../store/useExamStore';
import { CustomTableCard } from './blocks/CustomTableCard';
import { FillBlankCard } from './blocks/FillBlankCard';
import { GradingTableCard } from './blocks/GradingTableCard';
import { MatchingCard } from './blocks/MatchingCard';
import { McqGroupCard } from './blocks/McqGroupCard';
import { RichMathText } from '../math/RichMathText';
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
  compact: 'px-1.5 py-1 print:p-0.5',
  normal: 'p-2.5 print:p-1.5',
  relaxed: 'p-3.5 print:p-2',
};

const DENSITY_HEADER_MB: Record<ExamDensity, string> = {
  compact: 'mb-0.5',
  normal: 'mb-1.5',
  relaxed: 'mb-2.5',
};

const DENSITY_BLOCK_SPACE: Record<ExamDensity, string> = {
  compact: 'space-y-0.5',
  normal: 'space-y-1.5',
  relaxed: 'space-y-2.5',
};

const DENSITY_ANSWER_SPACE: Record<ExamDensity, string> = {
  compact: 'mt-1 space-y-1',
  normal: 'mt-2 space-y-2.5',
  relaxed: 'mt-3 space-y-4',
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
  const viewMode = useExamStore((s) => s.viewMode);

  const selectQuestion = useExamStore((s) => s.selectQuestion);
  const selectQuestionHeading = useExamStore((s) => s.selectQuestionHeading);
  const selectBlock = useExamStore((s) => s.selectBlock);
  const updateBlock = useExamStore((s) => s.updateBlock);
  const deleteBlock = useExamStore((s) => s.deleteBlock);
  const reorderBlock = useExamStore((s) => s.reorderBlock);
  const moveQuestion = useExamStore((s) => s.moveQuestion);
  const deleteQuestion = useExamStore((s) => s.deleteQuestion);
  const updateQuestionPoints = useExamStore((s) => s.updateQuestionPoints);
  const updateQuestionModelAnswer = useExamStore(
    (s) => s.updateQuestionModelAnswer,
  );
  const updateQuestionFields = useExamStore((s) => s.updateQuestionFields);
  const updateQuestionSize = useExamStore((s) => s.updateQuestionSize);
  const deleteExamHeaderColumn = useExamStore((s) => s.deleteExamHeaderColumn);
  const updateExamHeaderColumnAlign = useExamStore(
    (s) => s.updateExamHeaderColumnAlign,
  );
  const addExamHeaderLine = useExamStore((s) => s.addExamHeaderLine);
  const updateExamHeaderLine = useExamStore((s) => s.updateExamHeaderLine);
  const deleteExamHeaderLine = useExamStore((s) => s.deleteExamHeaderLine);
  const updateMcqOption = useExamStore((s) => s.updateMcqOption);
  const setMcqCorrectOption = useExamStore((s) => s.setMcqCorrectOption);
  const deleteMcqOption = useExamStore((s) => s.deleteMcqOption);
  const addTrueFalseItem = useExamStore((s) => s.addTrueFalseItem);
  const updateTrueFalseItem = useExamStore((s) => s.updateTrueFalseItem);
  const setTrueFalseAnswer = useExamStore((s) => s.setTrueFalseAnswer);
  const deleteTrueFalseItem = useExamStore((s) => s.deleteTrueFalseItem);
  const openGeometryEditor = useExamStore((s) => s.openGeometryEditor);
  const openEquationEditor = useExamStore((s) => s.openEquationEditor);

  const { notationMode, numeralSystem, showPoints, showAnswerLines } = settings;
  const mcqAlphabet = settings.mcqAlphabet ?? notationMode;
  const mathNumeralSystem = settings.mathNumeralSystem ?? numeralSystem;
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
  } | null>(null);
  const [figureDropZone, setFigureDropZone] = useState<{
    blockId: string;
    zone: 'left' | 'right' | 'top' | 'bottom';
  } | null>(null);
  const [draggedBlockId, setDraggedBlockId] = useState<string | null>(null);
  const [dropTargetBlockId, setDropTargetBlockId] = useState<string | null>(
    null,
  );
  const [blockBarPlacement, setBlockBarPlacement] = useState<
    Record<string, 'top' | 'bottom'>
  >({});

  const updateBlockBarPlacement = (
    blockId: string,
    el: HTMLElement | null,
  ) => {
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const spaceAbove = rect.top;
    const spaceBelow = window.innerHeight - rect.bottom;
    const next: 'top' | 'bottom' =
      spaceAbove < 145 && spaceBelow >= spaceAbove ? 'bottom' : 'top';
    setBlockBarPlacement((prev) =>
      prev[blockId] === next ? prev : { ...prev, [blockId]: next },
    );
  };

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

    const geomBlock = question.blocks.find(
      (b): b is GeometryBlock => b.type === 'geometry',
    );
    const startGeomW = geomBlock?.widthPx ?? 260;
    let latestGeomW: number | undefined;

    const onPointerMove = (ev: PointerEvent) => {
      if (mode === 'width' || mode === 'both') {
        // In RTL layout, dragging the left edge further left expands width
        const dx = startX - ev.clientX;
        const nextPx = startRect.width + dx;
        const pct = Math.max(
          20,
          Math.min(100, Math.round((nextPx / Math.max(100, parentWidth)) * 100)),
        );
        latestWidth = pct === 100 ? undefined : pct;
      }

      if (mode === 'height' || mode === 'both') {
        const dy = ev.clientY - startY;
        const targetH = Math.round(startRect.height + dy);
        latestHeight = targetH <= 32 || dy < 0 ? undefined : Math.min(600, targetH);

        // When dragging upward on a question containing geometry, scale the figure down proportionally too
        if (geomBlock && dy < -4) {
          latestGeomW = Math.max(80, Math.min(640, Math.round(startGeomW + dy * 1.35)));
          setFigureResizePreview({
            blockId: geomBlock.id,
            widthPx: latestGeomW,
          });
        } else if (geomBlock && dy >= 0 && latestGeomW !== undefined) {
          latestGeomW = startGeomW;
          setFigureResizePreview(null);
        }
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
      setFigureResizePreview(null);
      updateQuestionSize(question.id, {
        widthPercent: latestWidth,
        minHeightPx: latestHeight,
      });
      if (geomBlock && latestGeomW !== undefined) {
        updateBlock(question.id, geomBlock.id, {
          widthPx: latestGeomW,
          heightPx: undefined,
        });
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  const startGeometryResize = (
    e: React.PointerEvent<HTMLDivElement>,
    block: GeometryBlock,
  ) => {
    e.preventDefault();
    e.stopPropagation();

    const startW = block.widthPx ?? 260;
    const startX = e.clientX;
    const startY = e.clientY;
    const cardW = articleRef.current?.getBoundingClientRect().width ?? 0;
    const maxW =
      question.layout === 'two-column' && cardW > 200
        ? Math.min(640, Math.max(120, Math.round(cardW * 0.65)))
        : 640;
    let latestW = startW;

    const onPointerMove = (ev: PointerEvent) => {
      // In RTL, dragging left expands width; dragging down also expands proportionally
      const dx = startX - ev.clientX;
      const dy = ev.clientY - startY;
      const delta = Math.abs(dx) >= Math.abs(dy) ? dx : dy;
      latestW = Math.max(80, Math.min(maxW, Math.round(startW + delta)));
      setFigureResizePreview({
        blockId: block.id,
        widthPx: latestW,
      });
    };

    const onPointerUp = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      setFigureResizePreview(null);
      updateBlock(question.id, block.id, {
        widthPx: latestW,
        heightPx: undefined,
      });
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  const startFigurePlacementDrag = (
    e: React.PointerEvent<HTMLButtonElement>,
    blockId: string,
  ) => {
    e.preventDefault();
    e.stopPropagation();

    const computeZone = (
      clientX: number,
      clientY: number,
    ): 'left' | 'right' | 'top' | 'bottom' => {
      const rect = articleRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0 || rect.height <= 0) return 'left';
      const relX = (clientX - rect.left) / rect.width;
      const relY = (clientY - rect.top) / rect.height;
      if (relX < 0.35) return 'left';
      if (relX > 0.65) return 'right';
      return relY < 0.5 ? 'top' : 'bottom';
    };

    let latestZone = computeZone(e.clientX, e.clientY);
    setFigureDropZone({ blockId, zone: latestZone });

    const onPointerMove = (ev: PointerEvent) => {
      latestZone = computeZone(ev.clientX, ev.clientY);
      setFigureDropZone({ blockId, zone: latestZone });
    };

    const onPointerUp = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      setFigureDropZone(null);

      if (latestZone === 'left' || latestZone === 'right') {
        updateQuestionFields(question.id, {
          layout: 'two-column',
          figureSide: latestZone,
        });
      } else {
        updateQuestionFields(question.id, { layout: 'stack' });
        if (latestZone === 'top') {
          const first = question.blocks[0];
          if (first && first.id !== blockId) {
            reorderBlock(question.id, blockId, first.id);
          }
        } else {
          const last = question.blocks[question.blocks.length - 1];
          if (last && last.id !== blockId) {
            reorderBlock(question.id, blockId, last.id);
          }
        }
      }
      updateBlock(question.id, blockId, { offsetX: 0, offsetY: 0 });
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

  const sizeStyle: React.CSSProperties = {
    width:
      activeWidthPercent !== undefined && activeWidthPercent < 100
        ? `${activeWidthPercent}%`
        : undefined,
    minHeight:
      activeMinHeightPx !== undefined && activeMinHeightPx > 0
        ? `${activeMinHeightPx}px`
        : undefined,
    fontSize: question.fontSizePt ? `${question.fontSizePt}pt` : undefined,
  };

  const renderFontSizePill = (
    currentPt: number | undefined,
    onChangePt: (next: number | undefined) => void,
    label: string,
    maxPt = 28,
  ) => {
    const basePt = currentPt ?? settings.fontSizePt ?? 12;
    return (
      <div
        onClick={(e) => e.stopPropagation()}
        title={label}
        className="inline-flex items-center border border-slate-300 bg-white text-[10.5px] font-bold text-slate-700 shadow-2xs"
      >
        <button
          type="button"
          title="تصغير الخط"
          onClick={() => onChangePt(Math.max(8, basePt - 1))}
          className="px-1.5 py-0.5 hover:bg-slate-100"
        >
          أ−
        </button>
        <span className="border-x border-slate-200 px-1.5 py-0.5 font-mono text-[10px] text-blue-800">
          {currentPt ? `${currentPt}pt` : 'تلقائي'}
        </span>
        <button
          type="button"
          title="تكبير الخط"
          onClick={() => onChangePt(Math.min(maxPt, basePt + 1))}
          className="px-1.5 py-0.5 hover:bg-slate-100"
        >
          أ+
        </button>
        {currentPt !== undefined && (
          <button
            type="button"
            title="إرجاع إلى حجم خط الصفحة"
            onClick={() => onChangePt(undefined)}
            className="border-r border-slate-200 px-1 py-0.5 text-rose-600 hover:bg-rose-50"
          >
            <X className="h-2.5 w-2.5" />
          </button>
        )}
      </div>
    );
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

  const renderMinimalActions = (deleteTitle: string) => (
    <>
      <button
        type="button"
        title="فتح إعدادات السؤال في اللوحة الجانبية"
        onClick={(e) => {
          e.stopPropagation();
          selectQuestion(question.id, true);
        }}
        className="inline-flex items-center gap-1 border border-blue-200 bg-white px-1.5 py-0.5 text-[10.5px] font-bold text-blue-700 hover:bg-blue-50"
      >
        <SlidersHorizontal className="h-3 w-3" />
        <span>تحرير</span>
      </button>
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
        title={deleteTitle}
        onClick={(e) => {
          e.stopPropagation();
          deleteQuestion(question.id);
        }}
        className="border border-slate-200 bg-white p-1 text-rose-600 hover:bg-rose-50"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </>
  );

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
      {figureDropZone && (
        <div
          className={`no-print pointer-events-none absolute z-30 flex items-center justify-center border-2 border-dashed border-teal-600 bg-teal-100/55 text-xs font-bold text-teal-900 ${
            figureDropZone.zone === 'left'
              ? 'bottom-2 left-2 top-8 w-[34%]'
              : figureDropZone.zone === 'right'
                ? 'bottom-2 right-2 top-8 w-[34%]'
                : figureDropZone.zone === 'top'
                  ? 'left-2 right-2 top-8 h-16'
                  : 'bottom-2 left-2 right-2 h-16'
          }`}
        >
          <span>
            {figureDropZone.zone === 'left'
              ? 'وضع الشكل يسار النص (يتقلص النص يميناً)'
              : figureDropZone.zone === 'right'
                ? 'وضع الشكل يمين النص (يتقلص النص يساراً)'
                : figureDropZone.zone === 'top'
                  ? 'وضع الشكل أعلى النص'
                  : 'وضع الشكل أسفل النص'}
          </span>
        </div>
      )}

        {/* Header Block Controls (minimal strip; full settings in Sidebar) */}
        <div
          className={`no-print mb-1.5 flex items-center justify-between gap-2 border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700 transition ${
            isQuestionSelected
              ? 'opacity-100'
              : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
          }`}
        >
          <div className="flex items-center gap-1 font-bold text-slate-700">
            {dragHandle}
            <span>ترويسة الامتحان</span>
          </div>
          <div className="flex items-center gap-1">
            {renderMinimalActions('حذف الترويسة')}
          </div>
        </div>

        {/* Answer Key Banner (when active) */}
        {viewMode === 'answer-key' && (
          <div className="mb-2 border-2 border-rose-700 bg-rose-50 px-3 py-1 text-center text-sm font-bold text-rose-800 print:bg-rose-50">
            نموذج الإجابة
          </div>
        )}

        {/* Centered Logo (when provided) */}
        {question.logoDataUrl && (
          <div className="mb-2 flex justify-center">
            <img
              src={question.logoDataUrl}
              alt="شعار المؤسسة التعليمية"
              style={{ height: `${question.logoHeightPx ?? 46}px` }}
              className="w-auto object-contain"
            />
          </div>
        )}

        {/* Full-width Columns Box (never squeezed by side button) */}
        <div className="w-full">
          <div
            className={`w-full grid ${HEADER_GRID_CLASS[colCount]} items-start ${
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
                        <textarea
                          rows={Math.max(1, Math.ceil(line.text.length / 24))}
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
                          className={`no-print min-w-0 flex-1 resize-none overflow-hidden bg-transparent px-0.5 py-0.5 leading-snug focus:bg-blue-50/50 focus:outline-none ${sizeClass} ${alignClass} ${boldClass}`}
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

  // 2B. Grading & Signatures Table Block
  if (question.type === 'grading-table') {
    return (
      <article
        ref={articleRef}
        style={sizeStyle}
        onClick={() => selectQuestion(question.id)}
        {...dragProps}
        className={`question-card group relative border border-transparent p-2 transition print:border-transparent ${
          isDropTarget ? 'border-t-2 border-t-blue-600' : ''
        } ${isQuestionSelected ? 'ring-1 ring-blue-400 print:ring-0' : ''}`}
      >
        {resizeHandles}
      {figureDropZone && (
        <div
          className={`no-print pointer-events-none absolute z-30 flex items-center justify-center border-2 border-dashed border-teal-600 bg-teal-100/55 text-xs font-bold text-teal-900 ${
            figureDropZone.zone === 'left'
              ? 'bottom-2 left-2 top-8 w-[34%]'
              : figureDropZone.zone === 'right'
                ? 'bottom-2 right-2 top-8 w-[34%]'
                : figureDropZone.zone === 'top'
                  ? 'left-2 right-2 top-8 h-16'
                  : 'bottom-2 left-2 right-2 h-16'
          }`}
        >
          <span>
            {figureDropZone.zone === 'left'
              ? 'وضع الشكل يسار النص (يتقلص النص يميناً)'
              : figureDropZone.zone === 'right'
                ? 'وضع الشكل يمين النص (يتقلص النص يساراً)'
                : figureDropZone.zone === 'top'
                  ? 'وضع الشكل أعلى النص'
                  : 'وضع الشكل أسفل النص'}
          </span>
        </div>
      )}
        <div className="no-print mb-1.5 flex items-center justify-between">
          <div className="flex items-center gap-1 text-[11px] font-bold text-slate-500">
            {dragHandle}
            <span>جدول رصد الدرجات</span>
          </div>
          <div className="flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
            {renderMinimalActions('حذف الجدول')}
          </div>
        </div>
        <GradingTableCard />
      </article>
    );
  }

  // 2C. Custom Table Block
  if (question.type === 'custom-table') {
    return (
      <article
        ref={articleRef}
        style={sizeStyle}
        onClick={() => selectQuestion(question.id)}
        {...dragProps}
        className={`question-card group relative border border-transparent p-2 transition print:border-transparent ${
          isDropTarget ? 'border-t-2 border-t-blue-600' : ''
        } ${isQuestionSelected ? 'ring-1 ring-blue-400 print:ring-0' : ''}`}
      >
        {resizeHandles}
      {figureDropZone && (
        <div
          className={`no-print pointer-events-none absolute z-30 flex items-center justify-center border-2 border-dashed border-teal-600 bg-teal-100/55 text-xs font-bold text-teal-900 ${
            figureDropZone.zone === 'left'
              ? 'bottom-2 left-2 top-8 w-[34%]'
              : figureDropZone.zone === 'right'
                ? 'bottom-2 right-2 top-8 w-[34%]'
                : figureDropZone.zone === 'top'
                  ? 'left-2 right-2 top-8 h-16'
                  : 'bottom-2 left-2 right-2 h-16'
          }`}
        >
          <span>
            {figureDropZone.zone === 'left'
              ? 'وضع الشكل يسار النص (يتقلص النص يميناً)'
              : figureDropZone.zone === 'right'
                ? 'وضع الشكل يمين النص (يتقلص النص يساراً)'
                : figureDropZone.zone === 'top'
                  ? 'وضع الشكل أعلى النص'
                  : 'وضع الشكل أسفل النص'}
          </span>
        </div>
      )}
        <div
          className={`no-print mb-1.5 flex items-center justify-between transition ${
            isQuestionSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
        >
          <div className="flex items-center gap-1 text-[11px] font-bold text-slate-500">
            {dragHandle}
            <span>جدول مخصص</span>
          </div>
          <div className="flex items-center gap-1">
            {renderMinimalActions('حذف الجدول')}
          </div>
        </div>
        <CustomTableCard
          question={question}
          isSelected={isQuestionSelected}
        />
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
      {figureDropZone && (
        <div
          className={`no-print pointer-events-none absolute z-30 flex items-center justify-center border-2 border-dashed border-teal-600 bg-teal-100/55 text-xs font-bold text-teal-900 ${
            figureDropZone.zone === 'left'
              ? 'bottom-2 left-2 top-8 w-[34%]'
              : figureDropZone.zone === 'right'
                ? 'bottom-2 right-2 top-8 w-[34%]'
                : figureDropZone.zone === 'top'
                  ? 'left-2 right-2 top-8 h-16'
                  : 'bottom-2 left-2 right-2 h-16'
          }`}
        >
          <span>
            {figureDropZone.zone === 'left'
              ? 'وضع الشكل يسار النص (يتقلص النص يميناً)'
              : figureDropZone.zone === 'right'
                ? 'وضع الشكل يمين النص (يتقلص النص يساراً)'
                : figureDropZone.zone === 'top'
                  ? 'وضع الشكل أعلى النص'
                  : 'وضع الشكل أسفل النص'}
          </span>
        </div>
      )}
        <div className="no-print absolute left-2 top-2 flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
          {dragHandle}
          {renderMinimalActions('حذف عنوان القسم')}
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
      {figureDropZone && (
        <div
          className={`no-print pointer-events-none absolute z-30 flex items-center justify-center border-2 border-dashed border-teal-600 bg-teal-100/55 text-xs font-bold text-teal-900 ${
            figureDropZone.zone === 'left'
              ? 'bottom-2 left-2 top-8 w-[34%]'
              : figureDropZone.zone === 'right'
                ? 'bottom-2 right-2 top-8 w-[34%]'
                : figureDropZone.zone === 'top'
                  ? 'left-2 right-2 top-8 h-16'
                  : 'bottom-2 left-2 right-2 h-16'
          }`}
        >
          <span>
            {figureDropZone.zone === 'left'
              ? 'وضع الشكل يسار النص (يتقلص النص يميناً)'
              : figureDropZone.zone === 'right'
                ? 'وضع الشكل يمين النص (يتقلص النص يساراً)'
                : figureDropZone.zone === 'top'
                  ? 'وضع الشكل أعلى النص'
                  : 'وضع الشكل أسفل النص'}
          </span>
        </div>
      )}
        <div className="no-print mb-1 flex items-center justify-between">
          <div className="flex items-center gap-1 text-[11px] font-bold text-slate-500">
            {dragHandle}
            <span>مربع تعليمات</span>
          </div>
          <div className="flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
            {renderMinimalActions('حذف مربع التعليمات')}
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

  const renderBlockOrderControls = (
    block: ContentBlock,
    listBlocks: ContentBlock[],
    idxInList: number,
    deleteTitle: string,
  ) => {
    const canReorder = listBlocks.length > 1;
    const canDelete = question.blocks.length > 1;

    return (
      <>
        {canReorder && (
          <>
            <span
              draggable
              onDragStart={(e) => {
                e.stopPropagation();
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', block.id);
                setDraggedBlockId(block.id);
              }}
              onDragEnd={() => {
                setDraggedBlockId(null);
                setDropTargetBlockId(null);
              }}
              onClick={(e) => e.stopPropagation()}
              title="اسحب لتغيير ترتيب العنصر داخل السؤال"
              className="inline-flex cursor-grab select-none items-center rounded border border-slate-300 bg-white p-0.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 active:cursor-grabbing"
            >
              <GripVertical className="h-3 w-3" />
            </span>
            <button
              type="button"
              title="تحريك لأعلى"
              disabled={idxInList <= 0}
              onClick={(e) => {
                e.stopPropagation();
                const prev = listBlocks[idxInList - 1];
                if (prev) reorderBlock(question.id, block.id, prev.id);
              }}
              className="rounded border border-slate-300 bg-white p-0.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
            >
              <ArrowUp className="h-3 w-3" />
            </button>
            <button
              type="button"
              title="تحريك لأسفل"
              disabled={idxInList < 0 || idxInList >= listBlocks.length - 1}
              onClick={(e) => {
                e.stopPropagation();
                const next = listBlocks[idxInList + 1];
                if (next) reorderBlock(question.id, block.id, next.id);
              }}
              className="rounded border border-slate-300 bg-white p-0.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
            >
              <ArrowDown className="h-3 w-3" />
            </button>
          </>
        )}
        {canDelete && (
          <button
            type="button"
            title={deleteTitle}
            onClick={(e) => {
              e.stopPropagation();
              deleteBlock(question.id, block.id);
            }}
            className="rounded border border-slate-300 bg-white p-0.5 text-rose-600 hover:bg-rose-50"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        )}
      </>
    );
  };

  const renderFigurePlacementControls = (blockId: string) => {
    const isTwoCol = question.layout === 'two-column';
    const side = question.figureSide ?? 'left';
    const setPlacement = (mode: 'right' | 'left' | 'stack') => {
      if (mode === 'stack') {
        updateQuestionFields(question.id, { layout: 'stack' });
      } else {
        updateQuestionFields(question.id, {
          layout: 'two-column',
          figureSide: mode,
        });
      }
      updateBlock(question.id, blockId, { offsetX: 0, offsetY: 0 });
    };

    return (
      <>
        <div
          onClick={(e) => e.stopPropagation()}
          className="inline-flex overflow-hidden rounded border border-slate-300 bg-white text-[10px] font-bold"
          title="تحديد موضع الشكل بالنسبة للنص"
        >
          <button
            type="button"
            onClick={() => setPlacement('right')}
            className={`px-1.5 py-0.5 transition ${
              isTwoCol && side === 'right'
                ? 'bg-teal-700 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            يمين
          </button>
          <button
            type="button"
            onClick={() => setPlacement('left')}
            className={`border-x border-slate-200 px-1.5 py-0.5 transition ${
              isTwoCol && side === 'left'
                ? 'bg-teal-700 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            يسار
          </button>
          <button
            type="button"
            onClick={() => setPlacement('stack')}
            className={`px-1.5 py-0.5 transition ${
              !isTwoCol
                ? 'bg-teal-700 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            مستقل
          </button>
        </div>
        <button
          type="button"
          title="اسحب لنقل الشكل يمين النص أو يساره أو فوقه أو أسفله"
          onPointerDown={(e) => startFigurePlacementDrag(e, blockId)}
          onClick={(e) => e.stopPropagation()}
          className="cursor-move rounded border border-teal-700 bg-white p-0.5 text-teal-700 hover:bg-teal-50"
        >
          <Move className="h-3 w-3" />
        </button>
      </>
    );
  };

  const getBlockDndProps = (blockId: string) => ({
    onDragOver: (e: React.DragEvent<HTMLElement>) => {
      if (!draggedBlockId || draggedBlockId === blockId) return;
      e.preventDefault();
      e.stopPropagation();
      if (dropTargetBlockId !== blockId) {
        setDropTargetBlockId(blockId);
      }
    },
    onDrop: (e: React.DragEvent<HTMLElement>) => {
      if (!draggedBlockId) return;
      e.preventDefault();
      e.stopPropagation();
      if (draggedBlockId !== blockId) {
        reorderBlock(question.id, draggedBlockId, blockId);
      }
      setDraggedBlockId(null);
      setDropTargetBlockId(null);
    },
  });

  const renderContentBlock = (
    block: ContentBlock,
    listBlocks: ContentBlock[],
    idxInList: number,
  ) => {
    const isBlockSelected =
      selectedBlock?.questionId === question.id &&
      selectedBlock?.blockId === block.id;
    const isDropHere =
      dropTargetBlockId === block.id && draggedBlockId !== block.id;
    const dndProps = getBlockDndProps(block.id);

    if (block.type === 'text') {
      const textSizeClass = block.fontSize
        ? TEXT_FONT_OVERRIDE_CLASS[block.fontSize]
        : 'text-[1em]';
      const placement = blockBarPlacement[block.id] ?? 'top';
      return (
        <div
          key={block.id}
          {...dndProps}
          onMouseEnter={(e) =>
            updateBlockBarPlacement(block.id, e.currentTarget)
          }
          onFocus={(e) => updateBlockBarPlacement(block.id, e.currentTarget)}
          style={
            block.fontSizePt ? { fontSize: `${block.fontSizePt}pt` } : undefined
          }
          className={`group/blk relative ${
            isDropHere ? 'border-t-2 border-t-blue-500 pt-1' : ''
          }`}
        >
          <div
            className={`no-print absolute left-0 z-30 flex items-center gap-1 rounded border border-slate-200 bg-white/95 px-1 py-0.5 shadow-sm transition ${
              placement === 'bottom' ? 'top-full mt-0.5' : 'bottom-full mb-0.5'
            } ${
              isBlockSelected
                ? 'opacity-100'
                : 'pointer-events-none opacity-0 group-hover/blk:pointer-events-auto group-hover/blk:opacity-100 focus-within:pointer-events-auto focus-within:opacity-100'
            }`}
          >
            {renderBlockOrderControls(block, listBlocks, idxInList, 'حذف النص')}
            {renderFontSizePill(
              block.fontSizePt,
              (nextPt) =>
                updateBlock(question.id, block.id, { fontSizePt: nextPt }),
              'تغيير حجم خط هذا النص فقط',
              26,
            )}
          </div>
          <RichMathText
            multiline
            value={block.text}
            onFocus={() =>
              selectBlock({ questionId: question.id, blockId: block.id }, true)
            }
            onChange={(nextText) =>
              updateBlock(question.id, block.id, { text: nextText })
            }
            className={`leading-snug text-slate-900 ${textSizeClass}`}
            notationMode={notationMode}
            textNumeralSystem={numeralSystem}
            mathNumeralSystem={mathNumeralSystem}
          />
        </div>
      );
    }

    if (block.type === 'math') {
      const rendered = renderMathToHtml(block.latex, {
        displayMode: block.display === 'block',
        notationMode,
        numeralSystem: mathNumeralSystem,
      });
      const placement = blockBarPlacement[block.id] ?? 'top';
      return (
        <div
          key={block.id}
          {...dndProps}
          onMouseEnter={(e) =>
            updateBlockBarPlacement(block.id, e.currentTarget)
          }
          style={
            block.fontSizePt ? { fontSize: `${block.fontSizePt}pt` } : undefined
          }
          onClick={(e) => {
            e.stopPropagation();
            updateBlockBarPlacement(block.id, e.currentTarget);
            selectBlock({ questionId: question.id, blockId: block.id }, true);
          }}
          onDoubleClick={(e) => {
            e.stopPropagation();
            openEquationEditor({
              kind: 'math-block',
              questionId: question.id,
              blockId: block.id,
            });
          }}
          title="انقر مرتين لفتح محرر المعادلات البصري"
          className={`group/math relative cursor-pointer border px-3 py-1.5 transition print:border-transparent print:bg-transparent ${
            block.display === 'block' ? 'text-center' : 'mx-1 inline-block'
          } ${
            isDropHere ? 'border-t-2 border-t-blue-500' : ''
          } ${
            isBlockSelected
              ? 'border-blue-600 bg-blue-50/40 ring-1 ring-blue-600 print:ring-0'
              : 'border-transparent hover:border-blue-300 hover:bg-slate-50/70'
          }`}
        >
          <div
            className={`no-print absolute right-0 z-20 flex items-center gap-1 rounded border border-slate-200 bg-white/95 px-1 py-0.5 shadow-sm transition ${
              placement === 'bottom' ? 'top-full mt-0.5' : 'bottom-full mb-0.5'
            } ${
              isBlockSelected
                ? 'opacity-100'
                : 'pointer-events-none opacity-0 group-hover/math:pointer-events-auto group-hover/math:opacity-100'
            }`}
          >
            <button
              type="button"
              title="تعديل المعادلة"
              onClick={(e) => {
                e.stopPropagation();
                openEquationEditor({
                  kind: 'math-block',
                  questionId: question.id,
                  blockId: block.id,
                });
              }}
              className="flex items-center gap-1 rounded bg-blue-700 px-1.5 py-0.5 text-[10px] font-bold text-white shadow-xs hover:bg-blue-800"
            >
              <FunctionSquare className="h-3 w-3" />
              <span>تعديل</span>
            </button>
            {renderBlockOrderControls(block, listBlocks, idxInList, 'حذف المعادلة')}
            {renderFontSizePill(
              block.fontSizePt,
              (nextPt) =>
                updateBlock(question.id, block.id, { fontSizePt: nextPt }),
              'تغيير حجم خط هذه المعادلة فقط',
              32,
            )}
          </div>
          <div
            className={notationMode === 'arabic' ? 'math-rtl' : 'math-ltr'}
            dangerouslySetInnerHTML={{ __html: rendered.html }}
          />
        </div>
      );
    }

    if (block.type === 'graph') {
      const graph = generateGraphSvg(block, notationMode, mathNumeralSystem);
      const gAlignClass =
        block.align === 'right'
          ? 'ml-auto mr-0'
          : block.align === 'left'
            ? 'mr-auto ml-0'
            : 'mx-auto';
      return (
        <figure
          key={block.id}
          {...dndProps}
          onClick={(e) => {
            e.stopPropagation();
            selectBlock({ questionId: question.id, blockId: block.id }, true);
          }}
          style={{
            width: block.widthPx ? `${block.widthPx}px` : undefined,
          }}
          title="انقر لتعديل الدالة أو اسحب لتحديد موضعها بجانب النص"
          className={`group/fig relative z-10 ${gAlignClass} ${
            block.widthPx ? '' : DENSITY_FIGURE_WIDTH[density]
          } cursor-pointer border p-0.5 transition print:border-transparent print:bg-transparent ${
            isDropHere ? 'border-t-2 border-t-blue-500' : ''
          } ${
            isBlockSelected
              ? 'border-teal-700 bg-teal-50/15 ring-1 ring-teal-700 print:ring-0'
              : 'border-transparent hover:border-teal-400'
          }`}
        >
          <div
            className={`no-print absolute right-1 top-1 z-20 flex flex-wrap items-center gap-1 rounded border border-slate-200 bg-white/95 px-1 py-0.5 shadow-xs transition ${
              isBlockSelected
                ? 'opacity-100'
                : 'opacity-0 group-hover/fig:opacity-100'
            }`}
          >
            {renderFigurePlacementControls(block.id)}
            {renderBlockOrderControls(block, listBlocks, idxInList, 'حذف الرسم البياني')}
          </div>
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
    const activeWidthPx = isResizingThisFig
      ? figureResizePreview.widthPx
      : (block.widthPx ?? 260);
    const previewBlock: GeometryBlock = {
      ...block,
      widthPx: activeWidthPx,
      heightPx: undefined,
    };
    const geomSvg = generateGeometrySvg(previewBlock, notationMode, mathNumeralSystem);
    const geomAlignClass =
      block.align === 'right'
        ? 'ml-auto mr-0'
        : block.align === 'left'
          ? 'mr-auto ml-0'
          : 'mx-auto';

    return (
      <figure
        key={block.id}
        {...dndProps}
        onClick={(e) => {
          e.stopPropagation();
          selectBlock({ questionId: question.id, blockId: block.id }, true);
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          openGeometryEditor({ questionId: question.id, blockId: block.id });
        }}
        title="انقر مرتين لتعديل الرسم، أو اسحب الزاوية لتكبير/تصغير الشكل مباشرة"
        style={{
          width: `${activeWidthPx}px`,
          maxWidth: '100%',
        }}
        className={`group/fig relative z-10 my-0 ${geomAlignClass} cursor-pointer bg-transparent p-0 transition ${
          isDropHere ? 'border-t-2 border-t-blue-500 pt-1' : ''
        }`}
      >
        <div
          className={`no-print absolute right-0 top-0 z-20 flex flex-wrap items-center gap-1 transition ${
            isBlockSelected
              ? 'opacity-100'
              : 'opacity-0 group-hover/fig:opacity-100'
          }`}
        >
          <button
            type="button"
            title="فتح نافذة الرسم الهندسي الحر"
            onClick={(e) => {
              e.stopPropagation();
              openGeometryEditor({ questionId: question.id, blockId: block.id });
            }}
            className="flex items-center gap-1 rounded bg-teal-700/95 px-1.5 py-0.5 text-[10px] font-bold text-white shadow-xs hover:bg-teal-800"
          >
            <PencilRuler className="h-3 w-3" />
            <span>تعديل الرسم</span>
          </button>
          {renderFigurePlacementControls(block.id)}
          {renderBlockOrderControls(block, listBlocks, idxInList, 'حذف الشكل الهندسي')}
        </div>
        <div
          className="[&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
          dangerouslySetInnerHTML={{ __html: geomSvg }}
        />
        {block.caption && (
          <figcaption className="mt-0.5 text-center text-xs font-medium text-slate-600">
            {formatNumber(block.caption, numeralSystem)}
          </figcaption>
        )}

        {/* Single direct proportional corner-scale grip (hover/selected only) */}
        <div
          onPointerDown={(e) => startGeometryResize(e, block)}
          onClick={(e) => e.stopPropagation()}
          title="اسحب لتكبير أو تصغير الشكل نفسه مباشرة"
          className={`no-print absolute -bottom-1 -left-1 z-20 h-3.5 w-3.5 cursor-nesw-resize rounded-full border-2 border-teal-700 bg-white shadow-xs transition hover:scale-125 ${
            isBlockSelected
              ? 'opacity-100'
              : 'opacity-0 group-hover/fig:opacity-100'
          }`}
        />

        {isResizingThisFig && (
          <div className="no-print absolute bottom-1 right-1 z-20 rounded bg-teal-800 px-1.5 py-0.5 text-[10px] font-bold text-white shadow">
            {formatNumber(activeWidthPx, numeralSystem)} px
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
      {/* MCQ Options (settings live in Sidebar QuestionInspector) */}
      {question.type === 'mcq' && question.mcqOptions && (
        <div className="mt-3 space-y-2.5">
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
                  mcqAlphabet,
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
                  className="w-28 border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    openEquationEditor({
                      kind: 'mcq-option',
                      questionId: question.id,
                      optionId: editingOption.id,
                    })
                  }
                  className="flex items-center gap-1 bg-blue-700 px-2 py-1 text-[11px] font-bold text-white hover:bg-blue-800"
                >
                  <FunctionSquare className="h-3 w-3" />
                  <span>محرر بصري</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setMcqCorrectOption(question.id, editingOption.id)
                  }
                  className={`flex items-center gap-1 border px-2 py-1 text-xs font-semibold transition ${
                    editingOption.isCorrect
                      ? 'border-rose-600 bg-rose-600 text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:border-rose-500 hover:text-rose-700'
                  }`}
                >
                  <Check className="h-3 w-3" />
                  <span>
                    {editingOption.isCorrect
                      ? 'الإجابة الصحيحة'
                      : 'تعيين كإجابة صحيحة'}
                  </span>
                </button>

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
                mcqAlphabet,
              );
              const mathHtml = opt.latex
                ? renderMathToHtml(opt.latex, {
                    displayMode: false,
                    notationMode,
                    numeralSystem: mathNumeralSystem,
                  }).html
                : '';
              const isEditing = editingOptionId === opt.id;
              const hasContent = Boolean(opt.text || opt.latex);
              const showAsCorrect =
                viewMode === 'answer-key' && Boolean(opt.isCorrect);

              return (
                <div
                  key={opt.id}
                  role="button"
                  tabIndex={0}
                  onClick={(e) => {
                    e.stopPropagation();
                    selectQuestion(question.id);
                    setEditingOptionId(opt.id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      selectQuestion(question.id);
                      setEditingOptionId(opt.id);
                    }
                  }}
                  title="انقر لتعديل أو حذف هذا الخيار"
                  className={`min-w-0 cursor-pointer overflow-hidden border px-2 py-1.5 text-right transition ${
                    showAsCorrect
                      ? 'border-rose-500 bg-rose-50/90 font-bold text-rose-800 print:border-rose-500 print:bg-rose-50 print:px-2 print:py-1 print:text-rose-800'
                      : 'print:border-transparent print:bg-transparent print:px-0 print:py-0.5'
                  } ${
                    layoutMode === 'flow'
                      ? 'inline-flex items-center gap-2'
                      : 'flex items-center justify-between gap-2'
                  } ${
                    isEditing
                      ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-600 print:ring-0'
                      : !showAsCorrect
                        ? 'border-slate-200/80 hover:border-blue-400 hover:bg-slate-50/70'
                        : ''
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center border text-xs font-bold ${
                        showAsCorrect
                          ? 'border-rose-600 bg-rose-600 text-white'
                          : 'border-slate-400 text-slate-900'
                      }`}
                    >
                      {badge}
                    </span>

                    <div
                      className={`flex min-w-0 flex-wrap items-center gap-1.5 text-[1em] ${
                        showAsCorrect ? 'text-rose-800' : 'text-slate-900'
                      }`}
                    >
                      {opt.text ? (
                        <RichMathText
                          readOnly
                          value={opt.text}
                          onChange={() => {}}
                          notationMode={notationMode}
                          textNumeralSystem={numeralSystem}
                          mathNumeralSystem={mathNumeralSystem}
                        />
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
                  </div>

                  {viewMode === 'answer-key' && (
                    <button
                      type="button"
                      title={
                        opt.isCorrect
                          ? 'إلغاء تحديد كإجابة صحيحة'
                          : 'تحديد كإجابة صحيحة'
                      }
                      onClick={(e) => {
                        e.stopPropagation();
                        setMcqCorrectOption(question.id, opt.id);
                      }}
                      className={`no-print shrink-0 border p-1 transition ${
                        opt.isCorrect
                          ? 'border-rose-600 bg-rose-600 text-white'
                          : 'border-slate-300 bg-white text-slate-400 hover:border-rose-500 hover:text-rose-600'
                      }`}
                    >
                      <Check className="h-3 w-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* True / False Table (settings live in Sidebar QuestionInspector) */}
      {question.type === 'true-false' && question.trueFalseItems && (() => {
        const tfStyle = question.trueFalseStyle ?? 'two-col';
        return (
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
                  {tfStyle === 'single-col' ? (
                    <th className="w-20 border border-slate-800 px-2 py-1.5 text-center font-bold">
                      الإجابة
                    </th>
                  ) : (
                    <>
                      <th className="w-14 border border-slate-800 px-2 py-1.5 text-center font-bold">
                        صح
                      </th>
                      <th className="w-14 border border-slate-800 px-2 py-1.5 text-center font-bold">
                        خطأ
                      </th>
                    </>
                  )}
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
                      <RichMathText
                        value={item.statement}
                        onChange={(val) =>
                          updateTrueFalseItem(question.id, item.id, val)
                        }
                        className="text-[1em] text-slate-900"
                        notationMode={notationMode}
                        textNumeralSystem={numeralSystem}
                        mathNumeralSystem={mathNumeralSystem}
                      />
                    </td>
                    {tfStyle === 'single-col' ? (
                      <td
                        onClick={(e) => {
                          if (viewMode !== 'answer-key') return;
                          e.stopPropagation();
                          const next =
                            item.correctAnswer === undefined
                              ? true
                              : item.correctAnswer === true
                                ? false
                                : undefined;
                          setTrueFalseAnswer(question.id, item.id, next);
                        }}
                        title={
                          viewMode === 'answer-key'
                            ? 'انقر للتبديل: صح ← خطأ ← فارغ'
                            : undefined
                        }
                        className={`border border-slate-800 px-2 py-1.5 text-center text-sm ${
                          viewMode === 'answer-key'
                            ? 'cursor-pointer hover:bg-rose-50'
                            : 'text-slate-700'
                        }`}
                      >
                        {viewMode === 'answer-key' ? (
                          item.correctAnswer === true ? (
                            <span className="font-bold text-rose-700">صح</span>
                          ) : item.correctAnswer === false ? (
                            <span className="font-bold text-rose-700">خطأ</span>
                          ) : (
                            <span className="no-print text-xs text-slate-400">
                              حدد...
                            </span>
                          )
                        ) : (
                          '(   )'
                        )}
                      </td>
                    ) : (
                      <>
                        <td
                          onClick={(e) => {
                            if (viewMode !== 'answer-key') return;
                            e.stopPropagation();
                            setTrueFalseAnswer(
                              question.id,
                              item.id,
                              item.correctAnswer === true ? undefined : true,
                            );
                          }}
                          title={
                            viewMode === 'answer-key'
                              ? 'انقر لتحديد الإجابة: صح'
                              : undefined
                          }
                          className={`border border-slate-800 px-2 py-1.5 text-center text-sm ${
                            viewMode === 'answer-key'
                              ? 'cursor-pointer hover:bg-rose-50'
                              : 'text-slate-800'
                          }`}
                        >
                          {viewMode === 'answer-key' &&
                          item.correctAnswer === true ? (
                            <span className="font-bold text-rose-700">✓ صح</span>
                          ) : (
                            '☐'
                          )}
                        </td>
                        <td
                          onClick={(e) => {
                            if (viewMode !== 'answer-key') return;
                            e.stopPropagation();
                            setTrueFalseAnswer(
                              question.id,
                              item.id,
                              item.correctAnswer === false ? undefined : false,
                            );
                          }}
                          title={
                            viewMode === 'answer-key'
                              ? 'انقر لتحديد الإجابة: خطأ'
                              : undefined
                          }
                          className={`border border-slate-800 px-2 py-1.5 text-center text-sm ${
                            viewMode === 'answer-key'
                              ? 'cursor-pointer hover:bg-rose-50'
                              : 'text-slate-800'
                          }`}
                        >
                          {viewMode === 'answer-key' &&
                          item.correctAnswer === false ? (
                            <span className="font-bold text-rose-700">✗ خطأ</span>
                          ) : (
                            '☐'
                          )}
                        </td>
                      </>
                    )}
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
        );
      })()}

      {/* Grouped MCQ Table */}
      {question.type === 'mcq-group' && (
        <div className="mt-2">
          <McqGroupCard question={question} isSelected={isQuestionSelected} />
        </div>
      )}

      {/* Matching Table */}
      {question.type === 'matching' && (
        <div className="mt-2">
          <MatchingCard question={question} isSelected={isQuestionSelected} />
        </div>
      )}

      {/* Fill in the Blank */}
      {question.type === 'fill-blank' && (
        <div className="mt-2">
          <FillBlankCard question={question} isSelected={isQuestionSelected} />
        </div>
      )}

      {/* Essay Answer Key vs Dotted Student Answer Lines */}
      {question.type === 'essay' && viewMode === 'answer-key' && (
        <div className="mt-3 border-r-4 border-rose-600 bg-rose-50/70 p-2.5 text-sm text-rose-900 print:bg-rose-50">
          <div className="mb-1 text-xs font-bold text-rose-800">
            الإجابة النموذجية:
          </div>
          <RichMathText
            multiline
            value={question.modelAnswer ?? ''}
            onChange={(val) => updateQuestionModelAnswer(question.id, val)}
            placeholder="أضف الإجابة النموذجية أو خطوات الحل المختصرة..."
            className="text-rose-900"
            notationMode={notationMode}
            textNumeralSystem={numeralSystem}
            mathNumeralSystem={mathNumeralSystem}
          />
        </div>
      )}

      {question.type === 'essay' &&
        viewMode === 'student' &&
        showAnswerLines &&
        (question.answerLines ?? 0) > 0 && (
        <div className={DENSITY_ANSWER_SPACE[density]}>
          {Array.from({ length: question.answerLines ?? 0 }).map((_, i) => (
            <div
              key={i}
              className="h-3 border-b border-dotted border-slate-400"
            />
          ))}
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
      {figureDropZone && (
        <div
          className={`no-print pointer-events-none absolute z-30 flex items-center justify-center border-2 border-dashed border-teal-600 bg-teal-100/55 text-xs font-bold text-teal-900 ${
            figureDropZone.zone === 'left'
              ? 'bottom-2 left-2 top-8 w-[34%]'
              : figureDropZone.zone === 'right'
                ? 'bottom-2 right-2 top-8 w-[34%]'
                : figureDropZone.zone === 'top'
                  ? 'left-2 right-2 top-8 h-16'
                  : 'bottom-2 left-2 right-2 h-16'
          }`}
        >
          <span>
            {figureDropZone.zone === 'left'
              ? 'وضع الشكل يسار النص (يتقلص النص يميناً)'
              : figureDropZone.zone === 'right'
                ? 'وضع الشكل يمين النص (يتقلص النص يساراً)'
                : figureDropZone.zone === 'top'
                  ? 'وضع الشكل أعلى النص'
                  : 'وضع الشكل أسفل النص'}
          </span>
        </div>
      )}

      {/* Question Header Row */}
      <div className={`${DENSITY_HEADER_MB[density]} flex flex-wrap items-center justify-between gap-2`}>
        <div className="flex items-center gap-2">
          {dragHandle}
          {(() => {
            const defaultHeading = `السؤال ${ordinal}:`;
            const headingValue = question.titleText ?? defaultHeading;
            const headingStyle: React.CSSProperties | undefined =
              question.titleFontSizePt
                ? { fontSize: `${question.titleFontSizePt}pt` }
                : undefined;
            return (
              <>
                <div
                  style={headingStyle}
                  className="no-print inline-grid max-w-full items-center text-[1.03em] font-bold text-slate-950"
                >
                  <span
                    aria-hidden
                    className="invisible col-start-1 row-start-1 whitespace-pre px-1"
                  >
                    {headingValue || defaultHeading}
                  </span>
                  <input
                    type="text"
                    value={headingValue}
                    onClick={(e) => {
                      e.stopPropagation();
                      selectQuestionHeading(question.id);
                    }}
                    onFocus={(e) => {
                      e.stopPropagation();
                      selectQuestionHeading(question.id);
                    }}
                    onChange={(e) =>
                      updateQuestionFields(question.id, {
                        titleText: e.target.value,
                      })
                    }
                    placeholder={defaultHeading}
                    title="انقر لتعديل عبارة رقم السؤال"
                    className="col-start-1 row-start-1 w-full min-w-[3ch] rounded-xs bg-transparent px-1 font-bold text-slate-950 hover:bg-blue-50/40 focus:bg-blue-50/70 focus:outline-none"
                  />
                </div>
                {headingValue.trim() !== '' && (
                  <h3
                    style={headingStyle}
                    className="hidden text-[1.03em] font-bold text-slate-950 print:block"
                  >
                    {formatNumber(headingValue, numeralSystem)}
                  </h3>
                )}
              </>
            );
          })()}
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

        {/* Minimal Question Action Strip (full controls in Sidebar QuestionInspector) */}
        <div
          className={`no-print flex items-center gap-1 transition ${
            isQuestionSelected
              ? 'opacity-100'
              : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
          }`}
        >
          {renderMinimalActions('حذف السؤال')}
        </div>
      </div>

      {/* Content Blocks (2-Column vs Stacked) */}
      {useTwoColumn ? (
        <div
          className={`flex items-start gap-3 ${
            question.figureSide === 'right' ? 'flex-row-reverse' : 'flex-row'
          }`}
        >
          <div className={`min-w-0 flex-1 ${DENSITY_BLOCK_SPACE[density]}`}>
            {textMathBlocks.map((b, bIdx) =>
              renderContentBlock(b, textMathBlocks, bIdx),
            )}
            {interactiveSection}
          </div>
          <div
            className={`relative z-10 max-w-[65%] shrink-0 ${DENSITY_BLOCK_SPACE[density]}`}
          >
            {visualBlocks.map((b, bIdx) =>
              renderContentBlock(b, visualBlocks, bIdx),
            )}
          </div>
        </div>
      ) : (
        <>
          <div className={DENSITY_BLOCK_SPACE[density]}>
            {question.blocks.map((b, bIdx) =>
              renderContentBlock(b, question.blocks, bIdx),
            )}
          </div>
          {interactiveSection}
        </>
      )}
    </article>
  );
};
