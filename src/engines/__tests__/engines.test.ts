import { describe, expect, it } from 'vitest';
import { formatMcqLabel } from '../export/docxExporter';
import {
  GEOMETRY_TEMPLATES,
  generateGeometrySvg,
} from '../geometry/templates';
import { normalizeArabicExpression } from '../graph/exprNormalizer';
import { generateGraphSvg } from '../graph/plotSvg';
import { renderMathToHtml } from '../math/mathRenderer';
import {
  formatNumber,
  localizeLatex,
  localizeMathMl,
  toEasternNumerals,
  toWesternNumerals,
} from '../math/rtlMapper';
import { isTauriRuntime } from '../storage/fileAdapter';
import {
  createPageBlock,
  getResolvedHeaderColumns,
  isGradedQuestion,
  useExamStore,
} from '../../store/useExamStore';
import type {
  GeometryBlock,
  GraphBlock,
  PageBlockPreset,
} from '../../types/exam';

describe('rtlMapper', () => {
  it('converts between Eastern and Western numerals', () => {
    expect(toEasternNumerals('2026-05-19')).toBe('٢٠٢٦-٠٥-١٩');
    expect(toWesternNumerals('٢٠٢٦/٠٨/١٥')).toBe('2026/08/15');
    expect(formatNumber(42, 'eastern')).toBe('٤٢');
    expect(formatNumber('٤٢', 'western')).toBe('42');
  });

  it('localizes variables and trig functions while preserving LaTeX commands', () => {
    const src = '\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}';
    const localized = localizeLatex(src, 'arabic', 'eastern');
    expect(localized).toContain('\\frac');
    expect(localized).toContain('\\pm');
    expect(localized).toContain('\\sqrt');
    expect(localized).toContain('\\text{ب}');
    expect(localized).toContain('\\text{أ}');
    expect(localized).toContain('\\text{ج}');
    expect(localized).toContain('٤');
    expect(localized).toContain('٢');
  });

  it('localizes trigonometric functions, limits, and integrals in Arabic mode', () => {
    const trig = localizeLatex('\\sin(x) + \\cos(y) + \\tan(z)', 'arabic', 'western');
    expect(trig).toBe('\\text{جا}(\\text{س}) + \\text{جتا}(\\text{ص}) + \\text{ظا}(\\text{ع})');

    const lim = localizeLatex('\\lim_{x \\to 0} \\frac{\\sin(x)}{x}', 'arabic', 'eastern');
    expect(lim).toContain('\\text{نها}');
    expect(lim).toContain('\\leftarrow');
    expect(lim).toContain('٠');

    const integral = localizeLatex('\\int_0^2 3x^2\\,dx', 'arabic', 'eastern');
    expect(integral).toContain('\\int_٠^٢');
    expect(integral).toContain('\\text{د}\\text{س}');
  });

  it('keeps Latin notation intact in latin mode', () => {
    const src = '\\sin(x) + 2a';
    expect(localizeLatex(src, 'latin', 'western')).toBe('\\sin(x) + 2a');
  });

  it('localizes MathML markup for native RTL Arabic math layout', () => {
    const sampleMathMl =
      '<span class="katex"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><munder><mrow><mi>lim</mi><mo>⁡</mo></mrow><mrow><mi>x</mi><mo>→</mo><mn>0</mn></mrow></munder><msubsup><mo>∫</mo><mn>0</mn><mn>2</mn></msubsup><mi>sin</mi><mo stretchy="false">(</mo><mi>x</mi><mo stretchy="false">)</mo><mi>d</mi><mi>x</mi></mrow></semantics></math></span>';
    const localized = localizeMathMl(sampleMathMl, 'eastern');
    expect(localized.startsWith('<math')).toBe(true);
    expect(localized).toContain('dir="rtl"');
    expect(localized).toContain('class="arabic-mathml"');
    expect(localized).toContain('<mi>نها</mi>');
    expect(localized).toContain('<mi>س</mi>');
    expect(localized).toContain('<mi>جا</mi>');
    expect(localized).toContain('<mi>د</mi><mi>س</mi>');
    expect(localized).toContain('<mo>←</mo>');
    expect(localized).toContain('<mo class="rtl-mirror">∫</mo>');
    expect(localized).toContain('<mn dir="ltr">٠</mn>');
    expect(localized).toContain('<mn dir="ltr">٢</mn>');
  });
});

describe('mathRenderer', () => {
  it('renders native RTL MathML in Arabic mode and KaTeX HTML in Latin mode', () => {
    const arInt = renderMathToHtml('\\int_0^2 (3x^2 - 2x + 1)\\,dx', {
      displayMode: true,
      notationMode: 'arabic',
      numeralSystem: 'eastern',
    });
    expect(arInt.error).toBeUndefined();
    expect(arInt.html).toContain('<math');
    expect(arInt.html).toContain('dir="rtl"');
    expect(arInt.html).toContain('class="arabic-mathml"');
    expect(arInt.html).toContain('<mo class="rtl-mirror">∫</mo>');
    expect(arInt.html).toContain('<mi>س</mi>');
    expect(arInt.html).toContain('<mi>د</mi>');
    expect(arInt.html).toContain('<mn dir="ltr">٠</mn>');

    const arLim = renderMathToHtml('\\lim_{x \\to 0} \\frac{\\sin(3x)}{x}', {
      displayMode: true,
      notationMode: 'arabic',
      numeralSystem: 'eastern',
    });
    expect(arLim.error).toBeUndefined();
    expect(arLim.html).toContain('<mi>نها</mi>');
    expect(arLim.html).toContain('<mi>جا</mi>');
    expect(arLim.html).toContain('<mo>←</mo>');

    const en = renderMathToHtml('\\frac{1}{2}', {
      displayMode: false,
      notationMode: 'latin',
      numeralSystem: 'western',
    });
    expect(en.error).toBeUndefined();
    expect(en.html).toContain('class="katex"');
  });
});

describe('exprNormalizer', () => {
  it('normalizes Arabic polynomial and trig expressions to math.js syntax', () => {
    expect(normalizeArabicExpression('س^2 - 4س + 3')).toBe('x^2 - 4*x + 3');
    expect(normalizeArabicExpression('٢جا(س) + ١')).toBe('2*sin(x) + 1');
    expect(normalizeArabicExpression('جذر(س + ٤)')).toBe('sqrt(x + 4)');
    expect(normalizeArabicExpression('2(س+1) - س(س-1)')).toBe('2*(x+1) - x*(x-1)');
    expect(normalizeArabicExpression('جتا(ط × س)')).toBe('cos(pi * x)');
  });
});

describe('plotSvg', () => {
  it('generates SVG curve and detects intercepts for س^2 - 4', () => {
    const block: GraphBlock = {
      id: 'g1',
      type: 'graph',
      expression: 'س^2 - 4',
      xMin: -4,
      xMax: 4,
      yMin: -6,
      yMax: 6,
      showGrid: true,
      showIntercepts: true,
    };

    const res = generateGraphSvg(block, 'arabic', 'eastern');
    expect(res.error).toBeUndefined();
    expect(res.svg).toContain('<svg');
    expect(res.svg).toContain('<path');
    expect(res.svg).toContain('>س<');
    expect(res.svg).toContain('>ص<');
    expect(res.intercepts.y).toBe(-4);
    expect(res.intercepts.x).toHaveLength(2);
    expect(res.intercepts.x[0]).toBeCloseTo(-2, 1);
    expect(res.intercepts.x[1]).toBeCloseTo(2, 1);
  });

  it('handles vertical asymptote in 1/س cleanly without failing', () => {
    const block: GraphBlock = {
      id: 'g2',
      type: 'graph',
      expression: '1/س',
      xMin: -4,
      xMax: 4,
      yMin: -5,
      yMax: 5,
      showGrid: true,
      showIntercepts: false,
    };

    const res = generateGraphSvg(block, 'latin', 'western');
    expect(res.error).toBeUndefined();
    expect(res.svg).toContain('<svg');
    expect(res.svg).toContain('>x<');
    expect(res.svg).toContain('>y<');
    // Two branches separated across x=0 asymptote
    const pathCount = (res.svg.match(/<path d="/g) ?? []).length;
    expect(pathCount).toBeGreaterThanOrEqual(2);
  });
});

describe('geometry templates', () => {
  it('renders valid SVG for all 6 geometry templates and localizes vertex labels', () => {
    expect(GEOMETRY_TEMPLATES).toHaveLength(6);

    for (const tpl of GEOMETRY_TEMPLATES) {
      const block: GeometryBlock = {
        id: `geom_${tpl.id}`,
        type: 'geometry',
        template: tpl.id,
        params: { ...tpl.defaultParams },
        showDimensions: true,
        showAngles: true,
      };

      const svgAr = generateGeometrySvg(block, 'arabic', 'eastern');
      expect(svgAr).toContain('<svg');
      expect(svgAr).toContain('</svg>');

      const svgLat = generateGeometrySvg(block, 'latin', 'western');
      expect(svgLat).toContain('<svg');
      expect(svgLat).toContain('</svg>');

      if (tpl.id === 'right-triangle') {
        expect(svgAr).toContain('>أ<');
        expect(svgAr).toContain('>ب<');
        expect(svgLat).toContain('>A<');
        expect(svgLat).toContain('>B<');
      }
    }
  });

  it('supports custom vertex labels, hiding labels, custom dimensions, and per-angle symbol kinds', () => {
    const customBlock: GeometryBlock = {
      id: 'geom_custom',
      type: 'geometry',
      template: 'right-triangle',
      params: { a: 6, b: 8 },
      showDimensions: true,
      showAngles: true,
      showLabels: true,
      customLabels: { A: 'س', B: 'ص', C: '' },
      widthPx: 480,
      heightPx: 320,
      angleMarks: [
        { vertex: 'B', enabled: true, kind: 'right', label: '' },
        { vertex: 'A', enabled: true, kind: 'sector', label: 'هـ' },
        { vertex: 'C', enabled: false, kind: 'acute' },
      ],
    };

    const svgCustom = generateGeometrySvg(customBlock, 'arabic', 'eastern');
    expect(svgCustom).toContain('viewBox="0 0 480 320" width="480" height="320"');
    expect(svgCustom).toContain('>س<');
    expect(svgCustom).toContain('>ص<');
    expect(svgCustom).not.toContain('>أ<');
    expect(svgCustom).not.toContain('>ب<');
    expect(svgCustom).not.toContain('>ج<');
    expect(svgCustom).toContain('data-angle-kind="right"');
    expect(svgCustom).toContain('data-angle-kind="sector"');
    expect(svgCustom).toContain('>هـ<');
    expect(svgCustom).not.toContain('data-angle-kind="acute"');

    // Obtuse double arc test
    const obtuseBlock: GeometryBlock = {
      id: 'geom_obtuse',
      type: 'geometry',
      template: 'isosceles-triangle',
      params: { base: 10, height: 3 },
      showDimensions: false,
      showAngles: true,
      showLabels: false,
      angleMarks: [
        { vertex: 'A', enabled: true, kind: 'obtuse', label: '١١٨°' },
        { vertex: 'B', enabled: true, kind: 'acute' },
        { vertex: 'C', enabled: false, kind: 'acute' },
      ],
    };

    const svgObtuse = generateGeometrySvg(obtuseBlock, 'arabic', 'eastern');
    expect(svgObtuse).not.toContain('>أ<');
    expect(svgObtuse).toContain('data-angle-kind="obtuse"');
    expect(svgObtuse).toContain('data-angle-kind="acute"');
    expect(svgObtuse).toContain('>١١٨°<');

    // Turning off showAngles omits all angle markers
    const noAnglesSvg = generateGeometrySvg(
      { ...obtuseBlock, showAngles: false },
      'arabic',
      'eastern',
    );
    expect(noAnglesSvg).not.toContain('data-angle-kind=');
  });
});

describe('MCQ label formatting', () => {
  it('formats alphabetic and numeric MCQ badges across Arabic/Latin and Eastern/Western numerals', () => {
    expect(formatMcqLabel(0, 'alpha', 'arabic', 'eastern')).toBe('أ');
    expect(formatMcqLabel(3, 'alpha', 'arabic', 'eastern')).toBe('د');
    expect(formatMcqLabel(4, 'alpha', 'arabic', 'western')).toBe('هـ');
    expect(formatMcqLabel(0, 'alpha', 'latin', 'western')).toBe('A');
    expect(formatMcqLabel(5, 'alpha', 'latin', 'western')).toBe('F');
    expect(formatMcqLabel(0, 'numeric', 'arabic', 'eastern')).toBe('١');
    expect(formatMcqLabel(3, 'numeric', 'arabic', 'eastern')).toBe('٤');
    expect(formatMcqLabel(2, 'numeric', 'latin', 'western')).toBe('3');
  });
});

describe('fileAdapter', () => {
  it('detects non-Tauri environment cleanly in Vitest', () => {
    expect(isTauriRuntime()).toBe(false);
  });
});

describe('Page Builder blocks & store actions', () => {
  it('creates all 7 page block presets and distinguishes graded questions', () => {
    const presets: PageBlockPreset[] = [
      'essay',
      'mcq',
      'true-false',
      'two-column-geometry',
      'section-header',
      'instructions',
      'page-break',
    ];

    for (const preset of presets) {
      const blk = createPageBlock(preset);
      expect(blk.id).toBeTruthy();
      if (
        preset === 'section-header' ||
        preset === 'instructions' ||
        preset === 'page-break'
      ) {
        expect(isGradedQuestion(blk.type)).toBe(false);
        expect(blk.points).toBe(0);
      } else {
        expect(isGradedQuestion(blk.type)).toBe(true);
        expect(blk.points).toBeGreaterThan(0);
      }
    }

    const twoCol = createPageBlock('two-column-geometry');
    expect(twoCol.layout).toBe('two-column');
    expect(twoCol.blocks.some((b) => b.type === 'geometry')).toBe(true);

    const tf = createPageBlock('true-false');
    expect(tf.type).toBe('true-false');
    expect(tf.trueFalseItems?.length).toBeGreaterThanOrEqual(3);
  });

  it('inserts page blocks at a specific index and reorders blocks cleanly', () => {
    const store = useExamStore.getState();
    store.resetSample();
    const initialCount = useExamStore.getState().document.questions.length;

    store.insertPageBlock('section-header', 0);
    let questions = useExamStore.getState().document.questions;
    expect(questions).toHaveLength(initialCount + 1);
    expect(questions[0].type).toBe('section-header');

    const insertedId = questions[0].id;
    store.reorderQuestion(insertedId, 3);
    questions = useExamStore.getState().document.questions;
    expect(questions[2].id).toBe(insertedId);

    store.resetSample();
  });
});

describe('Customizable Header Columns', () => {
  it('resolves legacy header into 3 columns and supports changing columns and lines', () => {
    const legacyCols = getResolvedHeaderColumns({
      ministry: 'الوزارة',
      school: 'المدرسة',
      title: 'الاختبار',
      subject: 'الرياضيات',
      grade: 'الأول الثانوي',
      duration: '45 دقيقة',
      date: '2026/12/03',
      teacher: 'أ. أحمد',
    });
    expect(legacyCols).toHaveLength(3);
    expect(legacyCols[0].lines[0].text).toBe('الوزارة');
    expect(legacyCols[2].lines.some((l) => l.isTotalScore)).toBe(true);

    const store = useExamStore.getState();
    store.resetSample();
    store.setHeaderColumnCount(4);
    let cols = getResolvedHeaderColumns(useExamStore.getState().document.header);
    expect(cols).toHaveLength(4);

    const col4Id = cols[3].id;
    store.addHeaderLine(col4Id);
    cols = getResolvedHeaderColumns(useExamStore.getState().document.header);
    expect(cols[3].lines).toHaveLength(2);

    const secondLineId = cols[3].lines[1].id;
    store.updateHeaderLine(col4Id, secondLineId, {
      text: 'الشعبة: أ',
      bold: true,
    });
    cols = getResolvedHeaderColumns(useExamStore.getState().document.header);
    expect(cols[3].lines[1].text).toBe('الشعبة: أ');
    expect(cols[3].lines[1].bold).toBe(true);

    store.setHeaderColumnCount(2);
    cols = getResolvedHeaderColumns(useExamStore.getState().document.header);
    expect(cols).toHaveLength(2);

    store.resetSample();
  });

  it('supports exam-header page block starting with 1 column and block resizing clamps', () => {
    const headerBlock = createPageBlock('exam-header');
    expect(headerBlock.type).toBe('exam-header');
    expect(isGradedQuestion(headerBlock.type)).toBe(false);
    expect(headerBlock.headerColumns).toHaveLength(1);

    const store = useExamStore.getState();
    store.resetSample();
    store.insertPageBlock('exam-header', 0);

    let first = useExamStore.getState().document.questions[0];
    expect(first.type).toBe('exam-header');
    expect(first.headerColumns).toHaveLength(1);

    // Add columns up to max 4
    store.addExamHeaderColumn(first.id);
    store.addExamHeaderColumn(first.id);
    store.addExamHeaderColumn(first.id);
    store.addExamHeaderColumn(first.id);
    first = useExamStore.getState().document.questions[0];
    expect(first.headerColumns).toHaveLength(4);

    // Delete columns down to min 1
    store.deleteExamHeaderColumn(first.id, first.headerColumns![3].id);
    store.deleteExamHeaderColumn(first.id, first.headerColumns![2].id);
    store.deleteExamHeaderColumn(first.id, first.headerColumns![1].id);
    store.deleteExamHeaderColumn(first.id, first.headerColumns![0].id);
    first = useExamStore.getState().document.questions[0];
    expect(first.headerColumns).toHaveLength(1);

    // Resize clamping
    store.updateQuestionSize(first.id, { widthPercent: 20, minHeightPx: 900 });
    first = useExamStore.getState().document.questions[0];
    expect(first.widthPercent).toBe(35);
    expect(first.minHeightPx).toBe(600);

    store.updateQuestionSize(first.id, { widthPercent: 100, minHeightPx: 0 });
    first = useExamStore.getState().document.questions[0];
    expect(first.widthPercent).toBeUndefined();
    expect(first.minHeightPx).toBeUndefined();

    store.resetSample();
  });
});
