import type {
  AngleSymbolKind,
  GeometryAngleMark,
  GeometryBlock,
  GeometryTemplateId,
  NotationMode,
  NumeralSystem,
} from '../../types/exam';
import { formatNumber } from '../math/rtlMapper';

export interface GeometryParamDef {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  unit?: string;
}

export interface GeometryLabelSlot {
  key: string;
  title: string;
  defaultAr: string;
  defaultLat: string;
}

export interface GeometryAngleSlot {
  vertex: string;
  title: string;
  defaultKind: AngleSymbolKind;
  defaultEnabled: boolean;
  defaultShowValue?: boolean;
}

export interface GeometryTemplateDef {
  id: GeometryTemplateId;
  name: string;
  description: string;
  defaultParams: Record<string, number>;
  params: GeometryParamDef[];
  labelSlots: GeometryLabelSlot[];
  angleSlots: GeometryAngleSlot[];
}

export const GEOMETRY_TEMPLATES: GeometryTemplateDef[] = [
  {
    id: 'right-triangle',
    name: 'مثلث قائم الزاوية',
    description: 'مثلث قائم مع إظهار الوتر والزاوية القائمة والأطوال',
    defaultParams: { a: 6, b: 8 },
    params: [
      { key: 'a', label: 'القاعدة', min: 3, max: 15, step: 1, unit: 'سم' },
      { key: 'b', label: 'الارتفاع', min: 3, max: 15, step: 1, unit: 'سم' },
    ],
    labelSlots: [
      { key: 'A', title: 'الرأس العلوي', defaultAr: 'أ', defaultLat: 'A' },
      { key: 'B', title: 'رأس القائمة', defaultAr: 'ب', defaultLat: 'B' },
      { key: 'C', title: 'الرأس السفلي', defaultAr: 'ج', defaultLat: 'C' },
    ],
    angleSlots: [
      { vertex: 'B', title: 'الزاوية القائمة', defaultKind: 'right', defaultEnabled: true },
      { vertex: 'A', title: 'الزاوية العلوية', defaultKind: 'acute', defaultEnabled: true },
      { vertex: 'C', title: 'الزاوية السفلية', defaultKind: 'acute', defaultEnabled: true },
    ],
  },
  {
    id: 'isosceles-triangle',
    name: 'مثلث متساوي الساقين',
    description: 'مثلث متساوي الساقين مع علامات التطابق والزوايا',
    defaultParams: { base: 8, height: 6 },
    params: [
      { key: 'base', label: 'القاعدة', min: 4, max: 16, step: 1, unit: 'سم' },
      { key: 'height', label: 'الارتفاع', min: 3, max: 14, step: 1, unit: 'سم' },
    ],
    labelSlots: [
      { key: 'A', title: 'رأس المثلث', defaultAr: 'أ', defaultLat: 'A' },
      { key: 'B', title: 'القاعدة اليسرى', defaultAr: 'ب', defaultLat: 'B' },
      { key: 'C', title: 'القاعدة اليمنى', defaultAr: 'ج', defaultLat: 'C' },
    ],
    angleSlots: [
      { vertex: 'A', title: 'زاوية الرأس', defaultKind: 'acute', defaultEnabled: true },
      { vertex: 'B', title: 'زاوية القاعدة اليسرى', defaultKind: 'acute', defaultEnabled: true },
      { vertex: 'C', title: 'زاوية القاعدة اليمنى', defaultKind: 'acute', defaultEnabled: true },
    ],
  },
  {
    id: 'circle',
    name: 'دائرة وزاوية مركزية',
    description: 'دائرة بمركز ونصف قطر وزاوية قطاع مركزية',
    defaultParams: { radius: 5, angle: 60 },
    params: [
      { key: 'radius', label: 'نصف القطر', min: 2, max: 12, step: 1, unit: 'سم' },
      { key: 'angle', label: 'الزاوية المركزية', min: 20, max: 160, step: 5, unit: '°' },
    ],
    labelSlots: [
      { key: 'O', title: 'مركز الدائرة', defaultAr: 'م', defaultLat: 'O' },
      { key: 'A', title: 'نقطة البداية', defaultAr: 'أ', defaultLat: 'A' },
      { key: 'B', title: 'نقطة النهاية', defaultAr: 'ب', defaultLat: 'B' },
    ],
    angleSlots: [
      { vertex: 'O', title: 'الزاوية المركزية', defaultKind: 'sector', defaultEnabled: true },
    ],
  },
  {
    id: 'rectangle',
    name: 'مستطيل',
    description: 'مستطيل بأبعاد قابلة للتعديل وزوايا قائمة',
    defaultParams: { width: 10, height: 6 },
    params: [
      { key: 'width', label: 'الطول', min: 4, max: 16, step: 1, unit: 'سم' },
      { key: 'height', label: 'العرض', min: 3, max: 12, step: 1, unit: 'سم' },
    ],
    labelSlots: [
      { key: 'A', title: 'أعلى اليمين', defaultAr: 'أ', defaultLat: 'A' },
      { key: 'B', title: 'أعلى اليسار', defaultAr: 'ب', defaultLat: 'B' },
      { key: 'C', title: 'أسفل اليسار', defaultAr: 'ج', defaultLat: 'C' },
      { key: 'D', title: 'أسفل اليمين', defaultAr: 'د', defaultLat: 'D' },
    ],
    angleSlots: [
      { vertex: 'A', title: 'زاوية أعلى اليمين', defaultKind: 'right', defaultEnabled: true, defaultShowValue: false },
      { vertex: 'B', title: 'زاوية أعلى اليسار', defaultKind: 'right', defaultEnabled: true, defaultShowValue: false },
      { vertex: 'C', title: 'زاوية أسفل اليسار', defaultKind: 'right', defaultEnabled: true, defaultShowValue: false },
      { vertex: 'D', title: 'زاوية أسفل اليمين', defaultKind: 'right', defaultEnabled: true, defaultShowValue: false },
    ],
  },
  {
    id: 'parallel-transversal',
    name: 'متوازيان وقاطع',
    description: 'مستقيمان متوازيان يقطعهما مستقيم ثالث مع قياس الزوايا',
    defaultParams: { angle: 55 },
    params: [
      { key: 'angle', label: 'زاوية التقاطع', min: 25, max: 85, step: 5, unit: '°' },
    ],
    labelSlots: [
      { key: 'L1', title: 'المستقيم العلوي', defaultAr: 'ل١', defaultLat: 'L1' },
      { key: 'L2', title: 'المستقيم السفلي', defaultAr: 'ل٢', defaultLat: 'L2' },
    ],
    angleSlots: [
      { vertex: 'T1', title: 'الزاوية العليا الحادة', defaultKind: 'acute', defaultEnabled: true },
      { vertex: 'T1_SUPP', title: 'الزاوية العليا المنفرجة', defaultKind: 'obtuse', defaultEnabled: true },
      { vertex: 'T2', title: 'الزاوية السفلى المناظرة', defaultKind: 'acute', defaultEnabled: true },
    ],
  },
  {
    id: 'coordinate-plane',
    name: 'مستوى إحداثي ونقطة',
    description: 'شبكة إحداثية مع محوري س وص ونقطة قابلة للتحريك',
    defaultParams: { range: 5, px: 3, py: 4 },
    params: [
      { key: 'range', label: 'نطاق المحاور', min: 3, max: 8, step: 1 },
      { key: 'px', label: 'إحداثي س', min: -5, max: 5, step: 1 },
      { key: 'py', label: 'إحداثي ص', min: -5, max: 5, step: 1 },
    ],
    labelSlots: [
      { key: 'A', title: 'اسم النقطة', defaultAr: 'أ', defaultLat: 'A' },
    ],
    angleSlots: [
      { vertex: 'O', title: 'زاوية الاتجاه مع محور س', defaultKind: 'sector', defaultEnabled: false },
    ],
  },
];

export function getTemplateDef(id: GeometryTemplateId): GeometryTemplateDef {
  return (
    GEOMETRY_TEMPLATES.find((t) => t.id === id) ?? GEOMETRY_TEMPLATES[0]
  );
}

export function getDefaultLabel(
  slot: GeometryLabelSlot,
  notationMode: NotationMode,
): string {
  return notationMode === 'arabic' ? slot.defaultAr : slot.defaultLat;
}

export function getResolvedAngleMarks(block: GeometryBlock): GeometryAngleMark[] {
  const def = getTemplateDef(block.template);
  return def.angleSlots.map((slot) => {
    const existing = block.angleMarks?.find((m) => m.vertex === slot.vertex);
    if (existing) {
      return existing;
    }
    return {
      vertex: slot.vertex,
      enabled: slot.defaultEnabled,
      kind: slot.defaultKind,
      showValue: slot.defaultShowValue ?? true,
    };
  });
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolveLabel(
  block: GeometryBlock,
  key: string,
  notationMode: NotationMode,
): string {
  if (block.showLabels === false) {
    return '';
  }
  if (
    block.customLabels &&
    Object.prototype.hasOwnProperty.call(block.customLabels, key)
  ) {
    return block.customLabels[key].trim();
  }
  const def = getTemplateDef(block.template);
  const slot = def.labelSlots.find((s) => s.key === key);
  if (!slot) return '';
  return getDefaultLabel(slot, notationMode);
}

function resolveAngleText(
  mark: GeometryAngleMark,
  autoDeg: number,
  numeralSystem: NumeralSystem,
): string {
  if (mark.label !== undefined) {
    return formatNumber(mark.label.trim(), numeralSystem);
  }
  if (mark.showValue === false) {
    return '';
  }
  return `${fmt(autoDeg, numeralSystem)}°`;
}

function renderAngleMarker(opts: {
  vx: number;
  vy: number;
  a1: number;
  a2: number;
  kind: AngleSymbolKind;
  radius?: number;
  labelText?: string;
  font: string;
}): string {
  const { vx, vy, kind, labelText, font } = opts;
  const r = opts.radius ?? 22;

  let start = opts.a1;
  let delta = ((opts.a2 - start + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
  if (delta < 0) {
    start = opts.a2;
    delta = -delta;
  }
  const end = start + delta;
  const mid = start + delta / 2;
  const largeArc = delta > Math.PI ? 1 : 0;

  const pt = (rad: number, radius: number) => ({
    x: vx + radius * Math.cos(rad),
    y: vy + radius * Math.sin(rad),
  });

  const pieces: string[] = [];

  if (kind === 'right') {
    const s = Math.min(14, r * 0.65);
    const u1x = Math.cos(start);
    const u1y = Math.sin(start);
    const u2x = Math.cos(end);
    const u2y = Math.sin(end);
    const p1x = vx + s * u1x;
    const p1y = vy + s * u1y;
    const p2x = vx + s * (u1x + u2x);
    const p2y = vy + s * (u1y + u2y);
    const p3x = vx + s * u2x;
    const p3y = vy + s * u2y;
    pieces.push(
      `<polyline data-angle-kind="right" points="${p1x.toFixed(1)},${p1y.toFixed(1)} ${p2x.toFixed(1)},${p2y.toFixed(1)} ${p3x.toFixed(1)},${p3y.toFixed(1)}" fill="none" stroke="#0F766E" stroke-width="1.6"/>`,
    );
  } else if (kind === 'acute') {
    const p1 = pt(start, r);
    const p2 = pt(end, r);
    pieces.push(
      `<path data-angle-kind="acute" d="M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} A ${r} ${r} 0 ${largeArc} 1 ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}" fill="none" stroke="#0F766E" stroke-width="1.6"/>`,
    );
  } else if (kind === 'obtuse') {
    const rOuter = r + 4.5;
    const p1 = pt(start, r);
    const p2 = pt(end, r);
    const q1 = pt(start, rOuter);
    const q2 = pt(end, rOuter);
    pieces.push(
      `<g data-angle-kind="obtuse">` +
        `<path d="M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} A ${r} ${r} 0 ${largeArc} 1 ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}" fill="none" stroke="#0F766E" stroke-width="1.5"/>` +
        `<path d="M ${q1.x.toFixed(1)} ${q1.y.toFixed(1)} A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${q2.x.toFixed(1)} ${q2.y.toFixed(1)}" fill="none" stroke="#0F766E" stroke-width="1.5"/>` +
        `</g>`,
    );
  } else {
    // 'sector': general shaded angular sector wedge
    const rs = r + 3;
    const p1 = pt(start, rs);
    const p2 = pt(end, rs);
    pieces.push(
      `<path data-angle-kind="sector" d="M ${vx.toFixed(1)} ${vy.toFixed(1)} L ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} A ${rs} ${rs} 0 ${largeArc} 1 ${p2.x.toFixed(1)} ${p2.y.toFixed(1)} Z" fill="#CCFBF1" fill-opacity="0.78" stroke="#0F766E" stroke-width="1.6"/>`,
    );
  }

  if (labelText) {
    const labelDist =
      kind === 'obtuse' || kind === 'sector' ? r + 18 : r + 14;
    const lp = pt(mid, labelDist);
    pieces.push(
      `<text x="${lp.x.toFixed(1)}" y="${lp.y.toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="11" font-weight="600" fill="#0F766E" font-family="${font}">${escapeXml(labelText)}</text>`,
    );
  }

  return pieces.join('\n  ');
}

function fmt(val: number, sys: NumeralSystem, decimals = 1): string {
  const num = Number.isInteger(val) ? val : Number(val.toFixed(decimals));
  return formatNumber(num, sys);
}

function wrapSvg(width: number, height: number, body: string, ariaLabel: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${escapeXml(ariaLabel)}">
  <rect x="0" y="0" width="${width}" height="${height}" fill="#FFFFFF"/>
  ${body}
</svg>`;
}

/**
 * Generate a crisp, parameterized vector SVG for any of the 6 geometry templates.
 */
export function generateGeometrySvg(
  block: GeometryBlock,
  notationMode: NotationMode,
  numeralSystem: NumeralSystem,
): string {
  const w = Math.max(160, Math.min(600, Math.round(block.widthPx ?? 380)));
  const h = Math.max(110, Math.min(460, Math.round(block.heightPx ?? 250)));
  const isAr = notationMode === 'arabic';
  const unit = isAr ? 'سم' : 'cm';
  const font = 'IBM Plex Sans Arabic, Arial, sans-serif';
  const marks = getResolvedAngleMarks(block);
  const findMark = (vertex: string) => marks.find((m) => m.vertex === vertex);

  switch (block.template) {
    case 'right-triangle': {
      const a = Math.max(1, block.params.a ?? 6);
      const b = Math.max(1, block.params.b ?? 8);
      const c = Math.sqrt(a * a + b * b);

      const maxW = Math.max(60, w - 130);
      const maxH = Math.max(50, h - 85);
      const scale = Math.min(maxW / a, maxH / b);
      const drawW = a * scale;
      const drawH = b * scale;

      const bx = (w - drawW) / 2;
      const by = (h + drawH) / 2 - 10;
      const cx = bx + drawW;
      const cy = by;
      const ax = bx;
      const ay = by - drawH;

      const angleA = Math.round((Math.atan(a / b) * 180) / Math.PI);
      const angleC = 90 - angleA;

      const labelA = resolveLabel(block, 'A', notationMode);
      const labelB = resolveLabel(block, 'B', notationMode);
      const labelC = resolveLabel(block, 'C', notationMode);

      const parts: string[] = [
        `<polygon points="${ax.toFixed(1)},${ay.toFixed(1)} ${bx.toFixed(1)},${by.toFixed(1)} ${cx.toFixed(1)},${cy.toFixed(1)}" fill="#EFF6FF" stroke="#1D4ED8" stroke-width="2.2" stroke-linejoin="round"/>`,
      ];

      if (labelA) {
        parts.push(
          `<text x="${(ax - 13).toFixed(1)}" y="${(ay - 6).toFixed(1)}" text-anchor="middle" font-size="14" font-weight="700" fill="#0F172A" font-family="${font}">${escapeXml(labelA)}</text>`,
        );
      }
      if (labelB) {
        parts.push(
          `<text x="${(bx - 13).toFixed(1)}" y="${(by + 14).toFixed(1)}" text-anchor="middle" font-size="14" font-weight="700" fill="#0F172A" font-family="${font}">${escapeXml(labelB)}</text>`,
        );
      }
      if (labelC) {
        parts.push(
          `<text x="${(cx + 13).toFixed(1)}" y="${(cy + 14).toFixed(1)}" text-anchor="middle" font-size="14" font-weight="700" fill="#0F172A" font-family="${font}">${escapeXml(labelC)}</text>`,
        );
      }

      if (block.showDimensions) {
        parts.push(
          `<text x="${((bx + cx) / 2).toFixed(1)}" y="${(by + 20).toFixed(1)}" text-anchor="middle" font-size="12.5" font-weight="600" fill="#1E3A8A" font-family="${font}">${fmt(a, numeralSystem)} ${unit}</text>`,
          `<text x="${(bx - 15).toFixed(1)}" y="${((ay + by) / 2 + 4).toFixed(1)}" text-anchor="end" font-size="12.5" font-weight="600" fill="#1E3A8A" font-family="${font}">${fmt(b, numeralSystem)} ${unit}</text>`,
          `<text x="${((ax + cx) / 2 + 16).toFixed(1)}" y="${((ay + cy) / 2 - 8).toFixed(1)}" text-anchor="start" font-size="12.5" font-weight="600" fill="#0F766E" font-family="${font}">${fmt(c, numeralSystem, 1)} ${unit}</text>`,
        );
      }

      if (block.showAngles) {
        const rBase = Math.max(14, Math.min(22, drawW * 0.22, drawH * 0.22));
        const markB = findMark('B');
        if (markB?.enabled) {
          parts.push(
            renderAngleMarker({
              vx: bx,
              vy: by,
              a1: -Math.PI / 2,
              a2: 0,
              kind: markB.kind,
              radius: rBase,
              labelText: resolveAngleText(markB, 90, numeralSystem),
              font,
            }),
          );
        }

        const markA = findMark('A');
        if (markA?.enabled) {
          parts.push(
            renderAngleMarker({
              vx: ax,
              vy: ay,
              a1: Math.PI / 2,
              a2: Math.atan2(cy - ay, cx - ax),
              kind: markA.kind,
              radius: rBase,
              labelText: resolveAngleText(markA, angleA, numeralSystem),
              font,
            }),
          );
        }

        const markC = findMark('C');
        if (markC?.enabled) {
          parts.push(
            renderAngleMarker({
              vx: cx,
              vy: cy,
              a1: Math.PI,
              a2: Math.atan2(ay - cy, ax - cx),
              kind: markC.kind,
              radius: rBase,
              labelText: resolveAngleText(markC, angleC, numeralSystem),
              font,
            }),
          );
        }
      }

      return wrapSvg(w, h, parts.join('\n  '), 'مثلث قائم الزاوية');
    }

    case 'isosceles-triangle': {
      const base = Math.max(2, block.params.base ?? 8);
      const height = Math.max(2, block.params.height ?? 6);
      const side = Math.sqrt((base / 2) ** 2 + height ** 2);

      const scale = Math.min(Math.max(70, w - 120) / base, Math.max(50, h - 85) / height);
      const drawW = base * scale;
      const drawH = height * scale;

      const ax = w / 2;
      const ay = (h - drawH) / 2 - 4;
      const bx = ax - drawW / 2;
      const by = ay + drawH;
      const cx = ax + drawW / 2;
      const cy = by;

      const baseAngle = Math.round((Math.atan(height / (base / 2)) * 180) / Math.PI);
      const apexAngle = 180 - 2 * baseAngle;

      const midABx = (ax + bx) / 2;
      const midABy = (ay + by) / 2;
      const midACx = (ax + cx) / 2;
      const midACy = (ay + cy) / 2;

      const labelA = resolveLabel(block, 'A', notationMode);
      const labelB = resolveLabel(block, 'B', notationMode);
      const labelC = resolveLabel(block, 'C', notationMode);

      const parts: string[] = [
        `<polygon points="${ax.toFixed(1)},${ay.toFixed(1)} ${bx.toFixed(1)},${by.toFixed(1)} ${cx.toFixed(1)},${cy.toFixed(1)}" fill="#EFF6FF" stroke="#1D4ED8" stroke-width="2.2" stroke-linejoin="round"/>`,
        `<line x1="${ax.toFixed(1)}" y1="${ay.toFixed(1)}" x2="${ax.toFixed(1)}" y2="${by.toFixed(1)}" stroke="#94A3B8" stroke-width="1.3" stroke-dasharray="4 3"/>`,
        `<line x1="${(midABx - 5).toFixed(1)}" y1="${(midABy - 3).toFixed(1)}" x2="${(midABx + 5).toFixed(1)}" y2="${(midABy + 3).toFixed(1)}" stroke="#0F766E" stroke-width="2"/>`,
        `<line x1="${(midACx - 5).toFixed(1)}" y1="${(midACy + 3).toFixed(1)}" x2="${(midACx + 5).toFixed(1)}" y2="${(midACy - 3).toFixed(1)}" stroke="#0F766E" stroke-width="2"/>`,
      ];

      if (labelA) {
        parts.push(
          `<text x="${ax.toFixed(1)}" y="${(ay - 10).toFixed(1)}" text-anchor="middle" font-size="14" font-weight="700" fill="#0F172A" font-family="${font}">${escapeXml(labelA)}</text>`,
        );
      }
      if (labelB) {
        parts.push(
          `<text x="${(bx - 12).toFixed(1)}" y="${(by + 15).toFixed(1)}" text-anchor="middle" font-size="14" font-weight="700" fill="#0F172A" font-family="${font}">${escapeXml(labelB)}</text>`,
        );
      }
      if (labelC) {
        parts.push(
          `<text x="${(cx + 12).toFixed(1)}" y="${(cy + 15).toFixed(1)}" text-anchor="middle" font-size="14" font-weight="700" fill="#0F172A" font-family="${font}">${escapeXml(labelC)}</text>`,
        );
      }

      if (block.showDimensions) {
        parts.push(
          `<text x="${ax.toFixed(1)}" y="${(by + 21).toFixed(1)}" text-anchor="middle" font-size="12.5" font-weight="600" fill="#1E3A8A" font-family="${font}">${fmt(base, numeralSystem)} ${unit}</text>`,
          `<text x="${(midABx - 16).toFixed(1)}" y="${midABy.toFixed(1)}" text-anchor="end" font-size="12" font-weight="600" fill="#1E3A8A" font-family="${font}">${fmt(side, numeralSystem, 1)} ${unit}</text>`,
          `<text x="${(ax + 8).toFixed(1)}" y="${((ay + by) / 2 + 4).toFixed(1)}" text-anchor="start" font-size="11.5" fill="#475569" font-family="${font}">${fmt(height, numeralSystem)} ${unit}</text>`,
        );
      }

      if (block.showAngles) {
        const rBase = Math.max(14, Math.min(20, drawW * 0.16, drawH * 0.2));
        const markA = findMark('A');
        if (markA?.enabled) {
          parts.push(
            renderAngleMarker({
              vx: ax,
              vy: ay,
              a1: Math.atan2(by - ay, bx - ax),
              a2: Math.atan2(cy - ay, cx - ax),
              kind: markA.kind,
              radius: rBase,
              labelText: resolveAngleText(markA, apexAngle, numeralSystem),
              font,
            }),
          );
        }

        const markB = findMark('B');
        if (markB?.enabled) {
          parts.push(
            renderAngleMarker({
              vx: bx,
              vy: by,
              a1: Math.atan2(ay - by, ax - bx),
              a2: 0,
              kind: markB.kind,
              radius: rBase,
              labelText: resolveAngleText(markB, baseAngle, numeralSystem),
              font,
            }),
          );
        }

        const markC = findMark('C');
        if (markC?.enabled) {
          parts.push(
            renderAngleMarker({
              vx: cx,
              vy: cy,
              a1: Math.PI,
              a2: Math.atan2(ay - cy, ax - cx),
              kind: markC.kind,
              radius: rBase,
              labelText: resolveAngleText(markC, baseAngle, numeralSystem),
              font,
            }),
          );
        }
      }

      return wrapSvg(w, h, parts.join('\n  '), 'مثلث متساوي الساقين');
    }

    case 'circle': {
      const radiusVal = Math.max(1, block.params.radius ?? 5);
      const angleDeg = Math.min(175, Math.max(15, block.params.angle ?? 60));
      const rPx = Math.max(32, Math.min((w - 130) / 2, (h - 68) / 2));
      const cx = w / 2;
      const cy = h / 2 + 4;

      const rad = (angleDeg * Math.PI) / 180;
      const p1x = cx + rPx;
      const p1y = cy;
      const p2x = cx + rPx * Math.cos(-rad);
      const p2y = cy + rPx * Math.sin(-rad);

      const labelO = resolveLabel(block, 'O', notationMode);
      const labelA = resolveLabel(block, 'A', notationMode);
      const labelB = resolveLabel(block, 'B', notationMode);

      const markO = findMark('O');
      const showCentralSector =
        block.showAngles && markO?.enabled && markO.kind === 'sector';

      const parts: string[] = [
        `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${rPx.toFixed(1)}" fill="#EFF6FF" fill-opacity="0.55" stroke="#1D4ED8" stroke-width="2.2"/>`,
      ];

      if (showCentralSector) {
        parts.push(
          `<path d="M ${cx.toFixed(1)} ${cy.toFixed(1)} L ${p1x.toFixed(1)} ${p1y.toFixed(1)} A ${rPx.toFixed(1)} ${rPx.toFixed(1)} 0 0 0 ${p2x.toFixed(1)} ${p2y.toFixed(1)} Z" fill="#CCFBF1" fill-opacity="0.55" stroke="#0F766E" stroke-width="1.8"/>`,
        );
      } else {
        parts.push(
          `<line x1="${cx.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${p1x.toFixed(1)}" y2="${p1y.toFixed(1)}" stroke="#0F766E" stroke-width="1.8"/>`,
          `<line x1="${cx.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${p2x.toFixed(1)}" y2="${p2y.toFixed(1)}" stroke="#0F766E" stroke-width="1.8"/>`,
        );
      }

      if (block.showAngles && markO?.enabled) {
        parts.push(
          renderAngleMarker({
            vx: cx,
            vy: cy,
            a1: 0,
            a2: -rad,
            kind: markO.kind,
            radius: Math.max(16, Math.min(26, rPx * 0.36)),
            labelText: resolveAngleText(markO, angleDeg, numeralSystem),
            font,
          }),
        );
      }

      parts.push(
        `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="3.5" fill="#0F172A"/>`,
        `<circle cx="${p1x.toFixed(1)}" cy="${p1y.toFixed(1)}" r="3" fill="#1D4ED8"/>`,
        `<circle cx="${p2x.toFixed(1)}" cy="${p2y.toFixed(1)}" r="3" fill="#1D4ED8"/>`,
      );

      if (labelO) {
        parts.push(
          `<text x="${(cx - 12).toFixed(1)}" y="${(cy + 14).toFixed(1)}" text-anchor="middle" font-size="13.5" font-weight="700" fill="#0F172A" font-family="${font}">${escapeXml(labelO)}</text>`,
        );
      }
      if (labelA) {
        parts.push(
          `<text x="${(p1x + 14).toFixed(1)}" y="${(p1y + 4).toFixed(1)}" text-anchor="middle" font-size="13.5" font-weight="700" fill="#0F172A" font-family="${font}">${escapeXml(labelA)}</text>`,
        );
      }
      if (labelB) {
        parts.push(
          `<text x="${(p2x + 10).toFixed(1)}" y="${(p2y - 8).toFixed(1)}" text-anchor="middle" font-size="13.5" font-weight="700" fill="#0F172A" font-family="${font}">${escapeXml(labelB)}</text>`,
        );
      }

      if (block.showDimensions) {
        const rLabel = isAr
          ? `نق = ${fmt(radiusVal, numeralSystem)} ${unit}`
          : `r = ${fmt(radiusVal, numeralSystem)} ${unit}`;
        parts.push(
          `<text x="${((cx + p1x) / 2).toFixed(1)}" y="${(cy + 18).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="600" fill="#1E3A8A" font-family="${font}">${rLabel}</text>`,
        );
      }

      return wrapSvg(w, h, parts.join('\n  '), 'دائرة وزاوية مركزية');
    }

    case 'rectangle': {
      const rw = Math.max(2, block.params.width ?? 10);
      const rh = Math.max(2, block.params.height ?? 6);
      const scale = Math.min(Math.max(70, w - 125) / rw, Math.max(45, h - 85) / rh);
      const drawW = rw * scale;
      const drawH = rh * scale;

      const x0 = (w - drawW) / 2;
      const y0 = (h - drawH) / 2 - 4;

      const labelA = resolveLabel(block, 'A', notationMode);
      const labelB = resolveLabel(block, 'B', notationMode);
      const labelC = resolveLabel(block, 'C', notationMode);
      const labelD = resolveLabel(block, 'D', notationMode);

      const parts: string[] = [
        `<rect x="${x0.toFixed(1)}" y="${y0.toFixed(1)}" width="${drawW.toFixed(1)}" height="${drawH.toFixed(1)}" fill="#EFF6FF" stroke="#1D4ED8" stroke-width="2.2"/>`,
      ];

      if (labelA) {
        parts.push(
          `<text x="${(x0 + drawW + 12).toFixed(1)}" y="${(y0 - 4).toFixed(1)}" text-anchor="middle" font-size="14" font-weight="700" fill="#0F172A" font-family="${font}">${escapeXml(labelA)}</text>`,
        );
      }
      if (labelB) {
        parts.push(
          `<text x="${(x0 - 12).toFixed(1)}" y="${(y0 - 4).toFixed(1)}" text-anchor="middle" font-size="14" font-weight="700" fill="#0F172A" font-family="${font}">${escapeXml(labelB)}</text>`,
        );
      }
      if (labelC) {
        parts.push(
          `<text x="${(x0 - 12).toFixed(1)}" y="${(y0 + drawH + 14).toFixed(1)}" text-anchor="middle" font-size="14" font-weight="700" fill="#0F172A" font-family="${font}">${escapeXml(labelC)}</text>`,
        );
      }
      if (labelD) {
        parts.push(
          `<text x="${(x0 + drawW + 12).toFixed(1)}" y="${(y0 + drawH + 14).toFixed(1)}" text-anchor="middle" font-size="14" font-weight="700" fill="#0F172A" font-family="${font}">${escapeXml(labelD)}</text>`,
        );
      }

      if (block.showAngles) {
        const rCorner = Math.max(12, Math.min(20, drawW * 0.16, drawH * 0.22));
        const corners: Array<{
          vertex: string;
          vx: number;
          vy: number;
          a1: number;
          a2: number;
        }> = [
          { vertex: 'A', vx: x0 + drawW, vy: y0, a1: Math.PI / 2, a2: Math.PI },
          { vertex: 'B', vx: x0, vy: y0, a1: 0, a2: Math.PI / 2 },
          { vertex: 'C', vx: x0, vy: y0 + drawH, a1: -Math.PI / 2, a2: 0 },
          { vertex: 'D', vx: x0 + drawW, vy: y0 + drawH, a1: Math.PI, a2: -Math.PI / 2 },
        ];
        for (const c of corners) {
          const mark = findMark(c.vertex);
          if (mark?.enabled) {
            parts.push(
              renderAngleMarker({
                vx: c.vx,
                vy: c.vy,
                a1: c.a1,
                a2: c.a2,
                kind: mark.kind,
                radius: rCorner,
                labelText: resolveAngleText(mark, 90, numeralSystem),
                font,
              }),
            );
          }
        }
      }

      if (block.showDimensions) {
        parts.push(
          `<text x="${(x0 + drawW / 2).toFixed(1)}" y="${(y0 + drawH + 20).toFixed(1)}" text-anchor="middle" font-size="12.5" font-weight="600" fill="#1E3A8A" font-family="${font}">${fmt(rw, numeralSystem)} ${unit}</text>`,
          `<text x="${(x0 - 16).toFixed(1)}" y="${(y0 + drawH / 2 + 4).toFixed(1)}" text-anchor="end" font-size="12.5" font-weight="600" fill="#1E3A8A" font-family="${font}">${fmt(rh, numeralSystem)} ${unit}</text>`,
        );
      }

      return wrapSvg(w, h, parts.join('\n  '), 'مستطيل');
    }

    case 'parallel-transversal': {
      const angle = Math.min(85, Math.max(25, block.params.angle ?? 55));
      const supp = 180 - angle;
      const y1 = Math.round(h * 0.32);
      const y2 = Math.round(h * 0.7);
      const xStart = 42;
      const xEnd = w - 42;

      const midX = w / 2;
      const midY = (y1 + y2) / 2;
      const rad = (angle * Math.PI) / 180;
      const dxPerY = 1 / Math.tan(rad);

      const topY = 22;
      const botY = h - 22;
      const topX = midX + (midY - topY) * dxPerY;
      const botX = midX - (botY - midY) * dxPerY;

      const ix1 = midX + (midY - y1) * dxPerY;
      const ix2 = midX + (midY - y2) * dxPerY;

      const labelL1 = resolveLabel(block, 'L1', notationMode);
      const labelL2 = resolveLabel(block, 'L2', notationMode);

      const parts: string[] = [
        `<line x1="${xStart}" y1="${y1}" x2="${xEnd}" y2="${y1}" stroke="#1D4ED8" stroke-width="2.2"/>`,
        `<line x1="${xStart}" y1="${y2}" x2="${xEnd}" y2="${y2}" stroke="#1D4ED8" stroke-width="2.2"/>`,
        `<polyline points="${xStart + 26},${y1 - 5} ${xStart + 34},${y1} ${xStart + 26},${y1 + 5}" fill="none" stroke="#1D4ED8" stroke-width="1.8"/>`,
        `<polyline points="${xStart + 26},${y2 - 5} ${xStart + 34},${y2} ${xStart + 26},${y2 + 5}" fill="none" stroke="#1D4ED8" stroke-width="1.8"/>`,
        `<line x1="${botX.toFixed(1)}" y1="${botY}" x2="${topX.toFixed(1)}" y2="${topY}" stroke="#0F766E" stroke-width="2.2"/>`,
      ];

      if (labelL1) {
        parts.push(
          `<text x="${xStart - 16}" y="${y1 + 4}" text-anchor="middle" font-size="13" font-weight="700" fill="#1E3A8A" font-family="${font}">${escapeXml(labelL1)}</text>`,
        );
      }
      if (labelL2) {
        parts.push(
          `<text x="${xStart - 16}" y="${y2 + 4}" text-anchor="middle" font-size="13" font-weight="700" fill="#1E3A8A" font-family="${font}">${escapeXml(labelL2)}</text>`,
        );
      }

      if (block.showAngles) {
        const rArc = Math.max(16, Math.min(24, (y2 - y1) * 0.28));
        const mT1 = findMark('T1');
        if (mT1?.enabled) {
          parts.push(
            renderAngleMarker({
              vx: ix1,
              vy: y1,
              a1: 0,
              a2: -rad,
              kind: mT1.kind,
              radius: rArc,
              labelText: resolveAngleText(mT1, angle, numeralSystem),
              font,
            }),
          );
        }

        const mT1Supp = findMark('T1_SUPP');
        if (mT1Supp?.enabled) {
          parts.push(
            renderAngleMarker({
              vx: ix1,
              vy: y1,
              a1: -rad,
              a2: Math.PI,
              kind: mT1Supp.kind,
              radius: rArc,
              labelText: resolveAngleText(mT1Supp, supp, numeralSystem),
              font,
            }),
          );
        }

        const mT2 = findMark('T2');
        if (mT2?.enabled) {
          parts.push(
            renderAngleMarker({
              vx: ix2,
              vy: y2,
              a1: 0,
              a2: -rad,
              kind: mT2.kind,
              radius: rArc,
              labelText: resolveAngleText(mT2, angle, numeralSystem),
              font,
            }),
          );
        }
      }

      return wrapSvg(w, h, parts.join('\n  '), 'مستقيمان متوازيان وقاطع');
    }

    case 'coordinate-plane': {
      const range = Math.max(3, Math.round(block.params.range ?? 5));
      const px = Math.max(-range, Math.min(range, block.params.px ?? 3));
      const py = Math.max(-range, Math.min(range, block.params.py ?? 4));

      const size = Math.max(96, Math.min(w - 110, h - 54));
      const originX = w / 2;
      const originY = h / 2;
      const half = size / 2;
      const step = half / range;

      const toX = (x: number) => originX + x * step;
      const toY = (y: number) => originY - y * step;

      const grid: string[] = [];
      for (let i = -range; i <= range; i++) {
        const gx = toX(i);
        const gy = toY(i);
        grid.push(
          `<line x1="${gx.toFixed(1)}" y1="${(originY - half).toFixed(1)}" x2="${gx.toFixed(1)}" y2="${(originY + half).toFixed(1)}" stroke="#E2E8F0" stroke-width="1"/>`,
          `<line x1="${(originX - half).toFixed(1)}" y1="${gy.toFixed(1)}" x2="${(originX + half).toFixed(1)}" y2="${gy.toFixed(1)}" stroke="#E2E8F0" stroke-width="1"/>`,
        );
        if (i !== 0 && (range <= 5 || i % 2 === 0)) {
          grid.push(
            `<text x="${gx.toFixed(1)}" y="${(originY + 12).toFixed(1)}" text-anchor="middle" font-size="9" fill="#475569" font-family="${font}">${formatNumber(i, numeralSystem)}</text>`,
            `<text x="${(originX - 7).toFixed(1)}" y="${(gy + 3).toFixed(1)}" text-anchor="end" font-size="9" fill="#475569" font-family="${font}">${formatNumber(i, numeralSystem)}</text>`,
          );
        }
      }

      const ptX = toX(px);
      const ptY = toY(py);
      const xAxisName = isAr ? 'س' : 'x';
      const yAxisName = isAr ? 'ص' : 'y';
      const labelA = resolveLabel(block, 'A', notationMode);
      const coordsText = `(${formatNumber(px, numeralSystem)}، ${formatNumber(py, numeralSystem)})`;
      const ptLabel = labelA ? `${labelA} ${coordsText}` : coordsText;

      const parts: string[] = [
        `<rect x="${(originX - half).toFixed(1)}" y="${(originY - half).toFixed(1)}" width="${size.toFixed(1)}" height="${size.toFixed(1)}" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1"/>`,
        ...grid,
        `<line x1="${(originX - half - 8).toFixed(1)}" y1="${originY.toFixed(1)}" x2="${(originX + half + 10).toFixed(1)}" y2="${originY.toFixed(1)}" stroke="#334155" stroke-width="1.6"/>`,
        `<line x1="${originX.toFixed(1)}" y1="${(originY + half + 8).toFixed(1)}" x2="${originX.toFixed(1)}" y2="${(originY - half - 10).toFixed(1)}" stroke="#334155" stroke-width="1.6"/>`,
        `<text x="${(originX + half + 18).toFixed(1)}" y="${(originY + 4).toFixed(1)}" text-anchor="middle" font-size="13" font-weight="700" fill="#0F172A" font-family="${font}">${xAxisName}</text>`,
        `<text x="${originX.toFixed(1)}" y="${(originY - half - 14).toFixed(1)}" text-anchor="middle" font-size="13" font-weight="700" fill="#0F172A" font-family="${font}">${yAxisName}</text>`,
      ];

      if (block.showAngles && (px !== 0 || py !== 0)) {
        const markO = findMark('O');
        if (markO?.enabled) {
          const rayAngle = Math.atan2(ptY - originY, ptX - originX);
          const deg = Math.round((Math.atan2(Math.abs(py), Math.abs(px) < 1e-6 && py !== 0 ? 0 : px) * 180) / Math.PI);
          const absDeg = px >= 0 ? deg : 180 - Math.round((Math.atan2(Math.abs(py), Math.abs(px)) * 180) / Math.PI);
          parts.push(
            `<line x1="${originX.toFixed(1)}" y1="${originY.toFixed(1)}" x2="${ptX.toFixed(1)}" y2="${ptY.toFixed(1)}" stroke="#0F766E" stroke-width="1.5"/>`,
            renderAngleMarker({
              vx: originX,
              vy: originY,
              a1: 0,
              a2: rayAngle,
              kind: markO.kind,
              radius: Math.max(16, Math.min(24, half * 0.3)),
              labelText: resolveAngleText(markO, absDeg, numeralSystem),
              font,
            }),
          );
        }
      }

      if (block.showDimensions) {
        parts.push(
          `<line x1="${ptX.toFixed(1)}" y1="${ptY.toFixed(1)}" x2="${ptX.toFixed(1)}" y2="${originY.toFixed(1)}" stroke="#0F766E" stroke-width="1.3" stroke-dasharray="4 3"/>`,
          `<line x1="${ptX.toFixed(1)}" y1="${ptY.toFixed(1)}" x2="${originX.toFixed(1)}" y2="${ptY.toFixed(1)}" stroke="#0F766E" stroke-width="1.3" stroke-dasharray="4 3"/>`,
          `<circle cx="${ptX.toFixed(1)}" cy="${ptY.toFixed(1)}" r="4.8" fill="#1D4ED8" stroke="#FFFFFF" stroke-width="1.5"/>`,
          `<text x="${(ptX + (px >= 0 ? 10 : -10)).toFixed(1)}" y="${(ptY + (py >= 0 ? -10 : 16)).toFixed(1)}" text-anchor="${px >= 0 ? 'start' : 'end'}" font-size="11.5" font-weight="700" fill="#1E3A8A" font-family="${font}">${escapeXml(ptLabel)}</text>`,
        );
      } else if (labelA) {
        parts.push(
          `<circle cx="${ptX.toFixed(1)}" cy="${ptY.toFixed(1)}" r="4.8" fill="#1D4ED8" stroke="#FFFFFF" stroke-width="1.5"/>`,
          `<text x="${(ptX + (px >= 0 ? 10 : -10)).toFixed(1)}" y="${(ptY + (py >= 0 ? -10 : 16)).toFixed(1)}" text-anchor="${px >= 0 ? 'start' : 'end'}" font-size="12" font-weight="700" fill="#0F172A" font-family="${font}">${escapeXml(labelA)}</text>`,
        );
      }

      return wrapSvg(w, h, parts.join('\n  '), 'مستوى إحداثي');
    }
  }
}
