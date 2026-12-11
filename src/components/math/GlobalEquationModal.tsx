import React, { useMemo } from 'react';
import { createId, useExamStore } from '../../store/useExamStore';
import { VisualEquationModal } from './VisualEquationModal';

export const GlobalEquationModal: React.FC = () => {
  const target = useExamStore((s) => s.editingEquationTarget);
  const questions = useExamStore((s) => s.document.questions);
  const settings = useExamStore((s) => s.document.settings);
  const addBlock = useExamStore((s) => s.addBlock);
  const updateBlock = useExamStore((s) => s.updateBlock);
  const deleteBlock = useExamStore((s) => s.deleteBlock);
  const updateMcqOption = useExamStore((s) => s.updateMcqOption);
  const closeEquationEditor = useExamStore((s) => s.closeEquationEditor);

  const mathNumeralSystem =
    settings.mathNumeralSystem ?? settings.numeralSystem;

  const resolved = useMemo(() => {
    if (!target) return null;
    const q = questions.find((item) => item.id === target.questionId);
    if (!q) return null;

    if (target.kind === 'new-math-block') {
      return { initialLatex: '', isEditingExisting: false };
    }
    if (target.kind === 'math-block') {
      const blk = q.blocks.find((b) => b.id === target.blockId);
      if (!blk || blk.type !== 'math') return null;
      return { initialLatex: blk.latex, isEditingExisting: true };
    }
    const opt = q.mcqOptions?.find((o) => o.id === target.optionId);
    if (!opt) return null;
    return {
      initialLatex: opt.latex ?? '',
      isEditingExisting: Boolean(opt.latex),
    };
  }, [questions, target]);

  if (!target || !resolved) return null;

  const handleConfirm = (latex: string) => {
    if (target.kind === 'new-math-block') {
      addBlock(target.questionId, {
        id: createId('blk'),
        type: 'math',
        display: 'block',
        latex,
      });
    } else if (target.kind === 'math-block') {
      updateBlock(target.questionId, target.blockId, { latex });
    } else {
      updateMcqOption(target.questionId, target.optionId, { latex });
    }
    closeEquationEditor();
  };

  const handleDelete =
    target.kind === 'math-block'
      ? () => {
          deleteBlock(target.questionId, target.blockId);
          closeEquationEditor();
        }
      : target.kind === 'mcq-option' && resolved.isEditingExisting
        ? () => {
            updateMcqOption(target.questionId, target.optionId, {
              latex: undefined,
            });
            closeEquationEditor();
          }
        : undefined;

  return (
    <VisualEquationModal
      isOpen
      initialLatex={resolved.initialLatex}
      isEditingExisting={resolved.isEditingExisting}
      notationMode={settings.notationMode}
      mathNumeralSystem={mathNumeralSystem}
      onConfirm={handleConfirm}
      onDelete={handleDelete}
      onClose={closeEquationEditor}
    />
  );
};
