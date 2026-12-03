# Arabic Math Studio — Project Context & Engineering Rules

## Architecture: Single Source of Truth
The entire application operates on a single structured JSON schema (`ExamDocument` defined in `src/types/exam.ts`):
- Never store raw HTML as the canonical exam document.
- Every question contains typed `ContentBlock` items (`text`, `math`, `graph`, `geometry`) plus optional MCQ options.
- Three output layers read from `ExamDocument` without duplicating math logic:
  1. Interactive A4 Editor (`src/components/editor/`)
  2. Print / PDF via CSS `@page` + Vector SVG (`src/engines/export/printCss.ts`)
  3. Editable Word export via `docx` (`src/engines/export/docxExporter.ts`)

## Folder Boundaries
- `src/engines/` must remain pure TypeScript modules independent of React UI components so they can be unit-tested cleanly with Vitest.
- `src/engines/math/rtlMapper.ts`: Handles Arabic/Latin notation switching (`x -> س`, `\sin -> جا`, Eastern/Western numerals) without corrupting LaTeX commands.
- `src/engines/graph/`: Normalizes Arabic function expressions (`س، جا، جتا، ظا، جذر`) for `mathjs` and renders crisp vector SVGs.
- `src/engines/geometry/`: Parametric SVG templates for school geometry figures with localized Arabic/Latin vertex labels and numerals.

## RTL & Print Rules
- Root document is `<html lang="ar" dir="rtl">`.
- Math rendering switches cleanly between `'arabic'` (RTL math mirroring + Arabic variables/functions) and `'latin'` (standard LTR math notation).
- Print stylesheet must preserve `.a4-paper` dimensions (`210mm`), hide `.no-print` chrome, and enforce `break-inside: avoid` on `.question-card`.
