import React, { useState } from 'react';
import { PencilRuler, RotateCcw, Trash2 } from 'lucide-react';
import {
  GEOMETRY_STARTERS,
  createStarterScene,
  type GeometryStarterCategory,
} from '../../engines/geometry/scene';
import { formatNumber } from '../../engines/math/rtlMapper';
import { useExamStore } from '../../store/useExamStore';
import type { GeometryBlock, GeometryStarterId } from '../../types/exam';

interface GeometryInspectorProps {
  questionId: string;
  block: GeometryBlock;
}

export const GeometryInspector: React.FC<GeometryInspectorProps> = ({
  questionId,
  block,
}) => {
  const numeralSystem = useExamStore((s) => s.document.settings.numeralSystem);
  const notationMode = useExamStore((s) => s.document.settings.notationMode);
  const updateBlock = useExamStore((s) => s.updateBlock);
  const deleteBlock = useExamStore((s) => s.deleteBlock);
  const openGeometryEditor = useExamStore((s) => s.openGeometryEditor);

  const [category, setCategory] = useState<GeometryStarterCategory>('2d');

  const widthPx = block.widthPx ?? 260;
  const hasCustomLayout =
    block.widthPx !== undefined ||
    block.heightPx !== undefined ||
    Boolean(block.offsetX) ||
    Boolean(block.offsetY) ||
    Boolean(block.align && block.align !== 'center');

  const patch = (data: Partial<GeometryBlock>) =>
    updateBlock(questionId, block.id, data);

  const applyStarter = (starterId: GeometryStarterId) => {
    patch({
      scene: createStarterScene(starterId, notationMode),
    });
  };

  const startersInCategory = GEOMETRY_STARTERS.filter(
    (s) => s.category === category,
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
          الرسم الهندسي الحر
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

      <button
        type="button"
        onClick={() => openGeometryEditor({ questionId, blockId: block.id })}
        className="flex w-full items-center justify-center gap-2 bg-teal-700 px-3 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-teal-800"
      >
        <PencilRuler className="h-4 w-4" />
        <span>فتح نافذة الرسم الهندسي الحر</span>
      </button>

      {/* Quick Starter Swapper */}
      <div className="space-y-1.5 border-t border-slate-200 pt-2">
        <span className="block text-[11px] font-bold text-slate-700">
          تبديل سريع بشكل بداية:
        </span>
        <div className="grid grid-cols-3 border border-slate-300 bg-white text-[11px] font-semibold">
          {(
            [
              ['2d', 'مستوية'],
              ['3d', 'مجسمات'],
              ['axes', 'إحداثيات'],
            ] as const
          ).map(([cat, title]) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`py-1 transition ${
                category === cat
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              {title}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-1">
          {startersInCategory.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => applyStarter(st.id)}
              className="border border-slate-300 bg-white p-1.5 text-right text-[11px] font-semibold text-slate-700 transition hover:border-teal-600 hover:bg-teal-50/40"
            >
              {st.name}
            </button>
          ))}
        </div>
      </div>

      {/* Size & Position on Paper */}
      <div className="space-y-2 border-t border-slate-200 pt-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-700">
            حجم وموضع الشكل في الورقة
          </span>
          {hasCustomLayout && (
            <button
              type="button"
              onClick={() =>
                patch({
                  widthPx: undefined,
                  heightPx: undefined,
                  offsetX: undefined,
                  offsetY: undefined,
                  align: undefined,
                })
              }
              className="flex items-center gap-1 text-[11px] font-medium text-blue-700 hover:text-blue-900"
            >
              <RotateCcw className="h-3 w-3" />
              <span>إعادة ضبط</span>
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-medium text-slate-600">المحاذاة:</span>
          <div className="grid grid-cols-3 border border-slate-300 bg-white">
            {(
              [
                ['right', 'يمين'],
                ['center', 'وسط'],
                ['left', 'يسار'],
              ] as const
            ).map(([val, lbl]) => {
              const active = (block.align ?? 'center') === val;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => patch({ align: val })}
                  className={`px-2 py-0.5 font-semibold transition ${
                    active
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {lbl}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="mb-0.5 flex items-center justify-between text-[11px]">
            <span className="font-medium text-slate-600">حجم الشكل (متناسب)</span>
            <span className="font-bold text-blue-800">
              {formatNumber(widthPx, numeralSystem)} px
            </span>
          </div>
          <input
            type="range"
            min={80}
            max={640}
            step={10}
            value={widthPx}
            onChange={(e) =>
              patch({ widthPx: Number(e.target.value), heightPx: undefined })
            }
            className="w-full accent-teal-700"
          />
        </div>
      </div>

      {/* Caption */}
      <div className="border-t border-slate-200 pt-2">
        <label className="mb-1 block text-xs font-semibold text-slate-700">
          وصف الشكل (اختياري)
        </label>
        <input
          type="text"
          value={block.caption ?? ''}
          onChange={(e) => patch({ caption: e.target.value })}
          placeholder="مثال: الشكل (٢): مثلث قائم الزاوية"
          className="w-full border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
        />
      </div>
    </div>
  );
};
