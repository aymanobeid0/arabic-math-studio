import React, { useState } from 'react';
import { Plus, PlusCircle } from 'lucide-react';
import { isGradedQuestion, useExamStore } from '../../store/useExamStore';
import {
  resolveFontSizePt,
  resolvePageMarginsMm,
  type ExamDensity,
  type PageBlockPreset,
} from '../../types/exam';
import { ExamHeader } from './ExamHeader';
import { PAGE_BLOCK_PRESETS } from './pagePresets';
import { QuestionCard } from './QuestionCard';

const PAPER_DENSITY_CLASS: Record<ExamDensity, string> = {
  compact: 'density-compact',
  normal: 'density-normal',
  relaxed: 'density-relaxed',
};

interface InsertDividerProps {
  atIndex: number;
  isOpen: boolean;
  isDragging: boolean;
  onToggle: () => void;
  onInsert: (preset: PageBlockPreset, atIndex: number) => void;
  onDragOver: (e: React.DragEvent<HTMLDivElement>) => void;
  onDrop: (e: React.DragEvent<HTMLDivElement>) => void;
  isDropTarget: boolean;
}

const InsertDivider: React.FC<InsertDividerProps> = ({
  atIndex,
  isOpen,
  isDragging,
  onToggle,
  onInsert,
  onDragOver,
  onDrop,
  isDropTarget,
}) => {
  return (
    <div
      onDragOver={onDragOver}
      onDrop={onDrop}
      className={`no-print group/ins relative transition ${
        isOpen ? 'py-1.5' : isDragging ? 'py-2' : 'h-0.5 py-0'
      } ${
        isDropTarget
          ? 'border-t-2 border-blue-600 bg-blue-50/70'
          : isDragging
            ? 'border border-dashed border-blue-200 bg-blue-50/20'
            : ''
      }`}
    >
      <div
        className={`flex items-center gap-2 transition-opacity ${
          isOpen
            ? 'opacity-100'
            : isDragging
              ? 'opacity-100'
              : 'pointer-events-none absolute inset-x-0 -top-2 z-20 opacity-0 group-hover/ins:pointer-events-auto group-hover/ins:opacity-100'
        }`}
      >
        <div
          className={`h-px flex-1 transition ${
            isOpen ? 'bg-blue-400' : 'bg-blue-300'
          }`}
        />
        <button
          type="button"
          onClick={onToggle}
          title="إدراج بلوك هنا"
          className={`flex items-center gap-1 border px-1.5 py-0 text-[10px] font-semibold transition ${
            isOpen
              ? 'border-blue-600 bg-blue-700 text-white'
              : 'border-blue-300 bg-white text-blue-700 hover:border-blue-600 hover:bg-blue-50'
          }`}
        >
          <Plus className="h-3 w-3" />
          <span>إدراج بلوك</span>
        </button>
        <div
          className={`h-px flex-1 transition ${
            isOpen ? 'bg-blue-400' : 'bg-blue-300'
          }`}
        />
      </div>

      {isOpen && (
        <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5 border border-blue-200 bg-blue-50/50 p-2">
          {PAGE_BLOCK_PRESETS.map((item) => (
            <button
              key={item.preset}
              type="button"
              onClick={() => onInsert(item.preset, atIndex)}
              className="border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 transition hover:border-blue-600 hover:bg-blue-50 hover:text-blue-900"
            >
              + {item.shortLabel}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export const A4Paper: React.FC = () => {
  const header = useExamStore((s) => s.document.header);
  const settings = useExamStore((s) => s.document.settings);
  const questions = useExamStore((s) => s.document.questions);
  const activeDrag = useExamStore((s) => s.activeDrag);
  const setActiveDrag = useExamStore((s) => s.setActiveDrag);
  const insertPageBlock = useExamStore((s) => s.insertPageBlock);
  const reorderQuestion = useExamStore((s) => s.reorderQuestion);

  const [openInsertIndex, setOpenInsertIndex] = useState<number | null>(null);
  const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null);

  const handleInsert = (preset: PageBlockPreset, atIndex: number) => {
    insertPageBlock(preset, atIndex);
    setOpenInsertIndex(null);
  };

  const handleDragOverAt = (
    e: React.DragEvent<HTMLElement>,
    targetIdx: number,
  ) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect =
      activeDrag?.kind === 'palette' ? 'copy' : 'move';
    if (dropTargetIndex !== targetIdx) {
      setDropTargetIndex(targetIdx);
    }
  };

  const handleDropAt = (e: React.DragEvent<HTMLElement>, toIndex: number) => {
    e.preventDefault();
    e.stopPropagation();

    const currentDrag = activeDrag;
    setActiveDrag(null);
    setDropTargetIndex(null);

    if (currentDrag?.kind === 'palette') {
      insertPageBlock(currentDrag.preset, toIndex);
      return;
    }

    if (currentDrag?.kind === 'question') {
      reorderQuestion(currentDrag.id, toIndex);
      return;
    }

    // Fallback to dataTransfer if activeDrag was cleared early
    const plain = e.dataTransfer.getData('text/plain');
    if (plain.startsWith('palette:')) {
      insertPageBlock(plain.slice('palette:'.length) as PageBlockPreset, toIndex);
      return;
    }
    if (plain.startsWith('question:')) {
      reorderQuestion(plain.slice('question:'.length), toIndex);
      return;
    }

    const palettePreset = e.dataTransfer.getData(
      'application/x-amath-palette',
    ) as PageBlockPreset;
    if (palettePreset) {
      insertPageBlock(palettePreset, toIndex);
      return;
    }

    const fromId = e.dataTransfer.getData('application/x-amath-question-id');
    if (fromId) {
      reorderQuestion(fromId, toIndex);
    }
  };

  let gradedCounter = 0;
  const isDragging = activeDrag !== null;
  const fontSizePt = resolveFontSizePt(settings);
  const { xMm, yMm } = resolvePageMarginsMm(settings);
  const fontFamilyClass =
    settings.fontFamily === 'serif' ? 'font-exam' : 'font-arabic';
  const density = settings.density ?? 'compact';
  const showLegacyHeader =
    header.showLegacyHeader !== false &&
    !questions.some((q) => q.type === 'exam-header');

  return (
    <main className="print-container flex-1 overflow-y-auto bg-slate-200/75 p-4 sm:p-6">
      <style>{`@media print { @page { size: A4; margin: ${yMm}mm ${xMm}mm ${Math.max(yMm, 10)}mm ${xMm}mm; } }`}</style>
      <div
        style={{
          fontSize: `${fontSizePt}pt`,
          lineHeight: settings.lineHeight ?? 1.5,
          padding: `${yMm}mm ${xMm}mm`,
        }}
        className={`a4-paper mx-auto ${fontFamilyClass} ${PAPER_DENSITY_CLASS[density]}`}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect =
            activeDrag?.kind === 'palette' ? 'copy' : 'move';
        }}
        onDrop={(e) => handleDropAt(e, questions.length)}
      >
        {showLegacyHeader && <ExamHeader />}

        {questions.length === 0 ? (
          <div
            onDragOver={(e) => handleDragOverAt(e, 0)}
            onDrop={(e) => handleDropAt(e, 0)}
            className={`no-print my-16 border border-dashed p-10 text-center transition ${
              dropTargetIndex === 0
                ? 'border-blue-600 bg-blue-50/50'
                : 'border-slate-300'
            }`}
          >
            <p className="mb-3 text-sm font-semibold text-slate-600">
              الورقة فارغة حالياً. اسحب أي بلوك من المكتبة هنا أو أضف سؤالاً للبدء.
            </p>
            <button
              type="button"
              onClick={() => insertPageBlock('essay')}
              className="inline-flex items-center gap-2 bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800"
            >
              <PlusCircle className="h-4 w-4" />
              <span>إضافة سؤال مقالي</span>
            </button>
          </div>
        ) : (
          <div className="space-y-0.5">
            {questions.map((q, idx) => {
              const qNum = isGradedQuestion(q.type)
                ? ++gradedCounter
                : undefined;

              return (
                <React.Fragment key={q.id}>
                  <InsertDivider
                    atIndex={idx}
                    isOpen={openInsertIndex === idx}
                    isDragging={isDragging}
                    onToggle={() =>
                      setOpenInsertIndex(openInsertIndex === idx ? null : idx)
                    }
                    onInsert={handleInsert}
                    isDropTarget={dropTargetIndex === idx}
                    onDragOver={(e) => handleDragOverAt(e, idx)}
                    onDrop={(e) => handleDropAt(e, idx)}
                  />

                  <QuestionCard
                    question={q}
                    index={idx}
                    totalQuestions={questions.length}
                    questionNumber={qNum}
                    isDropTarget={dropTargetIndex === idx}
                    onDragStart={(e) => {
                      setActiveDrag({ kind: 'question', id: q.id });
                      e.dataTransfer.setData('text/plain', `question:${q.id}`);
                      e.dataTransfer.setData(
                        'application/x-amath-question-id',
                        q.id,
                      );
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragOver={(e) => handleDragOverAt(e, idx)}
                    onDrop={(e) => handleDropAt(e, idx)}
                    onDragEnd={() => {
                      setActiveDrag(null);
                      setDropTargetIndex(null);
                    }}
                  />
                </React.Fragment>
              );
            })}

            <InsertDivider
              atIndex={questions.length}
              isOpen={openInsertIndex === questions.length}
              isDragging={isDragging}
              onToggle={() =>
                setOpenInsertIndex(
                  openInsertIndex === questions.length
                    ? null
                    : questions.length,
                )
              }
              onInsert={handleInsert}
              isDropTarget={dropTargetIndex === questions.length}
              onDragOver={(e) => handleDragOverAt(e, questions.length)}
              onDrop={(e) => handleDropAt(e, questions.length)}
            />
          </div>
        )}

        <footer className="mt-4 border-t border-slate-300 pt-2 text-center text-xs font-semibold text-slate-500">
          انتهت الأسئلة — مع تمنياتنا لكم بالتوفيق والنجاح
        </footer>
      </div>
    </main>
  );
};
