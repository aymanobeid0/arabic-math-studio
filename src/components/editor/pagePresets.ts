import type { PageBlockPreset } from '../../types/exam';

export interface PageBlockPresetMeta {
  preset: PageBlockPreset;
  label: string;
  shortLabel: string;
  category: 'question' | 'layout';
  tone: 'blue' | 'teal' | 'slate';
}

export const PAGE_BLOCK_PRESETS: PageBlockPresetMeta[] = [
  {
    preset: 'essay',
    label: 'سؤال مقالي',
    shortLabel: 'سؤال مقالي',
    category: 'question',
    tone: 'blue',
  },
  {
    preset: 'mcq',
    label: 'اختيار من متعدد',
    shortLabel: 'اختيار متعدد',
    category: 'question',
    tone: 'teal',
  },
  {
    preset: 'mcq-group',
    label: 'جدول اختيار متعدد (مجموعة فقرات)',
    shortLabel: 'جدول اختيارات',
    category: 'question',
    tone: 'teal',
  },
  {
    preset: 'true-false',
    label: 'صح أم خطأ',
    shortLabel: 'صح أم خطأ',
    category: 'question',
    tone: 'blue',
  },
  {
    preset: 'matching',
    label: 'سؤال مزاوجة / توصيل',
    shortLabel: 'مزاوجة',
    category: 'question',
    tone: 'teal',
  },
  {
    preset: 'fill-blank',
    label: 'سؤال أكمل الفراغ',
    shortLabel: 'أكمل الفراغ',
    category: 'question',
    tone: 'blue',
  },
  {
    preset: 'two-column-geometry',
    label: 'سؤال + رسم (عمودين)',
    shortLabel: 'سؤال بعمودين',
    category: 'question',
    tone: 'teal',
  },
  {
    preset: 'exam-header',
    label: 'ترويسة امتحان',
    shortLabel: 'ترويسة',
    category: 'layout',
    tone: 'blue',
  },
  {
    preset: 'grading-table',
    label: 'جدول رصد الدرجات والتوقيعات',
    shortLabel: 'رصد الدرجات',
    category: 'layout',
    tone: 'slate',
  },
  {
    preset: 'custom-table',
    label: 'جدول مخصص (أسطر × أعمدة)',
    shortLabel: 'جدول مخصص',
    category: 'layout',
    tone: 'teal',
  },
  {
    preset: 'section-header',
    label: 'عنوان قسم',
    shortLabel: 'عنوان قسم',
    category: 'layout',
    tone: 'slate',
  },
  {
    preset: 'instructions',
    label: 'مربع تعليمات',
    shortLabel: 'تعليمات',
    category: 'layout',
    tone: 'slate',
  },
  {
    preset: 'page-break',
    label: 'فاصل صفحة A4',
    shortLabel: 'فاصل صفحة',
    category: 'layout',
    tone: 'slate',
  },
];
