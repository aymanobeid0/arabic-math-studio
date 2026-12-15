import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, ChevronUp, FunctionSquare, Trash2, X } from 'lucide-react';
import {
  extractEquationStructures,
  replaceStructureSpan,
  type ExtractedMathStructure,
  type StructureKind,
} from '../../engines/math/equationStructures';
import { normalizePlainMathInput } from '../../engines/math/inlineMath';
import { renderMathToHtml } from '../../engines/math/mathRenderer';
import type { NotationMode, NumeralSystem } from '../../types/exam';

const STRUCTURE_BADGE_LABEL: Record<StructureKind, string> = {
  fraction: 'كسر',
  power: 'أس',
  sqrt: 'جذر',
  limit: 'نهاية',
  integral: 'تكامل',
  sum: 'مجموع',
};

export type VisualEqTemplate =
  | 'fraction'
  | 'power'
  | 'sqrt'
  | 'limit'
  | 'integral'
  | 'sum';

export interface VisualEquationModalProps {
  isOpen: boolean;
  initialLatex: string;
  initialTemplate?: VisualEqTemplate | null;
  isEditingExisting?: boolean;
  notationMode: NotationMode;
  mathNumeralSystem: NumeralSystem;
  onConfirm: (latex: string) => void;
  onDelete?: () => void;
  onClose: () => void;
}

const STRUCTURE_BUTTONS: Array<{
  id: VisualEqTemplate;
  label: string;
  sample: string;
}> = [
  { id: 'fraction', label: 'كسر', sample: 'بسط / مقام' },
  { id: 'power', label: 'أس / قوة', sample: 'س²' },
  { id: 'sqrt', label: 'جذر', sample: '√س' },
  { id: 'limit', label: 'نهاية', sample: 'نها' },
  { id: 'integral', label: 'تكامل', sample: '∫' },
  { id: 'sum', label: 'مجموع', sample: '∑' },
];

const RELATION_TOKENS: Array<{ label: string; latex: string }> = [
  { label: '+', latex: ' + ' },
  { label: '−', latex: ' - ' },
  { label: '×', latex: ' \\times ' },
  { label: '÷', latex: ' \\div ' },
  { label: '=', latex: ' = ' },
  { label: '≠', latex: ' \\neq ' },
  { label: '≤', latex: ' \\le ' },
  { label: '≥', latex: ' \\ge ' },
  { label: '<', latex: ' < ' },
  { label: '>', latex: ' > ' },
  { label: '±', latex: ' \\pm ' },
  { label: '≈', latex: ' \\approx ' },
  { label: 'π', latex: '\\pi' },
  { label: '°', latex: '^{\\circ}' },
  { label: '∞', latex: '\\infty' },
  { label: '∠', latex: '\\angle ' },
  { label: '△', latex: '\\triangle ' },
  { label: '(', latex: '(' },
  { label: ')', latex: ')' },
  { label: '²', latex: '^{2}' },
  { label: '√', latex: '\\sqrt{}' },
];

type ActiveInputId = 'main' | 'fieldA' | 'fieldB' | 'fieldC';

export const VisualEquationModal: React.FC<VisualEquationModalProps> = ({
  isOpen,
  initialLatex,
  initialTemplate = null,
  isEditingExisting = false,
  notationMode,
  mathNumeralSystem,
  onConfirm,
  onDelete,
  onClose,
}) => {
  const [latex, setLatex] = useState(initialLatex);
  const [activeBuilder, setActiveBuilder] = useState<VisualEqTemplate | null>(
    initialTemplate,
  );
  const [editingSpan, setEditingSpan] = useState<{
    start: number;
    end: number;
  } | null>(null);
  const [showAdvancedRaw, setShowAdvancedRaw] = useState(false);

  // Builder fields
  const [fieldA, setFieldA] = useState('');
  const [fieldB, setFieldB] = useState('');
  const [fieldC, setFieldC] = useState('');
  const [activeInput, setActiveInput] = useState<ActiveInputId>('main');

  const mainInputRef = useRef<HTMLInputElement>(null);
  const fieldARef = useRef<HTMLInputElement>(null);
  const fieldBRef = useRef<HTMLInputElement>(null);
  const fieldCRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setLatex(initialLatex);
    setShowAdvancedRaw(false);

    const trimmed = initialLatex.trim();
    if (!initialTemplate && trimmed) {
      const extracted = extractEquationStructures(initialLatex);
      const fullMatch = extracted.find((s) => s.raw.trim() === trimmed);
      if (fullMatch) {
        setActiveBuilder(fullMatch.kind);
        setEditingSpan({ start: fullMatch.start, end: fullMatch.end });
        setFieldA(fullMatch.fieldA);
        setFieldB(fullMatch.fieldB);
        setFieldC(fullMatch.fieldC);
        setActiveInput('fieldA');
        requestAnimationFrame(() => fieldARef.current?.focus());
        return;
      }
    }

    setActiveBuilder(initialTemplate ?? null);
    setEditingSpan(null);
    setFieldA('');
    setFieldB('');
    setFieldC('');
    setActiveInput(initialTemplate ? 'fieldA' : 'main');
    requestAnimationFrame(() => {
      if (initialTemplate) {
        fieldARef.current?.focus();
      } else {
        mainInputRef.current?.focus();
      }
    });
  }, [isOpen, initialLatex, initialTemplate]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, onClose]);

  const structures = useMemo(
    () => extractEquationStructures(latex),
    [latex],
  );

  if (!isOpen) return null;

  const openBuilder = (tpl: VisualEqTemplate) => {
    const closing = activeBuilder === tpl && !editingSpan;
    setEditingSpan(null);
    setActiveBuilder(closing ? null : tpl);
    setFieldA('');
    setFieldB('');
    setFieldC('');
    setActiveInput(closing ? 'main' : 'fieldA');
    requestAnimationFrame(() => {
      if (closing) mainInputRef.current?.focus();
      else fieldARef.current?.focus();
    });
  };

  const selectExistingStructure = (s: ExtractedMathStructure) => {
    setActiveBuilder(s.kind);
    setEditingSpan({ start: s.start, end: s.end });
    setFieldA(s.fieldA);
    setFieldB(s.fieldB);
    setFieldC(s.fieldC);
    setActiveInput('fieldA');
    requestAnimationFrame(() => fieldARef.current?.focus());
  };

  const insertIntoField = (
    el: HTMLInputElement | null,
    currentVal: string,
    setter: React.Dispatch<React.SetStateAction<string>>,
    fragment: string,
  ) => {
    const start = el?.selectionStart ?? currentVal.length;
    const end = el?.selectionEnd ?? currentVal.length;
    const nextVal =
      currentVal.slice(0, start) + fragment + currentVal.slice(end);
    setter(nextVal);
    const nextCursor = fragment.endsWith('{}')
      ? start + fragment.length - 1
      : start + fragment.length;
    requestAnimationFrame(() => {
      if (el) {
        el.focus();
        el.setSelectionRange(nextCursor, nextCursor);
      }
    });
  };

  const appendLatex = (fragment: string) => {
    if (activeBuilder && activeInput === 'fieldA') {
      insertIntoField(fieldARef.current, fieldA, setFieldA, fragment);
      return;
    }
    if (activeBuilder && activeInput === 'fieldB') {
      insertIntoField(fieldBRef.current, fieldB, setFieldB, fragment);
      return;
    }
    if (activeBuilder && activeInput === 'fieldC') {
      insertIntoField(fieldCRef.current, fieldC, setFieldC, fragment);
      return;
    }
    const clean = latex ? fragment : fragment.trimStart();
    insertIntoField(mainInputRef.current, latex, setLatex, clean);
  };

  const buildDraftSnippet = (fallbackPlaceholder = false): string => {
    const a = normalizePlainMathInput(fieldA);
    const b = normalizePlainMathInput(fieldB);
    const c = normalizePlainMathInput(fieldC);

    switch (activeBuilder) {
      case 'fraction':
        return `\\frac{${a || (fallbackPlaceholder ? '\\square' : '1')}}{${b || (fallbackPlaceholder ? '\\square' : '2')}}`;
      case 'power':
        return `${a || (fallbackPlaceholder ? '\\square' : 'x')}^{${b || (fallbackPlaceholder ? '\\square' : '2')}}`;
      case 'sqrt':
        return b
          ? `\\sqrt[${b}]{${a || (fallbackPlaceholder ? '\\square' : 'x')}}`
          : `\\sqrt{${a || (fallbackPlaceholder ? '\\square' : 'x')}}`;
      case 'limit':
        return `\\lim_{${a || 'x'} \\to ${b || '0'}} ${c || 'f(x)'}`;
      case 'integral':
        return a || b
          ? `\\int_{${a || '0'}}^{${b || '1'}} ${c || 'x'}\\,dx`
          : `\\int ${c || 'x'}\\,dx`;
      case 'sum':
        return `\\sum_{${a || 'n=1'}}^{${b || '\\infty'}} ${c || 'a_n'}`;
      default:
        return '';
    }
  };

  const applyBuilder = () => {
    const snippet = buildDraftSnippet(false);
    if (!snippet) return;

    if (editingSpan) {
      const nextLatex = replaceStructureSpan(latex, editingSpan, snippet);
      setLatex(nextLatex);
      setEditingSpan(null);
    } else {
      insertIntoField(
        mainInputRef.current,
        latex,
        setLatex,
        latex ? snippet : snippet.trimStart(),
      );
    }
    setActiveBuilder(null);
    setActiveInput('main');
    setFieldA('');
    setFieldB('');
    setFieldC('');
    requestAnimationFrame(() => mainInputRef.current?.focus());
  };

  const handleConfirm = () => {
    let sourceLatex = latex;
    if (activeBuilder && editingSpan) {
      sourceLatex = replaceStructureSpan(
        latex,
        editingSpan,
        buildDraftSnippet(false),
      );
    } else if (
      activeBuilder &&
      !editingSpan &&
      (fieldA.trim() || fieldB.trim() || fieldC.trim())
    ) {
      sourceLatex = `${latex}${buildDraftSnippet(false)}`;
    }
    const normalized = normalizePlainMathInput(sourceLatex).trim();
    if (!normalized) {
      onClose();
      return;
    }
    onConfirm(normalized);
  };

  const previewSource = (() => {
    if (activeBuilder && editingSpan) {
      return replaceStructureSpan(latex, editingSpan, buildDraftSnippet(true));
    }
    const activeDraftSnippet =
      activeBuilder && (fieldA || fieldB || fieldC)
        ? buildDraftSnippet(true)
        : '';
    return `${latex}${activeDraftSnippet}`;
  })();
  const canonicalForPreview = normalizePlainMathInput(previewSource).trim();
  const preview = canonicalForPreview
    ? renderMathToHtml(canonicalForPreview, {
        displayMode: true,
        notationMode,
        numeralSystem: mathNumeralSystem,
      })
    : null;

  const varButtons =
    notationMode === 'arabic'
      ? [
          { label: 'س', latex: 'س' },
          { label: 'ص', latex: 'ص' },
          { label: 'ع', latex: 'ع' },
          { label: 'ن', latex: 'ن' },
          { label: 'أ', latex: 'أ' },
          { label: 'ب', latex: 'ب' },
          { label: 'جا', latex: 'جا(' },
          { label: 'جتا', latex: 'جتا(' },
          { label: 'ظا', latex: 'ظا(' },
          { label: 'لو', latex: 'لو(' },
        ]
      : [
          { label: 'x', latex: 'x' },
          { label: 'y', latex: 'y' },
          { label: 'z', latex: 'z' },
          { label: 'n', latex: 'n' },
          { label: 'a', latex: 'a' },
          { label: 'b', latex: 'b' },
          { label: 'sin', latex: '\\sin(' },
          { label: 'cos', latex: '\\cos(' },
          { label: 'tan', latex: '\\tan(' },
          { label: 'log', latex: '\\log(' },
        ];

  const activeTargetLabel = (() => {
    if (!activeBuilder || activeInput === 'main') return 'المعادلة';
    if (activeBuilder === 'fraction') {
      return activeInput === 'fieldA' ? 'البسط' : 'المقام';
    }
    if (activeBuilder === 'power') {
      return activeInput === 'fieldA' ? 'الأساس' : 'الأس';
    }
    if (activeBuilder === 'sqrt') {
      return activeInput === 'fieldA' ? 'ما تحت الجذر' : 'رتبة الجذر';
    }
    if (activeBuilder === 'limit') {
      return activeInput === 'fieldA'
        ? 'المتغير'
        : activeInput === 'fieldB'
          ? 'يقترب من'
          : 'الدالة';
    }
    if (activeBuilder === 'integral') {
      return activeInput === 'fieldA'
        ? 'الحد السفلي'
        : activeInput === 'fieldB'
          ? 'الحد العلوي'
          : 'المكامل';
    }
    return activeInput === 'fieldA'
      ? 'من'
      : activeInput === 'fieldB'
        ? 'إلى'
        : 'الحد العام';
  })();

  return createPortal(
    <div
      dir="rtl"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/45 p-3 backdrop-blur-[1px]"
    >
      <div className="flex max-h-[94vh] w-full max-w-xl flex-col overflow-hidden rounded-lg border border-slate-300 bg-white shadow-2xl">
        {/* Header */}
        <header className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <FunctionSquare className="h-4 w-4 text-blue-700" />
            <span>
              {isEditingExisting ? 'تعديل المعادلة' : 'إدراج معادلة رياضية'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
          {/* Large Live Visual Preview */}
          <div className="flex min-h-[76px] items-center justify-center rounded border border-blue-200 bg-blue-50/30 px-4 py-3 text-xl text-slate-900">
            {preview ? (
              <div
                dir={notationMode === 'arabic' ? 'rtl' : 'ltr'}
                className={notationMode === 'arabic' ? 'math-rtl' : 'math-ltr'}
                dangerouslySetInnerHTML={{ __html: preview.html }}
              />
            ) : (
              <span className="text-xs font-medium text-slate-400">
                اختر شكلاً من الأزرار أدناه (كسر، أس، جذر...) أو اكتب المعادلة مباشرة
              </span>
            )}
          </div>

          {/* Visual Structure Buttons */}
          <div>
            <span className="mb-1.5 block text-[11px] font-bold text-slate-600">
              قوالب بصرية سريعة:
            </span>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
              {STRUCTURE_BUTTONS.map((btn) => {
                const active = activeBuilder === btn.id && !editingSpan;
                return (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => openBuilder(btn.id)}
                    className={`border px-2 py-1.5 text-center transition ${
                      active
                        ? 'border-blue-700 bg-blue-700 text-white'
                        : 'border-slate-300 bg-slate-50 text-slate-800 hover:border-blue-500 hover:bg-blue-50'
                    }`}
                  >
                    <div className="text-xs font-bold">{btn.label}</div>
                    <div
                      className={`text-[10px] ${
                        active ? 'text-blue-100' : 'text-slate-500'
                      }`}
                    >
                      {btn.sample}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Clickable Existing Equation Components for Visual Editing */}
          {structures.length > 0 && (
            <div>
              <span className="mb-1 block text-[11px] font-bold text-slate-600">
                مكونات المعادلة (انقر على أي مكون لتعديله بصرياً):
              </span>
              <div className="flex flex-wrap gap-1.5">
                {structures.map((s) => {
                  const isActiveComp =
                    editingSpan?.start === s.start && editingSpan?.end === s.end;
                  const miniHtml = renderMathToHtml(s.raw, {
                    displayMode: false,
                    notationMode,
                    numeralSystem: mathNumeralSystem,
                  }).html;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => selectExistingStructure(s)}
                      className={`inline-flex items-center gap-1.5 rounded border px-2 py-1 text-xs transition ${
                        isActiveComp
                          ? 'border-blue-700 bg-blue-100/80 ring-1 ring-blue-600'
                          : 'border-slate-300 bg-white hover:border-blue-500 hover:bg-blue-50/50'
                      }`}
                    >
                      <span className="rounded bg-slate-100 px-1 py-0.5 text-[10px] font-bold text-blue-800">
                        {STRUCTURE_BADGE_LABEL[s.kind]}
                      </span>
                      <span
                        dir={notationMode === 'arabic' ? 'rtl' : 'ltr'}
                        className={
                          notationMode === 'arabic' ? 'math-rtl' : 'math-ltr'
                        }
                        dangerouslySetInnerHTML={{ __html: miniHtml }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Contextual Inline Visual Builder Form */}
          {activeBuilder && (
            <div className="space-y-2 rounded border border-blue-300 bg-blue-50/40 p-2.5 text-xs">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {activeBuilder === 'fraction' && (
                  <>
                    <div>
                      <label className="mb-0.5 block text-[11px] font-semibold text-slate-700">
                        البسط:
                      </label>
                      <input
                        ref={fieldARef}
                        type="text"
                        value={fieldA}
                        onFocus={() => setActiveInput('fieldA')}
                        onChange={(e) => setFieldA(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && applyBuilder()}
                        placeholder="مثال: 2س + 1"
                        className="w-full border border-slate-300 bg-white px-2 py-1 text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[11px] font-semibold text-slate-700">
                        المقام:
                      </label>
                      <input
                        ref={fieldBRef}
                        type="text"
                        value={fieldB}
                        onFocus={() => setActiveInput('fieldB')}
                        onChange={(e) => setFieldB(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && applyBuilder()}
                        placeholder="مثال: 3"
                        className="w-full border border-slate-300 bg-white px-2 py-1 text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                  </>
                )}

                {activeBuilder === 'power' && (
                  <>
                    <div>
                      <label className="mb-0.5 block text-[11px] font-semibold text-slate-700">
                        الأساس:
                      </label>
                      <input
                        ref={fieldARef}
                        type="text"
                        value={fieldA}
                        onFocus={() => setActiveInput('fieldA')}
                        onChange={(e) => setFieldA(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && applyBuilder()}
                        placeholder="مثال: س"
                        className="w-full border border-slate-300 bg-white px-2 py-1 text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[11px] font-semibold text-slate-700">
                        الأس:
                      </label>
                      <input
                        ref={fieldBRef}
                        type="text"
                        value={fieldB}
                        onFocus={() => setActiveInput('fieldB')}
                        onChange={(e) => setFieldB(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && applyBuilder()}
                        placeholder="مثال: 2"
                        className="w-full border border-slate-300 bg-white px-2 py-1 text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                  </>
                )}

                {activeBuilder === 'sqrt' && (
                  <>
                    <div>
                      <label className="mb-0.5 block text-[11px] font-semibold text-slate-700">
                        ما تحت الجذر:
                      </label>
                      <input
                        ref={fieldARef}
                        type="text"
                        value={fieldA}
                        onFocus={() => setActiveInput('fieldA')}
                        onChange={(e) => setFieldA(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && applyBuilder()}
                        placeholder="مثال: س + 4"
                        className="w-full border border-slate-300 bg-white px-2 py-1 text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[11px] font-semibold text-slate-700">
                        رتبة الجذر (اختياري):
                      </label>
                      <input
                        ref={fieldBRef}
                        type="text"
                        value={fieldB}
                        onFocus={() => setActiveInput('fieldB')}
                        onChange={(e) => setFieldB(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && applyBuilder()}
                        placeholder="فارغ للتربيعي أو 3 للتكعيبي"
                        className="w-full border border-slate-300 bg-white px-2 py-1 text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                  </>
                )}

                {activeBuilder === 'limit' && (
                  <>
                    <div>
                      <label className="mb-0.5 block text-[11px] font-semibold text-slate-700">
                        المتغير:
                      </label>
                      <input
                        ref={fieldARef}
                        type="text"
                        value={fieldA}
                        onFocus={() => setActiveInput('fieldA')}
                        onChange={(e) => setFieldA(e.target.value)}
                        placeholder={notationMode === 'arabic' ? 'س' : 'x'}
                        className="w-full border border-slate-300 bg-white px-2 py-1 text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[11px] font-semibold text-slate-700">
                        يقترب من:
                      </label>
                      <input
                        ref={fieldBRef}
                        type="text"
                        value={fieldB}
                        onFocus={() => setActiveInput('fieldB')}
                        onChange={(e) => setFieldB(e.target.value)}
                        placeholder="0"
                        className="w-full border border-slate-300 bg-white px-2 py-1 text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <label className="mb-0.5 block text-[11px] font-semibold text-slate-700">
                        الدالة:
                      </label>
                      <input
                        ref={fieldCRef}
                        type="text"
                        value={fieldC}
                        onFocus={() => setActiveInput('fieldC')}
                        onChange={(e) => setFieldC(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && applyBuilder()}
                        placeholder="مثال: س^2 - 1"
                        className="w-full border border-slate-300 bg-white px-2 py-1 text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                  </>
                )}

                {activeBuilder === 'integral' && (
                  <>
                    <div>
                      <label className="mb-0.5 block text-[11px] font-semibold text-slate-700">
                        الحد السفلي (اختياري):
                      </label>
                      <input
                        ref={fieldARef}
                        type="text"
                        value={fieldA}
                        onFocus={() => setActiveInput('fieldA')}
                        onChange={(e) => setFieldA(e.target.value)}
                        placeholder="0"
                        className="w-full border border-slate-300 bg-white px-2 py-1 text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[11px] font-semibold text-slate-700">
                        الحد العلوي (اختياري):
                      </label>
                      <input
                        ref={fieldBRef}
                        type="text"
                        value={fieldB}
                        onFocus={() => setActiveInput('fieldB')}
                        onChange={(e) => setFieldB(e.target.value)}
                        placeholder="1"
                        className="w-full border border-slate-300 bg-white px-2 py-1 text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <label className="mb-0.5 block text-[11px] font-semibold text-slate-700">
                        المكامل:
                      </label>
                      <input
                        ref={fieldCRef}
                        type="text"
                        value={fieldC}
                        onFocus={() => setActiveInput('fieldC')}
                        onChange={(e) => setFieldC(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && applyBuilder()}
                        placeholder="مثال: س^2"
                        className="w-full border border-slate-300 bg-white px-2 py-1 text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                  </>
                )}

                {activeBuilder === 'sum' && (
                  <>
                    <div>
                      <label className="mb-0.5 block text-[11px] font-semibold text-slate-700">
                        من:
                      </label>
                      <input
                        ref={fieldARef}
                        type="text"
                        value={fieldA}
                        onFocus={() => setActiveInput('fieldA')}
                        onChange={(e) => setFieldA(e.target.value)}
                        placeholder="n=1"
                        className="w-full border border-slate-300 bg-white px-2 py-1 text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[11px] font-semibold text-slate-700">
                        إلى:
                      </label>
                      <input
                        ref={fieldBRef}
                        type="text"
                        value={fieldB}
                        onFocus={() => setActiveInput('fieldB')}
                        onChange={(e) => setFieldB(e.target.value)}
                        placeholder="10"
                        className="w-full border border-slate-300 bg-white px-2 py-1 text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <label className="mb-0.5 block text-[11px] font-semibold text-slate-700">
                        الحد العام:
                      </label>
                      <input
                        ref={fieldCRef}
                        type="text"
                        value={fieldC}
                        onFocus={() => setActiveInput('fieldC')}
                        onChange={(e) => setFieldC(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && applyBuilder()}
                        placeholder="مثال: 2ن"
                        className="w-full border border-slate-300 bg-white px-2 py-1 text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                  </>
                )}
              </div>

              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setActiveBuilder(null);
                    setEditingSpan(null);
                    setActiveInput('main');
                    requestAnimationFrame(() => mainInputRef.current?.focus());
                  }}
                  className="border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                >
                  إغلاق
                </button>
                <button
                  type="button"
                  onClick={applyBuilder}
                  className="bg-blue-700 px-3 py-1 text-[11px] font-bold text-white hover:bg-blue-800"
                >
                  {editingSpan ? 'تحديث المكون' : 'إضافة للمعادلة'}
                </button>
              </div>
            </div>
          )}

          {/* Quick Variables & Relations */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10.5px] text-slate-500">
              <span>الرموز والمتغيرات الجاهزة:</span>
              <span className="rounded bg-blue-50 px-1.5 py-0.5 font-bold text-blue-800">
                الإدراج حالياً داخل: {activeTargetLabel}
              </span>
            </div>
            <div className="flex flex-wrap gap-1">
              {varButtons.map((v) => (
                <button
                  key={v.label}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => appendLatex(v.latex)}
                  className="min-w-[30px] border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-slate-800 hover:border-teal-600 hover:bg-teal-50"
                >
                  {v.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1">
              {RELATION_TOKENS.map((t) => (
                <button
                  key={t.label}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => appendLatex(t.latex)}
                  className="min-w-[28px] border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-xs font-semibold text-slate-700 hover:border-blue-500 hover:bg-blue-50"
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Direct Easy Input + Optional Advanced LaTeX */}
          <div className="space-y-1.5 border-t border-slate-100 pt-2">
            <div className="flex items-center justify-between text-[11px]">
              <label className="font-semibold text-slate-700">
                كتابة سريعة (أو أضف بالأزرار أعلاه):
              </label>
              <button
                type="button"
                onClick={() => setShowAdvancedRaw((v) => !v)}
                className="flex items-center gap-0.5 text-[10.5px] font-medium text-slate-500 hover:text-slate-800"
              >
                <span>خيارات متقدمة (LaTeX)</span>
                {showAdvancedRaw ? (
                  <ChevronUp className="h-3 w-3" />
                ) : (
                  <ChevronDown className="h-3 w-3" />
                )}
              </button>
            </div>
            <input
              ref={mainInputRef}
              type="text"
              dir="auto"
              value={latex}
              onFocus={() => setActiveInput('main')}
              onChange={(e) => {
                setEditingSpan(null);
                setLatex(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleConfirm();
                }
              }}
              placeholder="مثال: 2س + 5 = 13"
              className={`w-full border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none ${
                showAdvancedRaw ? 'font-mono text-xs' : ''
              }`}
            />
          </div>
        </div>

        {/* Footer */}
        <footer className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2.5">
          <div>
            {isEditingExisting && onDelete && (
              <button
                type="button"
                onClick={onDelete}
                className="flex items-center gap-1 border border-rose-200 bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>حذف المعادلة</span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="flex items-center gap-1.5 bg-blue-700 px-3.5 py-1 text-xs font-bold text-white hover:bg-blue-800"
            >
              <Check className="h-3.5 w-3.5" />
              <span>{isEditingExisting ? 'حفظ التعديل' : 'إدراج في النص'}</span>
            </button>
          </div>
        </footer>
      </div>
    </div>,
    document.body,
  );
};
