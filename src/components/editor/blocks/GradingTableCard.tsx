import React from 'react';
import { formatNumber } from '../../../engines/math/rtlMapper';
import { isGradedQuestion, useExamStore } from '../../../store/useExamStore';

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

export const GradingTableCard: React.FC = () => {
  const questions = useExamStore((s) => s.document.questions);
  const numeralSystem = useExamStore((s) => s.document.settings.numeralSystem);

  const gradedQuestions = questions.filter((q) => isGradedQuestion(q.type));
  const totalPoints = gradedQuestions.reduce(
    (sum, q) => sum + (q.points || 0),
    0,
  );

  return (
    <div className="space-y-1.5">
      <div className="text-xs font-bold text-slate-800">
        جدول رصد الدرجات والتوقيعات
      </div>
      <table className="w-full border-collapse border border-slate-800 text-xs">
        <thead>
          <tr className="bg-slate-100 text-slate-900 print:bg-white">
            <th className="w-24 border border-slate-800 px-2 py-1 text-center font-bold">
              السؤال
            </th>
            <th className="w-20 border border-slate-800 px-2 py-1 text-center font-bold">
              الدرجة
            </th>
            <th className="w-24 border border-slate-800 px-2 py-1 text-center font-bold">
              المستحقة رقماً
            </th>
            <th className="border border-slate-800 px-2 py-1 text-center font-bold">
              الدرجة كتابة
            </th>
            <th className="w-28 border border-slate-800 px-2 py-1 text-center font-bold">
              المصحح وتوقيعه
            </th>
            <th className="w-28 border border-slate-800 px-2 py-1 text-center font-bold">
              المراجع وتوقيعه
            </th>
          </tr>
        </thead>
        <tbody>
          {gradedQuestions.map((q, idx) => {
            const label =
              ARABIC_ORDINALS[idx] ??
              `رقم ${formatNumber(idx + 1, numeralSystem)}`;
            return (
              <tr key={q.id}>
                <td className="border border-slate-800 px-2 py-1 text-center font-bold text-slate-900">
                  {label}
                </td>
                <td className="border border-slate-800 px-2 py-1 text-center font-semibold text-slate-700">
                  {formatNumber(q.points, numeralSystem)}
                </td>
                <td className="border border-slate-800 px-2 py-1 text-center" />
                <td className="border border-slate-800 px-2 py-1 text-center" />
                <td className="border border-slate-800 px-2 py-1 text-center" />
                <td className="border border-slate-800 px-2 py-1 text-center" />
              </tr>
            );
          })}
          <tr className="bg-slate-50 font-bold print:bg-white">
            <td className="border border-slate-800 px-2 py-1 text-center text-slate-950">
              المجموع
            </td>
            <td className="border border-slate-800 px-2 py-1 text-center text-teal-800">
              {formatNumber(totalPoints, numeralSystem)}
            </td>
            <td className="border border-slate-800 px-2 py-1 text-center" />
            <td className="border border-slate-800 px-2 py-1 text-center" />
            <td className="border border-slate-800 px-2 py-1 text-center" />
            <td className="border border-slate-800 px-2 py-1 text-center" />
          </tr>
        </tbody>
      </table>
    </div>
  );
};
