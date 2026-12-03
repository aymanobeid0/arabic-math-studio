import React from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import {
  GEOMETRY_TEMPLATES,
  getDefaultLabel,
  getResolvedAngleMarks,
  getTemplateDef,
} from '../../engines/geometry/templates';
import { formatNumber } from '../../engines/math/rtlMapper';
import { useExamStore } from '../../store/useExamStore';
import type {
  AngleSymbolKind,
  GeometryAngleMark,
  GeometryBlock,
  GeometryTemplateId,
} from '../../types/exam';

interface GeometryInspectorProps {
  questionId: string;
  block: GeometryBlock;
}

const ANGLE_KIND_CHOICES: Array<{ kind: AngleSymbolKind; label: string }> = [
  { kind: 'right', label: 'قائمة' },
  { kind: 'acute', label: 'حادة' },
  { kind: 'obtuse', label: 'منفرجة' },
  { kind: 'sector', label: 'قطاع زاوي' },
];

export const GeometryInspector: React.FC<GeometryInspectorProps> = ({
  questionId,
  block,
}) => {
  const numeralSystem = useExamStore((s) => s.document.settings.numeralSystem);
  const notationMode = useExamStore((s) => s.document.settings.notationMode);
  const updateBlock = useExamStore((s) => s.updateBlock);
  const deleteBlock = useExamStore((s) => s.deleteBlock);

  const currentDef = getTemplateDef(block.template);
  const resolvedMarks = getResolvedAngleMarks(block);
  const showLabels = block.showLabels !== false;
  const widthPx = block.widthPx ?? 380;
  const heightPx = block.heightPx ?? 250;
  const hasCustomDimensions =
    block.widthPx !== undefined || block.heightPx !== undefined;

  const patch = (data: Partial<GeometryBlock>) =>
    updateBlock(questionId, block.id, data);

  const handleSelectTemplate = (templateId: GeometryTemplateId) => {
    const def = getTemplateDef(templateId);
    patch({
      template: def.id,
      params: { ...def.defaultParams },
      customLabels: undefined,
      angleMarks: undefined,
    });
  };

  const handleParamChange = (key: string, value: number) => {
    patch({
      params: {
        ...block.params,
        [key]: value,
      },
    });
  };

  const handleLabelChange = (key: string, value: string) => {
    patch({
      customLabels: {
        ...(block.customLabels ?? {}),
        [key]: value,
      },
    });
  };

  const handleClearAllLabels = () => {
    const cleared: Record<string, string> = {};
    for (const slot of currentDef.labelSlots) {
      cleared[slot.key] = '';
    }
    patch({ showLabels: true, customLabels: cleared });
  };

  const handleResetLabels = () => {
    patch({ showLabels: true, customLabels: undefined });
  };

  const updateAngleMark = (
    vertex: string,
    updates: Partial<GeometryAngleMark>,
  ) => {
    const nextMarks = resolvedMarks.map((mark) =>
      mark.vertex === vertex ? { ...mark, ...updates } : mark,
    );
    patch({ angleMarks: nextMarks });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
          قوالب الهندسة الذكية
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

      {/* Template Grid Picker */}
      <div>
        <span className="mb-1.5 block text-[11px] font-medium text-slate-500">
          اختر القالب الهندسي:
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          {GEOMETRY_TEMPLATES.map((tpl) => {
            const active = tpl.id === block.template;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleSelectTemplate(tpl.id)}
                className={`border p-2 text-right text-xs transition ${
                  active
                    ? 'border-blue-700 bg-blue-50 font-bold text-blue-900'
                    : 'border-slate-300 bg-white font-medium text-slate-700 hover:bg-slate-50'
                }`}
              >
                {tpl.name}
              </button>
            );
          })}
        </div>
        <p className="mt-1.5 text-[11px] text-slate-500">
          {currentDef.description}
        </p>
      </div>

      {/* Block / Figure Size Controls */}
      <div className="space-y-2 border-t border-slate-200 pt-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-700">
            أبعاد بلوك الشكل (أفقياً وعمودياً)
          </span>
          {hasCustomDimensions && (
            <button
              type="button"
              onClick={() => patch({ widthPx: undefined, heightPx: undefined })}
              className="flex items-center gap-1 text-[11px] font-medium text-blue-700 hover:text-blue-900"
            >
              <RotateCcw className="h-3 w-3" />
              <span>إعادة الحجم</span>
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <div className="mb-0.5 flex items-center justify-between text-[11px]">
              <span className="font-medium text-slate-600">العرض</span>
              <span className="font-bold text-blue-800">
                {formatNumber(widthPx, numeralSystem)} px
              </span>
            </div>
            <input
              type="range"
              min={160}
              max={600}
              step={10}
              value={widthPx}
              onChange={(e) => patch({ widthPx: Number(e.target.value) })}
              className="w-full accent-blue-700"
            />
          </div>
          <div>
            <div className="mb-0.5 flex items-center justify-between text-[11px]">
              <span className="font-medium text-slate-600">الارتفاع</span>
              <span className="font-bold text-blue-800">
                {formatNumber(heightPx, numeralSystem)} px
              </span>
            </div>
            <input
              type="range"
              min={110}
              max={460}
              step={10}
              value={heightPx}
              onChange={(e) => patch({ heightPx: Number(e.target.value) })}
              className="w-full accent-blue-700"
            />
          </div>
        </div>
      </div>

      {/* Dynamic Geometry Parameters */}
      <div className="space-y-2.5 border-t border-slate-200 pt-2">
        {currentDef.params.map((p) => {
          const val = block.params[p.key] ?? currentDef.defaultParams[p.key] ?? p.min;
          return (
            <div key={p.key}>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">{p.label}</span>
                <span className="font-bold text-blue-800">
                  {formatNumber(val, numeralSystem)}
                  {p.unit ? ` ${p.unit}` : ''}
                </span>
              </div>
              <input
                type="range"
                min={p.min}
                max={p.max}
                step={p.step}
                value={val}
                onChange={(e) => handleParamChange(p.key, Number(e.target.value))}
                className="w-full accent-blue-700"
              />
            </div>
          );
        })}
      </div>

      {/* Custom Labels */}
      <div className="space-y-2 border-t border-slate-200 pt-2">
        <div className="flex items-center justify-between gap-2">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
            <input
              type="checkbox"
              checked={showLabels}
              onChange={(e) => patch({ showLabels: e.target.checked })}
              className="accent-blue-700"
            />
            <span>إظهار التسميات</span>
          </label>
          {showLabels && (
            <div className="flex items-center gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={handleClearAllLabels}
                className="border border-slate-300 bg-white px-1.5 py-0.5 text-slate-600 hover:bg-slate-50"
              >
                مسح الكل
              </button>
              <button
                type="button"
                onClick={handleResetLabels}
                className="border border-slate-300 bg-white px-1.5 py-0.5 text-slate-600 hover:bg-slate-50"
              >
                افتراضي
              </button>
            </div>
          )}
        </div>

        {showLabels && (
          <div className="grid grid-cols-2 gap-1.5">
            {currentDef.labelSlots.map((slot) => {
              const hasOverride =
                block.customLabels !== undefined &&
                Object.prototype.hasOwnProperty.call(block.customLabels, slot.key);
              const val = hasOverride
                ? block.customLabels![slot.key]
                : getDefaultLabel(slot, notationMode);

              return (
                <div key={slot.key}>
                  <label className="mb-0.5 block text-[10px] font-medium text-slate-500">
                    {slot.title}
                  </label>
                  <input
                    type="text"
                    value={val}
                    onChange={(e) => handleLabelChange(slot.key, e.target.value)}
                    placeholder="فارغ للإخفاء"
                    className="w-full border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Dimensions & Coordinates Visibility */}
      <div className="border-t border-slate-200 pt-2">
        <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={block.showDimensions}
            onChange={(e) => patch({ showDimensions: e.target.checked })}
            className="accent-blue-700"
          />
          <span>إظهار الأبعاد والإحداثيات</span>
        </label>
      </div>

      {/* Per-Angle Selection & Symbol Style */}
      <div className="space-y-2 border-t border-slate-200 pt-2">
        <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
          <input
            type="checkbox"
            checked={block.showAngles}
            onChange={(e) => patch({ showAngles: e.target.checked })}
            className="accent-teal-700"
          />
          <span>رسم رموز الزوايا على الشكل</span>
        </label>

        {block.showAngles && (
          <div className="space-y-2">
            {currentDef.angleSlots.map((slot) => {
              const mark =
                resolvedMarks.find((m) => m.vertex === slot.vertex) ?? {
                  vertex: slot.vertex,
                  enabled: slot.defaultEnabled,
                  kind: slot.defaultKind,
                  showValue: slot.defaultShowValue ?? true,
                };
              const isSymbolOnly = mark.label === '';

              return (
                <div
                  key={slot.vertex}
                  className="space-y-1.5 border border-slate-200 bg-slate-50/70 p-2"
                >
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800">
                    <input
                      type="checkbox"
                      checked={mark.enabled}
                      onChange={(e) =>
                        updateAngleMark(slot.vertex, { enabled: e.target.checked })
                      }
                      className="accent-teal-700"
                    />
                    <span>{slot.title}</span>
                  </label>

                  {mark.enabled && (
                    <>
                      <div className="grid grid-cols-4 gap-1">
                        {ANGLE_KIND_CHOICES.map((choice) => {
                          const active = mark.kind === choice.kind;
                          return (
                            <button
                              key={choice.kind}
                              type="button"
                              onClick={() =>
                                updateAngleMark(slot.vertex, { kind: choice.kind })
                              }
                              className={`border px-1 py-1 text-[10px] font-semibold transition ${
                                active
                                  ? 'border-teal-700 bg-teal-700 text-white'
                                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              {choice.label}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          value={mark.label ?? ''}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            updateAngleMark(slot.vertex, {
                              label: nextVal === '' ? undefined : nextVal,
                              showValue: true,
                            });
                          }}
                          placeholder={
                            isSymbolOnly
                              ? 'رمز فقط (بدون رقم)'
                              : 'تسمية الزاوية (تلقائي)'
                          }
                          className="min-w-0 flex-1 border border-slate-300 bg-white px-2 py-1 text-[11px] text-slate-900 focus:border-teal-600 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateAngleMark(slot.vertex, {
                              label: isSymbolOnly ? undefined : '',
                              showValue: isSymbolOnly ? true : false,
                            })
                          }
                          title="إظهار الرمز فقط أو التبديل مع القياس"
                          className={`shrink-0 border px-1.5 py-1 text-[10px] font-semibold transition ${
                            isSymbolOnly
                              ? 'border-teal-700 bg-teal-50 text-teal-800'
                              : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          {isSymbolOnly ? 'رمز فقط' : 'بدون رقم'}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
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
