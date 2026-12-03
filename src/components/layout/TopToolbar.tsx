import React, { useState } from 'react';
import {
  FileDown,
  FilePlus2,
  FolderOpen,
  Languages,
  Printer,
  RotateCcw,
  Save,
  Sigma,
} from 'lucide-react';
import { exportExamToDocx } from '../../engines/export/docxExporter';
import { triggerPrint } from '../../engines/export/printCss';
import { formatNumber } from '../../engines/math/rtlMapper';
import {
  openExamDocument,
  saveExamDocument,
} from '../../engines/storage/examFileActions';
import { useExamStore } from '../../store/useExamStore';
import type { ExamFontSize } from '../../types/exam';

const FONT_SIZE_ORDER: ExamFontSize[] = ['xs', 'sm', 'md', 'lg'];
const FONT_SIZE_LABELS: Record<ExamFontSize, string> = {
  xs: '١١',
  sm: '١٣',
  md: '١٥',
  lg: '١٧',
};

export const TopToolbar: React.FC = () => {
  const doc = useExamStore((s) => s.document);
  const toggleNotationMode = useExamStore((s) => s.toggleNotationMode);
  const toggleNumeralSystem = useExamStore((s) => s.toggleNumeralSystem);
  const updateSettings = useExamStore((s) => s.updateSettings);
  const loadDocument = useExamStore((s) => s.loadDocument);
  const resetSample = useExamStore((s) => s.resetSample);
  const newBlankExam = useExamStore((s) => s.newBlankExam);

  const [isExportingDocx, setIsExportingDocx] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const totalPoints = doc.questions.reduce((sum, q) => sum + (q.points || 0), 0);
  const { notationMode, numeralSystem } = doc.settings;
  const currentFontSize = doc.settings.fontSize ?? 'sm';
  const fontIdx = FONT_SIZE_ORDER.indexOf(currentFontSize);

  const showToast = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 3200);
  };

  const handleSaveAmath = async () => {
    try {
      const saved = await saveExamDocument(doc);
      if (saved) {
        showToast('تم حفظ ملف الامتحان (.amath)');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حفظ الملف');
    }
  };

  const handleOpenAmath = async () => {
    try {
      const result = await openExamDocument();
      if (!result) return;
      if ('error' in result) {
        showToast(result.error);
        return;
      }
      loadDocument(result.document);
      showToast(`تم فتح: ${result.name}`);
    } catch {
      showToast('تعذر قراءة الملف');
    }
  };

  const handleExportDocx = async () => {
    setIsExportingDocx(true);
    try {
      const saved = await exportExamToDocx(doc);
      if (saved) {
        showToast('تم تصدير ملف Word (.docx) بنجاح');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'فشل تصدير ملف Word');
    } finally {
      setIsExportingDocx(false);
    }
  };

  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-300 bg-white px-4 py-2.5 shadow-xs">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center bg-blue-700 text-white">
            <Sigma className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-slate-900 leading-tight">
              استوديو الرياضيات العربي
            </h1>
            <p className="text-xs text-slate-500">
              محرر الامتحانات والرسوم الهندسية — MVP
            </p>
          </div>
        </div>

        {/* Global Notation & Numeral Switches */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Arabic vs Latin Notation */}
          <button
            type="button"
            onClick={toggleNotationMode}
            title="التبديل الفوري بين الرموز العربية واللاتينية"
            className="flex items-center gap-2 border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:border-blue-600 hover:bg-blue-50"
          >
            <Languages className="h-4 w-4 text-blue-700" />
            <span>الرموز:</span>
            <span
              className={`px-1.5 py-0.5 ${
                notationMode === 'arabic'
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-500'
              }`}
            >
              عربي (س، جا)
            </span>
            <span
              className={`px-1.5 py-0.5 ${
                notationMode === 'latin'
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-500'
              }`}
            >
              لاتيني (x, sin)
            </span>
          </button>

          {/* Eastern vs Western Numerals */}
          <button
            type="button"
            onClick={toggleNumeralSystem}
            title="تبديل نظام الأرقام بين الهندية (٠١٢٣) والعربية (0123)"
            className="flex items-center gap-1.5 border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800 transition hover:border-teal-700 hover:bg-teal-50"
          >
            <span>الأرقام:</span>
            <span
              className={`px-1.5 py-0.5 ${
                numeralSystem === 'eastern'
                  ? 'bg-teal-700 text-white'
                  : 'text-slate-500'
              }`}
            >
              ٠١٢٣
            </span>
            <span
              className={`px-1.5 py-0.5 ${
                numeralSystem === 'western'
                  ? 'bg-teal-700 text-white'
                  : 'text-slate-500'
              }`}
            >
              0123
            </span>
          </button>

          {/* Global Paper Font Size Stepper */}
          <div className="flex items-center gap-1 border border-slate-300 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-800">
            <span className="text-slate-600">الخط:</span>
            <button
              type="button"
              title="تصغير خط الورقة"
              disabled={fontIdx <= 0}
              onClick={() => {
                if (fontIdx > 0) {
                  updateSettings({ fontSize: FONT_SIZE_ORDER[fontIdx - 1] });
                }
              }}
              className="border border-slate-300 bg-white px-1.5 py-0.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              أ−
            </button>
            <span className="min-w-[20px] text-center font-bold text-blue-900">
              {FONT_SIZE_LABELS[currentFontSize]}
            </span>
            <button
              type="button"
              title="تكبير خط الورقة"
              disabled={fontIdx >= FONT_SIZE_ORDER.length - 1}
              onClick={() => {
                if (fontIdx < FONT_SIZE_ORDER.length - 1) {
                  updateSettings({ fontSize: FONT_SIZE_ORDER[fontIdx + 1] });
                }
              }}
              className="border border-slate-300 bg-white px-1.5 py-0.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              أ+
            </button>
          </div>

          {/* Total Score Badge */}
          <div className="border border-teal-700/30 bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-900">
            مجموع الدرجات: {formatNumber(totalPoints, numeralSystem)}
          </div>
        </div>

        {/* File & Export Actions */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={newBlankExam}
            title="امتحان جديد فارغ"
            className="flex items-center gap-1.5 border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            <span>جديد</span>
          </button>

          <button
            type="button"
            onClick={resetSample}
            title="استعادة النموذج التجريبي"
            className="flex items-center gap-1.5 border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>نموذج جاهز</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAmath}
            className="flex items-center gap-1.5 border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span>فتح</span>
          </button>

          <button
            type="button"
            onClick={handleSaveAmath}
            className="flex items-center gap-1.5 border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
          >
            <Save className="h-3.5 w-3.5" />
            <span>حفظ .amath</span>
          </button>

          <button
            type="button"
            onClick={triggerPrint}
            className="flex items-center gap-1.5 bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-800"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>طباعة / PDF</span>
          </button>

          <button
            type="button"
            onClick={handleExportDocx}
            disabled={isExportingDocx}
            className="flex items-center gap-1.5 bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
          >
            <FileDown className="h-3.5 w-3.5" />
            <span>{isExportingDocx ? 'جاري التصدير...' : 'تصدير Word'}</span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="mx-auto mt-2 max-w-[1600px] border-r-4 border-teal-700 bg-teal-50 px-3 py-1 text-xs font-medium text-teal-900">
          {statusMessage}
        </div>
      )}
    </header>
  );
};
