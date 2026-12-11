import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  CheckCircle2,
  CheckSquare,
  Columns2,
  FileText,
  FunctionSquare,
  Heading2,
  Info,
  LineChart,
  Link2,
  ListChecks,
  PanelTop,
  PenLine,
  PlusCircle,
  Scissors,
  SlidersHorizontal,
  Table,
  TableProperties,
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
  type ExamDensity,
  type PageBlockPreset,
} from '../../types/exam';
import { PAGE_BLOCK_PRESETS } from '../editor/pagePresets';
import { GeometryInspector } from '../geometry/GeometryInspector';
import { GraphInspector } from '../graph/GraphInspector';
import { ArabicMathKeyboard } from '../math/ArabicMathKeyboard';
import { QuestionInspector } from './QuestionInspector';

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

const BLOCK_FOCUS_LABEL: Record<'text' | 'math' | 'graph' | 'geometry', string> = {
  text: 'تحرير الفقرة النصية',
  math: 'تحرير المعادلة الرياضية',
  graph: 'تحرير راسم الدالة',
  geometry: 'تحرير الشكل الهندسي',
};

const PRESET_ICON: Record<PageBlockPreset, React.ReactNode> = {
  essay: <FileText className="h-4 w-4 text-blue-700" />,
  mcq: <CheckSquare className="h-4 w-4 text-teal-700" />,
  'mcq-group': <ListChecks className="h-4 w-4 text-teal-700" />,
  'true-false': <CheckCircle2 className="h-4 w-4 text-blue-700" />,
  matching: <Link2 className="h-4 w-4 text-teal-700" />,
  'fill-blank': <PenLine className="h-4 w-4 text-blue-700" />,
  'two-column-geometry': <Columns2 className="h-4 w-4 text-teal-700" />,
  'exam-header': <PanelTop className="h-4 w-4 text-blue-700" />,
  'grading-table': <TableProperties className="h-4 w-4 text-slate-700" />,
  'custom-table': <Table className="h-4 w-4 text-teal-700" />,
  'section-header': <Heading2 className="h-4 w-4 text-slate-700" />,
  instructions: <Info className="h-4 w-4 text-slate-700" />,
  'page-break': <Scissors className="h-4 w-4 text-slate-700" />,
};

export const Sidebar: React.FC = () => {
  const doc = useExamStore((s) => s.document);
  const questionBank = useExamStore((s) => s.questionBank);
  const selectedQuestionId = useExamStore((s) => s.selectedQuestionId);
  const selectedBlock = useExamStore((s) => s.selectedBlock);
  const editTarget = useExamStore((s) => s.editTarget);
  const activeSidebarTab = useExamStore((s) => s.activeSidebarTab);

  const setActiveSidebarTab = useExamStore((s) => s.setActiveSidebarTab);
  const selectQuestion = useExamStore((s) => s.selectQuestion);
  const setActiveDrag = useExamStore((s) => s.setActiveDrag);
  const insertPageBlock = useExamStore((s) => s.insertPageBlock);
  const addBlock = useExamStore((s) => s.addBlock);
  const updateBlock = useExamStore((s) => s.updateBlock);
  const reorderBlock = useExamStore((s) => s.reorderBlock);
  const deleteBlock = useExamStore((s) => s.deleteBlock);
  const updateQuestionFields = useExamStore((s) => s.updateQuestionFields);
  const updateSettings = useExamStore((s) => s.updateSettings);
  const insertQuestionFromBank = useExamStore((s) => s.insertQuestionFromBank);
  const deleteBankQuestion = useExamStore((s) => s.deleteBankQuestion);
  const openGeometryEditor = useExamStore((s) => s.openGeometryEditor);
  const openEquationEditor = useExamStore((s) => s.openEquationEditor);

  const selectedQ = doc.questions.find((q) => q.id === selectedQuestionId);
  const targetQuestion =
    selectedQ && isGradedQuestion(selectedQ.type)
      ? selectedQ
      : doc.questions.find((q) => isGradedQuestion(q.type));

  const activeBlockObj = selectedBlock
    ? doc.questions
        .find((q) => q.id === selectedBlock.questionId)
        ?.blocks.find((b) => b.id === selectedBlock.blockId)
    : undefined;

  const insertBlockIntoTarget = (
    type: 'text' | 'math' | 'graph' | 'geometry',
  ) => {
    if (!targetQuestion) {
      insertPageBlock('essay');
      return;
    }

    if (type === 'text') {
      addBlock(targetQuestion.id, {
        id: createId('blk'),
        type: 'text',
        text: 'نص توضيحي إضافي للسؤال...',
      });
    } else if (type === 'math') {
      openEquationEditor({
        kind: 'new-math-block',
        questionId: targetQuestion.id,
      });
    } else if (type === 'graph') {
      addBlock(targetQuestion.id, {
        id: createId('blk'),
        type: 'graph',
        expression: 'س^2 - 4س + 3',
        xMin: -2,
        xMax: 6,
        yMin: -3,
        yMax: 6,
        showGrid: true,
        showIntercepts: true,
        caption: 'تمثيل بياني للدالة',
      });
    } else {
      const blkId = createId('blk');
      addBlock(targetQuestion.id, {
        id: blkId,
        type: 'geometry',
        scene: createStarterScene('right-triangle', doc.settings.notationMode),
      });
      openGeometryEditor({ questionId: targetQuestion.id, blockId: blkId });
    }
  };

  const targetQIndex = targetQuestion
    ? doc.questions
        .filter((q) => isGradedQuestion(q.type))
        .findIndex((q) => q.id === targetQuestion.id) + 1
    : 0;

  const questionPresets = PAGE_BLOCK_PRESETS.filter(
    (p) => p.category === 'question',
  );
  const layoutPresets = PAGE_BLOCK_PRESETS.filter(
    (p) => p.category === 'layout',
  );

  const handlePaletteDragStart = (
    e: React.DragEvent<HTMLDivElement>,
    preset: PageBlockPreset,
  ) => {
    setActiveDrag({ kind: 'palette', preset });
    e.dataTransfer.setData('text/plain', `palette:${preset}`);
    e.dataTransfer.setData('application/x-amath-palette', preset);
    e.dataTransfer.effectAllowed = 'copy';
  };

  const handlePaletteDragEnd = () => {
    setActiveDrag(null);
  };

  return (
    <aside className="no-print flex w-full shrink-0 flex-col border-l border-slate-300 bg-white lg:w-[350px] xl:w-[375px]">
      {/* Tabs Header */}
      <div className="grid grid-cols-3 border-b border-slate-200 bg-slate-50">
        <button
          type="button"
          onClick={() => setActiveSidebarTab('add')}
          className={`flex items-center justify-center gap-1.5 border-b-2 py-2.5 text-xs font-bold transition ${
            activeSidebarTab === 'add'
              ? 'border-blue-700 bg-white text-blue-800'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <PlusCircle className="h-3.5 w-3.5" />
          <span>إضافة</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveSidebarTab('edit')}
          className={`flex items-center justify-center gap-1.5 border-b-2 py-2.5 text-xs font-bold transition ${
            activeSidebarTab === 'edit'
              ? 'border-blue-700 bg-white text-blue-800'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>تحرير</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveSidebarTab('bank')}
          className={`flex items-center justify-center gap-1.5 border-b-2 py-2.5 text-xs font-bold transition ${
            activeSidebarTab === 'bank'
              ? 'border-blue-700 bg-white text-blue-800'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <Bookmark className="h-3.5 w-3.5" />
          <span>
            بنك أسئلتي ({formatNumber(questionBank.length, doc.settings.numeralSystem)})
          </span>
        </button>
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-4">
        {activeSidebarTab === 'add' && (
          <div className="space-y-5">
            {/* Page Builder Question Blocks (Click or Drag & Drop) */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wide text-slate-600">
                  مكتبة بلوكات الأسئلة
                </h2>
                <span className="text-[10px] font-medium text-slate-400">
                  انقر أو اسحب للورقة
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {questionPresets.map((item) => (
                  <div
                    key={item.preset}
                    role="button"
                    tabIndex={0}
                    draggable
                    onDragStart={(e) => handlePaletteDragStart(e, item.preset)}
                    onDragEnd={handlePaletteDragEnd}
                    onClick={() => insertPageBlock(item.preset)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        insertPageBlock(item.preset);
                      }
                    }}
                    className={`flex flex-col items-center gap-1.5 border p-2.5 text-center transition select-none cursor-grab active:cursor-grabbing ${
                      item.tone === 'teal'
                        ? 'border-teal-200 bg-teal-50/70 hover:border-teal-700 hover:bg-teal-100/70'
                        : 'border-blue-200 bg-blue-50/70 hover:border-blue-600 hover:bg-blue-100/70'
                    }`}
                  >
                    {PRESET_ICON[item.preset]}
                    <span
                      className={`text-xs font-bold ${
                        item.tone === 'teal' ? 'text-teal-900' : 'text-blue-900'
                      }`}
                    >
                      {item.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Page Layout Blocks */}
            <div className="border-t border-slate-200 pt-4">
              <h2 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-600">
                بلوكات تنسيق الصفحة
              </h2>
              <div className="grid grid-cols-2 gap-1.5">
                {layoutPresets.map((item) => (
                  <div
                    key={item.preset}
                    role="button"
                    tabIndex={0}
                    draggable
                    onDragStart={(e) => handlePaletteDragStart(e, item.preset)}
                    onDragEnd={handlePaletteDragEnd}
                    onClick={() => insertPageBlock(item.preset)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        insertPageBlock(item.preset);
                      }
                    }}
                    className="flex flex-col items-center gap-1 border border-slate-300 bg-slate-50 px-2 py-2 text-center transition select-none hover:border-blue-600 hover:bg-blue-50 cursor-grab active:cursor-grabbing"
                  >
                    {PRESET_ICON[item.preset]}
                    <span className="text-[11px] font-semibold text-slate-800 leading-tight">
                      {item.shortLabel}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Insert Content Block into Selected Question */}
            <div className="border-t border-slate-200 pt-4">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wide text-slate-600">
                  إدراج كتلة داخل السؤال المحدد
                </h2>
                {targetQIndex > 0 && (
                  <span className="bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                    السؤال {formatNumber(targetQIndex, doc.settings.numeralSystem)}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => insertBlockIntoTarget('text')}
                  className="flex items-center gap-2 border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-800 transition hover:border-blue-600 hover:bg-blue-50"
                >
                  <Type className="h-4 w-4 text-slate-600" />
                  <span>فقرة نصية</span>
                </button>
                <button
                  type="button"
                  onClick={() => insertBlockIntoTarget('math')}
                  className="flex items-center gap-2 border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-800 transition hover:border-blue-600 hover:bg-blue-50"
                >
                  <FunctionSquare className="h-4 w-4 text-blue-700" />
                  <span>معادلة رياضية</span>
                </button>
                <button
                  type="button"
                  onClick={() => insertBlockIntoTarget('graph')}
                  className="flex items-center gap-2 border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-800 transition hover:border-teal-700 hover:bg-teal-50"
                >
                  <LineChart className="h-4 w-4 text-teal-700" />
                  <span>راسم دالة</span>
                </button>
                <button
                  type="button"
                  onClick={() => insertBlockIntoTarget('geometry')}
                  className="flex items-center gap-2 border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-800 transition hover:border-teal-700 hover:bg-teal-50"
                >
                  <Triangle className="h-4 w-4 text-teal-700" />
                  <span>شكل هندسي</span>
                </button>
              </div>
            </div>

            {/* Paper Display Options */}
            <div className="border-t border-slate-200 pt-4 space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wide text-slate-600">
                إعدادات الورقة والطباعة
              </h2>

              {/* Paper Font Size */}
              <div>
                <span className="mb-1 block text-[11px] font-semibold text-slate-600">
                  حجم خط الورقة (pt)
                </span>
                <div className="grid grid-cols-4 border border-slate-300 bg-white text-[11px]">
                  {(
                    [
                      [10, '١٠pt'],
                      [12, '١٢pt'],
                      [14, '١٤pt'],
                      [16, '١٦pt'],
                    ] as Array<[number, string]>
                  ).map(([ptVal, lbl]) => {
                    const active = resolveFontSizePt(doc.settings) === ptVal;
                    return (
                      <button
                        key={ptVal}
                        type="button"
                        onClick={() => updateSettings({ fontSizePt: ptVal })}
                        className={`py-1 font-semibold transition ${
                          active
                            ? 'bg-blue-700 text-white'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {lbl}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Paper Spacing Density */}
              <div>
                <span className="mb-1 block text-[11px] font-semibold text-slate-600">
                  تباعد الورقة (كثافة الأسئلة)
                </span>
                <div className="grid grid-cols-3 border border-slate-300 bg-white text-[11px]">
                  {(
                    [
                      ['compact', 'مدمج (٥+ أسئلة)'],
                      ['normal', 'عادي'],
                      ['relaxed', 'مريح'],
                    ] as Array<[ExamDensity, string]>
                  ).map(([val, lbl]) => {
                    const active = (doc.settings.density ?? 'compact') === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => updateSettings({ density: val })}
                        className={`py-1 font-semibold transition ${
                          active
                            ? 'bg-teal-700 text-white'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {lbl}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={doc.settings.showPoints}
                  onChange={(e) =>
                    updateSettings({ showPoints: e.target.checked })
                  }
                  className="accent-blue-700"
                />
                <span>إظهار توزيع الدرجات بجانب كل سؤال</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={doc.settings.showAnswerLines}
                  onChange={(e) =>
                    updateSettings({ showAnswerLines: e.target.checked })
                  }
                  className="accent-teal-700"
                />
                <span>إظهار سطور الإجابة المنقّطة للأسئلة المقالية</span>
              </label>
            </div>
          </div>
        )}

        {activeSidebarTab === 'edit' && (
          <div className="space-y-3">
            {!selectedQ ? (
              <div className="border border-dashed border-slate-300 bg-slate-50 p-5 text-center">
                <p className="text-xs font-semibold text-slate-700">
                  انقر على أي سؤال أو عنصر في ورقة A4 لتحريره هنا، أو أضف سؤالاً جديداً من تبويب «إضافة».
                </p>
              </div>
            ) : editTarget === 'heading' ? (() => {
              const gradedList = doc.questions.filter((q) =>
                isGradedQuestion(q.type),
              );
              const gradedNum =
                gradedList.findIndex((q) => q.id === selectedQ.id) + 1;
              const defaultOrdinal =
                ARABIC_ORDINALS[gradedNum - 1] ??
                `رقم ${formatNumber(gradedNum, doc.settings.numeralSystem)}`;
              const defaultHeading = `السؤال ${defaultOrdinal}:`;
              const pageFontPt = resolveFontSizePt(doc.settings);

              return (
                <div className="space-y-3">
                  <div className="flex items-center justify-between border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px]">
                    <span className="font-bold text-slate-800">
                      عبارة رقم السؤال
                    </span>
                    <button
                      type="button"
                      onClick={() => selectQuestion(selectedQ.id, true)}
                      className="font-bold text-blue-700 hover:underline"
                    >
                      ← إعدادات السؤال
                    </button>
                  </div>

                  <div className="space-y-3 border border-slate-200 bg-slate-50/70 p-3">
                    <div>
                      <span className="mb-1 block text-[11px] font-semibold text-slate-600">
                        نص عبارة رقم السؤال:
                      </span>
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          value={selectedQ.titleText ?? defaultHeading}
                          onChange={(e) =>
                            updateQuestionFields(selectedQ.id, {
                              titleText: e.target.value,
                            })
                          }
                          placeholder={defaultHeading}
                          className="min-w-0 flex-1 border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 focus:border-blue-600 focus:outline-none"
                        />
                        {selectedQ.titleText !== undefined && (
                          <button
                            type="button"
                            title="إرجاع الترقيم التلقائي"
                            onClick={() =>
                              updateQuestionFields(selectedQ.id, {
                                titleText: undefined,
                              })
                            }
                            className="border border-rose-200 bg-rose-50 px-2 py-1.5 text-rose-600 hover:bg-rose-100"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div>
                      <span className="mb-1 block text-[11px] font-semibold text-slate-600">
                        حجم خط عبارة السؤال:
                      </span>
                      <div className="flex items-center gap-1 border border-slate-300 bg-white p-1 text-xs">
                        <button
                          type="button"
                          title="تصغير خط عبارة السؤال"
                          onClick={() =>
                            updateQuestionFields(selectedQ.id, {
                              titleFontSizePt: Math.max(
                                8,
                                (selectedQ.titleFontSizePt ??
                                  selectedQ.fontSizePt ??
                                  pageFontPt) - 1,
                              ),
                            })
                          }
                          className="border border-slate-200 bg-slate-50 px-2 py-0.5 font-bold text-slate-700 hover:bg-slate-100"
                        >
                          أ−
                        </button>
                        <select
                          value={selectedQ.titleFontSizePt ?? ''}
                          onChange={(e) =>
                            updateQuestionFields(selectedQ.id, {
                              titleFontSizePt: e.target.value
                                ? Number(e.target.value)
                                : undefined,
                            })
                          }
                          className="min-w-0 flex-1 border border-slate-300 bg-white px-1.5 py-0.5 text-[11px] font-bold text-slate-900"
                        >
                          <option value="">تلقائي (تابع للسؤال)</option>
                          {[8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28].map(
                            (pt) => (
                              <option key={pt} value={pt}>
                                {pt}pt
                              </option>
                            ),
                          )}
                        </select>
                        <button
                          type="button"
                          title="تكبير خط عبارة السؤال"
                          onClick={() =>
                            updateQuestionFields(selectedQ.id, {
                              titleFontSizePt: Math.min(
                                28,
                                (selectedQ.titleFontSizePt ??
                                  selectedQ.fontSizePt ??
                                  pageFontPt) + 1,
                              ),
                            })
                          }
                          className="border border-slate-200 bg-slate-50 px-2 py-0.5 font-bold text-slate-700 hover:bg-slate-100"
                        >
                          أ+
                        </button>
                        {selectedQ.titleFontSizePt !== undefined && (
                          <button
                            type="button"
                            title="إرجاع لحجم خط السؤال"
                            onClick={() =>
                              updateQuestionFields(selectedQ.id, {
                                titleFontSizePt: undefined,
                              })
                            }
                            className="border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-rose-600 hover:bg-rose-100"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })() : editTarget === 'block' &&
              activeBlockObj &&
              selectedBlock?.questionId === selectedQ.id ? (() => {
              const blkIdx = selectedQ.blocks.findIndex(
                (b) => b.id === activeBlockObj.id,
              );
              return (
                <div className="space-y-3">
                  <div className="flex items-center justify-between border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px]">
                    <span className="font-bold text-slate-800">
                      {BLOCK_FOCUS_LABEL[activeBlockObj.type]}
                    </span>
                    <button
                      type="button"
                      onClick={() => selectQuestion(selectedQ.id, true)}
                      className="font-bold text-blue-700 hover:underline"
                    >
                      ← إعدادات السؤال
                    </button>
                  </div>

                  {activeBlockObj.type === 'text' ? (
                    <div className="space-y-3 border border-slate-200 bg-slate-50/70 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-700">
                          الفقرة النصية
                        </span>
                        <div className="flex items-center gap-1">
                          {selectedQ.blocks.length > 1 && (
                            <>
                              <button
                                type="button"
                                title="تحريك لأعلى"
                                disabled={blkIdx <= 0}
                                onClick={() => {
                                  const prev = selectedQ.blocks[blkIdx - 1];
                                  if (prev) {
                                    reorderBlock(
                                      selectedQ.id,
                                      activeBlockObj.id,
                                      prev.id,
                                    );
                                  }
                                }}
                                className="border border-slate-300 bg-white p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-35"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                title="تحريك لأسفل"
                                disabled={
                                  blkIdx === -1 ||
                                  blkIdx >= selectedQ.blocks.length - 1
                                }
                                onClick={() => {
                                  const next = selectedQ.blocks[blkIdx + 1];
                                  if (next) {
                                    reorderBlock(
                                      selectedQ.id,
                                      activeBlockObj.id,
                                      next.id,
                                    );
                                  }
                                }}
                                className="border border-slate-300 bg-white p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-35"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                title="حذف الفقرة"
                                onClick={() =>
                                  deleteBlock(
                                    selectedBlock.questionId,
                                    activeBlockObj.id,
                                  )
                                }
                                className="border border-slate-300 bg-white p-1 text-rose-600 hover:bg-rose-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                      <textarea
                        rows={5}
                        value={activeBlockObj.text}
                        onChange={(e) =>
                          updateBlock(
                            selectedBlock.questionId,
                            activeBlockObj.id,
                            {
                              text: e.target.value,
                            },
                          )
                        }
                        className="w-full border border-slate-300 bg-white p-2.5 text-sm leading-relaxed text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                      <div>
                        <span className="mb-1 block text-[11px] font-semibold text-slate-600">
                          حجم خط هذه الفقرة
                        </span>
                        <div className="flex items-center gap-1 border border-slate-300 bg-white p-1 text-xs">
                          <button
                            type="button"
                            onClick={() =>
                              updateBlock(
                                selectedBlock.questionId,
                                activeBlockObj.id,
                                {
                                  fontSizePt: Math.max(
                                    8,
                                    (activeBlockObj.fontSizePt ??
                                      resolveFontSizePt(doc.settings)) - 1,
                                  ),
                                },
                              )
                            }
                            className="border border-slate-200 bg-slate-50 px-2 py-0.5 font-bold text-slate-700 hover:bg-slate-100"
                          >
                            أ−
                          </button>
                          <select
                            value={activeBlockObj.fontSizePt ?? ''}
                            onChange={(e) =>
                              updateBlock(
                                selectedBlock.questionId,
                                activeBlockObj.id,
                                {
                                  fontSizePt: e.target.value
                                    ? Number(e.target.value)
                                    : undefined,
                                },
                              )
                            }
                            className="min-w-0 flex-1 border border-slate-300 bg-white px-1.5 py-0.5 text-[11px] font-bold text-slate-900"
                          >
                            <option value="">تلقائي (خط الصفحة)</option>
                            {[9, 10, 11, 12, 13, 14, 16, 18, 20, 24].map(
                              (pt) => (
                                <option key={pt} value={pt}>
                                  {pt}pt
                                </option>
                              ),
                            )}
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              updateBlock(
                                selectedBlock.questionId,
                                activeBlockObj.id,
                                {
                                  fontSizePt: Math.min(
                                    26,
                                    (activeBlockObj.fontSizePt ??
                                      resolveFontSizePt(doc.settings)) + 1,
                                  ),
                                },
                              )
                            }
                            className="border border-slate-200 bg-slate-50 px-2 py-0.5 font-bold text-slate-700 hover:bg-slate-100"
                          >
                            أ+
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : activeBlockObj.type === 'math' ? (
                    <ArabicMathKeyboard
                      questionId={selectedBlock.questionId}
                      block={activeBlockObj}
                    />
                  ) : activeBlockObj.type === 'graph' ? (
                    <GraphInspector
                      questionId={selectedBlock.questionId}
                      block={activeBlockObj}
                    />
                  ) : (
                    <GeometryInspector
                      questionId={selectedBlock.questionId}
                      block={activeBlockObj}
                    />
                  )}
                </div>
              );
            })() : (
              <QuestionInspector question={selectedQ} />
            )}
          </div>
        )}

        {activeSidebarTab === 'bank' && (
          <div className="space-y-3">
            <p className="text-xs text-slate-600">
              احفظ أي سؤال من الورقة عبر أيقونة الحفظ لإعادة استخدامه لاحقاً في امتحانات أخرى (محفوظ محلياً بدون إنترنت).
            </p>
            {questionBank.length === 0 ? (
              <div className="border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-xs text-slate-500">
                بنك الأسئلة فارغ حالياً.
              </div>
            ) : (
              <div className="space-y-2">
                {questionBank.map((item) => (
                  <div
                    key={item.id}
                    className="border border-slate-200 bg-slate-50/60 p-3 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-bold text-slate-800 leading-snug">
                        {item.label}
                      </p>
                      <span className="shrink-0 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 border border-slate-200">
                        {item.question.type === 'mcq' ? 'اختياري' : 'مقالي'} •{' '}
                        {formatNumber(
                          item.question.points,
                          doc.settings.numeralSystem,
                        )}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => insertQuestionFromBank(item.id)}
                        className="bg-blue-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-800"
                      >
                        إدراج في الامتحان
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteBankQuestion(item.id)}
                        className="text-[11px] text-rose-600 hover:text-rose-700"
                      >
                        إزالة
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
