import type {
  GeometryAngle,
  GeometryAxes,
  GeometryCircle,
  GeometryEllipse,
  GeometryPoint,
  GeometryPolygon,
  GeometryScene,
  GeometrySegment,
  GeometryStrokeStyle,
  GeometryTextLabel,
  NotationMode,
  NumeralSystem,
} from '../../types/exam';
import { formatNumber } from '../math/rtlMapper';
import {
  computeSceneBounds,
  getAngleGeometry,
  getSegmentLabelCoords,
} from './scene';

export { getAngleGeometry, getSegmentLabelCoords };

function esc(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function strokeDashAttr(style?: GeometryStrokeStyle): string {
  if (style === 'dashed') return 'stroke-dasharray="6 4"';
  if (style === 'dotted') return 'stroke-dasharray="2 3.5"';
  return '';
}

export function ellipseArcPath(el: GeometryEllipse): string {
  const startRad = ((el.startDeg ?? 0) * Math.PI) / 180;
  const endRad = ((el.endDeg ?? 180) * Math.PI) / 180;
  const x1 = el.cx + el.rx * Math.cos(startRad);
  const y1 = el.cy + el.ry * Math.sin(startRad);
  const x2 = el.cx + el.rx * Math.cos(endRad);
  const y2 = el.cy + el.ry * Math.sin(endRad);
  let diff = (el.endDeg ?? 180) - (el.startDeg ?? 0);
  while (diff < 0) diff += 360;
  while (diff > 360) diff -= 360;
  const largeArc = diff > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${el.rx} ${el.ry} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

function renderTicksAndParallel(seg: GeometrySegment, a: GeometryPoint, b: GeometryPoint): string {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 10) return '';
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const stroke = seg.stroke ?? '#0f172a';
  const out: string[] = [];

  const tickCount = seg.ticks ?? 0;
  if (tickCount > 0) {
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const spacing = 4.5;
    const halfTick = 5;
    const startIdx = -((tickCount - 1) / 2);
    for (let i = 0; i < tickCount; i += 1) {
      const shift = (startIdx + i) * spacing;
      const cx = mx + ux * shift;
      const cy = my + uy * shift;
      out.push(
        `<line x1="${(cx - nx * halfTick).toFixed(1)}" y1="${(cy - ny * halfTick).toFixed(1)}" x2="${(cx + nx * halfTick).toFixed(1)}" y2="${(cy + ny * halfTick).toFixed(1)}" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round" />`,
      );
    }
  }

  const parCount = seg.parallel ?? 0;
  if (parCount > 0) {
    // Place chevrons at 36% along segment so they don't collide with center ticks
    const tBase = tickCount > 0 ? 0.34 : 0.5;
    const spacing = 5.5;
    const startIdx = -((parCount - 1) / 2);
    for (let i = 0; i < parCount; i += 1) {
      const shift = (startIdx + i) * spacing;
      const cx = a.x + dx * tBase + ux * shift;
      const cy = a.y + dy * tBase + uy * shift;
      const tipX = cx + ux * 4.5;
      const tipY = cy + uy * 4.5;
      const w1x = cx - ux * 3 + nx * 4.5;
      const w1y = cy - uy * 3 + ny * 4.5;
      const w2x = cx - ux * 3 - nx * 4.5;
      const w2y = cy - uy * 3 - ny * 4.5;
      out.push(
        `<polyline points="${w1x.toFixed(1)},${w1y.toFixed(1)} ${tipX.toFixed(1)},${tipY.toFixed(1)} ${w2x.toFixed(1)},${w2y.toFixed(1)}" fill="none" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />`,
      );
    }
  }

  return out.join('');
}

function renderAxes(
  ax: GeometryAxes,
  numeralSystem: NumeralSystem,
  markerEndId: string,
  markerStartId: string,
): string {
  const out: string[] = [];
  const left = ax.originX + ax.xMin * ax.stepPx;
  const right = ax.originX + ax.xMax * ax.stepPx;
  const top = ax.originY - ax.yMax * ax.stepPx;
  const bottom = ax.originY - ax.yMin * ax.stepPx;

  if (ax.showGrid) {
    for (let x = ax.xMin; x <= ax.xMax; x += 1) {
      const px = ax.originX + x * ax.stepPx;
      out.push(
        `<line x1="${px}" y1="${top}" x2="${px}" y2="${bottom}" stroke="#e2e8f0" stroke-width="1" />`,
      );
    }
    for (let y = ax.yMin; y <= ax.yMax; y += 1) {
      const py = ax.originY - y * ax.stepPx;
      out.push(
        `<line x1="${left}" y1="${py}" x2="${right}" y2="${py}" stroke="#e2e8f0" stroke-width="1" />`,
      );
    }
  }

  // X and Y axes
  out.push(
    `<line x1="${left - 10}" y1="${ax.originY}" x2="${right + 12}" y2="${ax.originY}" stroke="#334155" stroke-width="1.6" marker-start="url(#${markerStartId})" marker-end="url(#${markerEndId})" />`,
  );
  out.push(
    `<line x1="${ax.originX}" y1="${bottom + 10}" x2="${ax.originX}" y2="${top - 12}" stroke="#334155" stroke-width="1.6" marker-start="url(#${markerStartId})" marker-end="url(#${markerEndId})" />`,
  );

  // Axis ticks & numbers
  for (let x = ax.xMin; x <= ax.xMax; x += 1) {
    if (x === 0) continue;
    const px = ax.originX + x * ax.stepPx;
    out.push(
      `<line x1="${px}" y1="${ax.originY - 3}" x2="${px}" y2="${ax.originY + 3}" stroke="#334155" stroke-width="1.2" />`,
    );
    if (ax.showNumbers) {
      out.push(
        `<text x="${px}" y="${ax.originY + 14}" text-anchor="middle" font-size="10" fill="#475569">${esc(formatNumber(String(x), numeralSystem))}</text>`,
      );
    }
  }
  for (let y = ax.yMin; y <= ax.yMax; y += 1) {
    if (y === 0) continue;
    const py = ax.originY - y * ax.stepPx;
    out.push(
      `<line x1="${ax.originX - 3}" y1="${py}" x2="${ax.originX + 3}" y2="${py}" stroke="#334155" stroke-width="1.2" />`,
    );
    if (ax.showNumbers) {
      out.push(
        `<text x="${ax.originX - 8}" y="${py + 3.5}" text-anchor="end" font-size="10" fill="#475569">${esc(formatNumber(String(y), numeralSystem))}</text>`,
      );
    }
  }

  if (ax.xLabel) {
    out.push(
      `<text x="${right + 18}" y="${ax.originY + 4}" text-anchor="start" font-size="12.5" font-weight="700" fill="#0f172a">${esc(ax.xLabel)}</text>`,
    );
  }
  if (ax.yLabel) {
    out.push(
      `<text x="${ax.originX}" y="${top - 18}" text-anchor="middle" font-size="12.5" font-weight="700" fill="#0f172a">${esc(ax.yLabel)}</text>`,
    );
  }

  return out.join('');
}

function renderSegment(
  seg: GeometrySegment,
  ptMap: Map<string, GeometryPoint>,
  numeralSystem: NumeralSystem,
  markerEndId: string,
  markerStartId: string,
): string {
  const a = ptMap.get(seg.p1);
  const b = ptMap.get(seg.p2);
  if (!a || !b) return '';

  const stroke = seg.stroke ?? '#0f172a';
  const sw = seg.strokeWidth ?? 2;
  const dash = strokeDashAttr(seg.style);
  const mStart =
    seg.arrows === 'start' || seg.arrows === 'both'
      ? `marker-start="url(#${markerStartId})"`
      : '';
  const mEnd =
    seg.arrows === 'end' || seg.arrows === 'both'
      ? `marker-end="url(#${markerEndId})"`
      : '';

  const lineSvg = `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" ${dash} ${mStart} ${mEnd} />`;
  const marksSvg = renderTicksAndParallel(seg, a, b);

  let labelSvg = '';
  if (seg.label && seg.label.trim() !== '') {
    const pos = getSegmentLabelCoords(a, b, seg.labelOffset);
    const formatted = esc(formatNumber(seg.label, numeralSystem));
    labelSvg = `<text x="${pos.x.toFixed(1)}" y="${pos.y.toFixed(1)}" text-anchor="middle" dominant-baseline="middle" font-size="12.5" font-weight="600" fill="#0f172a" stroke="#ffffff" stroke-width="3" paint-order="stroke">${formatted}</text>`;
  }

  return `${lineSvg}${marksSvg}${labelSvg}`;
}

function renderPolygon(poly: GeometryPolygon, ptMap: Map<string, GeometryPoint>): string {
  const pts = poly.points
    .map((pid) => ptMap.get(pid))
    .filter((p): p is GeometryPoint => Boolean(p));
  if (pts.length < 3) return '';
  const ptsAttr = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const stroke = poly.stroke ?? '#0f172a';
  const sw = poly.strokeWidth ?? 2;
  const fill = poly.fill ?? 'rgba(30, 64, 175, 0.06)';
  const dash = strokeDashAttr(poly.style);
  return `<polygon points="${ptsAttr}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" ${dash} />`;
}

function renderCircle(c: GeometryCircle, ptMap: Map<string, GeometryPoint>): string {
  const center = ptMap.get(c.center);
  if (!center) return '';
  const stroke = c.stroke ?? '#0f172a';
  const sw = c.strokeWidth ?? 2;
  const fill = c.fill ?? 'none';
  const dash = strokeDashAttr(c.style);
  const circleSvg = `<circle cx="${center.x.toFixed(1)}" cy="${center.y.toFixed(1)}" r="${c.radius}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" ${dash} />`;
  const dotSvg = c.showCenter
    ? `<circle cx="${center.x.toFixed(1)}" cy="${center.y.toFixed(1)}" r="3.2" fill="${stroke}" />`
    : '';
  return `${circleSvg}${dotSvg}`;
}

function renderEllipse(el: GeometryEllipse): string {
  const stroke = el.stroke ?? '#0f172a';
  const sw = el.strokeWidth ?? 2;
  const fill = el.fill ?? 'none';
  const dash = strokeDashAttr(el.style);
  if (el.startDeg !== undefined && el.endDeg !== undefined) {
    const d = ellipseArcPath(el);
    return `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" ${dash} />`;
  }
  return `<ellipse cx="${el.cx.toFixed(1)}" cy="${el.cy.toFixed(1)}" rx="${el.rx}" ry="${el.ry}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" ${dash} />`;
}

function renderAngle(
  ang: GeometryAngle,
  ptMap: Map<string, GeometryPoint>,
  numeralSystem: NumeralSystem,
): string {
  const p1 = ptMap.get(ang.p1);
  const v = ptMap.get(ang.vertex);
  const p2 = ptMap.get(ang.p2);
  if (!p1 || !v || !p2) return '';

  const color = ang.color ?? '#0f766e';
  const r = ang.radius ?? (ang.kind === 'right' ? 14 : 24);
  const out: string[] = [];

  if (ang.kind === 'right') {
    const u1x = p1.x - v.x;
    const u1y = p1.y - v.y;
    const l1 = Math.hypot(u1x, u1y) || 1;
    const u2x = p2.x - v.x;
    const u2y = p2.y - v.y;
    const l2 = Math.hypot(u2x, u2y) || 1;
    const a1x = (u1x / l1) * r;
    const a1y = (u1y / l1) * r;
    const a2x = (u2x / l2) * r;
    const a2y = (u2y / l2) * r;
    const c1x = v.x + a1x;
    const c1y = v.y + a1y;
    const c2x = v.x + a1x + a2x;
    const c2y = v.y + a1y + a2y;
    const c3x = v.x + a2x;
    const c3y = v.y + a2y;
    out.push(
      `<polyline data-angle-kind="right" points="${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${c3x.toFixed(1)},${c3y.toFixed(1)}" fill="none" stroke="${color}" stroke-width="1.6" />`,
    );
  } else {
    const g = getAngleGeometry(p1, v, p2, r);
    if (ang.kind === 'sector') {
      out.push(
        `<path data-angle-kind="sector" d="M ${v.x.toFixed(1)} ${v.y.toFixed(1)} L ${g.x1.toFixed(1)} ${g.y1.toFixed(1)} A ${r} ${r} 0 ${g.largeArc} ${g.sweep} ${g.x2.toFixed(1)} ${g.y2.toFixed(1)} Z" fill="rgba(15, 118, 110, 0.14)" stroke="${color}" stroke-width="1.5" />`,
      );
    } else {
      out.push(
        `<path data-angle-kind="${ang.kind}" d="M ${g.x1.toFixed(1)} ${g.y1.toFixed(1)} A ${r} ${r} 0 ${g.largeArc} ${g.sweep} ${g.x2.toFixed(1)} ${g.y2.toFixed(1)}" fill="none" stroke="${color}" stroke-width="1.6" />`,
      );
      if (ang.kind === 'double-arc') {
        const g2 = getAngleGeometry(p1, v, p2, r + 5);
        out.push(
          `<path d="M ${g2.x1.toFixed(1)} ${g2.y1.toFixed(1)} A ${r + 5} ${r + 5} 0 ${g2.largeArc} ${g2.sweep} ${g2.x2.toFixed(1)} ${g2.y2.toFixed(1)}" fill="none" stroke="${color}" stroke-width="1.4" />`,
        );
      }
    }
  }

  if (ang.label && ang.label.trim() !== '') {
    const g = getAngleGeometry(p1, v, p2, r);
    const labelDist = r + (ang.kind === 'double-arc' ? 17 : 13);
    const lx = v.x + labelDist * Math.cos(g.midAngle) + (ang.labelOffset?.dx ?? 0);
    const ly = v.y + labelDist * Math.sin(g.midAngle) + (ang.labelOffset?.dy ?? 0);
    out.push(
      `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" dominant-baseline="middle" font-size="11.5" font-weight="700" fill="${color}" stroke="#ffffff" stroke-width="2.6" paint-order="stroke">${esc(formatNumber(ang.label, numeralSystem))}</text>`,
    );
  }

  return out.join('');
}

function renderLabel(lbl: GeometryTextLabel, numeralSystem: NumeralSystem): string {
  const fontSize = lbl.fontSize ?? 13;
  const weight = lbl.bold ? '700' : '600';
  const color = lbl.color ?? '#0f172a';
  return `<text x="${lbl.x.toFixed(1)}" y="${lbl.y.toFixed(1)}" text-anchor="middle" dominant-baseline="middle" font-size="${fontSize}" font-weight="${weight}" fill="${color}" stroke="#ffffff" stroke-width="2.8" paint-order="stroke">${esc(formatNumber(lbl.text, numeralSystem))}</text>`;
}

export function renderGeometrySceneSvg(
  scene: GeometryScene,
  _notationMode: NotationMode,
  numeralSystem: NumeralSystem,
  options?: { widthPx?: number; heightPx?: number; uid?: string },
): string {
  const bounds = computeSceneBounds(scene);
  const uid = (options?.uid ?? 'g').replace(/[^a-zA-Z0-9_-]/g, '');
  const markerEndId = `arr-end-${uid}`;
  const markerStartId = `arr-start-${uid}`;

  const ptMap = new Map(scene.points.map((p) => [p.id, p]));

  const axesParts: string[] = [];
  const polygonParts: string[] = [];
  const shapeParts: string[] = [];
  const angleParts: string[] = [];
  const segmentParts: string[] = [];
  const labelParts: string[] = [];

  for (const el of scene.elements) {
    switch (el.type) {
      case 'axes':
        axesParts.push(renderAxes(el, numeralSystem, markerEndId, markerStartId));
        break;
      case 'polygon':
        polygonParts.push(renderPolygon(el, ptMap));
        break;
      case 'circle':
        shapeParts.push(renderCircle(el, ptMap));
        break;
      case 'ellipse':
        shapeParts.push(renderEllipse(el));
        break;
      case 'angle':
        angleParts.push(renderAngle(el, ptMap, numeralSystem));
        break;
      case 'segment':
        segmentParts.push(renderSegment(el, ptMap, numeralSystem, markerEndId, markerStartId));
        break;
      case 'label':
        labelParts.push(renderLabel(el, numeralSystem));
        break;
    }
  }

  const pointDots = scene.points
    .filter((p) => p.visible)
    .map(
      (p) =>
        `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.4" fill="#0f172a" stroke="#ffffff" stroke-width="1" />`,
    )
    .join('');

  const wPx = options?.widthPx ? Math.round(options.widthPx) : undefined;
  const hPx = wPx
    ? Math.max(40, Math.round((wPx * bounds.height) / Math.max(1, bounds.width)))
    : undefined;
  const wAttr = wPx ? ` width="${wPx}"` : '';
  const hAttr = hPx ? ` height="${hPx}"` : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${bounds.minX} ${bounds.minY} ${bounds.width} ${bounds.height}"${wAttr}${hAttr} style="font-family: 'Cairo', 'Amiri', sans-serif; direction: ltr;">
  <defs>
    <marker id="${markerEndId}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="context-stroke" />
    </marker>
    <marker id="${markerStartId}" viewBox="0 0 10 10" refX="2" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 10 1.5 L 1 5 L 10 8.5 z" fill="context-stroke" />
    </marker>
  </defs>
  ${axesParts.join('')}
  ${polygonParts.join('')}
  ${shapeParts.join('')}
  ${angleParts.join('')}
  ${segmentParts.join('')}
  ${pointDots}
  ${labelParts.join('')}
</svg>`;
}
