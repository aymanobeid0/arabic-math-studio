import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Edit3, FunctionSquare, Plus, RefreshCw } from 'lucide-react';
import { VisualEquationModal } from '../components/math/VisualEquationModal';
import {
  bytesToBase64,
  decodeMathAltText,
  encodeMathAltText,
  renderArabicMathToPng,
  type MathImageMetadata,
} from '../engines/export/mathImageRenderer';
import { renderMathToHtml } from '../engines/math/mathRenderer';
import type { NumeralSystem } from '../types/exam';

interface WordInlinePicture {
  altTextDescription: string;
  altTextTitle: string;
  width: number;
  height: number;
  load: (props: string | string[]) => void;
}

interface WordRange {
  inlinePictures: {
    items: WordInlinePicture[];
    load: (props: string | string[]) => void;
  };
  paragraphs?: {
    getFirst: () => {
      inlinePictures: {
        items: WordInlinePicture[];
        load: (props: string | string[]) => void;
      };
    };
  };
  insertInlinePictureFromBase64: (
    base64EncodedImage: string,
    insertLocation: 'Replace' | 'Before' | 'After' | 'Start' | 'End',
  ) => WordInlinePicture;
}

interface WordContext {
  document: {
    getSelection: () => WordRange;
  };
  sync: () => Promise<void>;
}

declare global {
  interface Window {
    Office?: {
      EventType?: {
        DocumentSelectionChanged?: string;
      };
      context?: {
        document?: {
          addHandlerAsync?: (
            eventType: string,
            handler: () => void,
            callback?: (result: { status: string }) => void,
          ) => void;
          removeHandlerAsync?: (
            eventType: string,
            options: { handler: () => void },
          ) => void;
        };
      };
      onReady?: (
        cb: (info: { host?: string; platform?: string }) => void,
      ) => Promise<void>;
    };
    Word?: {
      run: <T>(cb: (context: WordContext) => Promise<T>) => Promise<T>;
    };
  }
}

type SelectionInspection =
  | { status: 'equation'; meta: MathImageMetadata }
  | { status: 'non-math-picture' }
  | { status: 'no-picture' };

export const WordAddinApp: React.FC = () => {
  const [officeReady, setOfficeReady] = useState(false);
  const [inWordHost, setInWordHost] = useState(false);
  const [listenerActive, setListenerActive] = useState(false);
  const [autoOpenOnSelect, setAutoOpenOnSelect] = useState(true);

  const [numeralSystem, setNumeralSystem] = useState<NumeralSystem>('eastern');
  const [fontSizePt, setFontSizePt] = useState<number>(13);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingLatex, setEditingLatex] = useState('');
  const [isEditingSelected, setIsEditingSelected] = useState(false);
  const [lastLatex, setLastLatex] = useState('\\sqrt{x + 4}');

  const autoOpenRef = useRef(autoOpenOnSelect);
  const busyRef = useRef(busy);
  const modalOpenRef = useRef(modalOpen);
  const ignoreSelectionUntilRef = useRef<number>(0);
  const debounceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    autoOpenRef.current = autoOpenOnSelect;
  }, [autoOpenOnSelect]);

  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);

  useEffect(() => {
    modalOpenRef.current = modalOpen;
  }, [modalOpen]);

  const showToast = (msg: string) => {
    setStatusMessage(msg);
  };

  const inspectSelectionInWord = useCallback(async (): Promise<SelectionInspection> => {
    if (!window.Word) {
      return { status: 'no-picture' };
    }

    return window.Word.run(async (context) => {
      const selection = context.document.getSelection();
      selection.inlinePictures.load(['altTextDescription', 'altTextTitle']);
      await context.sync();

      const items = selection.inlinePictures.items;
      if (!items || items.length === 0) {
        return { status: 'no-picture' };
      }

      for (const pic of items) {
        const meta =
          decodeMathAltText(pic.altTextDescription) ??
          decodeMathAltText(pic.altTextTitle);
        if (meta) {
          return { status: 'equation', meta };
        }
      }

      return { status: 'non-math-picture' };
    });
  }, []);

  useEffect(() => {
    let activeHandler: (() => void) | null = null;
    let disposed = false;

    const registerSelectionListener = () => {
      const office = window.Office;
      const eventType = office?.EventType?.DocumentSelectionChanged;
      const doc = office?.context?.document;
      if (!eventType || !doc?.addHandlerAsync || activeHandler) return;

      const onSelectionChanged = () => {
        if (disposed) return;
        if (Date.now() < ignoreSelectionUntilRef.current || busyRef.current) {
          return;
        }

        if (debounceTimerRef.current !== null) {
          window.clearTimeout(debounceTimerRef.current);
        }

        debounceTimerRef.current = window.setTimeout(async () => {
          debounceTimerRef.current = null;
          if (disposed || Date.now() < ignoreSelectionUntilRef.current || busyRef.current) {
            return;
          }

          try {
            const result = await inspectSelectionInWord();
            if (disposed || Date.now() < ignoreSelectionUntilRef.current) return;

            if (result.status === 'equation') {
              const { meta } = result;
              setNumeralSystem(meta.numeralSystem);
              setFontSizePt(meta.fontSizePt);
              setLastLatex(meta.latex);
              setEditingLatex(meta.latex);
              setIsEditingSelected(true);
              if (autoOpenRef.current) {
                setModalOpen(true);
                setStatusMessage(null);
              } else {
                setStatusMessage(
                  'تم تحديد معادلة عربية — اضغط «تعديل المعادلة المحددة» لتحريرها.',
                );
              }
            } else if (result.status === 'non-math-picture') {
              if (!modalOpenRef.current) {
                setStatusMessage(
                  'الصورة المحددة لا تحتوي على بيانات معادلة من استوديو الرياضيات.',
                );
              }
            }
          } catch {
            // Silent ignore on background selection checks
          }
        }, 150);
      };

      activeHandler = onSelectionChanged;
      doc.addHandlerAsync(eventType, onSelectionChanged, (res) => {
        if (!disposed && res?.status === 'succeeded') {
          setListenerActive(true);
        }
      });
    };

    const office = window.Office;
    if (office?.onReady) {
      office
        .onReady((info) => {
          if (disposed) return;
          setOfficeReady(true);
          const connected = Boolean(window.Word && info?.host);
          setInWordHost(connected);
          if (connected) {
            registerSelectionListener();
          }
        })
        .catch(() => {
          if (disposed) return;
          setOfficeReady(true);
          setInWordHost(false);
        });
    } else {
      setOfficeReady(true);
      setInWordHost(false);
    }

    return () => {
      disposed = true;
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
      const doc = window.Office?.context?.document;
      if (activeHandler && doc?.removeHandlerAsync) {
        try {
          doc.removeHandlerAsync(
            window.Office?.EventType?.DocumentSelectionChanged ??
              'documentSelectionChanged',
            { handler: activeHandler },
          );
        } catch {
          // Ignore cleanup errors on host unload
        }
      }
    };
  }, [inspectSelectionInWord]);

  const handleReadSelectedEquation = async () => {
    if (!window.Word) {
      showToast('هذه الميزة تعمل عند فتح اللوحة داخل Microsoft Word.');
      return;
    }

    setBusy(true);
    try {
      const result = await inspectSelectionInWord();

      if (result.status === 'non-math-picture') {
        showToast(
          'الصورة المحددة ليست معادلة مُصدّرة من استوديو الرياضيات (Alt Text فارغ أو مختلف).',
        );
        return;
      }

      if (result.status === 'no-picture') {
        showToast(
          'لم يتم تحديد صورة معادلة — انقر مباشرة على صورة معادلة عربية مُصدّرة من النسخة الجديدة (تأكد أن نمط الرموز: عربي عند التصدير).',
        );
        return;
      }

      const { meta } = result;
      setNumeralSystem(meta.numeralSystem);
      setFontSizePt(meta.fontSizePt);
      setLastLatex(meta.latex);
      setEditingLatex(meta.latex);
      setIsEditingSelected(true);
      setModalOpen(true);
      setStatusMessage(null);
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'تعذر قراءة المعادلة المحددة من Word.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleOpenNewEquation = () => {
    setEditingLatex('');
    setIsEditingSelected(false);
    setModalOpen(true);
    setStatusMessage(null);
  };

  const handleConfirmEquation = async (nextLatex: string) => {
    setModalOpen(false);
    setLastLatex(nextLatex);

    if (!window.Word) {
      showToast('تم تجهيز المعادلة (افتح الإضافة داخل Word لإدراجها مباشرة).');
      return;
    }

    setBusy(true);
    ignoreSelectionUntilRef.current = Date.now() + 1200;
    try {
      const rendered = await renderArabicMathToPng(nextLatex, {
        displayMode: false,
        numeralSystem,
        fontSizePt,
        scale: 4,
      });
      const base64 = bytesToBase64(rendered.bytes);
      const widthPt = Math.max(12, Math.round(rendered.widthPx * 0.78));
      const heightPt = Math.max(12, Math.round(rendered.heightPx * 0.78));
      const altDesc = encodeMathAltText({
        latex: nextLatex,
        notationMode: 'arabic',
        numeralSystem,
        displayMode: false,
        fontSizePt,
      });

      await window.Word.run(async (context) => {
        const selection = context.document.getSelection();
        const inserted = selection.insertInlinePictureFromBase64(
          base64,
          'Replace',
        );
        inserted.width = widthPt;
        inserted.height = heightPt;
        inserted.altTextTitle = 'Arabic Math Studio Equation';
        inserted.altTextDescription = altDesc;
        await context.sync();
      });

      ignoreSelectionUntilRef.current = Date.now() + 1200;
      showToast(
        isEditingSelected
          ? 'تم تحديث المعادلة داخل مستند Word بنجاح.'
          : 'تم إدراج المعادلة العربية داخل Word بنجاح.',
      );
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'فشل إدراج الصورة داخل مستند Word.',
      );
    } finally {
      setBusy(false);
    }
  };

  const previewHtml = renderMathToHtml(lastLatex, {
    displayMode: true,
    notationMode: 'arabic',
    numeralSystem,
  }).html;

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 p-3 text-slate-900">
      <header className="mb-3 flex items-center justify-between border-b border-slate-200 pb-2.5">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded bg-blue-700 text-white">
            <FunctionSquare className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-xs font-bold text-slate-900">
              محرر المعادلات العربية لـ Word
            </h1>
            <p className="text-[10px] text-slate-500">
              {!officeReady
                ? 'جاري الاتصال بـ Office...'
                : inWordHost
                  ? listenerActive
                    ? 'متصل بمستند Word • الالتقاط التلقائي مفعّل'
                    : 'متصل بمستند Word'
                  : 'وضع المعاينة المستقل'}
            </p>
          </div>
        </div>
      </header>

      <div className="space-y-3">
        <button
          type="button"
          disabled={busy}
          onClick={handleReadSelectedEquation}
          className="flex w-full items-center justify-center gap-1.5 rounded bg-blue-700 px-3 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-blue-800 disabled:opacity-50"
        >
          {busy ? (
            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Edit3 className="h-3.5 w-3.5" />
          )}
          <span>تعديل المعادلة المحددة في Word</span>
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={handleOpenNewEquation}
          className="flex w-full items-center justify-center gap-1.5 rounded border border-teal-700 bg-white px-3 py-2 text-xs font-bold text-teal-800 transition hover:bg-teal-50 disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>إدراج معادلة عربية جديدة</span>
        </button>

        {/* Auto-open toggle */}
        <label className="flex cursor-pointer items-center gap-2 rounded border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={autoOpenOnSelect}
            onChange={(e) => setAutoOpenOnSelect(e.target.checked)}
            className="h-3.5 w-3.5 accent-blue-700"
          />
          <span>فتح المحرر تلقائياً عند النقر على معادلة</span>
        </label>

        {/* Settings */}
        <div className="space-y-2 rounded border border-slate-200 bg-white p-2.5 text-xs">
          <div>
            <span className="mb-1 block text-[11px] font-semibold text-slate-600">
              أرقام المعادلة:
            </span>
            <div className="grid grid-cols-2 border border-slate-300 bg-slate-50 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setNumeralSystem('eastern')}
                className={`py-1 ${
                  numeralSystem === 'eastern'
                    ? 'bg-blue-700 text-white'
                    : 'text-slate-700'
                }`}
              >
                هندية (١٢٣)
              </button>
              <button
                type="button"
                onClick={() => setNumeralSystem('western')}
                className={`py-1 ${
                  numeralSystem === 'western'
                    ? 'bg-blue-700 text-white'
                    : 'text-slate-700'
                }`}
              >
                عربية (123)
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-600">
              حجم الخط (pt):
            </span>
            <select
              value={fontSizePt}
              onChange={(e) => setFontSizePt(Number(e.target.value))}
              className="border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-slate-900"
            >
              {[10, 11, 12, 13, 14, 16, 18, 20].map((pt) => (
                <option key={pt} value={pt}>
                  {pt}pt
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Last / Sample Equation Preview */}
        <div className="rounded border border-slate-200 bg-white p-2.5">
          <div className="mb-1 text-[10.5px] font-semibold text-slate-500">
            معاينة آخر معادلة:
          </div>
          <div
            dir="rtl"
            className="math-rtl flex min-h-[48px] items-center justify-center text-base"
            dangerouslySetInnerHTML={{ __html: previewHtml }}
          />
        </div>

        {statusMessage && (
          <div className="rounded border border-blue-200 bg-blue-50 px-2.5 py-2 text-[11px] font-semibold text-blue-900">
            {statusMessage}
          </div>
        )}

        <p className="text-[10.5px] leading-relaxed text-slate-500">
          تُحفظ صيغة كل معادلة تلقائياً داخل النص البديل للصورة (Alt Text) عند التصدير من استوديو الرياضيات العربي، مما يتيح إعادة فتحها وتعديلها هنا داخل Word في أي وقت.
        </p>
      </div>

      <VisualEquationModal
        isOpen={modalOpen}
        initialLatex={editingLatex}
        isEditingExisting={isEditingSelected}
        notationMode="arabic"
        mathNumeralSystem={numeralSystem}
        onConfirm={handleConfirmEquation}
        onClose={() => setModalOpen(false)}
      />
    </div>
  );
};
