import type { NotationMode, NumeralSystem } from '../../types/exam';
import { formatNumber, localizeLatex, toWesternNumerals } from './rtlMapper';

export type InlineMathSegment =
  | { kind: 'text'; value: string }
  | { kind: 'math'; value: string };

/**
 * Parse text containing inline `$...$` LaTeX segments into alternating text and math segments.
 * Escaped `\$` is treated as a literal `$` inside text. Unmatched single `$` stays plain text.
 */
export function parseInlineMath(input: string): InlineMathSegment[] {
  if (!input) return [];

  const segments: InlineMathSegment[] = [];
  let textBuf = '';
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    // Escaped dollar sign -> literal '$'
    if (ch === '\\' && input[i + 1] === '$') {
      textBuf += '$';
      i += 2;
      continue;
    }

    if (ch === '$') {
      // Find matching unescaped closing '$'
      let closeIdx = -1;
      let j = i + 1;
      while (j < input.length) {
        if (input[j] === '\\' && input[j + 1] === '$') {
          j += 2;
          continue;
        }
        if (input[j] === '$') {
          closeIdx = j;
          break;
        }
        j++;
      }

      if (closeIdx !== -1 && closeIdx > i + 1) {
        if (textBuf) {
          segments.push({ kind: 'text', value: textBuf });
          textBuf = '';
        }
        const rawMath = input.slice(i + 1, closeIdx).replace(/\\\$/g, '$');
        segments.push({ kind: 'math', value: rawMath.trim() });
        i = closeIdx + 1;
        continue;
      }
    }

    textBuf += ch;
    i++;
  }

  if (textBuf) {
    segments.push({ kind: 'text', value: textBuf });
  }

  return segments;
}

/**
 * Check whether an input string contains at least one valid `$...$` inline math segment.
 */
export function hasInlineMath(input: string): boolean {
  return parseInlineMath(input).some((seg) => seg.kind === 'math');
}

/**
 * Convert a localized LaTeX string into clean Unicode mathematical text for Word paragraphs.
 */
export function latexToReadableText(
  latex: string,
  mode: NotationMode,
  numerals: NumeralSystem,
): string {
  let s = localizeLatex(latex, mode, numerals);

  // Unwrap \text{...}, \mathrm{...}, \operatorname{...}
  s = s.replace(/\\(?:text|mathrm|textbf|operatorname)\{([^{}]*)\}/g, '$1');

  // Unwrap simple \frac{a}{b} -> (a)/(b)
  for (let pass = 0; pass < 3; pass++) {
    s = s.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '($1 / $2)');
  }

  // Unwrap \sqrt{a} -> √(a)
  s = s.replace(/\\sqrt\[([^\]]+)\]\{([^{}]*)\}/g, '$1√($2)');
  s = s.replace(/\\sqrt\{([^{}]*)\}/g, '√($1)');

  const symbolMap: Array<[RegExp, string]> = [
    [/\\left\(/g, '('],
    [/\\right\)/g, ')'],
    [/\\left\[/g, '['],
    [/\\right\]/g, ']'],
    [/\\left\|/g, '|'],
    [/\\right\|/g, '|'],
    [/\\pm/g, '±'],
    [/\\mp/g, '∓'],
    [/\\times/g, '×'],
    [/\\div/g, '÷'],
    [/\\cdot/g, '·'],
    [/\\leq?/g, '≤'],
    [/\\geq?/g, '≥'],
    [/\\neq?/g, '≠'],
    [/\\approx/g, '≈'],
    [/\\infty/g, '∞'],
    [/\\pi/g, mode === 'arabic' ? 'ط' : 'π'],
    [/\\theta/g, 'θ'],
    [/\\alpha/g, 'α'],
    [/\\beta/g, 'β'],
    [/\\int/g, '∫'],
    [/\\sum/g, '∑'],
    [/\\leftarrow/g, '←'],
    [/\\rightarrow/g, '→'],
    [/\\angle/g, '∠'],
    [/\\triangle/g, '△'],
    [/\\cong/g, '≅'],
    [/\\,/g, ' '],
    [/\\;/g, ' '],
    [/\\quad/g, '  '],
  ];

  for (const [pattern, rep] of symbolMap) {
    s = s.replace(pattern, rep);
  }

  s = s
    .replace(/\^2\b|\^\{2\}|\^\{٢\}/g, '²')
    .replace(/\^3\b|\^\{3\}|\^\{٣\}/g, '³')
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  return s;
}

/**
 * Serialize alternating text & math segments back into internal `$...$` string storage.
 * Escapes literal `$` inside text segments so round-tripping stays lossless.
 */
export function serializeInlineMath(segments: InlineMathSegment[]): string {
  return segments
    .map((seg) => {
      if (seg.kind === 'math') {
        const trimmed = seg.value.trim();
        return trimmed ? `$${trimmed}$` : '';
      }
      return seg.value.replace(/\$/g, '\\$');
    })
    .join('');
}

const AR_TO_LATIN_VAR: Record<string, string> = {
  س: 'x',
  ص: 'y',
  ع: 'z',
  ن: 'n',
  م: 'm',
  ك: 'k',
  ز: 't',
  أ: 'a',
  ا: 'a',
  ب: 'b',
  ج: 'c',
  د: 'f',
};

/**
 * Convert teacher-friendly Arabic/Western shorthand (e.g. `2س + 1`, `جا(س)`, `٥/٢`)
 * into canonical LaTeX tokens while preserving any existing LaTeX commands.
 */
export function normalizePlainMathInput(raw: string): string {
  let s = toWesternNumerals(raw.trim());
  for (let pass = 0; pass < 3; pass++) {
    const prev = s;
    s = s
      .replace(/(?:^|(?<=[^\\\u0621-\u064A_]))جذر\s*\(([^()]+)\)/g, '\\sqrt{$1}')
      .replace(/√\s*\(([^()]+)\)/g, '\\sqrt{$1}')
      .replace(/√\s*([0-9A-Za-zسصعنمكزأابجد]+)/g, '\\sqrt{$1}');
    if (s === prev) break;
  }
  s = s
    .replace(/هـ/g, 'g')
    .replace(/(^|[^\\])جا(?![A-Za-z0-9\u0621-\u064A_])/g, '$1\\sin')
    .replace(/(^|[^\\])جتا(?![A-Za-z0-9\u0621-\u064A_])/g, '$1\\cos')
    .replace(/(^|[^\\])ظا(?![A-Za-z0-9\u0621-\u064A_])/g, '$1\\tan')
    .replace(/(^|[^\\])لو(?![A-Za-z0-9\u0621-\u064A_])/g, '$1\\log')
    .replace(/(^|[^\\])نها(?![A-Za-z0-9\u0621-\u064A_])/g, '$1\\lim');

  // Map standalone single Arabic letter math variables outside \text{...}
  s = s.replace(/[سصعنمكزأابجد]/g, (ch) => AR_TO_LATIN_VAR[ch] ?? ch);
  return s;
}

export interface PlainMathSuggestion {
  match: string;
  start: number;
  end: number;
  latex: string;
}

function stripOuterParens(expr: string): string {
  const t = expr.trim();
  if (t.startsWith('(') && t.endsWith(')')) {
    return t.slice(1, -1).trim();
  }
  return t;
}

/**
 * Detect common plain-text math patterns (e.g. `س^2`, `1/2`, `جذر(9)`, `جا(س)`)
 * so the UI can offer a one-click conversion into a visual equation chip.
 */
export function detectPlainMathSuggestion(
  plainText: string,
): PlainMathSuggestion | null {
  if (!plainText) return null;

  // 1. Roots: جذر(...) or sqrt(...)
  const sqrtRe = /(جذر|sqrt)\(([^()]+)\)/;
  const sqrtM = sqrtRe.exec(plainText);
  if (sqrtM) {
    const inner = normalizePlainMathInput(sqrtM[2]);
    return {
      match: sqrtM[0],
      start: sqrtM.index,
      end: sqrtM.index + sqrtM[0].length,
      latex: `\\sqrt{${inner}}`,
    };
  }

  // 2. Arabic trig / log functions: جا(س), جتا(س), ظا(س), لو(س)
  const fnRe = /(جا|جتا|ظا|لو)\(([^()]+)\)/;
  const fnM = fnRe.exec(plainText);
  if (fnM) {
    const fnMap: Record<string, string> = {
      جا: '\\sin',
      جتا: '\\cos',
      ظا: '\\tan',
      لو: '\\log',
    };
    const arg = normalizePlainMathInput(fnM[2]);
    return {
      match: fnM[0],
      start: fnM.index,
      end: fnM.index + fnM[0].length,
      latex: `${fnMap[fnM[1]]}(${arg})`,
    };
  }

  // 3. Powers: س^2 or (x+1)^3
  const powRe =
    /(\([^()]+\)|[A-Za-z\u0621-\u064A0-9٠-٩]+)\^(\{[^}]+\}|[A-Za-z\u0621-\u064A0-9٠-٩+-]+)/;
  const powM = powRe.exec(plainText);
  if (powM) {
    const base = normalizePlainMathInput(powM[1]);
    let exp = powM[2].trim();
    if (exp.startsWith('{') && exp.endsWith('}')) {
      exp = exp.slice(1, -1);
    }
    exp = normalizePlainMathInput(exp);
    return {
      match: powM[0],
      start: powM.index,
      end: powM.index + powM[0].length,
      latex: `${base}^{${exp}}`,
    };
  }

  // 4. Subscripts: س_1 or a_n
  const subRe = /([A-Za-z\u0621-\u064A]+)_([A-Za-z\u0621-\u064A0-9٠-٩]+)/;
  const subM = subRe.exec(plainText);
  if (subM) {
    const base = normalizePlainMathInput(subM[1]);
    const sub = normalizePlainMathInput(subM[2]);
    return {
      match: subM[0],
      start: subM.index,
      end: subM.index + subM[0].length,
      latex: `${base}_{${sub}}`,
    };
  }

  // 5. Simple fractions: 1/2, (س+1)/3, a/b (skipping dates like 1447/08/15)
  const fracRe =
    /(?<![/\d٠-٩])(\([^()]+\)|[A-Za-z\u0621-\u064A0-9٠-٩]+)\s*\/\s*(\([^()]+\)|[A-Za-z\u0621-\u064A0-9٠-٩]+)(?![/\d٠-٩])/;
  const fracM = fracRe.exec(plainText);
  if (fracM) {
    const num = normalizePlainMathInput(stripOuterParens(fracM[1]));
    const den = normalizePlainMathInput(stripOuterParens(fracM[2]));
    return {
      match: fracM[0],
      start: fracM.index,
      end: fracM.index + fracM[0].length,
      latex: `\\frac{${num}}{${den}}`,
    };
  }

  return null;
}

/**
 * Render mixed text + inline `$...$` math string into plain Unicode text for DOCX export.
 */
export function inlineMathToPlainText(
  input: string,
  notationMode: NotationMode,
  mathNumeralSystem: NumeralSystem,
  textNumeralSystem: NumeralSystem,
): string {
  const segments = parseInlineMath(input);
  if (segments.length === 0) return '';

  return segments
    .map((seg) =>
      seg.kind === 'math'
        ? latexToReadableText(seg.value, notationMode, mathNumeralSystem)
        : formatNumber(seg.value, textNumeralSystem),
    )
    .join('');
}
