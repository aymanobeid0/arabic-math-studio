import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  FileDown,
  FilePlus2,
  FolderOpen,
  FunctionSquare,
  LayoutTemplate,
  Maximize2,
  Printer,
  Save,
  Sigma,
  SlidersHorizontal,
} from 'lucide-react';
import { exportExamToDocx } from '../../engines/export/docxExporter';
import { triggerPrint } from '../../engines/export/printCss';
import { formatNumber } from '../../engines/math/rtlMapper';
import {
  EXAM_PRESETS,
  type ExamPresetId,
} from '../../engines/presets/examPresets';
import {
  openExamDocument,
  saveExamDocument,
} from '../../engines/storage/examFileActions';
import { isGradedQuestion, useExamStore } from '../../store/useExamStore';
import {
  PAGE_MARGIN_PRESETS,
  resolveFontSizePt,
  resolvePageMarginsMm,
} from '../../types/exam';

const FONT_PT_CHOICES = [9, 10, 11, 12, 13, 14, 16, 18, 20, 24] as const;

export const TopToolbar: React.FC = () => {
  const doc = useExamStore((s) => s.document);
  const toggleNotationMode = useExamStore((s) => s.toggleNotationMode);
  const toggleMcqAlphabet = useExamStore((s) => s.toggleMcqAlphabet);
  const toggleNumeralSystem = useExamStore((s) => s.toggleNumeralSystem);
  const toggleMathNumeralSystem = useExamStore((s) => s.toggleMathNumeralSystem);
  const viewMode = useExamStore((s) => s.viewMode);
  const setViewMode = useExamStore((s) => s.setViewMode);
  const updateSettings = useExamStore((s) => s.updateSettings);
  const loadDocument = useExamStore((s) => s.loadDocument);
  const applyExamPreset = useExamStore((s) => s.applyExamPreset);
  const newBlankExam = useExamStore((s) => s.newBlankExam);
  const selectedQuestionId = useExamStore((s) => s.selectedQuestionId);
  const insertPageBlock = useExamStore((s) => s.insertPageBlock);
  const openEquationEditor = useExamStore((s) => s.openEquationEditor);

  const [isExportingDocx, setIsExportingDocx] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [curriculumOpen, setCurriculumOpen] = useState(false);
  const [marginsOpen, setMarginsOpen] = useState(false);
  const presetRef = useRef<HTMLDivElement>(null);
  const curriculumRef = useRef<HTMLDivElement>(null);
  const marginsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (presetRef.current && !presetRef.current.contains(e.target as Node)) {
        setPresetsOpen(false);
      }
      if (
        curriculumRef.current &&
        !curriculumRef.current.contains(e.target as Node)
      ) {
        setCurriculumOpen(false);
      }
      if (
        marginsRef.current &&
        !marginsRef.current.contains(e.target as Node)
      ) {
        setMarginsOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const totalPoints = doc.questions.reduce((sum, q) => sum + (q.points || 0), 0);
  const { notationMode, numeralSystem } = doc.settings;
  const mcqAlphabet = doc.settings.mcqAlphabet ?? notationMode;
  const mathNumeralSystem = doc.settings.mathNumeralSystem ?? numeralSystem;
  const currentFontPt = resolveFontSizePt(doc.settings);
  const fontFamily = doc.settings.fontFamily ?? 'sans';
  const { xMm: marginXMm, yMm: marginYMm } = resolvePageMarginsMm(doc.settings);

  const showToast = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 3000);
  };

  const handleSelectPreset = (id: ExamPresetId, label: string) => {
    applyExamPreset(id);
    setPresetsOpen(false);
    showToast(`تم تحميل: ${label}`);
  };

  const handleOpenGlobalEquation = () => {
    const selectedQ = doc.questions.find((q) => q.id === selectedQuestionId);
    let targetQ =
      selectedQ && isGradedQuestion(selectedQ.type)
        ? selectedQ
        : doc.questions.find((q) => isGradedQuestion(q.type));
    if (!targetQ) {
      insertPageBlock('essay');
      const createdId = useExamStore.getState().selectedQuestionId;
      if (!createdId) return;
      openEquationEditor({ kind: 'new-math-block', questionId: createdId });
      return;
    }
    openEquationEditor({ kind: 'new-math-block', questionId: targetQ.id });
  };

  const handleSaveAmath = async () => {
    try {
      const saved = await saveExamDocument(doc);
      if (saved) showToast('تم حفظ ملف الامتحان (.amath)');
    } catch (err) {
      console.error('Save .amath error:', err);
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === 'string' && err.trim()
            ? err
            : 'تعذر حفظ الملف';
      showToast(msg);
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
      const isKey = viewMode === 'answer-key';
      const saved = await exportExamToDocx(doc, { answerKey: isKey });
      if (saved) {
        showToast(
          isKey
            ? 'تم تصدير نموذج الإجابة (.docx)'
            : 'تم تصدير ملف Word (.docx)',
        );
      }
    } catch (err) {
      console.error('Export Word (.docx) error:', err);
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === 'string' && err.trim()
            ? err
            : 'فشل تصدير ملف Word';
      showToast(msg);
    } finally {
      setIsExportingDocx(false);
    }
  };

  const curriculumSummary = `${notationMode === 'arabic' ? 'عربي' : 'لاتيني'} · ${
    mcqAlphabet === 'arabic' ? 'أ ب ج' : 'A B C'
  }`;

  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-300 bg-white px-3 py-1.5 shadow-xs">
      <div className="mx-auto flex max-w-[1640px] flex-wrap items-center justify-between gap-2">
        {/* Right group: Brand + File & Presets */}
        <div className="flex shrink-0 items-center gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center bg-blue-700 text-white">
              <Sigma className="h-4 w-4" />
            </div>
            <span className="hidden text-xs font-bold text-slate-900 xl:inline">
              استوديو الرياضيات
            </span>
          </div>

          <span className="h-5 w-px bg-slate-200" />

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={newBlankExam}
              title="امتحان جديد فارغ (Ctrl+N)"
              className="border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-100"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleOpenAmath}
              title="فتح ملف (.amath)"
              className="border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-100"
            >
              <FolderOpen className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleSaveAmath}
              title="حفظ الملف (.amath)"
              className="border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-100"
            >
              <Save className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Ready Presets Dropdown */}
          <div ref={presetRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setPresetsOpen((prev) => !prev);
                setCurriculumOpen(false);
                setMarginsOpen(false);
              }}
              className="flex items-center gap-1 border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-800 hover:border-blue-600 hover:bg-blue-50"
            >
              <LayoutTemplate className="h-3.5 w-3.5 text-blue-700" />
              <span>قوالب جاهزة</span>
              <ChevronDown className="h-3 w-3 text-slate-500" />
            </button>

            {presetsOpen && (
              <div className="absolute right-0 top-full z-50 mt-1 w-72 border border-slate-300 bg-white py-1 shadow-xl">
                {EXAM_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset.id, preset.label)}
                    className="block w-full border-b border-slate-100 px-3 py-2 text-right transition last:border-b-0 hover:bg-blue-50"
                  >
                    <div className="text-xs font-bold text-slate-900">
                      {preset.label}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      {preset.description}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Center group: Curriculum Settings Popover + Word-style Font Controls */}
        <div className="flex shrink-0 items-center gap-2">
          {/* Unified Curriculum & Notation Popover */}
          <div ref={curriculumRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setCurriculumOpen((prev) => !prev);
                setPresetsOpen(false);
                setMarginsOpen(false);
              }}
              title="إعدادات لغة الرموز والأرقام والخيارات"
              className="flex items-center gap-1.5 border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-800 hover:border-blue-600 hover:bg-blue-50"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-teal-700" />
              <span>المنهج:</span>
              <span className="font-bold text-blue-800">{curriculumSummary}</span>
              <ChevronDown className="h-3 w-3 text-slate-500" />
            </button>

            {curriculumOpen && (
              <div className="absolute right-0 top-full z-50 mt-1 w-72 space-y-2.5 border border-slate-300 bg-white p-3 shadow-xl">
                <div className="border-b border-slate-100 pb-1.5 text-xs font-bold text-slate-800">
                  إعدادات الرموز والترقيم
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">رموز المعادلات:</span>
                  <button
                    type="button"
                    onClick={toggleNotationMode}
                    className="flex border border-slate-300 bg-slate-50 text-[11px] font-bold"
                  >
                    <span
                      className={`px-2 py-0.5 ${
                        notationMode === 'arabic'
                          ? 'bg-blue-700 text-white'
                          : 'text-slate-600'
                      }`}
                    >
                      عربي (س)
                    </span>
                    <span
                      className={`px-2 py-0.5 ${
                        notationMode === 'latin'
                          ? 'bg-blue-700 text-white'
                          : 'text-slate-600'
                      }`}
                    >
                      لاتيني (x)
                    </span>
                  </button>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">حروف الخيارات:</span>
                  <button
                    type="button"
                    onClick={toggleMcqAlphabet}
                    className="flex border border-slate-300 bg-slate-50 text-[11px] font-bold"
                  >
                    <span
                      className={`px-2 py-0.5 ${
                        mcqAlphabet === 'arabic'
                          ? 'bg-blue-700 text-white'
                          : 'text-slate-600'
                      }`}
                    >
                      أ، ب، ج
                    </span>
                    <span
                      className={`px-2 py-0.5 ${
                        mcqAlphabet === 'latin'
                          ? 'bg-blue-700 text-white'
                          : 'text-slate-600'
                      }`}
                    >
                      A, B, C
                    </span>
                  </button>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">أرقام النص:</span>
                  <button
                    type="button"
                    onClick={toggleNumeralSystem}
                    className="flex border border-slate-300 bg-slate-50 text-[11px] font-bold"
                  >
                    <span
                      className={`px-2 py-0.5 ${
                        numeralSystem === 'eastern'
                          ? 'bg-teal-700 text-white'
                          : 'text-slate-600'
                      }`}
                    >
                      ٠١٢٣
                    </span>
                    <span
                      className={`px-2 py-0.5 ${
                        numeralSystem === 'western'
                          ? 'bg-teal-700 text-white'
                          : 'text-slate-600'
                      }`}
                    >
                      0123
                    </span>
                  </button>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">أرقام المعادلات:</span>
                  <button
                    type="button"
                    onClick={toggleMathNumeralSystem}
                    className="flex border border-slate-300 bg-slate-50 text-[11px] font-bold"
                  >
                    <span
                      className={`px-2 py-0.5 ${
                        mathNumeralSystem === 'eastern'
                          ? 'bg-teal-700 text-white'
                          : 'text-slate-600'
                      }`}
                    >
                      ٠١٢٣
                    </span>
                    <span
                      className={`px-2 py-0.5 ${
                        mathNumeralSystem === 'western'
                          ? 'bg-teal-700 text-white'
                          : 'text-slate-600'
                      }`}
                    >
                      0123
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Word-Level Font Size & Family Controls */}
          <div
            title="تغيير حجم ونوع خط الصفحة بالكامل"
            className="flex items-center gap-1 border border-slate-300 bg-slate-50 px-1.5 py-0.5 text-xs"
          >
            <span className="hidden px-1 text-[10.5px] font-bold text-slate-600 xl:inline">
              خط الصفحة:
            </span>
            <button
              type="button"
              title="تصغير خط الصفحة (نقطة)"
              disabled={currentFontPt <= 9}
              onClick={() =>
                updateSettings({ fontSizePt: Math.max(9, currentFontPt - 1) })
              }
              className="px-1.5 py-0.5 font-bold text-slate-700 hover:bg-slate-200 disabled:opacity-35"
            >
              أ−
            </button>
            <select
              aria-label="حجم الخط بالنقطة"
              value={currentFontPt}
              onChange={(e) =>
                updateSettings({ fontSizePt: Number(e.target.value) })
              }
              className="border border-slate-300 bg-white px-1 py-0.5 font-mono text-[11px] font-bold text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {!FONT_PT_CHOICES.includes(
                currentFontPt as (typeof FONT_PT_CHOICES)[number],
              ) && <option value={currentFontPt}>{currentFontPt}pt</option>}
              {FONT_PT_CHOICES.map((pt) => (
                <option key={pt} value={pt}>
                  {pt}pt
                </option>
              ))}
            </select>
            <button
              type="button"
              title="تكبير الخط (نقطة)"
              disabled={currentFontPt >= 24}
              onClick={() =>
                updateSettings({ fontSizePt: Math.min(24, currentFontPt + 1) })
              }
              className="px-1.5 py-0.5 font-bold text-slate-700 hover:bg-slate-200 disabled:opacity-35"
            >
              أ+
            </button>

            <span className="mx-0.5 h-4 w-px bg-slate-300" />

            <select
              aria-label="نوع خط الورقة"
              value={fontFamily}
              onChange={(e) =>
                updateSettings({
                  fontFamily: e.target.value as 'sans' | 'serif',
                })
              }
              className="bg-transparent px-1 py-0.5 text-[11px] font-semibold text-slate-800 focus:outline-none"
            >
              <option value="sans">خط حديث</option>
              <option value="serif">خط نسخي (Amiri)</option>
            </select>
          </div>

          {/* Page Margins Popover */}
          <div ref={marginsRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setMarginsOpen((prev) => !prev);
                setPresetsOpen(false);
                setCurriculumOpen(false);
              }}
              title="تعديل هوامش ورقة A4 (أفقياً وعمودياً)"
              className="flex items-center gap-1 border border-slate-300 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-800 hover:border-blue-600 hover:bg-blue-50"
            >
              <Maximize2 className="h-3.5 w-3.5 text-blue-700" />
              <span>الهوامش:</span>
              <span className="font-bold text-blue-800">
                {formatNumber(marginXMm, numeralSystem)}×
                {formatNumber(marginYMm, numeralSystem)} مم
              </span>
              <ChevronDown className="h-3 w-3 text-slate-500" />
            </button>

            {marginsOpen && (
              <div className="absolute left-0 top-full z-50 mt-1 w-72 space-y-2.5 border border-slate-300 bg-white p-3 shadow-xl">
                <div className="border-b border-slate-100 pb-1.5 text-xs font-bold text-slate-800">
                  هوامش صفحة A4 (بالمليمتر)
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {PAGE_MARGIN_PRESETS.map((preset) => {
                    const active =
                      marginXMm === preset.xMm && marginYMm === preset.yMm;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          updateSettings({
                            pageMarginXMm: preset.xMm,
                            pageMarginYMm: preset.yMm,
                          })
                        }
                        className={`border px-2 py-1.5 text-right text-[11px] transition ${
                          active
                            ? 'border-blue-700 bg-blue-50 font-bold text-blue-900'
                            : 'border-slate-200 bg-slate-50/70 font-medium text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <div>{preset.label}</div>
                        <div className="text-[10px] text-slate-500">
                          {formatNumber(preset.xMm, numeralSystem)} مم
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2 border-t border-slate-100 pt-2 text-[11px]">
                  <div>
                    <div className="mb-0.5 flex items-center justify-between">
                      <span className="font-semibold text-slate-700">
                        الهامش الأفقي (يمين / يسار)
                      </span>
                      <span className="font-bold text-blue-800">
                        {formatNumber(marginXMm, numeralSystem)} مم
                      </span>
                    </div>
                    <input
                      type="range"
                      min={3}
                      max={25}
                      step={1}
                      value={marginXMm}
                      onChange={(e) =>
                        updateSettings({ pageMarginXMm: Number(e.target.value) })
                      }
                      className="w-full accent-blue-700"
                    />
                  </div>

                  <div>
                    <div className="mb-0.5 flex items-center justify-between">
                      <span className="font-semibold text-slate-700">
                        الهامش العمودي (أعلى / أسفل)
                      </span>
                      <span className="font-bold text-blue-800">
                        {formatNumber(marginYMm, numeralSystem)} مم
                      </span>
                    </div>
                    <input
                      type="range"
                      min={3}
                      max={25}
                      step={1}
                      value={marginYMm}
                      onChange={(e) =>
                        updateSettings({ pageMarginYMm: Number(e.target.value) })
                      }
                      className="w-full accent-blue-700"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
          {/* Global Equation Editor Button */}
          <button
            type="button"
            onClick={handleOpenGlobalEquation}
            title="فتح محرر المعادلات البصري لإدراج معادلة في السؤال المحدد"
            className="flex items-center gap-1 bg-blue-700 px-2.5 py-1 text-xs font-bold text-white shadow-2xs hover:bg-blue-800"
          >
            <FunctionSquare className="h-3.5 w-3.5" />
            <span>+ معادلة</span>
          </button>
        </div>

        {/* Left group: View Mode + Score + Print / Word */}
        <div className="flex shrink-0 items-center gap-2">
          <div
            role="group"
            aria-label="وضع العرض والطباعة"
            className={`flex items-center border p-0.5 text-[11px] font-bold ${
              viewMode === 'answer-key'
                ? 'border-rose-500 bg-rose-50'
                : 'border-slate-300 bg-slate-50'
            }`}
          >
            <button
              type="button"
              onClick={() => setViewMode('student')}
              className={`px-2 py-0.5 transition ${
                viewMode === 'student'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              نسخة الطالب
            </button>
            <button
              type="button"
              onClick={() => setViewMode('answer-key')}
              className={`px-2 py-0.5 transition ${
                viewMode === 'answer-key'
                  ? 'bg-rose-700 text-white'
                  : 'text-slate-600 hover:text-rose-700'
              }`}
            >
              نموذج الإجابة
            </button>
          </div>

          <span className="border border-teal-700/30 bg-teal-50 px-2 py-1 text-[11px] font-bold text-teal-900">
            {formatNumber(totalPoints, numeralSystem)} درجة
          </span>

          <button
            type="button"
            onClick={triggerPrint}
            className="flex items-center gap-1 bg-blue-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-800"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>طباعة</span>
          </button>

          <button
            type="button"
            onClick={handleExportDocx}
            disabled={isExportingDocx}
            className="flex items-center gap-1 bg-teal-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
          >
            <FileDown className="h-3.5 w-3.5" />
            <span>{isExportingDocx ? 'تصدير...' : 'Word'}</span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="mx-auto mt-1.5 max-w-[1640px] border-r-4 border-teal-700 bg-teal-50 px-3 py-1 text-xs font-medium text-teal-900">
          {statusMessage}
        </div>
      )}
    </header>
  );
};
