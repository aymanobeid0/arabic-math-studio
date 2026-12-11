import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { FunctionSquare, Sparkles, X } from 'lucide-react';
import {
  detectPlainMathSuggestion,
  parseInlineMath,
  serializeInlineMath,
  type InlineMathSegment,
} from '../../engines/math/inlineMath';
import { renderMathToHtml } from '../../engines/math/mathRenderer';
import { formatNumber } from '../../engines/math/rtlMapper';
import type { NotationMode, NumeralSystem } from '../../types/exam';
import {
  VisualEquationModal,
  type VisualEqTemplate,
} from './VisualEquationModal';

export interface RichMathDisplayProps {
  value: string;
  placeholder?: string;
  className?: string;
  notationMode: NotationMode;
  textNumeralSystem: NumeralSystem;
  mathNumeralSystem: NumeralSystem;
  onClickMath?: (mathOrdinal: number) => void;
}

/**
 * Render mixed Arabic/Latin text with inline math expressions cleanly.
 */
export const RichMathDisplay: React.FC<RichMathDisplayProps> = ({
  value,
  placeholder,
  className = '',
  notationMode,
  textNumeralSystem,
  mathNumeralSystem,
  onClickMath,
}) => {
  if (!value) {
    return placeholder ? (
      <span className={`text-slate-400 ${className}`}>{placeholder}</span>
    ) : null;
  }

  const segments = parseInlineMath(value);
  const mathClass =
    notationMode === 'arabic'
      ? 'math-rtl mx-0.5 inline-block align-baseline'
      : 'math-ltr mx-0.5 inline-block align-baseline';
  const mathDir = notationMode === 'arabic' ? 'rtl' : 'ltr';

  let mathCounter = 0;

  return (
    <span className={`whitespace-pre-wrap leading-relaxed ${className}`}>
      {segments.map((seg, idx) => {
        if (seg.kind === 'text') {
          return (
            <React.Fragment key={idx}>
              {formatNumber(seg.value, textNumeralSystem)}
            </React.Fragment>
          );
        }

        const currentMathIdx = mathCounter;
        mathCounter += 1;
        const rendered = renderMathToHtml(seg.value, {
          displayMode: false,
          notationMode,
          numeralSystem: mathNumeralSystem,
        });

        return (
          <span
            key={idx}
            dir={mathDir}
            onClick={
              onClickMath
                ? (e) => {
                    e.stopPropagation();
                    onClickMath(currentMathIdx);
                  }
                : undefined
            }
            title={onClickMath ? 'انقر لتعديل المعادلة بصرياً' : undefined}
            className={`${mathClass} ${
              onClickMath
                ? 'rounded px-0.5 transition hover:bg-blue-100/70 hover:ring-1 hover:ring-blue-400'
                : ''
            }`}
            dangerouslySetInnerHTML={{ __html: rendered.html }}
          />
        );
      })}
    </span>
  );
};

/**
 * Normalize parsed segments into strictly alternating `[text, math, text, ...]`
 * so every math chip sits cleanly between editable plain-text segments.
 */
function normalizeToAlternating(raw: string): InlineMathSegment[] {
  const parsed = parseInlineMath(raw);
  const out: InlineMathSegment[] = [{ kind: 'text', value: '' }];

  for (const seg of parsed) {
    if (seg.kind === 'text') {
      const last = out[out.length - 1];
      if (last && last.kind === 'text') {
        last.value += seg.value;
      } else {
        out.push({ kind: 'text', value: seg.value });
      }
    } else {
      out.push({ kind: 'math', value: seg.value });
      out.push({ kind: 'text', value: '' });
    }
  }

  return out;
}

export interface RichMathTextProps {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  multiline?: boolean;
  readOnly?: boolean;
  className?: string;
  notationMode: NotationMode;
  textNumeralSystem: NumeralSystem;
  mathNumeralSystem: NumeralSystem;
  onFocus?: () => void;
}

type ModalMode =
  | { kind: 'closed' }
  | {
      kind: 'insert';
      textSegIdx: number;
      cursorPos: number;
      template: VisualEqTemplate | null;
    }
  | { kind: 'edit'; mathSegIdx: number; initialLatex: string };

/**
 * Teacher-friendly mixed Arabic text + visual inline math editor.
 * Stores `$...$` internally, while teachers never see or type `$` or LaTeX syntax.
 */
export const RichMathText: React.FC<RichMathTextProps> = ({
  value,
  onChange,
  placeholder = 'اكتب النص هنا...',
  multiline = false,
  readOnly = false,
  className = '',
  notationMode,
  textNumeralSystem,
  mathNumeralSystem,
  onFocus,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [modalState, setModalState] = useState<ModalMode>({ kind: 'closed' });
  const [activeTextIdx, setActiveTextIdx] = useState(0);
  const [toolbarPlacement, setToolbarPlacement] = useState<'top' | 'bottom'>(
    'top',
  );
  const [dismissedSuggestions, setDismissedSuggestions] = useState<string[]>(
    [],
  );

  const containerRef = useRef<HTMLDivElement>(null);
  const segInputRefs = useRef<
    Record<number, HTMLInputElement | HTMLTextAreaElement | null>
  >({});
  const cursorPosRef = useRef<{ segIdx: number; pos: number }>({
    segIdx: 0,
    pos: 0,
  });

  const segments = useMemo(() => normalizeToAlternating(value), [value]);
  const hasMathChips = segments.some((s) => s.kind === 'math');
  const plainTextValue = segments[0]?.value ?? '';

  const syncTextareaHeight = () => {
    const el = segInputRefs.current[0];
    if (el && el.tagName === 'TEXTAREA') {
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    }
  };

  useLayoutEffect(() => {
    if (!isEditing || !multiline || hasMathChips) return;
    syncTextareaHeight();
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      syncTextareaHeight();
    });
    ro.observe(container);
    return () => ro.disconnect();
  }, [isEditing, multiline, hasMathChips, plainTextValue, className]);

  useEffect(() => {
    if (!isEditing) return;
    const updatePlacement = () => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const spaceAbove = rect.top;
      const spaceBelow = window.innerHeight - rect.bottom;
      setToolbarPlacement(
        spaceAbove < 145 && spaceBelow >= spaceAbove ? 'bottom' : 'top',
      );
    };
    updatePlacement();
    window.addEventListener('scroll', updatePlacement, true);
    window.addEventListener('resize', updatePlacement);
    requestAnimationFrame(() => {
      const targetIdx = segInputRefs.current[activeTextIdx] ? activeTextIdx : 0;
      segInputRefs.current[targetIdx]?.focus();
    });
    return () => {
      window.removeEventListener('scroll', updatePlacement, true);
      window.removeEventListener('resize', updatePlacement);
    };
  }, [isEditing]); // eslint-disable-line react-hooks/exhaustive-deps

  // Close edit mode cleanly on outside click (only when modal is closed)
  useEffect(() => {
    if (!isEditing || modalState.kind !== 'closed') return;
    const onMouseDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsEditing(false);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [isEditing, modalState.kind]);

  if (readOnly) {
    return (
      <RichMathDisplay
        value={value}
        placeholder={placeholder}
        className={className}
        notationMode={notationMode}
        textNumeralSystem={textNumeralSystem}
        mathNumeralSystem={mathNumeralSystem}
      />
    );
  }

  const commitSegments = (nextSegs: InlineMathSegment[]) => {
    onChange(serializeInlineMath(nextSegs));
  };

  const updateTextSegment = (segIdx: number, nextText: string) => {
    const nextSegs = segments.map((s, i) =>
      i === segIdx ? { ...s, value: nextText } : s,
    );
    commitSegments(nextSegs);
  };

  const deleteMathSegment = (mathSegIdx: number) => {
    const nextSegs = segments.filter((_, i) => i !== mathSegIdx);
    commitSegments(nextSegs);
    const focusIdx = Math.max(0, mathSegIdx - 1);
    setActiveTextIdx(focusIdx);
    requestAnimationFrame(() => {
      segInputRefs.current[focusIdx]?.focus();
    });
  };

  const openInsertModal = (template: VisualEqTemplate | null = null) => {
    const segIdx =
      cursorPosRef.current.segIdx < segments.length &&
      segments[cursorPosRef.current.segIdx]?.kind === 'text'
        ? cursorPosRef.current.segIdx
        : Math.max(0, segments.length - 1);
    const el = segInputRefs.current[segIdx];
    const pos =
      el?.selectionStart ?? segments[segIdx]?.value.length ?? 0;

    setModalState({
      kind: 'insert',
      textSegIdx: segIdx,
      cursorPos: pos,
      template,
    });
  };

  const openEditModalBySegIdx = (mathSegIdx: number) => {
    const seg = segments[mathSegIdx];
    if (!seg || seg.kind !== 'math') return;
    setModalState({
      kind: 'edit',
      mathSegIdx,
      initialLatex: seg.value,
    });
  };

  const openEditModalByOrdinal = (mathOrdinal: number) => {
    let count = 0;
    for (let i = 0; i < segments.length; i += 1) {
      if (segments[i].kind === 'math') {
        if (count === mathOrdinal) {
          setIsEditing(true);
          openEditModalBySegIdx(i);
          return;
        }
        count += 1;
      }
    }
  };

  const handleModalConfirm = (latex: string) => {
    if (modalState.kind === 'insert') {
      const { textSegIdx, cursorPos } = modalState;
      const targetSeg = segments[textSegIdx];
      const textVal = targetSeg?.kind === 'text' ? targetSeg.value : '';
      const safePos = Math.max(0, Math.min(textVal.length, cursorPos));
      const before = textVal.slice(0, safePos);
      const after = textVal.slice(safePos);

      const nextSegs = [
        ...segments.slice(0, textSegIdx),
        { kind: 'text' as const, value: before },
        { kind: 'math' as const, value: latex },
        { kind: 'text' as const, value: after },
        ...segments.slice(textSegIdx + 1),
      ];
      commitSegments(nextSegs);
      const nextTextIdx = textSegIdx + 2;
      setActiveTextIdx(nextTextIdx);
      setModalState({ kind: 'closed' });
      requestAnimationFrame(() => {
        const el = segInputRefs.current[nextTextIdx];
        if (el) {
          el.focus();
          el.setSelectionRange(0, 0);
        }
      });
    } else if (modalState.kind === 'edit') {
      const { mathSegIdx } = modalState;
      const nextSegs = segments.map((s, i) =>
        i === mathSegIdx ? { ...s, value: latex } : s,
      );
      commitSegments(nextSegs);
      setModalState({ kind: 'closed' });
      const focusIdx = Math.max(0, mathSegIdx + 1);
      requestAnimationFrame(() => {
        segInputRefs.current[focusIdx]?.focus();
      });
    }
  };

  // Smart auto-convert suggestion on currently active text segment
  const activeTextSeg =
    segments[activeTextIdx]?.kind === 'text'
      ? segments[activeTextIdx].value
      : '';
  const rawSuggestion = isEditing
    ? detectPlainMathSuggestion(activeTextSeg)
    : null;
  const suggestion =
    rawSuggestion && !dismissedSuggestions.includes(rawSuggestion.match)
      ? rawSuggestion
      : null;

  const applySuggestion = () => {
    if (!suggestion) return;
    const textVal = activeTextSeg;
    const before = textVal.slice(0, suggestion.start);
    const after = textVal.slice(suggestion.end);
    const nextSegs = [
      ...segments.slice(0, activeTextIdx),
      { kind: 'text' as const, value: before },
      { kind: 'math' as const, value: suggestion.latex },
      { kind: 'text' as const, value: after },
      ...segments.slice(activeTextIdx + 1),
    ];
    commitSegments(nextSegs);
    const nextIdx = activeTextIdx + 2;
    setActiveTextIdx(nextIdx);
    requestAnimationFrame(() => {
      const el = segInputRefs.current[nextIdx];
      if (el) {
        el.focus();
        el.setSelectionRange(0, 0);
      }
    });
  };

  const trackCursor = (
    segIdx: number,
    el: HTMLInputElement | HTMLTextAreaElement,
  ) => {
    setActiveTextIdx(segIdx);
    cursorPosRef.current = {
      segIdx,
      pos: el.selectionStart ?? el.value.length,
    };
  };

  const handleTextKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
    segIdx: number,
  ) => {
    if (e.altKey && e.key === '=') {
      e.preventDefault();
      e.stopPropagation();
      openInsertModal(null);
      return;
    }
    if (e.key === 'Escape') {
      e.stopPropagation();
      setIsEditing(false);
      return;
    }
    if (!multiline && e.key === 'Enter') {
      e.stopPropagation();
      setIsEditing(false);
      return;
    }
    // Backspace at start of text segment right after a math chip deletes the chip
    if (e.key === 'Backspace' && segIdx >= 2) {
      const target = e.currentTarget;
      if (target.selectionStart === 0 && target.selectionEnd === 0) {
        e.preventDefault();
        deleteMathSegment(segIdx - 1);
      }
    }
  };

  const modalProps =
    modalState.kind === 'insert'
      ? {
          isOpen: true,
          initialLatex: '',
          initialTemplate: modalState.template,
          isEditingExisting: false,
        }
      : modalState.kind === 'edit'
        ? {
            isOpen: true,
            initialLatex: modalState.initialLatex,
            initialTemplate: null,
            isEditingExisting: true,
          }
        : {
            isOpen: false,
            initialLatex: '',
            initialTemplate: null,
            isEditingExisting: false,
          };

  return (
    <div ref={containerRef} className="relative w-full">
      {isEditing ? (
        <div
          onClick={(e) => e.stopPropagation()}
          className="no-print relative"
        >
          {/* Floating Visual Equation Toolbar (outside field, auto-flipped above/below) */}
          <div
            className={`absolute right-0 z-40 flex w-max max-w-full flex-wrap items-center gap-1 border border-blue-300 bg-white px-1.5 py-1 text-[10.5px] shadow-md ${
              toolbarPlacement === 'bottom'
                ? 'top-full mt-1'
                : 'bottom-full mb-1'
            }`}
          >
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => openInsertModal(null)}
              title="إدراج معادلة بالمحرر البصري (Alt + =)"
              className="inline-flex items-center gap-1 bg-blue-700 px-2 py-0.5 font-bold text-white hover:bg-blue-800"
            >
              <FunctionSquare className="h-3 w-3" />
              <span>+ معادلة</span>
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => openInsertModal('fraction')}
              className="border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-semibold text-slate-700 hover:border-blue-500 hover:bg-blue-50"
            >
              كسر
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => openInsertModal('sqrt')}
              className="border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-semibold text-slate-700 hover:border-blue-500 hover:bg-blue-50"
            >
              جذر
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => openInsertModal('power')}
              className="border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-semibold text-slate-700 hover:border-blue-500 hover:bg-blue-50"
            >
              أس
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setIsEditing(false)}
              className="border border-slate-300 bg-slate-100 px-2 py-0.5 font-bold text-slate-800 hover:bg-slate-200"
            >
              تم
            </button>
          </div>

          {!hasMathChips ? (
            multiline ? (
              <textarea
                ref={(el) => {
                  segInputRefs.current[0] = el;
                }}
                rows={1}
                value={plainTextValue}
                onFocus={(e) => {
                  onFocus?.();
                  trackCursor(0, e.currentTarget);
                  syncTextareaHeight();
                }}
                onClick={(e) => trackCursor(0, e.currentTarget)}
                onKeyUp={(e) => trackCursor(0, e.currentTarget)}
                onChange={(e) => {
                  trackCursor(0, e.currentTarget);
                  updateTextSegment(0, e.target.value);
                  syncTextareaHeight();
                }}
                onKeyDown={(e) => handleTextKeyDown(e, 0)}
                placeholder={placeholder}
                className={`w-full resize-none overflow-hidden border border-blue-500 bg-blue-50/20 px-1.5 py-0.5 leading-snug text-slate-900 focus:outline-none ${className}`}
              />
            ) : (
              <input
                ref={(el) => {
                  segInputRefs.current[0] = el;
                }}
                type="text"
                value={segments[0]?.value ?? ''}
                onFocus={(e) => {
                  onFocus?.();
                  trackCursor(0, e.currentTarget);
                }}
                onClick={(e) => trackCursor(0, e.currentTarget)}
                onKeyUp={(e) => trackCursor(0, e.currentTarget)}
                onChange={(e) => {
                  trackCursor(0, e.currentTarget);
                  updateTextSegment(0, e.target.value);
                }}
                onKeyDown={(e) => handleTextKeyDown(e, 0)}
                placeholder={placeholder}
                className={`w-full border border-blue-500 bg-blue-50/20 px-1.5 py-0.5 leading-snug text-slate-900 focus:outline-none ${className}`}
              />
            )
          ) : (
            <div
              onClick={() => {
                const lastIdx = segments.length - 1;
                segInputRefs.current[lastIdx]?.focus();
              }}
              className={`flex min-h-[1.8em] w-full flex-wrap items-center gap-0.5 border border-blue-500 bg-blue-50/20 px-1.5 py-0.5 leading-relaxed text-slate-900 ${className}`}
            >
              {segments.map((seg, idx) => {
                if (seg.kind === 'text') {
                  const isLast = idx === segments.length - 1;
                  return (
                    <span
                      key={`t_${idx}`}
                      className={`inline-grid max-w-full min-w-0 items-center ${
                        isLast ? 'min-w-[28px] flex-1' : ''
                      }`}
                    >
                      <span
                        aria-hidden
                        className="invisible col-start-1 row-start-1 whitespace-pre px-0.5"
                      >
                        {seg.value || (isLast ? '   ' : ' ')}
                      </span>
                      <input
                        ref={(el) => {
                          segInputRefs.current[idx] = el;
                        }}
                        type="text"
                        value={seg.value}
                        onClick={(e) => {
                          e.stopPropagation();
                          trackCursor(idx, e.currentTarget);
                        }}
                        onFocus={(e) => {
                          onFocus?.();
                          trackCursor(idx, e.currentTarget);
                        }}
                        onKeyUp={(e) => trackCursor(idx, e.currentTarget)}
                        onChange={(e) => {
                          trackCursor(idx, e.currentTarget);
                          updateTextSegment(idx, e.target.value);
                        }}
                        onKeyDown={(e) => handleTextKeyDown(e, idx)}
                        placeholder={idx === 0 && !value ? placeholder : ''}
                        className="col-start-1 row-start-1 w-full min-w-[10px] bg-transparent px-0.5 text-slate-900 focus:bg-white/70 focus:outline-none"
                      />
                    </span>
                  );
                }

                const rendered = renderMathToHtml(seg.value, {
                  displayMode: false,
                  notationMode,
                  numeralSystem: mathNumeralSystem,
                });
                const mathDir = notationMode === 'arabic' ? 'rtl' : 'ltr';

                return (
                  <span
                    key={`m_${idx}`}
                    className="group/chip relative inline-flex items-center rounded border border-blue-300 bg-white px-1.5 py-0.5 shadow-2xs transition hover:border-blue-600"
                  >
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditModalBySegIdx(idx);
                      }}
                      title="انقر لتعديل المعادلة"
                      dir={mathDir}
                      className={
                        notationMode === 'arabic'
                          ? 'math-rtl cursor-pointer'
                          : 'math-ltr cursor-pointer'
                      }
                      dangerouslySetInnerHTML={{ __html: rendered.html }}
                    />
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteMathSegment(idx);
                      }}
                      title="حذف المعادلة"
                      className="mr-1 rounded-full p-0.5 text-slate-400 opacity-0 transition hover:bg-rose-50 hover:text-rose-600 group-hover/chip:opacity-100"
                    >
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </span>
                );
              })}
            </div>
          )}

          {/* Smart Auto-Convert Suggestion Pill */}
          {suggestion && (
            <div
              className={`absolute right-0 top-full z-40 flex items-center gap-2 border border-teal-300 bg-teal-50 px-2.5 py-1 text-[11px] text-teal-900 shadow-md ${
                toolbarPlacement === 'bottom' ? 'mt-9' : 'mt-1'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-teal-700" />
              <span>
                تحويل <strong dir="auto">«{suggestion.match}»</strong> إلى معادلة
                رياضية؟
              </span>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={applySuggestion}
                className="bg-teal-700 px-2 py-0.5 font-bold text-white hover:bg-teal-800"
              >
                تحويل
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() =>
                  setDismissedSuggestions((prev) => [...prev, suggestion.match])
                }
                className="text-slate-600 hover:text-slate-900"
              >
                تجاهل
              </button>
            </div>
          )}
        </div>
      ) : (
        <div
          role="button"
          tabIndex={0}
          onClick={(e) => {
            e.stopPropagation();
            onFocus?.();
            setIsEditing(true);
          }}
          onFocus={() => {
            onFocus?.();
            setIsEditing(true);
          }}
          title="انقر للكتابة أو لإدراج معادلة بصرية"
          className={`no-print cursor-text rounded-xs border border-transparent px-1 py-0.5 transition hover:border-blue-300 hover:bg-blue-50/30 ${
            !value ? 'min-h-[1.5em]' : ''
          }`}
        >
          <RichMathDisplay
            value={value}
            placeholder={placeholder}
            className={className}
            notationMode={notationMode}
            textNumeralSystem={textNumeralSystem}
            mathNumeralSystem={mathNumeralSystem}
            onClickMath={openEditModalByOrdinal}
          />
        </div>
      )}

      {/* Always render clean rich display in print */}
      <div className="hidden print:block">
        <RichMathDisplay
          value={value}
          className={className}
          notationMode={notationMode}
          textNumeralSystem={textNumeralSystem}
          mathNumeralSystem={mathNumeralSystem}
        />
      </div>

      {/* Visual Equation Editor Modal */}
      <VisualEquationModal
        {...modalProps}
        notationMode={notationMode}
        mathNumeralSystem={mathNumeralSystem}
        onConfirm={handleModalConfirm}
        onDelete={
          modalState.kind === 'edit'
            ? () => {
                const idx = modalState.mathSegIdx;
                setModalState({ kind: 'closed' });
                deleteMathSegment(idx);
              }
            : undefined
        }
        onClose={() => setModalState({ kind: 'closed' })}
      />
    </div>
  );
};
