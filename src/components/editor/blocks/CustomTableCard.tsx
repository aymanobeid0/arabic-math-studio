import React from 'react';
import { formatNumber } from '../../../engines/math/rtlMapper';
import { useExamStore } from '../../../store/useExamStore';
import type { ExamQuestion } from '../../../types/exam';
import { RichMathText } from '../../math/RichMathText';

interface CustomTableCardProps {
  question: ExamQuestion;
  isSelected: boolean;
}

export const CustomTableCard: React.FC<CustomTableCardProps> = ({
  question,
  isSelected,
}) => {
  const settings = useExamStore((s) => s.document.settings);
  const updateQuestionFields = useExamStore((s) => s.updateQuestionFields);
  const setCustomTableSize = useExamStore((s) => s.setCustomTableSize);
  const updateCustomTableCell = useExamStore((s) => s.updateCustomTableCell);
  const toggleCustomTableHeaderRow = useExamStore(
    (s) => s.toggleCustomTableHeaderRow,
  );

  const { notationMode, numeralSystem } = settings;
  const mathNumeralSystem = settings.mathNumeralSystem ?? numeralSystem;
  const rows = question.tableData?.rows ?? [
    ['العمود ١', 'العمود ٢', 'العمود ٣'],
    ['', '', ''],
    ['', '', ''],
  ];
  const rowCount = rows.length;
  const colCount = rows[0]?.length ?? 3;
  const hasHeaderRow = question.tableData?.hasHeaderRow !== false;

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
            disabled={rowCount <= 1}
            onClick={(e) => {
              e.stopPropagation();
              setCustomTableSize(question.id, rowCount - 1, colCount);
            }}
            className="border border-slate-300 bg-white px-1.5 font-bold hover:bg-slate-100 disabled:opacity-35"
          >
            −
          </button>
          <span className="min-w-[18px] text-center font-bold text-slate-900">
            {formatNumber(rowCount, numeralSystem)}
          </span>
          <button
            type="button"
            disabled={rowCount >= 15}
            onClick={(e) => {
              e.stopPropagation();
              setCustomTableSize(question.id, rowCount + 1, colCount);
            }}
            className="border border-slate-300 bg-white px-1.5 font-bold hover:bg-slate-100 disabled:opacity-35"
          >
            +
          </button>
        </div>

        <div className="flex items-center gap-1">
          <span className="font-semibold text-slate-600">الأعمدة:</span>
          <button
            type="button"
            disabled={colCount <= 1}
            onClick={(e) => {
              e.stopPropagation();
              setCustomTableSize(question.id, rowCount, colCount - 1);
            }}
            className="border border-slate-300 bg-white px-1.5 font-bold hover:bg-slate-100 disabled:opacity-35"
          >
            −
          </button>
          <span className="min-w-[18px] text-center font-bold text-slate-900">
            {formatNumber(colCount, numeralSystem)}
          </span>
          <button
            type="button"
            disabled={colCount >= 8}
            onClick={(e) => {
              e.stopPropagation();
              setCustomTableSize(question.id, rowCount, colCount + 1);
            }}
            className="border border-slate-300 bg-white px-1.5 font-bold hover:bg-slate-100 disabled:opacity-35"
          >
            +
          </button>
        </div>

        <label
          onClick={(e) => e.stopPropagation()}
          className="flex cursor-pointer items-center gap-1 font-medium"
        >
          <input
            type="checkbox"
            checked={hasHeaderRow}
            onChange={() => toggleCustomTableHeaderRow(question.id)}
            className="accent-blue-700"
          />
          <span>تظليل صف العنوان</span>
        </label>
      </div>

      {question.groupTitle !== undefined && (
        <RichMathText
          value={question.groupTitle}
          onChange={(val) =>
            updateQuestionFields(question.id, { groupTitle: val })
          }
          placeholder="عنوان اختياري للجدول..."
          className="font-semibold text-slate-900"
          notationMode={notationMode}
          textNumeralSystem={numeralSystem}
          mathNumeralSystem={mathNumeralSystem}
        />
      )}

      <table className="w-full border-collapse border border-slate-800 text-[0.94em]">
        <tbody>
          {rows.map((row, rIdx) => {
            const isHeader = hasHeaderRow && rIdx === 0;
            return (
              <tr
                key={rIdx}
                className={
                  isHeader ? 'bg-slate-100 font-bold print:bg-slate-50' : ''
                }
              >
                {row.map((cell, cIdx) => (
                  <td
                    key={cIdx}
                    className="border border-slate-800 px-2 py-1.5 text-center"
                  >
                    <RichMathText
                      value={cell}
                      onChange={(val) =>
                        updateCustomTableCell(question.id, rIdx, cIdx, val)
                      }
                      placeholder={isHeader ? 'عنوان...' : '...'}
                      className={
                        isHeader
                          ? 'font-bold text-slate-950'
                          : 'text-slate-900'
                      }
                      notationMode={notationMode}
                      textNumeralSystem={numeralSystem}
                      mathNumeralSystem={mathNumeralSystem}
                    />
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
