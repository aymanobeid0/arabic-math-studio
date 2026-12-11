import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { exportExamToDocx } from '../../engines/export/docxExporter';
import { triggerPrint } from '../../engines/export/printCss';
import { createStarterScene } from '../../engines/geometry/scene';
import {
  EXAM_PRESETS,
} from '../../engines/presets/examPresets';
import {
  openExamDocument,
  saveExamDocument,
} from '../../engines/storage/examFileActions';
import { createId, useExamStore } from '../../store/useExamStore';
import type { ContentBlock, ExamFontSize } from '../../types/exam';

const FONT_SCALE: ExamFontSize[] = ['xs', 'sm', 'md', 'lg'];

type MenuKey = 'file' | 'insert' | 'format' | 'view' | 'help';
type ModalKind = 'shortcuts' | 'about' | null;

interface MenuItemDef {
  id: string;
  label?: string;
  shortcut?: string;
  checked?: boolean;
  divider?: boolean;
  action?: () => void;
}

export const MenuBar: React.FC = () => {
  const doc = useExamStore((s) => s.document);
  const selectedQuestionId = useExamStore((s) => s.selectedQuestionId);
  const activeSidebarTab = useExamStore((s) => s.activeSidebarTab);
  const viewMode = useExamStore((s) => s.viewMode);
  const toggleViewMode = useExamStore((s) => s.toggleViewMode);

  const newBlankExam = useExamStore((s) => s.newBlankExam);
  const applyExamPreset = useExamStore((s) => s.applyExamPreset);
  const resetSample = useExamStore((s) => s.resetSample);
  const loadDocument = useExamStore((s) => s.loadDocument);
  const insertPageBlock = useExamStore((s) => s.insertPageBlock);
  const addBlock = useExamStore((s) => s.addBlock);
  const toggleNotationMode = useExamStore((s) => s.toggleNotationMode);
  const toggleMcqAlphabet = useExamStore((s) => s.toggleMcqAlphabet);
  const toggleNumeralSystem = useExamStore((s) => s.toggleNumeralSystem);
  const toggleMathNumeralSystem = useExamStore((s) => s.toggleMathNumeralSystem);
  const updateSettings = useExamStore((s) => s.updateSettings);
  const setActiveSidebarTab = useExamStore((s) => s.setActiveSidebarTab);
  const openGeometryEditor = useExamStore((s) => s.openGeometryEditor);
  const openEquationEditor = useExamStore((s) => s.openEquationEditor);

  const [openMenu, setOpenMenu] = useState<MenuKey | null>(null);
  const [activeModal, setActiveModal] = useState<ModalKind>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const menuBarRef = useRef<HTMLDivElement>(null);

  const showToast = useCallback((msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 3000);
  }, []);

  const handleSave = useCallback(async () => {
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
  }, [doc, showToast]);

  const handleOpen = useCallback(async () => {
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
  }, [loadDocument, showToast]);

  const handleExportWord = useCallback(async () => {
    try {
      const saved = await exportExamToDocx(doc, {
        answerKey: viewMode === 'answer-key',
      });
      if (saved) {
        showToast(
          viewMode === 'answer-key'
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
    }
  }, [doc, showToast, viewMode]);

  const handleInsertBlock = (type: ContentBlock['type']) => {
    let targetId: string | undefined =
      selectedQuestionId ?? doc.questions[0]?.id;
    if (!targetId) {
      insertPageBlock('essay');
      const createdId = useExamStore.getState().selectedQuestionId;
      if (!createdId) return;
      targetId = createdId;
    }

    if (type === 'text') {
      addBlock(targetId, {
        id: createId('blk'),
        type: 'text',
        text: 'نص توضيحي إضافي للسؤال...',
      });
    } else if (type === 'math') {
      openEquationEditor({ kind: 'new-math-block', questionId: targetId });
    } else if (type === 'graph') {
      addBlock(targetId, {
        id: createId('blk'),
        type: 'graph',
        expression: 'س^2 - 4س + 3',
        xMin: -2,
        xMax: 6,
        yMin: -3,
        yMax: 6,
        showGrid: true,
        showIntercepts: true,
        caption: 'تمثيل بياني للدالة',
      });
    } else {
      const blkId = createId('blk');
      addBlock(targetId, {
        id: blkId,
        type: 'geometry',
        scene: createStarterScene('right-triangle', doc.settings.notationMode),
      });
      openGeometryEditor({ questionId: targetId, blockId: blkId });
    }
  };

  // Close menus on outside click
  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (
        menuBarRef.current &&
        !menuBarRef.current.contains(e.target as Node)
      ) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, []);

  // Global keyboard shortcuts + Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setActiveModal(null);
        return;
      }

      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();

      if (key === 'n') {
        e.preventDefault();
        setOpenMenu(null);
        newBlankExam();
        showToast('تم إنشاء امتحان جديد');
      } else if (key === 'o') {
        e.preventDefault();
        setOpenMenu(null);
        void handleOpen();
      } else if (key === 's') {
        e.preventDefault();
        setOpenMenu(null);
        void handleSave();
      } else if (key === 'p') {
        e.preventDefault();
        setOpenMenu(null);
        triggerPrint();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleOpen, handleSave, newBlankExam, showToast]);

  const menus: Array<{ key: MenuKey; label: string; items: MenuItemDef[] }> = [
    {
      key: 'file',
      label: 'ملف',
      items: [
        {
          id: 'new',
          label: 'امتحان جديد',
          shortcut: 'Ctrl+N',
          action: () => {
            newBlankExam();
            showToast('تم إنشاء امتحان جديد');
          },
        },
        {
          id: 'open',
          label: 'فتح امتحان (.amath)...',
          shortcut: 'Ctrl+O',
          action: () => void handleOpen(),
        },
        {
          id: 'save',
          label: 'حفظ الامتحان (.amath)',
          shortcut: 'Ctrl+S',
          action: () => void handleSave(),
        },
        { id: 'div-f1', divider: true },
        {
          id: 'print',
          label: 'طباعة / حفظ PDF',
          shortcut: 'Ctrl+P',
          action: () => triggerPrint(),
        },
        {
          id: 'docx',
          label: 'تصدير إلى Word (.docx)',
          action: () => void handleExportWord(),
        },
        { id: 'div-f2', divider: true },
        {
          id: 'sample',
          label: 'استعادة النموذج التجريبي',
          action: () => {
            resetSample();
            showToast('تمت استعادة النموذج التجريبي');
          },
        },
        { id: 'div-f3', divider: true },
        ...EXAM_PRESETS.map((preset) => ({
          id: `preset-${preset.id}`,
          label: `قالب: ${preset.label}`,
          action: () => {
            applyExamPreset(preset.id);
            showToast(`تم تحميل: ${preset.label}`);
          },
        })),
      ],
    },
    {
      key: 'insert',
      label: 'إدراج',
      items: [
        {
          id: 'q-essay',
          label: 'سؤال مقالي جديد',
          action: () => insertPageBlock('essay'),
        },
        {
          id: 'q-mcq',
          label: 'سؤال اختيار من متعدد',
          action: () => insertPageBlock('mcq'),
        },
        {
          id: 'q-mcq-group',
          label: 'جدول اختيار متعدد (مجموعة فقرات)',
          action: () => insertPageBlock('mcq-group'),
        },
        {
          id: 'q-tf',
          label: 'سؤال صح أم خطأ',
          action: () => insertPageBlock('true-false'),
        },
        {
          id: 'q-matching',
          label: 'سؤال مزاوجة / توصيل',
          action: () => insertPageBlock('matching'),
        },
        {
          id: 'q-fill-blank',
          label: 'سؤال أكمل الفراغ',
          action: () => insertPageBlock('fill-blank'),
        },
        {
          id: 'q-two-col',
          label: 'سؤال + رسم (عمودين)',
          action: () => insertPageBlock('two-column-geometry'),
        },
        { id: 'div-i0', divider: true },
        {
          id: 'blk-header',
          label: 'ترويسة امتحان',
          action: () => insertPageBlock('exam-header'),
        },
        {
          id: 'blk-grading',
          label: 'جدول رصد الدرجات والتوقيعات',
          action: () => insertPageBlock('grading-table'),
        },
        {
          id: 'blk-custom-table',
          label: 'جدول مخصص (أسطر × أعمدة)',
          action: () => insertPageBlock('custom-table'),
        },
        {
          id: 'blk-sec',
          label: 'عنوان قسم',
          action: () => insertPageBlock('section-header'),
        },
        {
          id: 'blk-inst',
          label: 'مربع تعليمات',
          action: () => insertPageBlock('instructions'),
        },
        {
          id: 'blk-pb',
          label: 'فاصل صفحة A4',
          action: () => insertPageBlock('page-break'),
        },
        { id: 'div-i1', divider: true },
        {
          id: 'blk-text',
          label: 'فقرة نصية',
          action: () => handleInsertBlock('text'),
        },
        {
          id: 'blk-math',
          label: 'معادلة رياضية',
          action: () => handleInsertBlock('math'),
        },
        {
          id: 'blk-graph',
          label: 'راسم دالة',
          action: () => handleInsertBlock('graph'),
        },
        {
          id: 'blk-geom',
          label: 'شكل هندسي',
          action: () => handleInsertBlock('geometry'),
        },
      ],
    },
    {
      key: 'format',
      label: 'تنسيق',
      items: [
        {
          id: 'notation',
          label:
            doc.settings.notationMode === 'arabic'
              ? 'التبديل إلى الرموز اللاتينية (x, sin)'
              : 'التبديل إلى الرموز العربية (س، جا)',
          action: () => toggleNotationMode(),
        },
        {
          id: 'mcq-alpha',
          label:
            (doc.settings.mcqAlphabet ?? doc.settings.notationMode) === 'arabic'
              ? 'حروف الخيارات: التبديل إلى (A, B, C)'
              : 'حروف الخيارات: التبديل إلى (أ، ب، ج)',
          action: () => toggleMcqAlphabet(),
        },
        {
          id: 'numerals',
          label:
            doc.settings.numeralSystem === 'eastern'
              ? 'أرقام النص: التبديل إلى (0123)'
              : 'أرقام النص: التبديل إلى (٠١٢٣)',
          action: () => toggleNumeralSystem(),
        },
        {
          id: 'math-numerals',
          label:
            (doc.settings.mathNumeralSystem ?? doc.settings.numeralSystem) ===
            'eastern'
              ? 'أرقام المعادلات: التبديل إلى (0123)'
              : 'أرقام المعادلات: التبديل إلى (٠١٢٣)',
          action: () => toggleMathNumeralSystem(),
        },
        { id: 'div-fmt1', divider: true },
        {
          id: 'font-inc',
          label: 'تكبير خط الورقة',
          action: () => {
            const cur = doc.settings.fontSize ?? 'sm';
            const idx = FONT_SCALE.indexOf(cur);
            if (idx < FONT_SCALE.length - 1) {
              updateSettings({ fontSize: FONT_SCALE[idx + 1] });
            }
          },
        },
        {
          id: 'font-dec',
          label: 'تصغير خط الورقة',
          action: () => {
            const cur = doc.settings.fontSize ?? 'sm';
            const idx = FONT_SCALE.indexOf(cur);
            if (idx > 0) {
              updateSettings({ fontSize: FONT_SCALE[idx - 1] });
            }
          },
        },
        {
          id: 'density-compact',
          label: 'تباعد مدمج (٥+ أسئلة بالصفحة)',
          checked: (doc.settings.density ?? 'compact') === 'compact',
          action: () =>
            updateSettings({
              density:
                (doc.settings.density ?? 'compact') === 'compact'
                  ? 'normal'
                  : 'compact',
            }),
        },
        { id: 'div-fmt2', divider: true },
        {
          id: 'show-points',
          label: 'إظهار الدرجات بجانب الأسئلة',
          checked: doc.settings.showPoints,
          action: () =>
            updateSettings({ showPoints: !doc.settings.showPoints }),
        },
        {
          id: 'show-lines',
          label: 'إظهار سطور الإجابة المنقّطة',
          checked: doc.settings.showAnswerLines,
          action: () =>
            updateSettings({ showAnswerLines: !doc.settings.showAnswerLines }),
        },
      ],
    },
    {
      key: 'view',
      label: 'عرض',
      items: [
        {
          id: 'tab-add',
          label: 'لوحة الإضافة السريعة',
          checked: activeSidebarTab === 'add',
          action: () => setActiveSidebarTab('add'),
        },
        {
          id: 'tab-edit',
          label: 'محرر العنصر المحدد',
          checked: activeSidebarTab === 'edit',
          action: () => setActiveSidebarTab('edit'),
        },
        {
          id: 'tab-bank',
          label: 'بنك أسئلتي',
          checked: activeSidebarTab === 'bank',
          action: () => setActiveSidebarTab('bank'),
        },
        { id: 'div-v1', divider: true },
        {
          id: 'answer-key-mode',
          label: 'وضع نموذج الإجابة',
          checked: viewMode === 'answer-key',
          action: () => toggleViewMode(),
        },
      ],
    },
    {
      key: 'help',
      label: 'مساعدة',
      items: [
        {
          id: 'shortcuts',
          label: 'اختصارات لوحة المفاتيح',
          action: () => setActiveModal('shortcuts'),
        },
        {
          id: 'about',
          label: 'حول استوديو الرياضيات العربي',
          action: () => setActiveModal('about'),
        },
      ],
    },
  ];

  return (
    <>
      <nav
        ref={menuBarRef}
        aria-label="شريط القوائم الرئيسي"
        className="no-print relative z-40 flex h-8 select-none items-center justify-between border-b border-slate-300 bg-slate-100 px-3 text-xs text-slate-800"
      >
        <div className="flex h-full items-center gap-0.5">
          {menus.map((menu) => {
            const isOpen = openMenu === menu.key;
            return (
              <div key={menu.key} className="relative h-full">
                <button
                  type="button"
                  onClick={() =>
                    setOpenMenu(isOpen ? null : menu.key)
                  }
                  onMouseEnter={() => {
                    if (openMenu !== null && openMenu !== menu.key) {
                      setOpenMenu(menu.key);
                    }
                  }}
                  className={`flex h-full items-center px-3 font-semibold transition ${
                    isOpen
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-800 hover:bg-slate-200/80'
                  }`}
                >
                  {menu.label}
                </button>

                {isOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 top-full z-50 min-w-[235px] border border-slate-300 bg-white py-1 shadow-lg"
                  >
                    {menu.items.map((item) => {
                      if (item.divider) {
                        return (
                          <div
                            key={item.id}
                            className="my-1 border-t border-slate-200"
                          />
                        );
                      }
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setOpenMenu(null);
                            item.action?.();
                          }}
                          className="flex w-full items-center justify-between gap-4 px-3 py-1.5 text-right text-xs text-slate-800 hover:bg-blue-50 hover:text-blue-900"
                        >
                          <span className="flex items-center gap-2">
                            <span className="inline-flex h-3.5 w-3.5 items-center justify-center text-blue-700">
                              {item.checked ? (
                                <Check className="h-3.5 w-3.5" />
                              ) : null}
                            </span>
                            <span>{item.label}</span>
                          </span>
                          {item.shortcut && (
                            <span
                              dir="ltr"
                              className="font-mono text-[10.5px] text-slate-400"
                            >
                              {item.shortcut}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Status feedback on the left side of the RTL menu bar */}
        <div className="flex items-center gap-2 text-[11px] text-teal-800">
          {statusMessage ? (
            <span className="bg-teal-100 px-2 py-0.5 font-semibold">
              {statusMessage}
            </span>
          ) : (
            <span className="hidden sm:inline text-slate-500">
              وضع العمل المحلي الكامل (بدون إنترنت)
            </span>
          )}
        </div>
      </nav>

      {/* Help Modals */}
      {activeModal && (
        <div
          onClick={() => setActiveModal(null)}
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md border border-slate-300 bg-white p-5 shadow-xl"
          >
            <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-2">
              <h2 className="text-sm font-bold text-slate-900">
                {activeModal === 'shortcuts'
                  ? 'اختصارات لوحة المفاتيح'
                  : 'حول استوديو الرياضيات العربي'}
              </h2>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {activeModal === 'shortcuts' ? (
              <div className="space-y-2 text-xs text-slate-700">
                <div className="flex items-center justify-between border-b border-slate-100 py-1.5">
                  <span>إنشاء امتحان جديد</span>
                  <kbd dir="ltr" className="border border-slate-300 bg-slate-50 px-2 py-0.5 font-mono">
                    Ctrl + N
                  </kbd>
                </div>
                <div className="flex items-center justify-between border-b border-slate-100 py-1.5">
                  <span>فتح ملف امتحان (.amath)</span>
                  <kbd dir="ltr" className="border border-slate-300 bg-slate-50 px-2 py-0.5 font-mono">
                    Ctrl + O
                  </kbd>
                </div>
                <div className="flex items-center justify-between border-b border-slate-100 py-1.5">
                  <span>حفظ ملف الامتحان (.amath)</span>
                  <kbd dir="ltr" className="border border-slate-300 bg-slate-50 px-2 py-0.5 font-mono">
                    Ctrl + S
                  </kbd>
                </div>
                <div className="flex items-center justify-between border-b border-slate-100 py-1.5">
                  <span>طباعة أو حفظ بصيغة PDF</span>
                  <kbd dir="ltr" className="border border-slate-300 bg-slate-50 px-2 py-0.5 font-mono">
                    Ctrl + P
                  </kbd>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span>إغلاق القائمة أو النافذة المنبثقة</span>
                  <kbd dir="ltr" className="border border-slate-300 bg-slate-50 px-2 py-0.5 font-mono">
                    Esc
                  </kbd>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 text-xs leading-relaxed text-slate-700">
                <p className="font-bold text-blue-900">
                  استوديو الرياضيات العربي — الإصدار 0.1.0
                </p>
                <p>
                  محرر امتحانات رياضيات عربي يعمل محلياً بالكامل بدون إنترنت عبر
                  Tauri 2.0، ويعتمد معمارية مصدر الحقيقة الواحد (JSON) لتوليد
                  المعاينة الحية والطباعة القياسية A4 وتصدير ملفات Word القابلة للتعديل.
                </p>
                <ul className="list-disc pr-4 space-y-1 text-slate-600">
                  <li>عرض المعادلات العربية باتجاه RTL أصيل عبر MathML Core</li>
                  <li>راسم دوال ثنائي الأبعاد + ٦ قوالب هندسية متجهية SVG</li>
                  <li>تحكم كامل بخيارات الاختيار من متعدد والترقيم والتوزيع</li>
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
