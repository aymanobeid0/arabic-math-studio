import React from 'react';
import { Trash2 } from 'lucide-react';
import { generateGraphSvg } from '../../engines/graph/plotSvg';
import { formatNumber } from '../../engines/math/rtlMapper';
import { useExamStore } from '../../store/useExamStore';
import type { GraphBlock } from '../../types/exam';

interface GraphInspectorProps {
  questionId: string;
  block: GraphBlock;
}

const CHIPS = [
  { label: 'س', insert: 'س' },
  { label: 'س²', insert: 'س^2' },
  { label: 'جا(س)', insert: 'جا(س)' },
  { label: 'جتا(س)', insert: 'جتا(س)' },
  { label: 'جذر(س)', insert: 'جذر(س)' },
  { label: 'مطلق(س)', insert: 'مطلق(س)' },
  { label: '1/س', insert: '1/س' },
];

const PRESETS = [
  {
    name: 'تربيعية',
    expression: 'س^2 - 4س + 3',
    xMin: -2,
    xMax: 6,
    yMin: -3,
    yMax: 6,
  },
  {
    name: 'جيبية',
    expression: '2جا(س)',
    xMin: -6,
    xMax: 6,
    yMin: -3,
    yMax: 3,
  },
  {
    name: 'تكعيبية',
    expression: 'س^3 - 3س',
    xMin: -3,
    xMax: 3,
    yMin: -4,
    yMax: 4,
  },
  {
    name: 'خطية',
    expression: '2س + 1',
    xMin: -5,
    xMax: 5,
    yMin: -5,
    yMax: 7,
  },
  {
    name: 'كسرية',
    expression: '2/س',
    xMin: -5,
    xMax: 5,
    yMin: -5,
    yMax: 5,
  },
];

export const GraphInspector: React.FC<GraphInspectorProps> = ({
  questionId,
  block,
}) => {
  const notationMode = useExamStore((s) => s.document.settings.notationMode);
  const numeralSystem = useExamStore((s) => s.document.settings.numeralSystem);
  const updateBlock = useExamStore((s) => s.updateBlock);
  const deleteBlock = useExamStore((s) => s.deleteBlock);

  const result = generateGraphSvg(block, notationMode, numeralSystem);

  const patch = (data: Partial<GraphBlock>) =>
    updateBlock(questionId, block.id, data);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
          خصائص راسم الدوال
        </h3>
        <button
          type="button"
          onClick={() => deleteBlock(questionId, block.id)}
          className="flex items-center gap-1 text-xs text-rose-600 hover:text-rose-700"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>حذف</span>
        </button>
      </div>

      {/* Function Expression */}
      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-700">
          صيغة الدالة د(س) =
        </label>
        <input
          type="text"
          value={block.expression}
          onChange={(e) => patch({ expression: e.target.value })}
          placeholder="مثال: س^2 - 4س + 3"
          className="w-full border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
        />
        {result.error ? (
          <p className="mt-1 text-xs text-rose-600">خطأ في الصيغة: {result.error}</p>
        ) : (
          <p className="mt-1 font-mono text-[11px] text-slate-500" dir="ltr">
            math.js: {result.normalizedExpression}
          </p>
        )}
      </div>

      {/* Quick Tokens */}
      <div>
        <span className="mb-1 block text-[11px] font-medium text-slate-500">
          إدراج سريع:
        </span>
        <div className="flex flex-wrap gap-1">
          {CHIPS.map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={() =>
                patch({ expression: `${block.expression}${c.insert}` })
              }
              className="border border-slate-300 bg-white px-2 py-0.5 text-xs font-medium text-slate-800 hover:border-blue-600 hover:bg-blue-50"
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* Presets */}
      <div>
        <span className="mb-1 block text-[11px] font-medium text-slate-500">
          أمثلة جاهزة:
        </span>
        <div className="flex flex-wrap gap-1">
          {PRESETS.map((p) => (
            <button
              key={p.name}
              type="button"
              onClick={() =>
                patch({
                  expression: p.expression,
                  xMin: p.xMin,
                  xMax: p.xMax,
                  yMin: p.yMin,
                  yMax: p.yMax,
                })
              }
              className="bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-teal-50 hover:text-teal-800"
            >
              {p.name}
            </button>
          ))}
        </div>
      </div>

      {/* Axis Bounds */}
      <div className="grid grid-cols-2 gap-2 border-t border-slate-200 pt-2">
        <div>
          <label className="mb-0.5 block text-[11px] text-slate-600">
            أدنى س (xMin)
          </label>
          <input
            type="number"
            value={block.xMin}
            onChange={(e) => patch({ xMin: Number(e.target.value) })}
            className="w-full border border-slate-300 bg-white px-2 py-1 text-xs"
          />
        </div>
        <div>
          <label className="mb-0.5 block text-[11px] text-slate-600">
            أقصى س (xMax)
          </label>
          <input
            type="number"
            value={block.xMax}
            onChange={(e) => patch({ xMax: Number(e.target.value) })}
            className="w-full border border-slate-300 bg-white px-2 py-1 text-xs"
          />
        </div>
        <div>
          <label className="mb-0.5 block text-[11px] text-slate-600">
            أدنى ص (yMin)
          </label>
          <input
            type="number"
            value={block.yMin}
            onChange={(e) => patch({ yMin: Number(e.target.value) })}
            className="w-full border border-slate-300 bg-white px-2 py-1 text-xs"
          />
        </div>
        <div>
          <label className="mb-0.5 block text-[11px] text-slate-600">
            أقصى ص (yMax)
          </label>
          <input
            type="number"
            value={block.yMax}
            onChange={(e) => patch({ yMax: Number(e.target.value) })}
            className="w-full border border-slate-300 bg-white px-2 py-1 text-xs"
          />
        </div>
      </div>

      {/* Display Toggles */}
      <div className="space-y-1.5 border-t border-slate-200 pt-2">
        <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={block.showGrid}
            onChange={(e) => patch({ showGrid: e.target.checked })}
            className="accent-blue-700"
          />
          <span>إظهار الشبكة التربيعية</span>
        </label>
        <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={block.showIntercepts}
            onChange={(e) => patch({ showIntercepts: e.target.checked })}
            className="accent-teal-700"
          />
          <span>تحديد نقاط التقاطع مع المحورين</span>
        </label>
        <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(block.showEndArrows)}
            onChange={(e) => patch({ showEndArrows: e.target.checked })}
            className="accent-blue-700"
          />
          <span>أسهم السلوك الطرفي للمنحنى</span>
        </label>
      </div>

      {/* Intercepts summary */}
      {block.showIntercepts && !result.error && (
        <div className="border border-teal-200 bg-teal-50/70 p-2 text-[11px] text-teal-900">
          <div>
            تقاطع س:{' '}
            {result.intercepts.x.length > 0
              ? result.intercepts.x
                  .map((v) => formatNumber(v, numeralSystem))
                  .join(' ، ')
              : 'لا يوجد ضمن النطاق'}
          </div>
          <div>
            تقاطع ص:{' '}
            {result.intercepts.y !== null
              ? formatNumber(result.intercepts.y, numeralSystem)
              : '—'}
          </div>
        </div>
      )}

      {/* Caption */}
      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-700">
          وصف الشكل (اختياري)
        </label>
        <input
          type="text"
          value={block.caption ?? ''}
          onChange={(e) => patch({ caption: e.target.value })}
          placeholder="مثال: الشكل (١): منحنى الدالة"
          className="w-full border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
        />
      </div>
    </div>
  );
};
