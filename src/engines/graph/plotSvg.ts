import { compile, type EvalFunction } from 'mathjs';
import type { GraphBlock, NotationMode, NumeralSystem } from '../../types/exam';
import { formatNumber } from '../math/rtlMapper';
import { normalizeArabicExpression } from './exprNormalizer';

export interface GraphRenderResult {
  svg: string;
  normalizedExpression: string;
  intercepts: {
    x: number[];
    y: number | null;
  };
  error?: string;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function chooseNiceStep(span: number, targetTicks = 6): number {
  const safeSpan = Math.max(Math.abs(span), 1e-6);
  const rawStep = safeSpan / targetTicks;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const normalized = rawStep / magnitude;
  if (normalized <= 1) return 1 * magnitude;
  if (normalized <= 2) return 2 * magnitude;
  if (normalized <= 5) return 5 * magnitude;
  return 10 * magnitude;
}

function formatTickValue(val: number, system: NumeralSystem): string {
  const rounded = Math.abs(val) < 1e-9 ? 0 : Number(val.toFixed(2));
  return formatNumber(rounded, system);
}

/**
 * Generate a clean, self-contained vector SVG plot for a 2D mathematical function.
 */
export function generateGraphSvg(
  block: GraphBlock,
  notationMode: NotationMode,
  numeralSystem: NumeralSystem,
): GraphRenderResult {
  const width = 460;
  const height = 300;
  const pad = { top: 22, right: 26, bottom: 28, left: 28 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const xMin = Number.isFinite(block.xMin) ? block.xMin : -6;
  const xMax = Number.isFinite(block.xMax) && block.xMax > xMin ? block.xMax : xMin + 12;
  const yMin = Number.isFinite(block.yMin) ? block.yMin : -6;
  const yMax = Number.isFinite(block.yMax) && block.yMax > yMin ? block.yMax : yMin + 12;

  const xSpan = xMax - xMin;
  const ySpan = yMax - yMin;

  const toSvgX = (x: number): number => pad.left + ((x - xMin) / xSpan) * plotW;
  const toSvgY = (y: number): number => pad.top + ((yMax - y) / ySpan) * plotH;

  const normalizedExpression = normalizeArabicExpression(block.expression);

  const evalPoint = (
    fn: EvalFunction | null,
    x: number,
  ): number | null => {
    if (!fn) return null;
    try {
      const res = fn.evaluate({ x });
      if (typeof res !== 'number' || !Number.isFinite(res)) return null;
      if (Math.abs(res) > 1e6) return null;
      return res;
    } catch {
      return null;
    }
  };

  let compiled: EvalFunction | null = null;
  let error: string | undefined;

  if (!normalizedExpression) {
    error = 'أدخل صيغة دالة للرسم';
  } else {
    try {
      const fn = compile(normalizedExpression);
      // Smoke evaluate at midpoint to catch syntax/unknown symbol errors early
      fn.evaluate({ x: (xMin + xMax) / 2 });
      compiled = fn;
    } catch (err) {
      compiled = null;
      error = err instanceof Error ? err.message : 'صيغة الدالة غير صالحة';
    }
  }

  // Build gridlines & ticks
  const xStep = chooseNiceStep(xSpan, 8);
  const yStep = chooseNiceStep(ySpan, 6);

  const gridLines: string[] = [];
  const tickLabels: string[] = [];

  const xZeroVisible = xMin <= 0 && xMax >= 0;
  const yZeroVisible = yMin <= 0 && yMax >= 0;
  const xAxisY = yZeroVisible ? toSvgY(0) : pad.top + plotH;
  const yAxisX = xZeroVisible ? toSvgX(0) : pad.left;

  const startX = Math.ceil(xMin / xStep) * xStep;
  for (let gx = startX; gx <= xMax + xStep * 0.001; gx += xStep) {
    const sx = toSvgX(gx);
    if (sx < pad.left - 1 || sx > pad.left + plotW + 1) continue;
    if (block.showGrid) {
      gridLines.push(
        `<line x1="${sx.toFixed(1)}" y1="${pad.top}" x2="${sx.toFixed(1)}" y2="${pad.top + plotH}" stroke="#E2E8F0" stroke-width="1"/>`,
      );
    }
    if (Math.abs(gx) > xStep * 0.05 || !xZeroVisible) {
      const label = formatTickValue(gx, numeralSystem);
      const labelY = Math.min(xAxisY + 14, height - 8);
      tickLabels.push(
        `<line x1="${sx.toFixed(1)}" y1="${(xAxisY - 3).toFixed(1)}" x2="${sx.toFixed(1)}" y2="${(xAxisY + 3).toFixed(1)}" stroke="#475569" stroke-width="1"/>`,
        `<text x="${sx.toFixed(1)}" y="${labelY.toFixed(1)}" text-anchor="middle" font-size="10.5" fill="#475569" font-family="IBM Plex Sans Arabic, Arial, sans-serif">${escapeXml(label)}</text>`,
      );
    }
  }

  const startY = Math.ceil(yMin / yStep) * yStep;
  for (let gy = startY; gy <= yMax + yStep * 0.001; gy += yStep) {
    const sy = toSvgY(gy);
    if (sy < pad.top - 1 || sy > pad.top + plotH + 1) continue;
    if (block.showGrid) {
      gridLines.push(
        `<line x1="${pad.left}" y1="${sy.toFixed(1)}" x2="${pad.left + plotW}" y2="${sy.toFixed(1)}" stroke="#E2E8F0" stroke-width="1"/>`,
      );
    }
    if (Math.abs(gy) > yStep * 0.05 || !yZeroVisible) {
      const label = formatTickValue(gy, numeralSystem);
      const labelX = Math.max(yAxisX - 7, 22);
      tickLabels.push(
        `<line x1="${(yAxisX - 3).toFixed(1)}" y1="${sy.toFixed(1)}" x2="${(yAxisX + 3).toFixed(1)}" y2="${sy.toFixed(1)}" stroke="#475569" stroke-width="1"/>`,
        `<text x="${labelX.toFixed(1)}" y="${(sy + 3.5).toFixed(1)}" text-anchor="end" font-size="10.5" fill="#475569" font-family="IBM Plex Sans Arabic, Arial, sans-serif">${escapeXml(label)}</text>`,
      );
    }
  }

  // Sample curve & detect intercepts
  const samples = 400;
  const dx = xSpan / samples;
  const pathSegments: string[] = [];
  let currentPoints: string[] = [];
  let prevX: number | null = null;
  let prevY: number | null = null;

  const xIntercepts: number[] = [];
  let yIntercept: number | null = null;

  const yMargin = ySpan * 0.25;
  const clampMinY = yMin - yMargin;
  const clampMaxY = yMax + yMargin;

  for (let i = 0; i <= samples; i++) {
    const x = xMin + i * dx;
    const y = evalPoint(compiled, x);

    if (y === null || y < clampMinY || y > clampMaxY) {
      if (currentPoints.length > 1) {
        pathSegments.push(`M ${currentPoints.join(' L ')}`);
      }
      currentPoints = [];
      prevX = x;
      prevY = null;
      continue;
    }

    // Asymptote discontinuity guard
    if (prevY !== null && Math.abs(y - prevY) > ySpan * 1.4) {
      if (currentPoints.length > 1) {
        pathSegments.push(`M ${currentPoints.join(' L ')}`);
      }
      currentPoints = [];
    } else if (prevX !== null && prevY !== null && compiled) {
      // Zero crossing detection for x-intercepts
      if (prevY === 0) {
        xIntercepts.push(prevX);
      } else if (prevY * y < 0) {
        // Refine root with 14 iterations of bisection
        let lo = prevX;
        let hi = x;
        let fLo = prevY;
        for (let iter = 0; iter < 14; iter++) {
          const mid = (lo + hi) / 2;
          const fMid = evalPoint(compiled, mid);
          if (fMid === null) break;
          if (Math.abs(fMid) < 1e-7) {
            lo = mid;
            hi = mid;
            break;
          }
          if (fLo * fMid <= 0) {
            hi = mid;
          } else {
            lo = mid;
            fLo = fMid;
          }
        }
        const root = Number(((lo + hi) / 2).toFixed(2));
        if (
          xIntercepts.length === 0 ||
          Math.abs(xIntercepts[xIntercepts.length - 1] - root) > dx * 1.5
        ) {
          xIntercepts.push(root);
        }
      }
    }

    currentPoints.push(`${toSvgX(x).toFixed(2)},${toSvgY(y).toFixed(2)}`);
    prevX = x;
    prevY = y;
  }

  if (currentPoints.length > 1) {
    pathSegments.push(`M ${currentPoints.join(' L ')}`);
  }

  if (xZeroVisible && compiled) {
    const y0 = evalPoint(compiled, 0);
    if (y0 !== null && y0 >= yMin && y0 <= yMax) {
      yIntercept = Number(y0.toFixed(2));
    }
  }

  // Intercept markers
  const interceptMarkers: string[] = [];
  if (block.showIntercepts) {
    for (const xr of xIntercepts) {
      const sx = toSvgX(xr);
      const sy = toSvgY(0);
      if (yZeroVisible) {
        const label = `(${formatTickValue(xr, numeralSystem)}، ${formatTickValue(0, numeralSystem)})`;
        interceptMarkers.push(
          `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="4.2" fill="#0F766E" stroke="#FFFFFF" stroke-width="1.5"/>`,
          `<text x="${sx.toFixed(1)}" y="${(sy - 8).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="600" fill="#115E59" font-family="IBM Plex Sans Arabic, Arial, sans-serif">${escapeXml(label)}</text>`,
        );
      }
    }
    if (yIntercept !== null && Math.abs(yIntercept) > 1e-3) {
      const sx = toSvgX(0);
      const sy = toSvgY(yIntercept);
      const label = `(${formatTickValue(0, numeralSystem)}، ${formatTickValue(yIntercept, numeralSystem)})`;
      interceptMarkers.push(
        `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="4.2" fill="#0F766E" stroke="#FFFFFF" stroke-width="1.5"/>`,
        `<text x="${(sx + 8).toFixed(1)}" y="${(sy + 4).toFixed(1)}" text-anchor="start" font-size="10.5" font-weight="600" fill="#115E59" font-family="IBM Plex Sans Arabic, Arial, sans-serif">${escapeXml(label)}</text>`,
      );
    }
  }

  const xAxisLabel = notationMode === 'arabic' ? 'س' : 'x';
  const yAxisLabel = notationMode === 'arabic' ? 'ص' : 'y';
  const clipId = `plot-clip-${Math.abs(Math.round(xMin * 100 + yMax * 17))}`;

  const arrowAttrs = block.showEndArrows
    ? ' marker-start="url(#curve-arrow)" marker-end="url(#curve-arrow)"'
    : '';
  const curvesSvg = pathSegments
    .map(
      (d) =>
        `<path d="${d}" fill="none" stroke="#1D4ED8" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"${arrowAttrs}/>`,
    )
    .join('\n  ');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="رسم بياني للدالة">
  <defs>
    <clipPath id="${clipId}">
      <rect x="${pad.left}" y="${pad.top}" width="${plotW}" height="${plotH}"/>
    </clipPath>
    <marker id="axis-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#334155"/>
    </marker>
    <marker id="curve-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">
      <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#1D4ED8"/>
    </marker>
  </defs>
  <rect x="0" y="0" width="${width}" height="${height}" fill="#FFFFFF"/>
  <rect x="${pad.left}" y="${pad.top}" width="${plotW}" height="${plotH}" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1"/>
  ${gridLines.join('\n  ')}
  <!-- Axes -->
  <line x1="${pad.left}" y1="${xAxisY.toFixed(1)}" x2="${pad.left + plotW}" y2="${xAxisY.toFixed(1)}" stroke="#334155" stroke-width="1.5" marker-end="url(#axis-arrow)"/>
  <line x1="${yAxisX.toFixed(1)}" y1="${pad.top + plotH}" x2="${yAxisX.toFixed(1)}" y2="${pad.top}" stroke="#334155" stroke-width="1.5" marker-end="url(#axis-arrow)"/>
  ${tickLabels.join('\n  ')}
  <text x="${pad.left + plotW + 10}" y="${(xAxisY + 4).toFixed(1)}" text-anchor="middle" font-size="13" font-weight="700" fill="#0F172A" font-family="IBM Plex Sans Arabic, Arial, sans-serif">${xAxisLabel}</text>
  <text x="${yAxisX.toFixed(1)}" y="${pad.top - 7}" text-anchor="middle" font-size="13" font-weight="700" fill="#0F172A" font-family="IBM Plex Sans Arabic, Arial, sans-serif">${yAxisLabel}</text>
  <g clip-path="url(#${clipId})">
    ${curvesSvg}
    ${interceptMarkers.join('\n    ')}
  </g>
</svg>`;

  return {
    svg,
    normalizedExpression,
    intercepts: { x: xIntercepts, y: yIntercept },
    error,
  };
}
