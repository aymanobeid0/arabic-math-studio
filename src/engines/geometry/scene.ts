import type {
  GeometryAxes,
  GeometryBlock,
  GeometryElement,
  GeometryPoint,
  GeometryScene,
  GeometryStarterId,
  NotationMode,
} from '../../types/exam';

export type GeometryStarterCategory = '2d' | '3d' | 'axes';

export interface GeometryStarterMeta {
  id: GeometryStarterId;
  name: string;
  category: GeometryStarterCategory;
  description: string;
}

export const DEFAULT_CANVAS_WIDTH = 640;
export const DEFAULT_CANVAS_HEIGHT = 420;

export const GEOMETRY_STARTERS: GeometryStarterMeta[] = [
  // 2D
  {
    id: 'right-triangle',
    name: 'مثلث قائم الزاوية',
    category: '2d',
    description: 'مثلث قائم برؤوس حرة وعلامة الزاوية القائمة',
  },
  {
    id: 'triangle',
    name: 'مثلث عام',
    category: '2d',
    description: 'مثلث بأضلاع وزوايا قابلة للسحب بحرية',
  },
  {
    id: 'isosceles-triangle',
    name: 'مثلث متساوي الساقين',
    category: '2d',
    description: 'مثلث متساوي الساقين مع شرطات التطابق',
  },
  {
    id: 'rectangle',
    name: 'مستطيل / مربع',
    category: '2d',
    description: 'رباعي بزوايا قائمة وقياسات مستقلة',
  },
  {
    id: 'parallelogram',
    name: 'متوازي أضلاع',
    category: '2d',
    description: 'أضلاع متقابلة متوازية وأسهم توازي',
  },
  {
    id: 'trapezoid',
    name: 'شبه منحرف',
    category: '2d',
    description: 'قاعدتان متوازيتان وارتفاع متقطع',
  },
  {
    id: 'rhombus',
    name: 'معين وأقطار',
    category: '2d',
    description: 'معين بأقطار متعامدة وعلامات تساوي الأضلاع',
  },
  {
    id: 'circle',
    name: 'دائرة وقطاع',
    category: '2d',
    description: 'دائرة مع المركز وأنصاف أقطار وزاوية مركزية',
  },
  {
    id: 'parallel-transversal',
    name: 'متوازيان وقاطع',
    category: '2d',
    description: 'مستقيمان متوازيان يقطعهما ثالث مع زوايا',
  },
  // 3D
  {
    id: 'cube',
    name: 'مكعب / متوازي مستطيلات',
    category: '3d',
    description: 'مجسم ثلاثي الأبعاد بأحرف ظاهرة ومتقطعة',
  },
  {
    id: 'cylinder',
    name: 'أسطوانة',
    category: '3d',
    description: 'أسطوانة دائرية قائمة مع الارتفاع ونصف القطر',
  },
  {
    id: 'cone',
    name: 'مخروط',
    category: '3d',
    description: 'مخروط دائري مع الراسم والارتفاع ونصف القطر',
  },
  {
    id: 'triangular-prism',
    name: 'منشور ثلاثي',
    category: '3d',
    description: 'منشور ثلاثي بقاعدتين مثلثيتين وأحرف متقطعة',
  },
  {
    id: 'pyramid',
    name: 'هرم رباعي',
    category: '3d',
    description: 'هرم بقاعدة رباعية وارتفاع متقطع',
  },
  // Axes
  {
    id: 'coordinate-plane',
    name: 'مستوى إحداثي',
    category: 'axes',
    description: 'شبكة ومحاور س/ص يمكنك الرسم الحر فوقها',
  },
];

let uidCounter = 0;
export function nextGeomId(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidCounter}`;
}

interface RawScene {
  points: GeometryPoint[];
  elements: GeometryElement[];
}

function lbl(notationMode: NotationMode, ar: string, lat: string): string {
  return notationMode === 'arabic' ? ar : lat;
}

function buildStarterRaw(
  starterId: GeometryStarterId,
  notationMode: NotationMode,
): RawScene {
  switch (starterId) {
    case 'right-triangle': {
      const pA = 'A';
      const pB = 'B';
      const pC = 'C';
      return {
        points: [
          { id: pA, x: 230, y: 105 },
          { id: pB, x: 230, y: 305 },
          { id: pC, x: 420, y: 305 },
        ],
        elements: [
          { id: 's1', type: 'segment', p1: pA, p2: pB, label: '6 سم' },
          { id: 's2', type: 'segment', p1: pB, p2: pC, label: '8 سم' },
          { id: 's3', type: 'segment', p1: pA, p2: pC, label: '10 سم' },
          { id: 'a1', type: 'angle', p1: pA, vertex: pB, p2: pC, kind: 'right' },
          { id: 'a2', type: 'angle', p1: pB, vertex: pC, p2: pA, kind: 'arc', label: '37°' },
          { id: 'lA', type: 'label', x: 224, y: 90, text: lbl(notationMode, 'أ', 'A'), bold: true, anchorPointId: pA },
          { id: 'lB', type: 'label', x: 214, y: 322, text: lbl(notationMode, 'ب', 'B'), bold: true, anchorPointId: pB },
          { id: 'lC', type: 'label', x: 434, y: 322, text: lbl(notationMode, 'ج', 'C'), bold: true, anchorPointId: pC },
        ],
      };
    }

    case 'triangle': {
      return {
        points: [
          { id: 'A', x: 300, y: 100 },
          { id: 'B', x: 185, y: 305 },
          { id: 'C', x: 445, y: 305 },
        ],
        elements: [
          { id: 's1', type: 'segment', p1: 'A', p2: 'B', label: '5 سم' },
          { id: 's2', type: 'segment', p1: 'B', p2: 'C', label: '9 سم' },
          { id: 's3', type: 'segment', p1: 'A', p2: 'C', label: '7 سم' },
          { id: 'a1', type: 'angle', p1: 'B', vertex: 'A', p2: 'C', kind: 'arc', label: '80°' },
          { id: 'lA', type: 'label', x: 300, y: 82, text: lbl(notationMode, 'أ', 'A'), bold: true, anchorPointId: 'A' },
          { id: 'lB', type: 'label', x: 170, y: 320, text: lbl(notationMode, 'ب', 'B'), bold: true, anchorPointId: 'B' },
          { id: 'lC', type: 'label', x: 460, y: 320, text: lbl(notationMode, 'ج', 'C'), bold: true, anchorPointId: 'C' },
        ],
      };
    }

    case 'isosceles-triangle': {
      return {
        points: [
          { id: 'A', x: 320, y: 95 },
          { id: 'B', x: 215, y: 305 },
          { id: 'C', x: 425, y: 305 },
        ],
        elements: [
          { id: 's1', type: 'segment', p1: 'A', p2: 'B', ticks: 1, label: '5 سم' },
          { id: 's2', type: 'segment', p1: 'A', p2: 'C', ticks: 1, label: '5 سم' },
          { id: 's3', type: 'segment', p1: 'B', p2: 'C', label: '6 سم' },
          { id: 'aB', type: 'angle', p1: 'A', vertex: 'B', p2: 'C', kind: 'arc', label: '65°' },
          { id: 'aC', type: 'angle', p1: 'B', vertex: 'C', p2: 'A', kind: 'arc', label: '65°' },
          { id: 'lA', type: 'label', x: 320, y: 78, text: lbl(notationMode, 'أ', 'A'), bold: true, anchorPointId: 'A' },
          { id: 'lB', type: 'label', x: 200, y: 320, text: lbl(notationMode, 'ب', 'B'), bold: true, anchorPointId: 'B' },
          { id: 'lC', type: 'label', x: 440, y: 320, text: lbl(notationMode, 'ج', 'C'), bold: true, anchorPointId: 'C' },
        ],
      };
    }

    case 'rectangle': {
      return {
        points: [
          { id: 'A', x: 430, y: 130 },
          { id: 'B', x: 210, y: 130 },
          { id: 'C', x: 210, y: 290 },
          { id: 'D', x: 430, y: 290 },
        ],
        elements: [
          { id: 's1', type: 'segment', p1: 'A', p2: 'B', ticks: 2, label: '10 سم' },
          { id: 's2', type: 'segment', p1: 'B', p2: 'C', ticks: 1, label: '6 سم' },
          { id: 's3', type: 'segment', p1: 'C', p2: 'D', ticks: 2 },
          { id: 's4', type: 'segment', p1: 'D', p2: 'A', ticks: 1 },
          { id: 'aC', type: 'angle', p1: 'B', vertex: 'C', p2: 'D', kind: 'right' },
          { id: 'aD', type: 'angle', p1: 'C', vertex: 'D', p2: 'A', kind: 'right' },
          { id: 'lA', type: 'label', x: 444, y: 120, text: lbl(notationMode, 'أ', 'A'), bold: true, anchorPointId: 'A' },
          { id: 'lB', type: 'label', x: 196, y: 120, text: lbl(notationMode, 'ب', 'B'), bold: true, anchorPointId: 'B' },
          { id: 'lC', type: 'label', x: 196, y: 306, text: lbl(notationMode, 'ج', 'C'), bold: true, anchorPointId: 'C' },
          { id: 'lD', type: 'label', x: 444, y: 306, text: lbl(notationMode, 'د', 'D'), bold: true, anchorPointId: 'D' },
        ],
      };
    }

    case 'parallelogram': {
      return {
        points: [
          { id: 'A', x: 445, y: 130 },
          { id: 'B', x: 245, y: 130 },
          { id: 'C', x: 195, y: 290 },
          { id: 'D', x: 395, y: 290 },
        ],
        elements: [
          { id: 's1', type: 'segment', p1: 'B', p2: 'A', parallel: 1, label: '9 سم' },
          { id: 's2', type: 'segment', p1: 'C', p2: 'D', parallel: 1 },
          { id: 's3', type: 'segment', p1: 'C', p2: 'B', parallel: 2, label: '5 سم' },
          { id: 's4', type: 'segment', p1: 'D', p2: 'A', parallel: 2 },
          { id: 'aC', type: 'angle', p1: 'B', vertex: 'C', p2: 'D', kind: 'arc', label: '65°' },
          { id: 'lA', type: 'label', x: 460, y: 122, text: lbl(notationMode, 'أ', 'A'), bold: true, anchorPointId: 'A' },
          { id: 'lB', type: 'label', x: 235, y: 118, text: lbl(notationMode, 'ب', 'B'), bold: true, anchorPointId: 'B' },
          { id: 'lC', type: 'label', x: 180, y: 306, text: lbl(notationMode, 'ج', 'C'), bold: true, anchorPointId: 'C' },
          { id: 'lD', type: 'label', x: 408, y: 306, text: lbl(notationMode, 'د', 'D'), bold: true, anchorPointId: 'D' },
        ],
      };
    }

    case 'trapezoid': {
      return {
        points: [
          { id: 'A', x: 395, y: 130 },
          { id: 'B', x: 245, y: 130 },
          { id: 'C', x: 185, y: 290 },
          { id: 'D', x: 455, y: 290 },
          { id: 'H', x: 245, y: 290 },
        ],
        elements: [
          { id: 's1', type: 'segment', p1: 'B', p2: 'A', parallel: 1, label: '6 سم' },
          { id: 's2', type: 'segment', p1: 'C', p2: 'D', parallel: 1, label: '12 سم' },
          { id: 's3', type: 'segment', p1: 'B', p2: 'C' },
          { id: 's4', type: 'segment', p1: 'A', p2: 'D' },
          { id: 'sh', type: 'segment', p1: 'B', p2: 'H', style: 'dashed', label: '4 سم' },
          { id: 'ah', type: 'angle', p1: 'B', vertex: 'H', p2: 'D', kind: 'right' },
          { id: 'lA', type: 'label', x: 408, y: 118, text: lbl(notationMode, 'أ', 'A'), bold: true, anchorPointId: 'A' },
          { id: 'lB', type: 'label', x: 234, y: 118, text: lbl(notationMode, 'ب', 'B'), bold: true, anchorPointId: 'B' },
          { id: 'lC', type: 'label', x: 170, y: 306, text: lbl(notationMode, 'ج', 'C'), bold: true, anchorPointId: 'C' },
          { id: 'lD', type: 'label', x: 468, y: 306, text: lbl(notationMode, 'د', 'D'), bold: true, anchorPointId: 'D' },
        ],
      };
    }

    case 'rhombus': {
      return {
        points: [
          { id: 'A', x: 320, y: 95 },
          { id: 'B', x: 210, y: 210 },
          { id: 'C', x: 320, y: 325 },
          { id: 'D', x: 430, y: 210 },
          { id: 'M', x: 320, y: 210 },
        ],
        elements: [
          { id: 's1', type: 'segment', p1: 'A', p2: 'B', ticks: 1, label: '5 سم' },
          { id: 's2', type: 'segment', p1: 'B', p2: 'C', ticks: 1 },
          { id: 's3', type: 'segment', p1: 'C', p2: 'D', ticks: 1 },
          { id: 's4', type: 'segment', p1: 'D', p2: 'A', ticks: 1 },
          { id: 'd1', type: 'segment', p1: 'A', p2: 'C', style: 'dashed' },
          { id: 'd2', type: 'segment', p1: 'B', p2: 'D', style: 'dashed' },
          { id: 'am', type: 'angle', p1: 'A', vertex: 'M', p2: 'D', kind: 'right' },
          { id: 'lA', type: 'label', x: 320, y: 78, text: lbl(notationMode, 'أ', 'A'), bold: true, anchorPointId: 'A' },
          { id: 'lB', type: 'label', x: 192, y: 214, text: lbl(notationMode, 'ب', 'B'), bold: true, anchorPointId: 'B' },
          { id: 'lC', type: 'label', x: 320, y: 344, text: lbl(notationMode, 'ج', 'C'), bold: true, anchorPointId: 'C' },
          { id: 'lD', type: 'label', x: 448, y: 214, text: lbl(notationMode, 'د', 'D'), bold: true, anchorPointId: 'D' },
        ],
      };
    }

    case 'circle': {
      return {
        points: [
          { id: 'O', x: 320, y: 210, visible: true },
          { id: 'A', x: 420, y: 210, visible: true },
          { id: 'B', x: 370, y: 123, visible: true },
        ],
        elements: [
          { id: 'c1', type: 'circle', center: 'O', radius: 100, showCenter: true },
          { id: 'r1', type: 'segment', p1: 'O', p2: 'A', label: '5 سم' },
          { id: 'r2', type: 'segment', p1: 'O', p2: 'B' },
          { id: 'ao', type: 'angle', p1: 'A', vertex: 'O', p2: 'B', kind: 'sector', radius: 34, label: '60°' },
          { id: 'lO', type: 'label', x: 304, y: 226, text: lbl(notationMode, 'م', 'O'), bold: true, anchorPointId: 'O' },
          { id: 'lA', type: 'label', x: 436, y: 214, text: lbl(notationMode, 'أ', 'A'), bold: true, anchorPointId: 'A' },
          { id: 'lB', type: 'label', x: 382, y: 110, text: lbl(notationMode, 'ب', 'B'), bold: true, anchorPointId: 'B' },
        ],
      };
    }

    case 'parallel-transversal': {
      return {
        points: [
          { id: 'P1', x: 150, y: 145 },
          { id: 'P2', x: 490, y: 145 },
          { id: 'P3', x: 150, y: 275 },
          { id: 'P4', x: 490, y: 275 },
          { id: 'Q1', x: 235, y: 85 },
          { id: 'Q2', x: 405, y: 335 },
          { id: 'I1', x: 276, y: 145 },
          { id: 'I2', x: 364, y: 275 },
        ],
        elements: [
          { id: 'm1', type: 'segment', p1: 'P1', p2: 'P2', arrows: 'both', parallel: 1 },
          { id: 'm2', type: 'segment', p1: 'P3', p2: 'P4', arrows: 'both', parallel: 1 },
          { id: 'tr', type: 'segment', p1: 'Q1', p2: 'Q2', arrows: 'both' },
          { id: 'ang1', type: 'angle', p1: 'P2', vertex: 'I1', p2: 'Q1', kind: 'arc', label: '55°' },
          { id: 'ang2', type: 'angle', p1: 'P3', vertex: 'I2', p2: 'Q2', kind: 'arc', label: lbl(notationMode, 'س', 'x') },
          { id: 'll1', type: 'label', x: 506, y: 149, text: lbl(notationMode, 'ل١', 'l₁'), bold: true },
          { id: 'll2', type: 'label', x: 506, y: 279, text: lbl(notationMode, 'ل٢', 'l₂'), bold: true },
          { id: 'lt', type: 'label', x: 222, y: 76, text: lbl(notationMode, 'ق', 't'), bold: true },
        ],
      };
    }

    case 'cube': {
      return {
        points: [
          { id: 'F1', x: 220, y: 160 },
          { id: 'F2', x: 360, y: 160 },
          { id: 'F3', x: 360, y: 300 },
          { id: 'F4', x: 220, y: 300 },
          { id: 'B1', x: 285, y: 110 },
          { id: 'B2', x: 425, y: 110 },
          { id: 'B3', x: 425, y: 250 },
          { id: 'B4', x: 285, y: 250 },
        ],
        elements: [
          { id: 'ef1', type: 'segment', p1: 'F1', p2: 'F2' },
          { id: 'ef2', type: 'segment', p1: 'F2', p2: 'F3' },
          { id: 'ef3', type: 'segment', p1: 'F4', p2: 'F3', label: '6 سم' },
          { id: 'ef4', type: 'segment', p1: 'F1', p2: 'F4', label: '5 سم' },
          { id: 'eb1', type: 'segment', p1: 'B1', p2: 'B2' },
          { id: 'eb2', type: 'segment', p1: 'B2', p2: 'B3' },
          { id: 'ec1', type: 'segment', p1: 'F1', p2: 'B1' },
          { id: 'ec2', type: 'segment', p1: 'F2', p2: 'B2' },
          { id: 'ec3', type: 'segment', p1: 'F3', p2: 'B3', label: '4 سم' },
          { id: 'eh1', type: 'segment', p1: 'F4', p2: 'B4', style: 'dashed' },
          { id: 'eh2', type: 'segment', p1: 'B1', p2: 'B4', style: 'dashed' },
          { id: 'eh3', type: 'segment', p1: 'B4', p2: 'B3', style: 'dashed' },
        ],
      };
    }

    case 'cylinder': {
      return {
        points: [
          { id: 'TL', x: 230, y: 130 },
          { id: 'TR', x: 410, y: 130 },
          { id: 'BL', x: 230, y: 300 },
          { id: 'BR', x: 410, y: 300 },
          { id: 'TC', x: 320, y: 130, visible: true },
          { id: 'BC', x: 320, y: 300 },
        ],
        elements: [
          { id: 'etop', type: 'ellipse', cx: 320, cy: 130, rx: 90, ry: 28, style: 'solid', fill: '#f8fafc' },
          { id: 'ebotf', type: 'ellipse', cx: 320, cy: 300, rx: 90, ry: 28, style: 'solid', startDeg: 0, endDeg: 180 },
          { id: 'ebotb', type: 'ellipse', cx: 320, cy: 300, rx: 90, ry: 28, style: 'dashed', startDeg: 180, endDeg: 360 },
          { id: 'sl', type: 'segment', p1: 'TL', p2: 'BL' },
          { id: 'sr', type: 'segment', p1: 'TR', p2: 'BR', label: '10 سم' },
          { id: 'srad', type: 'segment', p1: 'TC', p2: 'TR', style: 'dashed', label: '4 سم' },
          { id: 'sax', type: 'segment', p1: 'TC', p2: 'BC', style: 'dashed' },
        ],
      };
    }

    case 'cone': {
      return {
        points: [
          { id: 'V', x: 320, y: 95 },
          { id: 'L', x: 225, y: 295 },
          { id: 'R', x: 415, y: 295 },
          { id: 'C', x: 320, y: 295, visible: true },
        ],
        elements: [
          { id: 'ebf', type: 'ellipse', cx: 320, cy: 295, rx: 95, ry: 30, style: 'solid', startDeg: 0, endDeg: 180 },
          { id: 'ebb', type: 'ellipse', cx: 320, cy: 295, rx: 95, ry: 30, style: 'dashed', startDeg: 180, endDeg: 360 },
          { id: 'sl', type: 'segment', p1: 'V', p2: 'L' },
          { id: 'sr', type: 'segment', p1: 'V', p2: 'R', label: '13 سم' },
          { id: 'sh', type: 'segment', p1: 'V', p2: 'C', style: 'dashed', label: '12 سم' },
          { id: 'srad', type: 'segment', p1: 'C', p2: 'R', style: 'dashed', label: '5 سم' },
          { id: 'ac', type: 'angle', p1: 'V', vertex: 'C', p2: 'R', kind: 'right' },
        ],
      };
    }

    case 'triangular-prism': {
      return {
        points: [
          { id: 'F1', x: 240, y: 145 },
          { id: 'F2', x: 175, y: 295 },
          { id: 'F3', x: 305, y: 295 },
          { id: 'B1', x: 385, y: 100 },
          { id: 'B2', x: 320, y: 250 },
          { id: 'B3', x: 450, y: 250 },
        ],
        elements: [
          { id: 'ef1', type: 'segment', p1: 'F1', p2: 'F2' },
          { id: 'ef2', type: 'segment', p1: 'F2', p2: 'F3', label: '6 سم' },
          { id: 'ef3', type: 'segment', p1: 'F3', p2: 'F1', label: '5 سم' },
          { id: 'ec1', type: 'segment', p1: 'F1', p2: 'B1' },
          { id: 'ec3', type: 'segment', p1: 'F3', p2: 'B3', label: '10 سم' },
          { id: 'eb3', type: 'segment', p1: 'B1', p2: 'B3' },
          { id: 'eh1', type: 'segment', p1: 'F2', p2: 'B2', style: 'dashed' },
          { id: 'eh2', type: 'segment', p1: 'B1', p2: 'B2', style: 'dashed' },
          { id: 'eh3', type: 'segment', p1: 'B2', p2: 'B3', style: 'dashed' },
        ],
      };
    }

    case 'pyramid': {
      return {
        points: [
          { id: 'V', x: 320, y: 95 },
          { id: 'P1', x: 200, y: 310 },
          { id: 'P2', x: 375, y: 310 },
          { id: 'P3', x: 445, y: 240 },
          { id: 'P4', x: 270, y: 240 },
          { id: 'O', x: 322, y: 275, visible: true },
        ],
        elements: [
          { id: 'b1', type: 'segment', p1: 'P1', p2: 'P2', label: '8 سم' },
          { id: 'b2', type: 'segment', p1: 'P2', p2: 'P3', label: '8 سم' },
          { id: 'v1', type: 'segment', p1: 'V', p2: 'P1' },
          { id: 'v2', type: 'segment', p1: 'V', p2: 'P2' },
          { id: 'v3', type: 'segment', p1: 'V', p2: 'P3' },
          { id: 'b3', type: 'segment', p1: 'P1', p2: 'P4', style: 'dashed' },
          { id: 'b4', type: 'segment', p1: 'P4', p2: 'P3', style: 'dashed' },
          { id: 'v4', type: 'segment', p1: 'V', p2: 'P4', style: 'dashed' },
          { id: 'vh', type: 'segment', p1: 'V', p2: 'O', style: 'dashed', label: '9 سم' },
          { id: 'ao', type: 'angle', p1: 'V', vertex: 'O', p2: 'P2', kind: 'right' },
        ],
      };
    }

    case 'coordinate-plane': {
      const axes: GeometryAxes = {
        id: 'ax1',
        type: 'axes',
        originX: 320,
        originY: 210,
        xMin: -5,
        xMax: 5,
        yMin: -4,
        yMax: 4,
        stepPx: 38,
        showGrid: true,
        showNumbers: true,
        xLabel: lbl(notationMode, 'س', 'x'),
        yLabel: lbl(notationMode, 'ص', 'y'),
      };
      return {
        points: [],
        elements: [axes],
      };
    }
  }
}

/**
 * Re-stamp all point & element IDs cleanly so inserting into an existing scene never collides.
 */
function instantiateWithUniqueIds(raw: RawScene): RawScene {
  const ptMap = new Map<string, string>();
  const points: GeometryPoint[] = raw.points.map((pt) => {
    const nid = nextGeomId('pt');
    ptMap.set(pt.id, nid);
    return { ...pt, id: nid };
  });

  const remapPt = (id: string): string => ptMap.get(id) ?? id;

  const elements: GeometryElement[] = raw.elements.map((el) => {
    const nid = nextGeomId('el');
    switch (el.type) {
      case 'segment':
        return { ...el, id: nid, p1: remapPt(el.p1), p2: remapPt(el.p2) };
      case 'polygon':
        return { ...el, id: nid, points: el.points.map(remapPt) };
      case 'circle':
        return { ...el, id: nid, center: remapPt(el.center) };
      case 'angle':
        return {
          ...el,
          id: nid,
          p1: remapPt(el.p1),
          vertex: remapPt(el.vertex),
          p2: remapPt(el.p2),
        };
      case 'label':
        return {
          ...el,
          id: nid,
          anchorPointId: el.anchorPointId ? remapPt(el.anchorPointId) : undefined,
        };
      case 'ellipse':
      case 'axes':
        return { ...el, id: nid };
    }
  });

  return { points, elements };
}

export function createStarterScene(
  starterId: GeometryStarterId,
  notationMode: NotationMode,
): GeometryScene {
  const inst = instantiateWithUniqueIds(buildStarterRaw(starterId, notationMode));
  return {
    points: inst.points,
    elements: inst.elements,
    canvasWidth: DEFAULT_CANVAS_WIDTH,
    canvasHeight: DEFAULT_CANVAS_HEIGHT,
    showGrid: true,
    snapToGrid: false,
  };
}

export function mergeStarterIntoScene(
  base: GeometryScene,
  starterId: GeometryStarterId,
  notationMode: NotationMode,
): GeometryScene {
  const inst = instantiateWithUniqueIds(buildStarterRaw(starterId, notationMode));
  // Slight offset when merging non-axes shapes into a scene that already has points
  const shouldNudge =
    starterId !== 'coordinate-plane' &&
    (base.points.length > 0 || base.elements.some((e) => e.type !== 'axes'));
  const dx = shouldNudge ? 24 : 0;
  const dy = shouldNudge ? 18 : 0;

  const nudgedPoints = inst.points.map((p) => ({
    ...p,
    x: p.x + dx,
    y: p.y + dy,
  }));
  const nudgedElements = inst.elements.map((el) => {
    if (el.type === 'label') {
      return { ...el, x: el.x + dx, y: el.y + dy };
    }
    if (el.type === 'ellipse') {
      return { ...el, cx: el.cx + dx, cy: el.cy + dy };
    }
    return el;
  });

  return {
    ...base,
    points: [...base.points, ...nudgedPoints],
    elements:
      starterId === 'coordinate-plane'
        ? [...nudgedElements, ...base.elements]
        : [...base.elements, ...nudgedElements],
  };
}

const LEGACY_TEMPLATE_MAP: Record<string, GeometryStarterId> = {
  'right-triangle': 'right-triangle',
  'isosceles-triangle': 'isosceles-triangle',
  circle: 'circle',
  rectangle: 'rectangle',
  'parallel-transversal': 'parallel-transversal',
  'coordinate-plane': 'coordinate-plane',
  parallelogram: 'parallelogram',
  rhombus: 'rhombus',
  trapezoid: 'trapezoid',
  kite: 'rhombus',
  'congruent-triangles': 'isosceles-triangle',
};

export function resolveGeometryScene(
  block: GeometryBlock,
  notationMode: NotationMode,
): GeometryScene {
  if (block.scene) {
    return block.scene;
  }
  const starterId =
    (block.template && LEGACY_TEMPLATE_MAP[block.template]) || 'right-triangle';
  return createStarterScene(starterId, notationMode);
}

export interface SceneBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export function getSegmentLabelCoords(
  a: GeometryPoint,
  b: GeometryPoint,
  offset?: { dx: number; dy: number },
): { x: number; y: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  let nx = -dy / len;
  let ny = dx / len;
  if (Math.abs(ny) > 0.7 && ny > 0) {
    nx = -nx;
    ny = -ny;
  }
  const dist = 14;
  return {
    x: (a.x + b.x) / 2 + nx * dist + (offset?.dx ?? 0),
    y: (a.y + b.y) / 2 + ny * dist + (offset?.dy ?? 0),
  };
}

export function getAngleGeometry(
  p1: GeometryPoint,
  vertex: GeometryPoint,
  p2: GeometryPoint,
  radius = 24,
) {
  const a1 = Math.atan2(p1.y - vertex.y, p1.x - vertex.x);
  const a2 = Math.atan2(p2.y - vertex.y, p2.x - vertex.x);
  let diff = a2 - a1;
  while (diff <= -Math.PI) diff += Math.PI * 2;
  while (diff > Math.PI) diff -= Math.PI * 2;

  const sweep = diff >= 0 ? 1 : 0;
  const largeArc = Math.abs(diff) > Math.PI ? 1 : 0;
  const midAngle = a1 + diff / 2;

  const x1 = vertex.x + radius * Math.cos(a1);
  const y1 = vertex.y + radius * Math.sin(a1);
  const x2 = vertex.x + radius * Math.cos(a2);
  const y2 = vertex.y + radius * Math.sin(a2);

  return { a1, a2, diff, sweep, largeArc, midAngle, x1, y1, x2, y2 };
}

export function computeSceneBounds(scene: GeometryScene): SceneBounds {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const expand = (x: number, y: number) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };

  const ptMap = new Map(scene.points.map((p) => [p.id, p]));

  for (const p of scene.points) {
    expand(p.x, p.y);
  }

  for (const el of scene.elements) {
    switch (el.type) {
      case 'segment': {
        const a = ptMap.get(el.p1);
        const b = ptMap.get(el.p2);
        if (a) expand(a.x, a.y);
        if (b) expand(b.x, b.y);
        if (a && b && el.label && el.label.trim()) {
          const pos = getSegmentLabelCoords(a, b, el.labelOffset);
          const halfW = Math.max(12, el.label.trim().length * 3.8);
          expand(pos.x - halfW, pos.y - 7);
          expand(pos.x + halfW, pos.y + 7);
        }
        break;
      }
      case 'polygon': {
        for (const pid of el.points) {
          const p = ptMap.get(pid);
          if (p) expand(p.x, p.y);
        }
        break;
      }
      case 'circle': {
        const c = ptMap.get(el.center);
        if (c) {
          expand(c.x - el.radius, c.y - el.radius);
          expand(c.x + el.radius, c.y + el.radius);
        }
        break;
      }
      case 'ellipse': {
        expand(el.cx - el.rx, el.cy - el.ry);
        expand(el.cx + el.rx, el.cy + el.ry);
        break;
      }
      case 'angle': {
        const p1 = ptMap.get(el.p1);
        const v = ptMap.get(el.vertex);
        const p2 = ptMap.get(el.p2);
        if (p1 && v && p2) {
          const r = el.radius ?? (el.kind === 'right' ? 14 : 24);
          const g = getAngleGeometry(p1, v, p2, r);
          expand(g.x1, g.y1);
          expand(g.x2, g.y2);
          expand(v.x + r * Math.cos(g.midAngle), v.y + r * Math.sin(g.midAngle));
          if (el.label && el.label.trim()) {
            const labelDist = r + (el.kind === 'double-arc' ? 17 : 13);
            const lx =
              v.x + labelDist * Math.cos(g.midAngle) + (el.labelOffset?.dx ?? 0);
            const ly =
              v.y + labelDist * Math.sin(g.midAngle) + (el.labelOffset?.dy ?? 0);
            const halfW = Math.max(8, el.label.trim().length * 3.8);
            expand(lx - halfW, ly - 7);
            expand(lx + halfW, ly + 7);
          }
        }
        break;
      }
      case 'label': {
        const halfW = Math.max(8, el.text.trim().length * 3.8);
        expand(el.x - halfW, el.y - 7);
        expand(el.x + halfW, el.y + 7);
        break;
      }
      case 'axes': {
        const left = el.originX + el.xMin * el.stepPx - 14;
        const right =
          el.originX + el.xMax * el.stepPx + (el.xLabel ? 22 : 14);
        const top = el.originY - el.yMax * el.stepPx - (el.yLabel ? 22 : 14);
        const bottom = el.originY - el.yMin * el.stepPx + 14;
        expand(left, top);
        expand(right, bottom);
        break;
      }
    }
  }

  if (!Number.isFinite(minX)) {
    return { minX: 0, minY: 0, maxX: 260, maxY: 180, width: 260, height: 180 };
  }

  const pad = 4;
  const x0 = Math.round(minX - pad);
  const y0 = Math.round(minY - pad);
  const x1 = Math.round(maxX + pad);
  const y1 = Math.round(maxY + pad);

  return {
    minX: x0,
    minY: y0,
    maxX: x1,
    maxY: y1,
    width: Math.max(60, x1 - x0),
    height: Math.max(40, y1 - y0),
  };
}
