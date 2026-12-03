import { toWesternNumerals } from '../math/rtlMapper';

const ARABIC_FUNC_REPLACEMENTS: Array<[RegExp, string]> = [
  [/جتا/g, 'cos'],
  [/جا/g, 'sin'],
  [/ظتا/g, 'cot'],
  [/ظا/g, 'tan'],
  [/قتا/g, 'csc'],
  [/قا/g, 'sec'],
  [/جذر/g, 'sqrt'],
  [/مطلق/g, 'abs'],
  [/لو/g, 'log10'],
  [/لط/g, 'log'],
];

/**
 * Normalize an Arabic or mixed mathematical expression into valid math.js syntax.
 * Examples:
 * - "س^2 - 4س + 3" -> "x^2 - 4*x + 3"
 * - "٢جا(س) + ١" -> "2*sin(x) + 1"
 * - "جذر(س + ٤)" -> "sqrt(x + 4)"
 */
export function normalizeArabicExpression(expr: string): string {
  if (!expr) return '';

  let s = toWesternNumerals(expr.trim());

  // Normalize Arabic punctuation and operators
  s = s
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/[−–]/g, '-')
    .replace(/٫/g, '.')
    .replace(/،/g, ',')
    .replace(/π/g, 'pi')
    .replace(/ط(?![\u0600-\u06FF])/g, 'pi');

  // Replace Arabic function names (longer names first)
  for (const [pattern, replacement] of ARABIC_FUNC_REPLACEMENTS) {
    s = s.replace(pattern, replacement);
  }

  // Replace standalone Arabic variable 'س' (and 'ص' if typed as independent var fallback)
  s = s.replace(/س/g, 'x');

  // Insert explicit multiplication where standard algebraic shorthand is used
  // 1) digit followed by x, pi, (, or known function name
  s = s.replace(
    /(\d)\s*(x|pi|\(|sin|cos|tan|cot|sec|csc|sqrt|abs|log10|log|exp)/g,
    '$1*$2',
  );
  // 2) closing parenthesis followed by digit, x, pi, (, or function
  s = s.replace(
    /\)\s*(\d|x|pi|\(|sin|cos|tan|cot|sec|csc|sqrt|abs|log10|log|exp)/g,
    ')*$1',
  );
  // 3) standalone variable x followed by opening parenthesis: x(x-1) -> x*(x-1)
  s = s.replace(/\bx\s*\(/g, 'x*(');
  // 4) x followed by pi or function: x sin(x) -> x*sin(x)
  s = s.replace(
    /\bx\s+(sin|cos|tan|cot|sec|csc|sqrt|abs|log10|log|exp|pi)/g,
    'x*$1',
  );

  return s;
}
