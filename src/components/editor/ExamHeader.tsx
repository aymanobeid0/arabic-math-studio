import React from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ImagePlus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { formatNumber } from '../../engines/math/rtlMapper';
import {
  getResolvedHeaderColumns,
  useExamStore,
} from '../../store/useExamStore';
import type {
  HeaderAlign,
  HeaderColumnCount,
  HeaderLineSize,
} from '../../types/exam';

const HEADER_GRID_CLASS: Record<HeaderColumnCount, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
};

const HEADER_COLUMN_CHOICES: HeaderColumnCount[] = [1, 2, 3, 4];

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

export const ExamHeader: React.FC = () => {
  const header = useExamStore((s) => s.document.header);
  const questions = useExamStore((s) => s.document.questions);
  const numeralSystem = useExamStore((s) => s.document.settings.numeralSystem);
  const viewMode = useExamStore((s) => s.viewMode);

  const updateHeader = useExamStore((s) => s.updateHeader);
  const setHeaderColumnCount = useExamStore((s) => s.setHeaderColumnCount);
  const updateHeaderColumnAlign = useExamStore(
    (s) => s.updateHeaderColumnAlign,
  );
  const addHeaderLine = useExamStore((s) => s.addHeaderLine);
  const updateHeaderLine = useExamStore((s) => s.updateHeaderLine);
  const deleteHeaderLine = useExamStore((s) => s.deleteHeaderLine);

  const totalPoints = questions.reduce((sum, q) => sum + (q.points || 0), 0);
  const columns = getResolvedHeaderColumns(header);
  const colCount = Math.min(4, Math.max(1, columns.length)) as HeaderColumnCount;

  const showBorders = header.showBorders !== false;
  const showStudentStrip = header.showStudentStrip !== false;
  const hasAnyTotalScore = columns.some((col) =>
    col.lines.some((line) => line.isTotalScore),
  );

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateHeader({ logoDataUrl: reader.result, logoHeightPx: 46 });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="group/hdr mb-5 border-b-2 border-slate-900 pb-3">
      {/* Header Customization Bar (screen only, shown on hover) */}
      <div className="no-print mb-2 flex flex-wrap items-center justify-between gap-2 border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-700 opacity-0 transition group-hover/hdr:opacity-100 focus-within:opacity-100">
        <div className="flex items-center gap-1.5">
          <span className="font-semibold text-slate-600">
            أقسام الترويسة (الأعمدة):
          </span>
          <div className="flex border border-slate-300 bg-white">
            {HEADER_COLUMN_CHOICES.map((cnt) => {
              const active = colCount === cnt;
              return (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setHeaderColumnCount(cnt)}
                  className={`px-2 py-0.5 font-bold transition ${
                    active
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {formatNumber(cnt, numeralSystem)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex cursor-pointer items-center gap-1.5 font-medium text-slate-700">
            <input
              type="checkbox"
              checked={showBorders}
              onChange={(e) => updateHeader({ showBorders: e.target.checked })}
              className="accent-blue-700"
            />
            <span>حدود وإطار</span>
          </label>
          <label className="flex cursor-pointer items-center gap-1.5 font-medium text-slate-700">
            <input
              type="checkbox"
              checked={showStudentStrip}
              onChange={(e) =>
                updateHeader({ showStudentStrip: e.target.checked })
              }
              className="accent-teal-700"
            />
            <span>شريط اسم الطالب</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1 border border-slate-300 bg-white px-2 py-0.5 font-semibold text-slate-700 hover:border-blue-600 hover:text-blue-700">
            <ImagePlus className="h-3 w-3" />
            <span>{header.logoDataUrl ? 'تغيير الشعار' : 'إدراج شعار'}</span>
            <input
              type="file"
              accept="image/*"
              onChange={handleLogoUpload}
              className="hidden"
            />
          </label>
          {header.logoDataUrl && (
            <button
              type="button"
              onClick={() => updateHeader({ logoDataUrl: undefined })}
              className="inline-flex items-center gap-0.5 border border-rose-200 bg-white px-1.5 py-0.5 text-rose-600 hover:bg-rose-50"
            >
              <X className="h-3 w-3" />
              <span>إزالة الشعار</span>
            </button>
          )}
        </div>
      </div>

      {/* Centered Logo (when provided) */}
      {header.logoDataUrl && (
        <div className="mb-2 flex justify-center">
          <img
            src={header.logoDataUrl}
            alt="شعار المؤسسة التعليمية"
            style={{ height: `${header.logoHeightPx ?? 46}px` }}
            className="w-auto object-contain"
          />
        </div>
      )}

      {/* Answer Key Banner (when active) */}
      {viewMode === 'answer-key' && (
        <div className="mb-2 border-2 border-rose-700 bg-rose-50 px-3 py-1 text-center text-sm font-bold text-rose-800 print:bg-rose-50">
          نموذج الإجابة
        </div>
      )}

      {/* Dynamic Multi-Column Header Grid */}
      <div
        className={`grid ${HEADER_GRID_CLASS[colCount]} items-start ${
          showBorders
            ? 'border border-slate-800'
            : 'border border-dashed border-slate-300 print:border-transparent'
        } ${
          showBorders && columns.length > 1
            ? 'divide-x divide-x-reverse divide-slate-300'
            : ''
        }`}
      >
        {columns.map((col) => (
          <div
            key={col.id}
            className="group/hcol flex min-w-0 flex-col justify-between p-2.5"
          >
            {/* Column Alignment Controls on hover */}
            <div className="no-print mb-1 flex items-center justify-between opacity-0 transition group-hover/hcol:opacity-100">
              <div className="flex border border-slate-200 bg-white">
                <button
                  type="button"
                  title="محاذاة لليمين"
                  onClick={() => updateHeaderColumnAlign(col.id, 'right')}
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
                  onClick={() => updateHeaderColumnAlign(col.id, 'center')}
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
                  onClick={() => updateHeaderColumnAlign(col.id, 'left')}
                  className={`p-0.5 ${
                    col.align === 'left'
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-500 hover:bg-slate-100'
                  }`}
                >
                  <AlignLeft className="h-3 w-3" />
                </button>
              </div>
            </div>

            {/* Independent Text Lines */}
            <div className="space-y-1">
              {col.lines.map((line) => {
                const lineSize = line.size ?? 'sm';
                const sizeClass = LINE_SIZE_CLASS[lineSize];
                const alignClass = ALIGN_TEXT_CLASS[col.align];
                const boldClass = line.bold ? 'font-bold text-slate-950' : 'text-slate-800';

                return (
                  <div
                    key={line.id}
                    className={`group/hline flex min-w-0 items-center gap-1 ${ALIGN_FLEX_CLASS[col.align]}`}
                  >
                    <textarea
                      rows={Math.max(1, Math.ceil(line.text.length / 24))}
                      value={line.text}
                      onChange={(e) =>
                        updateHeaderLine(col.id, line.id, {
                          text: e.target.value,
                        })
                      }
                      placeholder="اكتب نصاً..."
                      className={`no-print min-w-0 flex-1 resize-none overflow-hidden bg-transparent px-0.5 py-0.5 leading-snug focus:bg-blue-50/50 focus:outline-none ${sizeClass} ${alignClass} ${boldClass}`}
                    />

                    {line.isTotalScore ? (
                      <span className="no-print shrink-0 border border-slate-700 px-1.5 py-0.5 text-xs font-bold text-slate-950">
                        {formatNumber(totalPoints, numeralSystem)}
                      </span>
                    ) : null}

                    {/* Print representation */}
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

                    {/* Line hover actions */}
                    <div className="no-print flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover/hline:opacity-100">
                      <button
                        type="button"
                        title="خط عريض"
                        onClick={() =>
                          updateHeaderLine(col.id, line.id, {
                            bold: !line.bold,
                          })
                        }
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
                        onClick={() =>
                          updateHeaderLine(col.id, line.id, {
                            size: NEXT_SIZE[lineSize],
                          })
                        }
                        className="border border-slate-200 bg-white px-1 text-[10px] font-semibold text-slate-600 hover:bg-slate-100"
                      >
                        A
                      </button>
                      {col.lines.length > 1 && (
                        <button
                          type="button"
                          title="حذف السطر"
                          onClick={() => deleteHeaderLine(col.id, line.id)}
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

            {/* Add Line Actions at bottom of column */}
            <div className="no-print mt-2 flex flex-wrap items-center gap-2 pt-1 opacity-0 transition group-hover/hcol:opacity-100">
              <button
                type="button"
                onClick={() => addHeaderLine(col.id)}
                className="flex items-center gap-0.5 text-[11px] font-semibold text-blue-700 hover:underline"
              >
                <Plus className="h-3 w-3" />
                <span>سطر</span>
              </button>
              {!hasAnyTotalScore && (
                <button
                  type="button"
                  onClick={() => addHeaderLine(col.id, { isTotalScore: true })}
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

      {/* Student Identity Strip */}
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
    </div>
  );
};
