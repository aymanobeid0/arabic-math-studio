export type StructureKind =
  | 'fraction'
  | 'power'
  | 'sqrt'
  | 'limit'
  | 'integral'
  | 'sum';

export interface ExtractedMathStructure {
  id: string;
  kind: StructureKind;
  start: number;
  end: number;
  raw: string;
  fieldA: string;
  fieldB: string;
  fieldC: string;
}

function skipSpaces(src: string, idx: number): number {
  let i = idx;
  while (i < src.length && /\s/.test(src[i])) i++;
  return i;
}

function readBalanced(
  src: string,
  openIdx: number,
  openCh: string,
  closeCh: string,
): { content: string; nextIndex: number } | null {
  if (src[openIdx] !== openCh) return null;
  let depth = 0;
  let i = openIdx;
  while (i < src.length) {
    const ch = src[i];
    if (ch === '\\') {
      i += 2;
      continue;
    }
    if (ch === openCh) {
      depth++;
    } else if (ch === closeCh) {
      depth--;
      if (depth === 0) {
        return {
          content: src.slice(openIdx + 1, i),
          nextIndex: i + 1,
        };
      }
    }
    i++;
  }
  return null;
}

function readScriptArg(
  src: string,
  idx: number,
): { content: string; nextIndex: number } | null {
  const s = skipSpaces(src, idx);
  if (s >= src.length) return null;
  if (src[s] === '{') {
    return readBalanced(src, s, '{', '}');
  }
  if (src[s] === '\\') {
    let j = s + 1;
    while (j < src.length && /[a-zA-Z]/.test(src[j])) j++;
    return { content: src.slice(s, j), nextIndex: j };
  }
  return { content: src[s], nextIndex: s + 1 };
}

/**
 * Consume an expression body after `\lim`, `\int`, or `\sum` up to top-level
 * `+`, `-`, `=`, `,`, `;`, or closing delimiter `}` / `)` / `]`.
 */
function scanOperatorBody(src: string, startIdx: number): number {
  let i = skipSpaces(src, startIdx);
  let braceDepth = 0;
  let parenDepth = 0;

  while (i < src.length) {
    const ch = src[i];
    if (ch === '\\') {
      let j = i + 1;
      if (j < src.length && /[a-zA-Z]/.test(src[j])) {
        while (j < src.length && /[a-zA-Z]/.test(src[j])) j++;
        const cmd = src.slice(i + 1, j);
        if (
          braceDepth === 0 &&
          parenDepth === 0 &&
          (cmd === 'pm' || cmd === 'mp' || cmd === 'cdot' || cmd === 'times')
        ) {
          // Keep multiplicative \cdot/\times inside body, stop before \pm/\mp
          if (cmd === 'pm' || cmd === 'mp') break;
        }
        i = j;
        continue;
      }
      i += 2;
      continue;
    }
    if (ch === '{') {
      braceDepth++;
      i++;
      continue;
    }
    if (ch === '}') {
      if (braceDepth === 0) break;
      braceDepth--;
      i++;
      continue;
    }
    if (ch === '(') {
      parenDepth++;
      i++;
      continue;
    }
    if (ch === ')') {
      if (parenDepth === 0 && braceDepth === 0) break;
      if (parenDepth > 0) parenDepth--;
      i++;
      continue;
    }
    if (
      braceDepth === 0 &&
      parenDepth === 0 &&
      (ch === '+' || ch === '-' || ch === '=' || ch === ',' || ch === ';')
    ) {
      break;
    }
    i++;
  }

  while (i > startIdx && /\s/.test(src[i - 1])) i--;
  return i;
}

function findMatchingOpenBackwards(
  src: string,
  closeIdx: number,
  openCh: string,
  closeCh: string,
): number {
  let depth = 0;
  for (let i = closeIdx; i >= 0; i--) {
    const ch = src[i];
    if (i > 0 && src[i - 1] === '\\') {
      i--;
      continue;
    }
    if (ch === closeCh) depth++;
    else if (ch === openCh) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function findPowerBaseStart(src: string, caretIdx: number): number | null {
  let end = caretIdx - 1;
  while (end >= 0 && /\s/.test(src[end])) end--;
  if (end < 0) return null;

  if (src[end] === '}') {
    const open = findMatchingOpenBackwards(src, end, '{', '}');
    if (open === -1) return null;
    // Check if preceded by a LaTeX command like \text{س} or \sqrt{x}
    let prefix = open - 1;
    while (prefix >= 0 && /[a-zA-Z]/.test(src[prefix])) prefix--;
    if (prefix >= 0 && src[prefix] === '\\') return prefix;
    return open;
  }

  if (src[end] === ')') {
    const open = findMatchingOpenBackwards(src, end, '(', ')');
    if (open === -1) return null;
    if (open >= 5 && src.slice(open - 5, open) === '\\left') {
      return open - 5;
    }
    return open;
  }

  // Contiguous identifier / variable / number token
  let start = end;
  while (
    start > 0 &&
    /[A-Za-z0-9\u0621-\u064A.]/.test(src[start - 1])
  ) {
    start--;
  }
  if (/[A-Za-z0-9\u0621-\u064A]/.test(src[start])) {
    // Reject if this token is actually a LaTeX command (e.g. \sin^2 -> don't break \sin)
    if (start > 0 && src[start - 1] === '\\') {
      return start - 1;
    }
    return start;
  }
  return null;
}

function stripDifferentialSuffix(body: string): string {
  return body
    .replace(/(?:\\,|\\;|\\s)*\\text\{د\}\s*\\text\{[سصعز]\}\s*$/u, '')
    .replace(/(?:\\,|\\;|\\s)*d[xyzt]\s*$/i, '')
    .trim();
}

/**
 * Extract all editable LaTeX structures (`\sqrt`, `\frac`, powers, `\lim`, `\int`, `\sum`)
 * with exact `[start, end)` character spans in `latex`, including nested structures.
 */
export function extractEquationStructures(
  latex: string,
): ExtractedMathStructure[] {
  const out: ExtractedMathStructure[] = [];
  let counter = 0;

  const walk = (startBound: number, endBound: number) => {
    let i = startBound;
    while (i < endBound) {
      const ch = latex[i];

      if (ch === '\\') {
        let j = i + 1;
        if (j >= endBound || !/[a-zA-Z]/.test(latex[j])) {
          i += 2;
          continue;
        }
        while (j < endBound && /[a-zA-Z]/.test(latex[j])) j++;
        const cmd = latex.slice(i + 1, j);

        if (cmd === 'sqrt') {
          let cursor = skipSpaces(latex, j);
          let indexVal = '';
          let indexRange: [number, number] | null = null;
          if (cursor < endBound && latex[cursor] === '[') {
            const br = readBalanced(latex, cursor, '[', ']');
            if (br && br.nextIndex <= endBound) {
              indexVal = br.content.trim();
              indexRange = [cursor + 1, br.nextIndex - 1];
              cursor = skipSpaces(latex, br.nextIndex);
            }
          }
          const rad =
            cursor < endBound && latex[cursor] === '{'
              ? readBalanced(latex, cursor, '{', '}')
              : null;
          if (rad && rad.nextIndex <= endBound) {
            out.push({
              id: `st_${++counter}`,
              kind: 'sqrt',
              start: i,
              end: rad.nextIndex,
              raw: latex.slice(i, rad.nextIndex),
              fieldA: rad.content.trim(),
              fieldB: indexVal,
              fieldC: '',
            });
            if (indexRange) walk(indexRange[0], indexRange[1]);
            walk(cursor + 1, rad.nextIndex - 1);
            i = rad.nextIndex;
            continue;
          }
        } else if (cmd === 'frac') {
          const numOpen = skipSpaces(latex, j);
          const num =
            numOpen < endBound && latex[numOpen] === '{'
              ? readBalanced(latex, numOpen, '{', '}')
              : null;
          if (num && num.nextIndex <= endBound) {
            const denOpen = skipSpaces(latex, num.nextIndex);
            const den =
              denOpen < endBound && latex[denOpen] === '{'
                ? readBalanced(latex, denOpen, '{', '}')
                : null;
            if (den && den.nextIndex <= endBound) {
              out.push({
                id: `st_${++counter}`,
                kind: 'fraction',
                start: i,
                end: den.nextIndex,
                raw: latex.slice(i, den.nextIndex),
                fieldA: num.content.trim(),
                fieldB: den.content.trim(),
                fieldC: '',
              });
              walk(numOpen + 1, num.nextIndex - 1);
              walk(denOpen + 1, den.nextIndex - 1);
              i = den.nextIndex;
              continue;
            }
          }
        } else if (cmd === 'lim') {
          let cursor = skipSpaces(latex, j);
          let varName = 'x';
          let targetVal = '0';
          let subRange: [number, number] | null = null;
          if (cursor < endBound && latex[cursor] === '_') {
            const sub = readScriptArg(latex, cursor + 1);
            if (sub && sub.nextIndex <= endBound) {
              const rawSub = sub.content.trim();
              const arrowMatch = rawSub.match(
                /^(.*?)\\(?:to|rightarrow)\s*(.*)$/,
              );
              if (arrowMatch) {
                varName = arrowMatch[1].trim() || 'x';
                targetVal = arrowMatch[2].trim() || '0';
              } else {
                varName = rawSub;
                targetVal = '';
              }
              if (latex[skipSpaces(latex, cursor + 1)] === '{') {
                const open = skipSpaces(latex, cursor + 1);
                subRange = [open + 1, sub.nextIndex - 1];
              }
              cursor = sub.nextIndex;
            }
          }
          const bodyEnd = Math.min(endBound, scanOperatorBody(latex, cursor));
          const bodyStr = latex.slice(cursor, bodyEnd).trim();
          const finalEnd = Math.max(cursor, bodyEnd);
          out.push({
            id: `st_${++counter}`,
            kind: 'limit',
            start: i,
            end: finalEnd,
            raw: latex.slice(i, finalEnd),
            fieldA: varName,
            fieldB: targetVal,
            fieldC: bodyStr,
          });
          if (subRange) walk(subRange[0], subRange[1]);
          if (finalEnd > cursor) walk(cursor, finalEnd);
          i = finalEnd;
          continue;
        } else if (cmd === 'int' || cmd === 'sum') {
          let cursor = skipSpaces(latex, j);
          let lowVal = '';
          let highVal = '';
          const childRanges: Array<[number, number]> = [];

          for (let pass = 0; pass < 2; pass++) {
            const c = skipSpaces(latex, cursor);
            if (c < endBound && (latex[c] === '_' || latex[c] === '^')) {
              const isSub = latex[c] === '_';
              const arg = readScriptArg(latex, c + 1);
              if (arg && arg.nextIndex <= endBound) {
                if (isSub) lowVal = arg.content.trim();
                else highVal = arg.content.trim();
                const argStart = skipSpaces(latex, c + 1);
                if (latex[argStart] === '{') {
                  childRanges.push([argStart + 1, arg.nextIndex - 1]);
                }
                cursor = arg.nextIndex;
              }
            }
          }

          const bodyEnd = Math.min(endBound, scanOperatorBody(latex, cursor));
          const rawBody = latex.slice(cursor, bodyEnd).trim();
          const cleanedBody =
            cmd === 'int' ? stripDifferentialSuffix(rawBody) : rawBody;
          const finalEnd = Math.max(cursor, bodyEnd);

          out.push({
            id: `st_${++counter}`,
            kind: cmd === 'int' ? 'integral' : 'sum',
            start: i,
            end: finalEnd,
            raw: latex.slice(i, finalEnd),
            fieldA: lowVal,
            fieldB: highVal,
            fieldC: cleanedBody,
          });
          for (const [rs, re] of childRanges) walk(rs, re);
          if (finalEnd > cursor) walk(cursor, finalEnd);
          i = finalEnd;
          continue;
        }

        i = j;
        continue;
      }

      if (ch === '^') {
        const baseStart = findPowerBaseStart(latex, i);
        const exp = readScriptArg(latex, i + 1);
        if (
          baseStart !== null &&
          baseStart >= startBound &&
          exp &&
          exp.nextIndex <= endBound
        ) {
          const baseStr = latex.slice(baseStart, i).trim();
          out.push({
            id: `st_${++counter}`,
            kind: 'power',
            start: baseStart,
            end: exp.nextIndex,
            raw: latex.slice(baseStart, exp.nextIndex),
            fieldA: baseStr,
            fieldB: exp.content.trim(),
            fieldC: '',
          });
          const expStart = skipSpaces(latex, i + 1);
          if (latex[expStart] === '{') {
            walk(expStart + 1, exp.nextIndex - 1);
          }
          i = exp.nextIndex;
          continue;
        }
      }

      i++;
    }
  };

  walk(0, latex.length);
  return out;
}

export function replaceStructureSpan(
  latex: string,
  span: { start: number; end: number },
  replacement: string,
): string {
  return `${latex.slice(0, span.start)}${replacement}${latex.slice(span.end)}`;
}
