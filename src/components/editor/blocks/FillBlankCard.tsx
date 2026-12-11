import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { formatNumber } from '../../../engines/math/rtlMapper';
import { useExamStore } from '../../../store/useExamStore';
import type { ExamQuestion } from '../../../types/exam';
import { RichMathText } from '../../math/RichMathText';

interface FillBlankCardProps {
  question: ExamQuestion;
  isSelected?: boolean;
}

export const FillBlankCard: React.FC<FillBlankCardProps> = ({
  question,
  isSelected = false,
}) => {
  const settings = useExamStore((s) => s.document.settings);
  const viewMode = useExamStore((s) => s.viewMode);

  const updateQuestionFields = useExamStore((s) => s.updateQuestionFields);
  const addFillBlankItem = useExamStore((s) => s.addFillBlankItem);
  const updateFillBlankItem = useExamStore((s) => s.updateFillBlankItem);
  const deleteFillBlankItem = useExamStore((s) => s.deleteFillBlankItem);

  const { notationMode, numeralSystem } = settings;
  const mathNumeralSystem = settings.mathNumeralSystem ?? numeralSystem;
  const items = question.fillBlankItems ?? [];
  const cols = question.fillBlankColumns ?? 1;

  return (
    <div className="space-y-2">
      {/* Dimension Controls (hover or selected, screen only) */}
      <div
        className={`no-print flex flex-wrap items-center gap-3 border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-700 transition ${
          isSelected
            ? 'opacity-100'
            : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
        }`}
      >
        <div className="flex items-center gap-1">
          <span className="font-semibold text-slate-600">الفقرات:</span>
          <button
            type="button"
            disabled={items.length <= 1}
            onClick={(e) => {
              e.stopPropagation();
              const last = items[items.length - 1];
              if (last) deleteFillBlankItem(question.id, last.id);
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
              addFillBlankItem(question.id);
            }}
            className="border border-slate-300 bg-white px-1.5 font-bold hover:bg-slate-100"
          >
            +
          </button>
        </div>

        <div className="flex items-center gap-1">
          <span className="font-semibold text-slate-600">الأعمدة:</span>
          <div className="flex border border-slate-300 bg-white">
            {([1, 2] as const).map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  updateQuestionFields(question.id, { fillBlankColumns: cnt });
                }}
                className={`px-2 py-0.5 font-bold transition ${
                  cols === cnt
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
        value={question.groupTitle ?? 'أكمل الفراغات الآتية بما يناسبها:'}
        onChange={(val) =>
          updateQuestionFields(question.id, { groupTitle: val })
        }
        placeholder="تعليمات سؤال أكمل الفراغ..."
        className="font-semibold text-slate-900"
        notationMode={notationMode}
        textNumeralSystem={numeralSystem}
        mathNumeralSystem={mathNumeralSystem}
      />

      <div
        className={`border border-slate-800 ${
          cols === 2
            ? 'grid grid-cols-2 divide-x divide-y divide-x-reverse divide-slate-300'
            : 'divide-y divide-slate-200'
        }`}
      >
        {items.map((item, idx) => (
          <div key={item.id} className="group/row p-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 flex-1 items-baseline gap-1.5">
                <span className="shrink-0 font-bold text-slate-900">
                  {formatNumber(idx + 1, numeralSystem)} -
                </span>
                <div className="min-w-0 flex-1">
                  <RichMathText
                    value={item.prompt}
                    onChange={(val) =>
                      updateFillBlankItem(question.id, item.id, { prompt: val })
                    }
                    placeholder="اكتب الفقرة مع الفراغ ........"
                    className="text-slate-900"
                    notationMode={notationMode}
                    textNumeralSystem={numeralSystem}
                    mathNumeralSystem={mathNumeralSystem}
                  />
                </div>
              </div>

              {items.length > 1 && (
                <button
                  type="button"
                  title="حذف الفقرة"
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteFillBlankItem(question.id, item.id);
                  }}
                  className="no-print shrink-0 p-1 text-rose-500 opacity-0 transition hover:text-rose-700 group-hover/row:opacity-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {viewMode === 'answer-key' && (
              <div className="mt-1.5 flex items-center gap-2 border-r-2 border-rose-600 bg-rose-50/70 px-2 py-1 text-sm text-rose-800">
                <span className="shrink-0 text-xs font-bold">الإجابة:</span>
                <div className="min-w-0 flex-1">
                  <RichMathText
                    value={item.answer ?? ''}
                    onChange={(val) =>
                      updateFillBlankItem(question.id, item.id, { answer: val })
                    }
                    placeholder="اكتب الإجابة الصحيحة..."
                    className="font-bold text-rose-800"
                    notationMode={notationMode}
                    textNumeralSystem={numeralSystem}
                    mathNumeralSystem={mathNumeralSystem}
                  />
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          addFillBlankItem(question.id);
        }}
        className="no-print flex items-center gap-1 text-xs font-semibold text-blue-700 opacity-0 transition hover:underline group-hover:opacity-100"
      >
        <Plus className="h-3.5 w-3.5" />
        <span>إضافة فقرة</span>
      </button>
    </div>
  );
};
