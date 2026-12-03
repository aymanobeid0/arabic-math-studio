import type { ExamDocument } from '../../types/exam';
import { openTextFile, saveTextFile } from './fileAdapter';

export type OpenExamResult =
  | { name: string; document: ExamDocument }
  | { error: string }
  | null;

/**
 * Serialize and save an ExamDocument as a `.amath` JSON file via fileAdapter.
 */
export async function saveExamDocument(doc: ExamDocument): Promise<boolean> {
  const json = JSON.stringify(doc, null, 2);
  const safeName =
    (doc.header.title || 'exam').replace(/[\\/:*?"<>|]/g, '-').trim() ||
    'exam';

  const result = await saveTextFile({
    defaultName: `${safeName}.amath`,
    content: json,
    filterName: 'Arabic Math Exam',
    extensions: ['amath', 'json'],
  });

  return result.saved;
}

/**
 * Open and validate a `.amath` / `.json` ExamDocument file via fileAdapter.
 */
export async function openExamDocument(): Promise<OpenExamResult> {
  const file = await openTextFile({
    filterName: 'Arabic Math Exam',
    extensions: ['amath', 'json'],
  });

  if (!file) return null;

  try {
    const parsed = JSON.parse(file.content) as ExamDocument;
    if (
      !parsed ||
      parsed.version !== '1.0' ||
      !Array.isArray(parsed.questions)
    ) {
      return { error: 'تنسيق الملف غير صالح' };
    }
    return { name: file.name, document: parsed };
  } catch {
    return { error: 'تعذر قراءة الملف' };
  }
}
