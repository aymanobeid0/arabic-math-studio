import type { NotationMode, NumeralSystem } from '../../types/exam';

const EASTERN_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'] as const;

const ARABIC_COMMAND_MAP: Record<string, string> = {
  sin: '\\text{جا}',
  cos: '\\text{جتا}',
  tan: '\\text{ظا}',
  cot: '\\text{ظتا}',
  sec: '\\text{قا}',
  csc: '\\text{قتا}',
  log: '\\text{لو}',
  ln: '\\text{لط}',
  lim: '\\text{نها}',
  to: '\\leftarrow',
  rightarrow: '\\leftarrow',
};

const ARABIC_VAR_MAP: Record<string, string> = {
  x: '\\text{س}',
  y: '\\text{ص}',
  z: '\\text{ع}',
  n: '\\text{ن}',
  m: '\\text{م}',
  k: '\\text{ك}',
  t: '\\text{ز}',
  a: '\\text{أ}',
  b: '\\text{ب}',
  c: '\\text{ج}',
  f: '\\text{د}',
  g: '\\text{هـ}',
  A: '\\text{أ}',
  B: '\\text{ب}',
  C: '\\text{ج}',
  D: '\\text{د}',
  O: '\\text{م}',
};

const TEXT_COMMANDS = new Set(['text', 'textrm', 'textbf', 'mathrm', 'operatorname']);

/**
 * Convert ASCII digits (0-9) to Eastern Arabic numerals (٠-٩).
 */
export function toEasternNumerals(input: string): string {
  return input.replace(/[0-9]/g, (digit) => EASTERN_DIGITS[Number(digit)]);
}

/**
 * Convert Eastern Arabic numerals (٠-٩) and Extended Arabic-Indic (۰-۹) to ASCII digits (0-9).
 */
export function toWesternNumerals(input: string): string {
  return input
    .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0));
}

/**
 * Format a number or string according to the chosen numeral system.
 */
export function formatNumber(val: number | string, system: NumeralSystem): string {
  const str = String(val);
  return system === 'eastern' ? toEasternNumerals(str) : toWesternNumerals(str);
}

/**
 * Read a balanced `{...}` group starting at `startIndex` (which must point to `{`).
 * Returns the inner content and the index immediately after the closing `}`.
 */
function readBracedGroup(src: string, startIndex: number): { content: string; nextIndex: number } {
  let depth = 0;
  let i = startIndex;
  while (i < src.length) {
    const ch = src[i];
    if (ch === '\\') {
      i += 2;
      continue;
    }
    if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        return {
          content: src.slice(startIndex + 1, i),
          nextIndex: i + 1,
        };
      }
    }
    i++;
  }
  return {
    content: src.slice(startIndex + 1),
    nextIndex: src.length,
  };
}

/**
 * Localize a LaTeX expression for Arabic or Latin notation and Eastern or Western numerals.
 * Safely tokenizes LaTeX commands and `\text{...}` groups so commands like `\frac`, `\sqrt`,
 * `\int`, `\sum`, `\pm`, `\cdot`, `\left`, `\right` are never corrupted.
 */
export function localizeLatex(
  latex: string,
  mode: NotationMode,
  numerals: NumeralSystem,
): string {
  let result = '';
  let i = 0;

  while (i < latex.length) {
    const ch = latex[i];

    // 1. LaTeX command starting with backslash
    if (ch === '\\') {
      const next = latex[i + 1];
      if (!next) {
        result += ch;
        i++;
        continue;
      }

      // Single non-letter escaped symbol (e.g. \, \; \{ \} \\)
      if (!/[a-zA-Z]/.test(next)) {
        result += ch + next;
        i += 2;
        continue;
      }

      // Multi-letter command name
      let j = i + 1;
      while (j < latex.length && /[a-zA-Z]/.test(latex[j])) {
        j++;
      }
      const cmd = latex.slice(i + 1, j);

      // Preserve \text{...}, \mathrm{...}, etc. untouched (except optional digit conversion)
      if (TEXT_COMMANDS.has(cmd)) {
        let k = j;
        while (k < latex.length && latex[k] === ' ') k++;
        if (latex[k] === '{') {
          const { content, nextIndex } = readBracedGroup(latex, k);
          const localizedInner =
            numerals === 'eastern' ? toEasternNumerals(content) : toWesternNumerals(content);
          result += `\\${cmd}{${localizedInner}}`;
          i = nextIndex;
          continue;
        }
      }

      if (mode === 'arabic' && cmd in ARABIC_COMMAND_MAP) {
        result += ARABIC_COMMAND_MAP[cmd];
      } else {
        result += '\\' + cmd;
      }
      i = j;
      continue;
    }

    // 2. Single ASCII variable letter
    if (/[a-zA-Z]/.test(ch)) {
      if (mode === 'arabic') {
        // Handle differential notation like dx, dy, dz -> \text{د}\text{س}
        if (ch === 'd' && i + 1 < latex.length && /[xyzt]/.test(latex[i + 1])) {
          result += '\\text{د}';
          i++;
          continue;
        }
        if (ch in ARABIC_VAR_MAP) {
          result += ARABIC_VAR_MAP[ch];
          i++;
          continue;
        }
      }
      result += ch;
      i++;
      continue;
    }

    // 3. Visible digits (ASCII or Eastern Arabic)
    if (/[0-9٠-٩۰-۹]/.test(ch)) {
      result += numerals === 'eastern' ? toEasternNumerals(ch) : toWesternNumerals(ch);
      i++;
      continue;
    }

    // 4. All other characters (braces, operators, whitespace, Arabic text)
    result += ch;
    i++;
  }

  return result;
}

const MATHML_IDENTIFIER_MAP: Record<string, string> = {
  lim: 'نها',
  sin: 'جا',
  cos: 'جتا',
  tan: 'ظا',
  cot: 'ظتا',
  sec: 'قا',
  csc: 'قتا',
  log: 'لو',
  ln: 'لط',
  x: 'س',
  y: 'ص',
  z: 'ع',
  n: 'ن',
  m: 'م',
  k: 'ك',
  t: 'ز',
  r: 'ر',
  i: 'ر',
  a: 'أ',
  b: 'ب',
  c: 'ج',
  f: 'د',
  g: 'هـ',
  A: 'أ',
  B: 'ب',
  C: 'ج',
  D: 'د',
  O: 'م',
  π: 'ط',
};

const MIRROR_OPERATOR_RE = /[∫∬∭∮∑]/;

/**
 * Localize KaTeX MathML markup into native RTL Arabic MathML (`<math dir="rtl">`).
 * Strips outer `<span class="katex">` wrappers, localizes identifiers, numerals,
 * and direction-sensitive operators so powers, integrals, limits, roots, and
 * derivatives flow naturally right-to-left via MathML Core.
 */
export function localizeMathMl(
  katexMathmlHtml: string,
  numeralSystem: NumeralSystem,
): string {
  // 1. Extract the <math ...>...</math> element (strip outer <span class="katex"> wrappers)
  const mathMatch = katexMathmlHtml.match(/<math\b[\s\S]*<\/math>/);
  let mathml = mathMatch
    ? mathMatch[0]
    : katexMathmlHtml
        .replace(/^<span class="katex">/, '')
        .replace(/<\/span>$/, '');

  // 2. Add dir="rtl" and class="arabic-mathml" to the <math> opening tag
  mathml = mathml.replace(/<math\b([^>]*)>/, (_full, attrs: string) => {
    const cleanedAttrs = attrs
      .replace(/\s*dir="[^"]*"/g, '')
      .replace(/\s*class="[^"]*"/g, '');
    return `<math${cleanedAttrs} dir="rtl" class="arabic-mathml">`;
  });

  // 3a. Handle differential pairs <mi>d</mi><mi>x</mi> -> <mi>د</mi><mi>x</mi>
  mathml = mathml.replace(
    /<mi([^>]*)>d<\/mi>(\s*)<mi([^>]*)>([xyzt])<\/mi>/g,
    '<mi$1>د</mi>$2<mi$3>$4</mi>',
  );

  // 3b. Localize <mi> identifiers & function names
  mathml = mathml.replace(
    /<mi([^>]*)>([^<]*)<\/mi>/g,
    (_full, attrs: string, content: string) => {
      const trimmed = content.trim();
      const mapped = MATHML_IDENTIFIER_MAP[trimmed];
      return `<mi${attrs}>${mapped ?? content}</mi>`;
    },
  );

  // 4. Localize <mn> tokens with dir="ltr" so multi-digit numbers read left-to-right
  mathml = mathml.replace(
    /<mn([^>]*)>([^<]*)<\/mn>/g,
    (_full, attrs: string, content: string) => {
      const cleanedAttrs = attrs.replace(/\s*dir="[^"]*"/g, '');
      const formatted =
        numeralSystem === 'eastern'
          ? toEasternNumerals(content)
          : toWesternNumerals(content);
      return `<mn${cleanedAttrs} dir="ltr">${formatted}</mn>`;
    },
  );

  // 5. Localize digits inside <mtext>
  mathml = mathml.replace(
    /<mtext([^>]*)>([^<]*)<\/mtext>/g,
    (_full, attrs: string, content: string) => {
      const formatted =
        numeralSystem === 'eastern'
          ? toEasternNumerals(content)
          : toWesternNumerals(content);
      return `<mtext${attrs}>${formatted}</mtext>`;
    },
  );

  // 6. Localize <mo> operators (flip arrows & mark integral/sum symbols for CSS mirroring)
  mathml = mathml.replace(
    /<mo([^>]*)>([^<]*)<\/mo>/g,
    (_full, attrs: string, content: string) => {
      const nextContent = content.replace(/→/g, '←');
      if (MIRROR_OPERATOR_RE.test(nextContent)) {
        if (/class="([^"]*)"/.test(attrs)) {
          const nextAttrs = attrs.replace(
            /class="([^"]*)"/,
            'class="$1 rtl-mirror"',
          );
          return `<mo${nextAttrs}>${nextContent}</mo>`;
        }
        return `<mo${attrs} class="rtl-mirror">${nextContent}</mo>`;
      }
      return `<mo${attrs}>${nextContent}</mo>`;
    },
  );

  return mathml;
}
