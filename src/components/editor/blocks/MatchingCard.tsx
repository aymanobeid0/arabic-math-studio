import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { formatNumber } from '../../../engines/math/rtlMapper';
import { useExamStore } from '../../../store/useExamStore';
import type { ExamQuestion } from '../../../types/exam';
import { RichMathText } from '../../math/RichMathText';

interface MatchingCardProps {
  question: ExamQuestion;
  isSelected?: boolean;
}

export const MatchingCard: React.FC<MatchingCardProps> = ({
  question,
  isSelected = false,
}) => {
  const settings = useExamStore((s) => s.document.settings);
  const viewMode = useExamStore((s) => s.viewMode);

  const updateQuestionFields = useExamStore((s) => s.updateQuestionFields);
  const addMatchingItem = useExamStore((s) => s.addMatchingItem);
  const updateMatchingItem = useExamStore((s) => s.updateMatchingItem);
  const deleteMatchingItem = useExamStore((s) => s.deleteMatchingItem);

  const { notationMode, numeralSystem } = settings;
  const mathNumeralSystem = settings.mathNumeralSystem ?? numeralSystem;
  const items = question.matchingItems ?? [];
  const colMode = question.matchingColumns ?? 3;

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
          <span className="font-semibold text-slate-600">الأسطر:</span>
          <button
            type="button"
            disabled={items.length <= 1}
            onClick={(e) => {
              e.stopPropagation();
              const last = items[items.length - 1];
              if (last) deleteMatchingItem(question.id, last.id);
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
              addMatchingItem(question.id);
            }}
            className="border border-slate-300 bg-white px-1.5 font-bold hover:bg-slate-100"
          >
            +
          </button>
        </div>

        <div className="flex items-center gap-1">
          <span className="font-semibold text-slate-600">الأعمدة:</span>
          <div className="flex border border-slate-300 bg-white">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                updateQuestionFields(question.id, { matchingColumns: 3 });
              }}
              className={`px-2 py-0.5 font-semibold transition ${
                colMode === 3
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              ٣ (مع خانة الحرف)
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                updateQuestionFields(question.id, { matchingColumns: 2 });
              }}
              className={`px-2 py-0.5 font-semibold transition ${
                colMode === 2
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              ٢ (عمود أ | عمود ب)
            </button>
          </div>
        </div>
      </div>

      <RichMathText
        value={
          question.groupTitle ??
          'اكتب حرف الناتج المناسب من العمود (ب) أمام كل فقرة في العمود (أ):'
        }
        onChange={(val) =>
          updateQuestionFields(question.id, { groupTitle: val })
        }
        placeholder="تعليمات سؤال المزاوجة..."
        className="font-semibold text-slate-900"
        notationMode={notationMode}
        textNumeralSystem={numeralSystem}
        mathNumeralSystem={mathNumeralSystem}
      />

      <table className="w-full border-collapse border border-slate-800 text-[0.94em]">
        <thead>
          <tr className="bg-slate-100 text-slate-900 print:bg-white">
            <th className="border border-slate-800 px-2.5 py-1.5 text-right font-bold">
              الفقرة (العمود أ)
            </th>
            {colMode === 3 && (
              <th className="w-16 border border-slate-800 px-2 py-1.5 text-center font-bold">
                الحرف
              </th>
            )}
            <th className="w-[40%] border border-slate-800 px-2.5 py-1.5 text-right font-bold">
              النواتج المتاحة (العمود ب)
            </th>
            <th className="no-print w-8 border border-slate-800 px-1 py-1.5" />
          </tr>
        </thead>
        <tbody>
          {items.map((item, idx) => (
            <tr key={item.id} className="group/row">
              <td className="border border-slate-800 px-2 py-1.5 text-right">
                <div className="flex items-baseline gap-1.5">
                  <span className="shrink-0 font-bold text-slate-800">
                    {formatNumber(idx + 1, numeralSystem)} -
                  </span>
                  <div className="min-w-0 flex-1">
                    <RichMathText
                      value={item.leftText}
                      onChange={(val) =>
                        updateMatchingItem(question.id, item.id, {
                          leftText: val,
                        })
                      }
                      placeholder="عبارة العمود أ..."
                      className="text-slate-900"
                      notationMode={notationMode}
                      textNumeralSystem={numeralSystem}
                      mathNumeralSystem={mathNumeralSystem}
                    />
                  </div>
                </div>
              </td>

              {colMode === 3 && (
                <td className="border border-slate-800 px-1.5 py-1.5 text-center">
                  {viewMode === 'answer-key' ? (
                    <input
                      type="text"
                      value={item.correctLabel ?? ''}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        updateMatchingItem(question.id, item.id, {
                          correctLabel: e.target.value,
                        })
                      }
                      placeholder="أ"
                      className="w-10 border border-rose-300 bg-rose-50 text-center text-sm font-bold text-rose-700 focus:border-rose-600 focus:outline-none print:border-transparent"
                    />
                  ) : (
                    <span className="text-sm text-slate-700">( &nbsp; )</span>
                  )}
                </td>
              )}

              <td className="border border-slate-800 px-2 py-1.5 text-right">
                <div className="flex items-baseline gap-1.5">
                  <input
                    type="text"
                    value={item.rightLabel}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) =>
                      updateMatchingItem(question.id, item.id, {
                        rightLabel: e.target.value,
                      })
                    }
                    className="no-print w-6 shrink-0 border border-transparent bg-transparent text-center font-bold text-slate-800 focus:border-blue-300 focus:outline-none"
                  />
                  <span className="hidden shrink-0 font-bold text-slate-800 print:inline">
                    ({item.rightLabel})
                  </span>
                  <div className="min-w-0 flex-1">
                    <RichMathText
                      value={item.rightText}
                      onChange={(val) =>
                        updateMatchingItem(question.id, item.id, {
                          rightText: val,
                        })
                      }
                      placeholder="ناتج العمود ب..."
                      className="text-slate-900"
                      notationMode={notationMode}
                      textNumeralSystem={numeralSystem}
                      mathNumeralSystem={mathNumeralSystem}
                    />
                  </div>
                </div>
              </td>

              <td className="no-print border border-slate-800 px-1 py-1 text-center">
                {items.length > 1 && (
                  <button
                    type="button"
                    title="حذف الصف"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteMatchingItem(question.id, item.id);
                    }}
                    className="text-rose-500 opacity-0 transition hover:text-rose-700 group-hover/row:opacity-100"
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
          addMatchingItem(question.id);
        }}
        className="no-print flex items-center gap-1 text-xs font-semibold text-blue-700 opacity-0 transition hover:underline group-hover:opacity-100"
      >
        <Plus className="h-3.5 w-3.5" />
        <span>إضافة صف مزاوجة</span>
      </button>
    </div>
  );
};
