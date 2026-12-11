import React from 'react';
import { Check, LineChart, PencilRuler, Plus, Trash2, Triangle, X } from 'lucide-react';
import { formatMcqLabel } from '../../../engines/export/docxExporter';
import { createStarterScene } from '../../../engines/geometry/scene';
import { generateGeometrySvg } from '../../../engines/geometry/templates';
import { generateGraphSvg } from '../../../engines/graph/plotSvg';
import { renderMathToHtml } from '../../../engines/math/mathRenderer';
import { formatNumber } from '../../../engines/math/rtlMapper';
import { createId, useExamStore } from '../../../store/useExamStore';
import type {
  ExamQuestion,
  GeometryBlock,
  GraphBlock,
} from '../../../types/exam';
import { RichMathText } from '../../math/RichMathText';

interface McqGroupCardProps {
  question: ExamQuestion;
  isSelected?: boolean;
}

export const McqGroupCard: React.FC<McqGroupCardProps> = ({
  question,
  isSelected = false,
}) => {
  const settings = useExamStore((s) => s.document.settings);
  const viewMode = useExamStore((s) => s.viewMode);

  const updateQuestionFields = useExamStore((s) => s.updateQuestionFields);
  const addMcqGroupItem = useExamStore((s) => s.addMcqGroupItem);
  const updateMcqGroupItem = useExamStore((s) => s.updateMcqGroupItem);
  const deleteMcqGroupItem = useExamStore((s) => s.deleteMcqGroupItem);
  const updateMcqGroupOption = useExamStore((s) => s.updateMcqGroupOption);
  const setMcqGroupCorrectOption = useExamStore(
    (s) => s.setMcqGroupCorrectOption,
  );
  const setMcqGroupItemFigure = useExamStore((s) => s.setMcqGroupItemFigure);
  const setMcqGroupOptionCount = useExamStore((s) => s.setMcqGroupOptionCount);
  const openGeometryEditor = useExamStore((s) => s.openGeometryEditor);

  const { notationMode, numeralSystem } = settings;
  const mcqAlphabet = settings.mcqAlphabet ?? notationMode;
  const mathNumeralSystem = settings.mathNumeralSystem ?? numeralSystem;
  const labelStyle = question.mcqLabelStyle ?? 'alpha';
  const items = question.mcqGroupItems ?? [];
  const optCount = items[0]?.options.length ?? 4;

  const attachGraph = (itemId: string) => {
    const graph: GraphBlock = {
      id: createId('fig'),
      type: 'graph',
      expression: 'x^2 - 4',
      xMin: -4,
      xMax: 4,
      yMin: -5,
      yMax: 5,
      showGrid: true,
      showIntercepts: true,
      showEndArrows: true,
    };
    setMcqGroupItemFigure(question.id, itemId, graph);
  };

  const attachGeometry = (itemId: string) => {
    const geom: GeometryBlock = {
      id: createId('fig'),
      type: 'geometry',
      scene: createStarterScene('right-triangle', notationMode),
      widthPx: 200,
      heightPx: 140,
    };
    setMcqGroupItemFigure(question.id, itemId, geom);
    openGeometryEditor({
      questionId: question.id,
      blockId: geom.id,
      mcqItemId: itemId,
    });
  };

  return (
    <div className="space-y-2">
      {/* Table Dimension Controls (hover or selected, screen only) */}
      <div
        className={`no-print flex flex-wrap items-center gap-3 border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-700 transition ${
          isSelected
            ? 'opacity-100'
            : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
        }`}
      >
        <div className="flex items-center gap-1">
          <span className="font-semibold text-slate-600">الفقرات (الأسطر):</span>
          <button
            type="button"
            disabled={items.length <= 1}
            onClick={(e) => {
              e.stopPropagation();
              const last = items[items.length - 1];
              if (last) deleteMcqGroupItem(question.id, last.id);
            }}
            className="border border-slate-300 bg-white px-1.5 font-bold hover:bg-slate-100 disabled:opacity-35"
          >
            −
          </button>
          <span className="min-w-[18px] text-center font-bold text-slate-900">
            {formatNumber(items.length, numeralSystem)}
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              addMcqGroupItem(question.id);
            }}
            className="border border-slate-300 bg-white px-1.5 font-bold hover:bg-slate-100"
          >
            +
          </button>
        </div>

        <div className="flex items-center gap-1">
          <span className="font-semibold text-slate-600">أعمدة الخيارات:</span>
          <div className="flex border border-slate-300 bg-white">
            {[2, 3, 4].map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setMcqGroupOptionCount(question.id, cnt);
                }}
                className={`px-2 py-0.5 font-bold transition ${
                  optCount === cnt
                    ? 'bg-blue-700 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {formatNumber(cnt, numeralSystem)}
              </button>
            ))}
          </div>
        </div>
      </div>

      <RichMathText
        value={question.groupTitle ?? 'اختر الإجابة الصحيحة لكل مما يأتي:'}
        onChange={(val) =>
          updateQuestionFields(question.id, { groupTitle: val })
        }
        placeholder="عنوان مجموعة الاختيار من متعدد..."
        className="font-semibold text-slate-900"
        notationMode={notationMode}
        textNumeralSystem={numeralSystem}
        mathNumeralSystem={mathNumeralSystem}
      />

      <table className="w-full border-collapse border border-slate-800 text-[0.94em]">
        <tbody>
          {items.map((item, itemIdx) => {
            const figSvg = item.figure
              ? item.figure.type === 'graph'
                ? generateGraphSvg(
                    item.figure,
                    notationMode,
                    mathNumeralSystem,
                  ).svg
                : generateGeometrySvg(
                    item.figure,
                    notationMode,
                    mathNumeralSystem,
                  )
              : null;

            return (
              <React.Fragment key={item.id}>
                {/* Prompt Row */}
                <tr className="group/row border-t border-slate-800 bg-slate-50/50 print:bg-white">
                  <td
                    colSpan={optCount * 2}
                    className="border border-slate-800 px-2.5 py-1.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 flex-1 items-baseline gap-1.5">
                        <span className="shrink-0 font-bold text-slate-900">
                          {formatNumber(itemIdx + 1, numeralSystem)} -
                        </span>
                        <div className="min-w-0 flex-1">
                          <RichMathText
                            value={item.prompt}
                            onChange={(val) =>
                              updateMcqGroupItem(question.id, item.id, {
                                prompt: val,
                              })
                            }
                            placeholder="اكتب نص الفقرة..."
                            className="text-slate-900"
                            notationMode={notationMode}
                            textNumeralSystem={numeralSystem}
                            mathNumeralSystem={mathNumeralSystem}
                          />
                        </div>
                      </div>

                      {figSvg && (
                        <div className="relative shrink-0 border border-slate-200 bg-white p-1 print:border-transparent">
                          <div
                            onDoubleClick={() => {
                              if (item.figure?.type === 'geometry') {
                                openGeometryEditor({
                                  questionId: question.id,
                                  blockId: item.figure.id,
                                  mcqItemId: item.id,
                                });
                              }
                            }}
                            className="w-[145px] [&>svg]:h-auto [&>svg]:w-full"
                            dangerouslySetInnerHTML={{ __html: figSvg }}
                          />
                          {item.figure?.type === 'geometry' && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openGeometryEditor({
                                  questionId: question.id,
                                  blockId: item.figure!.id,
                                  mcqItemId: item.id,
                                });
                              }}
                              className="no-print mt-1 flex w-full items-center justify-center gap-1 border border-teal-700 bg-teal-50 py-0.5 text-[10px] font-bold text-teal-800 hover:bg-teal-100"
                            >
                              <PencilRuler className="h-3 w-3" />
                              <span>تعديل الرسم</span>
                            </button>
                          )}
                          {item.figure?.type === 'graph' && (
                            <input
                              type="text"
                              dir="ltr"
                              value={item.figure.expression}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) =>
                                setMcqGroupItemFigure(question.id, item.id, {
                                  ...item.figure!,
                                  type: 'graph',
                                  expression: e.target.value,
                                } as GraphBlock)
                              }
                              title="تعديل صيغة الدالة"
                              className="no-print mt-1 w-full border border-slate-300 px-1 py-0.5 font-mono text-[10px] text-slate-800"
                            />
                          )}
                          <button
                            type="button"
                            title="إزالة الرسم"
                            onClick={(e) => {
                              e.stopPropagation();
                              setMcqGroupItemFigure(
                                question.id,
                                item.id,
                                undefined,
                              );
                            }}
                            className="no-print absolute -left-1.5 -top-1.5 rounded-full border border-slate-300 bg-white p-0.5 text-rose-600 shadow-xs hover:bg-rose-50"
                          >
                            <X className="h-2.5 w-2.5" />
                          </button>
                        </div>
                      )}

                      <div className="no-print flex shrink-0 items-center gap-1 opacity-0 transition group-hover/row:opacity-100 focus-within:opacity-100">
                        {!item.figure && (
                          <>
                            <button
                              type="button"
                              title="إرفاق رسم دالة مصغّر"
                              onClick={(e) => {
                                e.stopPropagation();
                                attachGraph(item.id);
                              }}
                              className="border border-slate-200 bg-white p-1 text-slate-500 hover:border-teal-600 hover:text-teal-700"
                            >
                              <LineChart className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              title="إرفاق شكل هندسي مصغّر"
                              onClick={(e) => {
                                e.stopPropagation();
                                attachGeometry(item.id);
                              }}
                              className="border border-slate-200 bg-white p-1 text-slate-500 hover:border-teal-600 hover:text-teal-700"
                            >
                              <Triangle className="h-3 w-3" />
                            </button>
                          </>
                        )}
                        {items.length > 1 && (
                          <button
                            type="button"
                            title="حذف الفقرة"
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteMcqGroupItem(question.id, item.id);
                            }}
                            className="border border-slate-200 bg-white p-1 text-rose-500 hover:bg-rose-50 hover:text-rose-700"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  </td>
                </tr>

                {/* Options Row */}
                <tr>
                  {item.options.map((opt, optIdx) => {
                    const badge = formatMcqLabel(
                      optIdx,
                      labelStyle,
                      notationMode,
                      numeralSystem,
                      mcqAlphabet,
                    );
                    const isCorrectHighlight =
                      viewMode === 'answer-key' && Boolean(opt.isCorrect);
                    const legacyLatexHtml =
                      !opt.text && opt.latex
                        ? renderMathToHtml(opt.latex, {
                            displayMode: false,
                            notationMode,
                            numeralSystem: mathNumeralSystem,
                          }).html
                        : '';

                    return (
                      <React.Fragment key={opt.id}>
                        <td
                          onClick={(e) => {
                            if (viewMode !== 'answer-key') return;
                            e.stopPropagation();
                            setMcqGroupCorrectOption(
                              question.id,
                              item.id,
                              opt.id,
                            );
                          }}
                          title={
                            viewMode === 'answer-key'
                              ? 'انقر لتحديد الإجابة الصحيحة'
                              : undefined
                          }
                          className={`w-7 border border-slate-800 px-1.5 py-1 text-center font-bold ${
                            isCorrectHighlight
                              ? 'bg-rose-600 text-white print:bg-rose-600 print:text-white'
                              : 'bg-slate-100/80 text-slate-900 print:bg-white'
                          } ${
                            viewMode === 'answer-key' ? 'cursor-pointer' : ''
                          }`}
                        >
                          {badge}
                        </td>
                        <td
                          className={`border border-slate-800 px-2 py-1 text-center ${
                            isCorrectHighlight
                              ? 'bg-rose-50 font-bold text-rose-800 print:bg-rose-50 print:text-rose-800'
                              : ''
                          }`}
                        >
                          <div className="flex items-center justify-center gap-1">
                            <div className="min-w-0 flex-1">
                              {legacyLatexHtml ? (
                                <span
                                  className={
                                    notationMode === 'arabic'
                                      ? 'math-rtl'
                                      : 'math-ltr'
                                  }
                                  dangerouslySetInnerHTML={{
                                    __html: legacyLatexHtml,
                                  }}
                                />
                              ) : (
                                <RichMathText
                                  value={opt.text}
                                  onChange={(val) =>
                                    updateMcqGroupOption(
                                      question.id,
                                      item.id,
                                      opt.id,
                                      { text: val, latex: '' },
                                    )
                                  }
                                  placeholder="خيار..."
                                  className={
                                    isCorrectHighlight
                                      ? 'text-rose-800 font-bold'
                                      : 'text-slate-900'
                                  }
                                  notationMode={notationMode}
                                  textNumeralSystem={numeralSystem}
                                  mathNumeralSystem={mathNumeralSystem}
                                />
                              )}
                            </div>

                            {viewMode === 'answer-key' && (
                              <button
                                type="button"
                                title="تحديد كإجابة صحيحة"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setMcqGroupCorrectOption(
                                    question.id,
                                    item.id,
                                    opt.id,
                                  );
                                }}
                                className={`no-print shrink-0 border p-0.5 ${
                                  opt.isCorrect
                                    ? 'border-rose-600 bg-rose-600 text-white'
                                    : 'border-slate-300 bg-white text-slate-400 hover:border-rose-500 hover:text-rose-600'
                                }`}
                              >
                                <Check className="h-2.5 w-2.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </React.Fragment>
                    );
                  })}
                </tr>
              </React.Fragment>
            );
          })}
        </tbody>
      </table>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          addMcqGroupItem(question.id);
        }}
        className="no-print flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
      >
        <Plus className="h-3.5 w-3.5" />
        <span>إضافة فقرة اختيار</span>
      </button>
    </div>
  );
};
