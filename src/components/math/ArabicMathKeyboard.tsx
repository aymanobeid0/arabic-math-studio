import React, { useRef, useState } from 'react';
import { Eye, EyeOff, FunctionSquare, Trash2 } from 'lucide-react';
import { renderMathToHtml } from '../../engines/math/mathRenderer';
import { useExamStore } from '../../store/useExamStore';
import { resolveFontSizePt, type MathBlock } from '../../types/exam';

interface ArabicMathKeyboardProps {
  questionId: string;
  block: MathBlock;
}

type CategoryId = 'basic' | 'fractions' | 'trig' | 'calculus' | 'symbols';

interface KeyDef {
  label: string;
  sublabel?: string;
  snippet: string;
}

const CATEGORIES: Array<{ id: CategoryId; name: string; keys: KeyDef[] }> = [
  {
    id: 'basic',
    name: 'أساسي',
    keys: [
      { label: 'س', sublabel: 'x', snippet: 'x' },
      { label: 'ص', sublabel: 'y', snippet: 'y' },
      { label: 'ع', sublabel: 'z', snippet: 'z' },
      { label: 'أ', sublabel: 'a', snippet: 'a' },
      { label: 'ب', sublabel: 'b', snippet: 'b' },
      { label: 'ج', sublabel: 'c', snippet: 'c' },
      { label: 'د(س)', sublabel: 'f(x)', snippet: 'f(x)' },
      { label: '+', snippet: ' + ' },
      { label: '−', snippet: ' - ' },
      { label: '×', snippet: ' \\times ' },
      { label: '÷', snippet: ' \\div ' },
      { label: '=', snippet: ' = ' },
      { label: '( )', snippet: '\\left(  \\right)' },
      { label: '[ ]', snippet: '\\left[  \\right]' },
      { label: '|س|', snippet: '\\left| x \\right|' },
    ],
  },
  {
    id: 'fractions',
    name: 'كسور وجذور',
    keys: [
      { label: 'كسر', sublabel: 'أ / ب', snippet: '\\frac{a}{b}' },
      { label: 'جذر تربيعي', sublabel: '√', snippet: '\\sqrt{x}' },
      { label: 'جذر نوني', sublabel: 'ⁿ√', snippet: '\\sqrt[n]{x}' },
      { label: 'أس تربيعي', sublabel: 'س²', snippet: '^{2}' },
      { label: 'أس عام', sublabel: 'سⁿ', snippet: '^{n}' },
      { label: 'دليل سفلي', sublabel: 'س₁', snippet: '_{1}' },
      { label: 'القانون العام', snippet: '\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}' },
    ],
  },
  {
    id: 'trig',
    name: 'مثلثية',
    keys: [
      { label: 'جا', sublabel: 'sin', snippet: '\\sin(x)' },
      { label: 'جتا', sublabel: 'cos', snippet: '\\cos(x)' },
      { label: 'ظا', sublabel: 'tan', snippet: '\\tan(x)' },
      { label: 'ظتا', sublabel: 'cot', snippet: '\\cot(x)' },
      { label: 'قا', sublabel: 'sec', snippet: '\\sec(x)' },
      { label: 'قتا', sublabel: 'csc', snippet: '\\csc(x)' },
      { label: 'لو', sublabel: 'log', snippet: '\\log(x)' },
      { label: 'لط', sublabel: 'ln', snippet: '\\ln(x)' },
      { label: 'ط', sublabel: 'π', snippet: '\\pi' },
      { label: 'θ', sublabel: 'زاوية', snippet: '\\theta' },
    ],
  },
  {
    id: 'calculus',
    name: 'تفاضل وتكامل',
    keys: [
      { label: 'تكامل غير محدد', sublabel: '∫', snippet: '\\int x\\,dx' },
      {
        label: 'تكامل محدد',
        sublabel: '∫ᵇₐ',
        snippet: '\\int_{0}^{2} (3x^2 - 2x)\\,dx',
      },
      {
        label: 'نهاية',
        sublabel: 'نها',
        snippet: '\\lim_{x \\to 0} \\frac{\\sin(x)}{x}',
      },
      {
        label: 'مجموع',
        sublabel: '∑',
        snippet: '\\sum_{i=1}^{n} i',
      },
      { label: 'مشتقة', sublabel: "د'(س)", snippet: "f'(x)" },
      { label: 'تفاضل', sublabel: 'دص/دس', snippet: '\\frac{dy}{dx}' },
      { label: 'مالانهاية', sublabel: '∞', snippet: '\\infty' },
    ],
  },
  {
    id: 'symbols',
    name: 'رموز وعلاقات',
    keys: [
      { label: '±', snippet: ' \\pm ' },
      { label: '≤', snippet: ' \\le ' },
      { label: '≥', snippet: ' \\ge ' },
      { label: '≠', snippet: ' \\ne ' },
      { label: '≈', snippet: ' \\approx ' },
      { label: '∈', snippet: ' \\in ' },
      { label: '∉', snippet: ' \\notin ' },
      { label: '⊂', snippet: ' \\subset ' },
      { label: '∪', snippet: ' \\cup ' },
      { label: '∩', snippet: ' \\cap ' },
      { label: '∅', snippet: ' \\emptyset ' },
      { label: 'ℝ', snippet: ' \\mathbb{R} ' },
      { label: '°', snippet: '^{\\circ}' },
      { label: '→', snippet: ' \\to ' },
    ],
  },
];

export const ArabicMathKeyboard: React.FC<ArabicMathKeyboardProps> = ({
  questionId,
  block,
}) => {
  const notationMode = useExamStore((s) => s.document.settings.notationMode);
  const numeralSystem = useExamStore((s) => s.document.settings.numeralSystem);
  const settings = useExamStore((s) => s.document.settings);
  const updateBlock = useExamStore((s) => s.updateBlock);
  const deleteBlock = useExamStore((s) => s.deleteBlock);
  const openEquationEditor = useExamStore((s) => s.openEquationEditor);

  const [activeCat, setActiveCat] = useState<CategoryId>('basic');
  const [showRawLatex, setShowRawLatex] = useState(true);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const rendered = renderMathToHtml(block.latex, {
    displayMode: block.display === 'block',
    notationMode,
    numeralSystem,
  });

  const insertSnippet = (snippet: string) => {
    const el = textareaRef.current;
    if (el && showRawLatex) {
      const start = el.selectionStart ?? block.latex.length;
      const end = el.selectionEnd ?? block.latex.length;
      const next =
        block.latex.slice(0, start) + snippet + block.latex.slice(end);
      updateBlock(questionId, block.id, { latex: next });
      requestAnimationFrame(() => {
        el.focus();
        const cursor = start + snippet.length;
        el.setSelectionRange(cursor, cursor);
      });
    } else {
      updateBlock(questionId, block.id, { latex: block.latex + snippet });
    }
  };

  const currentCategory =
    CATEGORIES.find((c) => c.id === activeCat) ?? CATEGORIES[0];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
          محرر المعادلة (لوحة المفاتيح العربية)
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
        onClick={() =>
          openEquationEditor({
            kind: 'math-block',
            questionId,
            blockId: block.id,
          })
        }
        className="flex w-full items-center justify-center gap-1.5 bg-blue-700 px-3 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-blue-800"
      >
        <FunctionSquare className="h-4 w-4" />
        <span>فتح محرر المعادلات البصري</span>
      </button>

      {/* Live Preview */}
      <div className="border border-slate-200 bg-slate-50 p-3 text-center">
        <div className="mb-1 text-[11px] font-medium text-slate-500">
          المعاينة الحية ({notationMode === 'arabic' ? 'النمط العربي' : 'النمط اللاتيني'})
        </div>
        <div
          className={`min-h-[44px] flex items-center justify-center overflow-x-auto ${
            notationMode === 'arabic' ? 'math-rtl' : 'math-ltr'
          }`}
          dangerouslySetInnerHTML={{ __html: rendered.html }}
        />
      </div>

      {/* Display Type Switch */}
      <div className="flex items-center justify-between gap-2 border border-slate-200 bg-white p-2">
        <span className="text-xs font-medium text-slate-700">موضع المعادلة:</span>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => updateBlock(questionId, block.id, { display: 'block' })}
            className={`px-2.5 py-1 text-xs font-medium ${
              block.display === 'block'
                ? 'bg-blue-700 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            سطر مستقل
          </button>
          <button
            type="button"
            onClick={() => updateBlock(questionId, block.id, { display: 'inline' })}
            className={`px-2.5 py-1 text-xs font-medium ${
              block.display === 'inline'
                ? 'bg-blue-700 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            ضمن السطر
          </button>
        </div>
      </div>

      {/* Per-MathBlock Font Size Control */}
      <div className="border border-slate-200 bg-white p-2">
        <span className="mb-1 block text-[11px] font-semibold text-slate-600">
          حجم خط هذه المعادلة
        </span>
        <div className="flex items-center gap-1 text-xs">
          <button
            type="button"
            onClick={() =>
              updateBlock(questionId, block.id, {
                fontSizePt: Math.max(
                  8,
                  (block.fontSizePt ?? resolveFontSizePt(settings)) - 1,
                ),
              })
            }
            className="border border-slate-200 bg-slate-50 px-2 py-0.5 font-bold text-slate-700 hover:bg-slate-100"
          >
            أ−
          </button>
          <select
            value={block.fontSizePt ?? ''}
            onChange={(e) =>
              updateBlock(questionId, block.id, {
                fontSizePt: e.target.value ? Number(e.target.value) : undefined,
              })
            }
            className="min-w-0 flex-1 border border-slate-300 bg-white px-1.5 py-0.5 text-[11px] font-bold text-slate-900"
          >
            <option value="">تلقائي (خط الصفحة)</option>
            {[9, 10, 11, 12, 13, 14, 16, 18, 20, 24, 28].map((pt) => (
              <option key={pt} value={pt}>
                {pt}pt
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() =>
              updateBlock(questionId, block.id, {
                fontSizePt: Math.min(
                  32,
                  (block.fontSizePt ?? resolveFontSizePt(settings)) + 1,
                ),
              })
            }
            className="border border-slate-200 bg-slate-50 px-2 py-0.5 font-bold text-slate-700 hover:bg-slate-100"
          >
            أ+
          </button>
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-slate-200 pb-2">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setActiveCat(cat.id)}
            className={`px-2.5 py-1 text-xs font-semibold transition ${
              activeCat === cat.id
                ? 'bg-blue-700 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Key Buttons Grid */}
      <div className="grid grid-cols-3 gap-1.5">
        {currentCategory.keys.map((k) => (
          <button
            key={k.label + k.snippet}
            type="button"
            onClick={() => insertSnippet(k.snippet)}
            className="flex flex-col items-center justify-center border border-slate-300 bg-white px-2 py-2 text-slate-800 transition hover:border-blue-600 hover:bg-blue-50 active:scale-[0.98]"
          >
            <span className="text-xs font-bold">{k.label}</span>
            {k.sublabel && (
              <span className="mt-0.5 font-mono text-[10px] text-slate-500">
                {k.sublabel}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Raw LaTeX Editor Toggle */}
      <div className="pt-1">
        <div className="mb-1 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setShowRawLatex((v) => !v)}
            className="flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            {showRawLatex ? (
              <EyeOff className="h-3.5 w-3.5" />
            ) : (
              <Eye className="h-3.5 w-3.5" />
            )}
            <span>{showRawLatex ? 'إخفاء صيغة LaTeX' : 'عرض صيغة LaTeX'}</span>
          </button>
          <button
            type="button"
            onClick={() => updateBlock(questionId, block.id, { latex: '' })}
            className="text-xs text-slate-500 hover:text-rose-600"
          >
            مسح المعادلة
          </button>
        </div>

        {showRawLatex && (
          <textarea
            ref={textareaRef}
            dir="ltr"
            rows={3}
            value={block.latex}
            onChange={(e) =>
              updateBlock(questionId, block.id, { latex: e.target.value })
            }
            placeholder="x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}"
            className="w-full border border-slate-300 bg-white p-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
          />
        )}
      </div>
    </div>
  );
};
