import katex from 'katex';
import type { NotationMode, NumeralSystem } from '../../types/exam';
import { localizeLatex, localizeMathMl } from './rtlMapper';

export interface RenderMathOptions {
  displayMode: boolean;
  notationMode: NotationMode;
  numeralSystem: NumeralSystem;
}

export interface RenderMathResult {
  html: string;
  localizedLatex: string;
  error?: string;
}

/**
 * Render a LaTeX string to native RTL MathML (in Arabic mode) or KaTeX HTML (in Latin mode).
 */
export function renderMathToHtml(
  latex: string,
  options: RenderMathOptions,
): RenderMathResult {
  const localizedLatex = localizeLatex(
    latex,
    options.notationMode,
    options.numeralSystem,
  );

  try {
    if (options.notationMode === 'arabic') {
      const rawMathml = katex.renderToString(latex || '\\square', {
        output: 'mathml',
        displayMode: options.displayMode,
        throwOnError: false,
        strict: false,
        trust: false,
      });
      const html = localizeMathMl(rawMathml, options.numeralSystem);
      return { html, localizedLatex };
    }

    const html = katex.renderToString(localizedLatex || '\\square', {
      output: 'html',
      displayMode: options.displayMode,
      throwOnError: false,
      strict: false,
      trust: false,
    });
    return { html, localizedLatex };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'تعذر عرض المعادلة';
    return {
      html: `<span class="text-rose-600 text-xs font-mono">${localizedLatex}</span>`,
      localizedLatex,
      error: message,
    };
  }
}
