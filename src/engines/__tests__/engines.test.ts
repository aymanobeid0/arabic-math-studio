import { describe, expect, it } from 'vitest';
import { latexToMath } from 'docx/math';
import { buildExamDocxBytes, formatMcqLabel } from '../export/docxExporter';
import {
  buildArabicMathSvg,
  decodeMathAltText,
  encodeMathAltText,
} from '../export/mathImageRenderer';
import {
  GEOMETRY_STARTERS,
  createStarterScene,
  generateGeometrySvg,
  mergeStarterIntoScene,
} from '../geometry/templates';
import { normalizeArabicExpression } from '../graph/exprNormalizer';
import { generateGraphSvg } from '../graph/plotSvg';
import {
  EXAM_PRESETS,
  createExamFromPreset,
} from '../presets/examPresets';
import {
  extractEquationStructures,
  replaceStructureSpan,
} from '../math/equationStructures';
import {
  detectPlainMathSuggestion,
  hasInlineMath,
  inlineMathToPlainText,
  normalizePlainMathInput,
  parseInlineMath,
  serializeInlineMath,
} from '../math/inlineMath';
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
import {
  resolvePageMarginsMm,
  type GeometryBlock,
  type GraphBlock,
  type PageBlockPreset,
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

describe('freeform geometry studio', () => {
  it('renders valid SVG for all 15 starter shapes across 2D, 3D solids, and coordinate plane', () => {
    expect(GEOMETRY_STARTERS).toHaveLength(15);

    for (const starter of GEOMETRY_STARTERS) {
      const scene = createStarterScene(starter.id, 'arabic');
      const block: GeometryBlock = {
        id: `geom_${starter.id}`,
        type: 'geometry',
        scene,
      };

      const svgAr = generateGeometrySvg(block, 'arabic', 'eastern');
      expect(svgAr).toContain('<svg');
      expect(svgAr).toContain('viewBox="');
      expect(svgAr).toContain('</svg>');

      const svgLat = generateGeometrySvg(
        {
          id: `geom_lat_${starter.id}`,
          type: 'geometry',
          scene: createStarterScene(starter.id, 'latin'),
        },
        'latin',
        'western',
      );
      expect(svgLat).toContain('<svg');
      expect(svgLat).toContain('</svg>');

      if (starter.category === '3d') {
        expect(svgAr).toContain('stroke-dasharray=');
      }
      if (starter.id === 'coordinate-plane') {
        expect(svgAr).toContain('marker-end="url(#arr-end-');
        expect(svgAr).toContain('>س<');
        expect(svgAr).toContain('>ص<');
      }
    }
  });

  it('keeps segment & angle labels completely independent from vertex coordinates and supports merging shapes', () => {
    const scene = createStarterScene('right-triangle', 'arabic');
    // Move vertex A drastically without changing any label text
    scene.points[0] = { ...scene.points[0], x: 120, y: 40 };
    const seg = scene.elements.find((e) => e.type === 'segment');
    if (seg && seg.type === 'segment') {
      seg.label = '2س + 3';
    }

    const combined = mergeStarterIntoScene(scene, 'cube', 'arabic');
    expect(combined.points.length).toBeGreaterThan(scene.points.length);

    const svg = generateGeometrySvg(
      {
        id: 'geom_free',
        type: 'geometry',
        scene: combined,
        widthPx: 320,
        heightPx: 210,
      },
      'arabic',
      'eastern',
    );
    expect(svg).toContain('width="320"');
    const vbMatch = svg.match(/viewBox="[^"]+\s+(\d+)\s+(\d+)"/);
    expect(vbMatch).not.toBeNull();
    const expectedH = Math.max(40, Math.round((320 * Number(vbMatch![2])) / Number(vbMatch![1])));
    expect(svg).toContain(`height="${expectedH}"`);
    expect(svg).toContain('٢س + ٣');
    expect(svg).toContain('120.0');
  });

  it('falls back cleanly when given a legacy GeometryBlock without scene', () => {
    const legacyBlock: GeometryBlock = {
      id: 'geom_legacy',
      type: 'geometry',
      template: 'isosceles-triangle',
      params: { base: 10, height: 6 },
      showDimensions: true,
      showAngles: true,
    };

    const svg = generateGeometrySvg(legacyBlock, 'arabic', 'eastern');
    expect(svg).toContain('<svg');
    expect(svg).toContain('>أ<');
    expect(svg).toContain('</svg>');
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
  it('creates all page block presets and distinguishes graded questions', () => {
    const presets: PageBlockPreset[] = [
      'essay',
      'mcq',
      'mcq-group',
      'true-false',
      'matching',
      'fill-blank',
      'two-column-geometry',
      'grading-table',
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
        preset === 'page-break' ||
        preset === 'grading-table'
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
    store.updateQuestionSize(first.id, { widthPercent: 10, minHeightPx: 900 });
    first = useExamStore.getState().document.questions[0];
    expect(first.widthPercent).toBe(20);
    expect(first.minHeightPx).toBe(600);

    store.updateQuestionSize(first.id, { widthPercent: 100, minHeightPx: 0 });
    first = useExamStore.getState().document.questions[0];
    expect(first.widthPercent).toBeUndefined();
    expect(first.minHeightPx).toBeUndefined();

    store.resetSample();
  });
});

describe('Phase 1: Inline Math & Decoupled Notation', () => {
  it('parses multiple inline $...$ formulas, escaped \\$, and unmatched single $', () => {
    const input = 'إذا كان $f(x) = x^2 + 1$ فما قيمة $f(3)$؟ السعر \\$50 فقط $ غير مغلق';
    const segments = parseInlineMath(input);
    expect(segments).toEqual([
      { kind: 'text', value: 'إذا كان ' },
      { kind: 'math', value: 'f(x) = x^2 + 1' },
      { kind: 'text', value: ' فما قيمة ' },
      { kind: 'math', value: 'f(3)' },
      { kind: 'text', value: '؟ السعر $50 فقط $ غير مغلق' },
    ]);
    expect(hasInlineMath(input)).toBe(true);
    expect(hasInlineMath('نص عادي بدون معادلات')).toBe(false);
  });

  it('converts mixed inline math text for DOCX with independent text/math numerals', () => {
    const result = inlineMathToPlainText(
      'السؤال 1: حل المعادلة $x^2 - 4 = 0$',
      'latin',
      'western',
      'eastern',
    );
    expect(result).toContain('١');
    expect(result).toContain('x² - 4 = 0');
  });

  it('supports decoupled MCQ alphabet regardless of math notationMode', () => {
    expect(formatMcqLabel(0, 'alpha', 'latin', 'western', 'arabic')).toBe('أ');
    expect(formatMcqLabel(2, 'alpha', 'latin', 'western', 'arabic')).toBe('ج');
    expect(formatMcqLabel(0, 'alpha', 'arabic', 'eastern', 'latin')).toBe('A');
  });
});

describe('Phase 2: Answer Key Mode & Store Actions', () => {
  it('toggles viewMode and manages MCQ, T/F, and essay model answers', () => {
    const store = useExamStore.getState();
    store.resetSample();
    expect(useExamStore.getState().viewMode).toBe('student');

    store.toggleViewMode();
    expect(useExamStore.getState().viewMode).toBe('answer-key');

    // Insert an MCQ question and set correct option
    store.insertPageBlock('mcq');
    let mcqQ = useExamStore
      .getState()
      .document.questions.find((q) => q.type === 'mcq');
    expect(mcqQ).toBeDefined();
    const firstOptId = mcqQ!.mcqOptions![0].id;
    store.setMcqCorrectOption(mcqQ!.id, firstOptId);
    mcqQ = useExamStore
      .getState()
      .document.questions.find((q) => q.id === mcqQ!.id);
    expect(mcqQ!.mcqOptions![0].isCorrect).toBe(true);
    expect(mcqQ!.mcqOptions![1].isCorrect).toBe(false);

    // Insert True/False and set answer
    store.insertPageBlock('true-false');
    let tfQ = useExamStore
      .getState()
      .document.questions.find((q) => q.type === 'true-false');
    expect(tfQ).toBeDefined();
    const tfItemId = tfQ!.trueFalseItems![0].id;
    store.setTrueFalseAnswer(tfQ!.id, tfItemId, true);
    tfQ = useExamStore
      .getState()
      .document.questions.find((q) => q.id === tfQ!.id);
    expect(tfQ!.trueFalseItems![0].correctAnswer).toBe(true);

    // Update essay model answer
    const essayQ = useExamStore
      .getState()
      .document.questions.find((q) => q.type === 'essay');
    expect(essayQ).toBeDefined();
    store.updateQuestionModelAnswer(essayQ!.id, 'الحل: $x = 3$');
    const updatedEssay = useExamStore
      .getState()
      .document.questions.find((q) => q.id === essayQ!.id);
    expect(updatedEssay!.modelAnswer).toBe('الحل: $x = 3$');

    store.setViewMode('student');
    store.resetSample();
  });
});

describe('Phase 3: Grouped MCQ, Matching, Fill-Blank & True/False Styles', () => {
  it('creates mcq-group, matching, and fill-blank as graded questions and supports CRUD', () => {
    const mcqGroup = createPageBlock('mcq-group');
    const matching = createPageBlock('matching');
    const fillBlank = createPageBlock('fill-blank');

    expect(isGradedQuestion(mcqGroup.type)).toBe(true);
    expect(isGradedQuestion(matching.type)).toBe(true);
    expect(isGradedQuestion(fillBlank.type)).toBe(true);
    expect(mcqGroup.mcqGroupItems!.length).toBeGreaterThanOrEqual(2);
    expect(matching.matchingItems!.length).toBeGreaterThanOrEqual(2);
    expect(fillBlank.fillBlankItems!.length).toBeGreaterThanOrEqual(2);

    const store = useExamStore.getState();
    store.resetSample();
    store.insertPageBlock('mcq-group');
    const insertedGroup = useExamStore
      .getState()
      .document.questions.find((q) => q.type === 'mcq-group')!;
    const beforeCount = insertedGroup.mcqGroupItems!.length;
    store.addMcqGroupItem(insertedGroup.id);
    const afterGroup = useExamStore
      .getState()
      .document.questions.find((q) => q.id === insertedGroup.id)!;
    expect(afterGroup.mcqGroupItems!.length).toBe(beforeCount + 1);

    const lastItem = afterGroup.mcqGroupItems![afterGroup.mcqGroupItems!.length - 1];
    store.setMcqGroupCorrectOption(insertedGroup.id, lastItem.id, lastItem.options[0].id);
    const updatedGroup = useExamStore
      .getState()
      .document.questions.find((q) => q.id === insertedGroup.id)!;
    expect(
      updatedGroup.mcqGroupItems![updatedGroup.mcqGroupItems!.length - 1].options[0]
        .isCorrect,
    ).toBe(true);

    store.resetSample();
  });
});

describe('Phase 4: Grading Table, Presets, Geometry Expansion & Graph Arrows', () => {
  it('renders valid SVG for all 15 starter shapes including 3D solids', () => {
    expect(GEOMETRY_STARTERS.length).toBe(15);
    for (const starter of GEOMETRY_STARTERS) {
      const svg = generateGeometrySvg(
        {
          id: `geom_${starter.id}`,
          type: 'geometry',
          scene: createStarterScene(starter.id, 'arabic'),
        },
        'arabic',
        'eastern',
      );
      expect(svg).toContain('<svg');
      expect(svg).toContain('</svg>');
    }
  });

  it('adds end-behavior curve arrows when showEndArrows is enabled', () => {
    const res = generateGraphSvg(
      {
        id: 'g_arrows',
        type: 'graph',
        expression: 'x^2 - 4',
        xMin: -4,
        xMax: 4,
        yMin: -5,
        yMax: 5,
        showGrid: true,
        showIntercepts: false,
        showEndArrows: true,
      },
      'latin',
      'western',
    );
    expect(res.svg).toContain('id="curve-arrow"');
    expect(res.svg).toContain('marker-end="url(#curve-arrow)"');
  });

  it('creates valid documents for all presets and treats grading-table as non-graded', () => {
    const gt = createPageBlock('grading-table');
    expect(gt.type).toBe('grading-table');
    expect(isGradedQuestion(gt.type)).toBe(false);

    for (const preset of EXAM_PRESETS) {
      const doc = createExamFromPreset(preset.id);
      expect(doc.version).toBe('1.0');
      expect(doc.questions.length).toBeGreaterThanOrEqual(1);
    }

    const saudi = createExamFromPreset('saudi-masarat');
    expect(saudi.settings.notationMode).toBe('latin');
    expect(saudi.settings.mcqAlphabet).toBe('arabic');
    expect(saudi.questions.some((q) => q.type === 'mcq-group')).toBe(true);
    expect(saudi.questions.some((q) => q.type === 'true-false')).toBe(true);
    expect(saudi.questions.some((q) => q.type === 'matching')).toBe(true);
    expect(saudi.questions.some((q) => q.type === 'essay')).toBe(true);
    expect(saudi.questions.some((q) => q.type === 'grading-table')).toBe(true);
  });
});

describe('UX Overhaul: Custom Table, Table Dimensions & Draggable Geometry Labels', () => {
  it('creates custom-table and resizes rows/columns cleanly while preserving cell values', () => {
    const ct = createPageBlock('custom-table');
    expect(ct.type).toBe('custom-table');
    expect(isGradedQuestion(ct.type)).toBe(false);
    expect(ct.tableData?.rows.length).toBe(3);

    const store = useExamStore.getState();
    store.resetSample();
    store.insertPageBlock('custom-table');
    const inserted = useExamStore
      .getState()
      .document.questions.find((q) => q.type === 'custom-table')!;
    store.updateCustomTableCell(inserted.id, 1, 0, '$x^2 = 9$');
    store.setCustomTableSize(inserted.id, 5, 4);

    const resized = useExamStore
      .getState()
      .document.questions.find((q) => q.id === inserted.id)!;
    expect(resized.tableData?.rows).toHaveLength(5);
    expect(resized.tableData?.rows[0]).toHaveLength(4);
    expect(resized.tableData?.rows[1][0]).toBe('$x^2 = 9$');

    store.resetSample();
  });

  it('resizes mcq-group option columns between 2, 3, and 4', () => {
    const store = useExamStore.getState();
    store.resetSample();
    store.insertPageBlock('mcq-group');
    const grp = useExamStore
      .getState()
      .document.questions.find((q) => q.type === 'mcq-group')!;
    store.setMcqGroupOptionCount(grp.id, 2);
    let updated = useExamStore
      .getState()
      .document.questions.find((q) => q.id === grp.id)!;
    expect(updated.mcqGroupItems![0].options).toHaveLength(2);

    store.setMcqGroupOptionCount(grp.id, 3);
    updated = useExamStore
      .getState()
      .document.questions.find((q) => q.id === grp.id)!;
    expect(updated.mcqGroupItems![0].options).toHaveLength(3);

    store.resetSample();
  });

  it('renders tight viewBox bounds and applies segment labelOffset in freeform geometry', () => {
    const scene = createStarterScene('right-triangle', 'arabic');
    const baseSvg = generateGeometrySvg(
      {
        id: 'geom_off',
        type: 'geometry',
        scene,
      },
      'arabic',
      'eastern',
    );

    const movedScene = JSON.parse(JSON.stringify(scene)) as typeof scene;
    const firstSeg = movedScene.elements.find((e) => e.type === 'segment');
    if (firstSeg && firstSeg.type === 'segment') {
      firstSeg.labelOffset = { dx: 25, dy: 15 };
    }

    const movedSvg = generateGeometrySvg(
      {
        id: 'geom_off',
        type: 'geometry',
        scene: movedScene,
      },
      'arabic',
      'eastern',
    );
    expect(movedSvg).not.toBe(baseSvg);
  });

  it('resolves configurable A4 page margins with narrow default and clamps out-of-range values', () => {
    expect(resolvePageMarginsMm({})).toEqual({ xMm: 8, yMm: 8 });
    expect(
      resolvePageMarginsMm({ pageMarginXMm: 4, pageMarginYMm: 12 }),
    ).toEqual({ xMm: 4, yMm: 12 });
    expect(
      resolvePageMarginsMm({ pageMarginXMm: 0, pageMarginYMm: 80 }),
    ).toEqual({ xMm: 3, yMm: 25 });
  });

  it('serializes inline math segments cleanly and detects plain-text math suggestions without matching dates', () => {
    const raw = 'حل المعادلة $x^2 - 4 = 0$ بقيمة $100$ أو \\$50';
    const parsed = parseInlineMath(raw);
    const reserialized = serializeInlineMath(parsed);
    expect(parseInlineMath(reserialized)).toEqual(parsed);

    const powSug = detectPlainMathSuggestion('أوجد س^2 + 1');
    expect(powSug).not.toBeNull();
    expect(powSug?.latex).toBe('x^{2}');

    const fracSug = detectPlainMathSuggestion('احسب 1/2 من العدد');
    expect(fracSug).not.toBeNull();
    expect(fracSug?.latex).toBe('\\frac{1}{2}');

    const sqrtSug = detectPlainMathSuggestion('قيمة جذر(9) تساوي');
    expect(sqrtSug).not.toBeNull();
    expect(sqrtSug?.latex).toBe('\\sqrt{9}');

    const trigSug = detectPlainMathSuggestion('احسب جا(س)');
    expect(trigSug).not.toBeNull();
    expect(trigSug?.latex).toBe('\\sin(x)');

    expect(detectPlainMathSuggestion('التاريخ 1447/08/15 هـ')).toBeNull();
    expect(normalizePlainMathInput('جا(س) + ٢س')).toBe('\\sin(x) + 2x');
  });

  it('builds valid .docx ZIP archive bytes for general-arabic and saudi-masarat exams (student + answer key)', async () => {
    // Minimal 1x1 PNG byte sequence for headless Vitest without Canvas/DOM
    const tinyPng = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
      0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
      0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
      0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41,
      0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
      0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00,
      0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
      0x42, 0x60, 0x82,
    ]);
    const mockRasterize = async (svg: string, widthPx: number, heightPx: number) => {
      expect(svg).toContain('<svg');
      expect(widthPx).toBeGreaterThan(0);
      expect(heightPx).toBeGreaterThan(0);
      return tinyPng;
    };

    const generalDoc = createExamFromPreset('general-arabic');
    const saudiDoc = createExamFromPreset('saudi-masarat');

    const studentBytes = await buildExamDocxBytes(generalDoc, {
      answerKey: false,
      rasterizeSvg: mockRasterize,
    });
    expect(studentBytes.byteLength).toBeGreaterThan(1000);
    expect(studentBytes[0]).toBe(0x50); // 'P'
    expect(studentBytes[1]).toBe(0x4b); // 'K'

    const saudiKeyBytes = await buildExamDocxBytes(saudiDoc, {
      answerKey: true,
      rasterizeSvg: mockRasterize,
    });
    expect(saudiKeyBytes.byteLength).toBeGreaterThan(1000);
    expect(saudiKeyBytes[0]).toBe(0x50);
    expect(saudiKeyBytes[1]).toBe(0x4b);
  });

  it('moves and reorders content blocks (e.g., text above geometry) within a question', () => {
    const store = useExamStore.getState();
    store.resetSample();
    const qWithGeom = useExamStore
      .getState()
      .document.questions.find((q) => q.blocks.some((b) => b.type === 'geometry'));
    expect(qWithGeom).toBeDefined();
    const qId = qWithGeom!.id;

    const extraTextId = 'blk_extra_text_test';
    useExamStore.getState().addBlock(qId, {
      id: extraTextId,
      type: 'text',
      text: 'نص جديد قابل للتحريك',
      offsetX: 12,
      offsetY: -8,
    });

    const afterAdd = useExamStore
      .getState()
      .document.questions.find((q) => q.id === qId)!;
    const lastIdx = afterAdd.blocks.length - 1;
    expect(afterAdd.blocks[lastIdx].id).toBe(extraTextId);

    useExamStore.getState().moveBlock(qId, extraTextId, 'up');
    const afterMoveUp = useExamStore
      .getState()
      .document.questions.find((q) => q.id === qId)!;
    expect(afterMoveUp.blocks[lastIdx - 1].id).toBe(extraTextId);

    const firstId = afterMoveUp.blocks[0].id;
    useExamStore.getState().reorderBlock(qId, extraTextId, firstId);
    const afterReorderTop = useExamStore
      .getState()
      .document.questions.find((q) => q.id === qId)!;
    expect(afterReorderTop.blocks[0].id).toBe(extraTextId);

    useExamStore.getState().moveBlock(qId, extraTextId, 'down');
    const afterMoveDown = useExamStore
      .getState()
      .document.questions.find((q) => q.id === qId)!;
    expect(afterMoveDown.blocks[1].id).toBe(extraTextId);
  });

  it('auto-opens Sidebar edit tab and syncs selectedBlock when adding or selecting a question', () => {
    const store = useExamStore.getState();
    store.resetSample();
    store.setActiveSidebarTab('add');

    store.insertPageBlock('mcq');
    const afterInsert = useExamStore.getState();
    expect(afterInsert.activeSidebarTab).toBe('edit');
    expect(afterInsert.editTarget).toBe('question');
    const insertedQ = afterInsert.document.questions.find(
      (q) => q.id === afterInsert.selectedQuestionId,
    );
    expect(insertedQ?.type).toBe('mcq');
    expect(afterInsert.selectedBlock?.questionId).toBe(insertedQ?.id);

    const firstQ = afterInsert.document.questions[0];
    afterInsert.setActiveSidebarTab('add');
    afterInsert.selectQuestion(firstQ.id);
    const afterSelectHeader = useExamStore.getState();
    expect(afterSelectHeader.activeSidebarTab).toBe('edit');
    expect(afterSelectHeader.editTarget).toBe('question');
    expect(afterSelectHeader.selectedQuestionId).toBe(firstQ.id);
    expect(afterSelectHeader.selectedBlock).toBeNull();

    const gradedQ = afterInsert.document.questions.find(
      (q) => q.blocks.length > 0 && q.id !== insertedQ?.id,
    )!;
    afterSelectHeader.setActiveSidebarTab('add');
    afterSelectHeader.selectQuestionHeading(gradedQ.id);
    const afterHeading = useExamStore.getState();
    expect(afterHeading.activeSidebarTab).toBe('edit');
    expect(afterHeading.editTarget).toBe('heading');
    expect(afterHeading.selectedQuestionId).toBe(gradedQ.id);

    afterHeading.selectBlock({
      questionId: gradedQ.id,
      blockId: gradedQ.blocks[0].id,
    });
    const afterBlock = useExamStore.getState();
    expect(afterBlock.editTarget).toBe('block');
    expect(afterBlock.selectedBlock?.blockId).toBe(gradedQ.blocks[0].id);

    afterBlock.selectQuestion(gradedQ.id);
    const afterSelectGraded = useExamStore.getState();
    expect(afterSelectGraded.activeSidebarTab).toBe('edit');
    expect(afterSelectGraded.editTarget).toBe('question');
    expect(afterSelectGraded.selectedQuestionId).toBe(gradedQ.id);
    expect(afterSelectGraded.selectedBlock?.questionId).toBe(gradedQ.id);
  });

  it('normalizes Arabic square root notation and renders MathML <msqrt> cleanly', () => {
    expect(normalizePlainMathInput('جذر(س + ٤)')).toBe('\\sqrt{x + 4}');
    expect(normalizePlainMathInput('√9')).toBe('\\sqrt{9}');
    expect(normalizePlainMathInput('√(س+1)')).toBe('\\sqrt{x+1}');

    const rendered = renderMathToHtml('\\sqrt{x + 4}', {
      displayMode: true,
      notationMode: 'arabic',
      numeralSystem: 'eastern',
    });
    expect(rendered.error).toBeUndefined();
    expect(rendered.html).toContain('<msqrt>');
    expect(rendered.html).toContain('<mi>س</mi>');
    expect(rendered.html).toContain('<mn dir="ltr">٤</mn>');
  });

  it('extracts and replaces nested equation structures (sqrt, frac, power, lim, int, sum)', () => {
    const simpleSqrt = extractEquationStructures('\\sqrt{x + 4}');
    expect(simpleSqrt).toHaveLength(1);
    expect(simpleSqrt[0]).toMatchObject({
      kind: 'sqrt',
      fieldA: 'x + 4',
      fieldB: '',
    });

    const nthSqrt = extractEquationStructures('\\sqrt[3]{2x - 1}');
    expect(nthSqrt).toHaveLength(1);
    expect(nthSqrt[0]).toMatchObject({
      kind: 'sqrt',
      fieldA: '2x - 1',
      fieldB: '3',
    });

    const quad = '\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}';
    const quadStructs = extractEquationStructures(quad);
    const frac = quadStructs.find((s) => s.kind === 'fraction');
    const nestedSqrt = quadStructs.find((s) => s.kind === 'sqrt');
    const nestedPow = quadStructs.find((s) => s.kind === 'power');
    expect(frac).toBeDefined();
    expect(nestedSqrt).toMatchObject({ kind: 'sqrt', fieldA: 'b^2 - 4ac', fieldB: '' });
    expect(nestedPow).toMatchObject({ kind: 'power', fieldA: 'b', fieldB: '2' });

    const updatedQuad = replaceStructureSpan(
      quad,
      nestedSqrt!,
      '\\sqrt[3]{b^2 - 4ac}',
    );
    expect(updatedQuad).toBe('\\frac{-b \\pm \\sqrt[3]{b^2 - 4ac}}{2a}');

    const limStructs = extractEquationStructures('\\lim_{x \\to 0} \\frac{\\sin(3x)}{x}');
    expect(limStructs.find((s) => s.kind === 'limit')).toMatchObject({
      kind: 'limit',
      fieldA: 'x',
      fieldB: '0',
      fieldC: '\\frac{\\sin(3x)}{x}',
    });

    const intStructs = extractEquationStructures('\\int_{0}^{2} 3x^2\\,dx');
    expect(intStructs.find((s) => s.kind === 'integral')).toMatchObject({
      kind: 'integral',
      fieldA: '0',
      fieldB: '2',
      fieldC: '3x^2',
    });

    const sumStructs = extractEquationStructures('\\sum_{n=1}^{\\infty} a_n');
    expect(sumStructs.find((s) => s.kind === 'sum')).toMatchObject({
      kind: 'sum',
      fieldA: 'n=1',
      fieldB: '\\infty',
      fieldC: 'a_n',
    });
  });

  it('emits native Word OMML equations in .docx for roots, fractions, and inline math', async () => {
    const localizedRoot = localizeLatex('\\sqrt[3]{x + 4}', 'arabic', 'eastern');
    const ommlComponents = latexToMath(localizedRoot);
    expect(ommlComponents.length).toBeGreaterThan(0);

    const doc = createExamFromPreset('general-arabic');
    doc.questions[0] = {
      id: 'q_omml_test',
      type: 'essay',
      points: 5,
      blocks: [
        {
          id: 'blk_omml_txt',
          type: 'text',
          text: 'احسب قيمة $\\sqrt{x + 4}$ ثم بسط $\\frac{1}{2}$:',
        },
        {
          id: 'blk_omml_1',
          type: 'math',
          display: 'block',
          latex: '\\sqrt{x + 4}',
        },
        {
          id: 'blk_omml_2',
          type: 'math',
          display: 'block',
          latex: '\\sqrt[3]{2x - 1}',
        },
        {
          id: 'blk_omml_3',
          type: 'math',
          display: 'block',
          latex: '\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}',
        },
      ],
    };

    const bytes = await buildExamDocxBytes(doc, {
      answerKey: false,
      rasterizeSvg: async () =>
        new Uint8Array([
          0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
          0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
          0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
          0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
          0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41,
          0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
          0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00,
          0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
          0x42, 0x60, 0x82,
        ]),
    });

    expect(bytes.byteLength).toBeGreaterThan(2000);
    expect(bytes[0]).toBe(0x50); // 'P'
    expect(bytes[1]).toBe(0x4b); // 'K'
  });

  it('encodes/decodes Word Alt-Text equation metadata, builds RTL MathML SVG, and rasterizes Arabic equations in .docx', async () => {
    const encoded = encodeMathAltText({
      latex: '\\sqrt[3]{2x - 1}',
      notationMode: 'arabic',
      numeralSystem: 'eastern',
      displayMode: true,
      fontSizePt: 14,
    });
    expect(encoded.startsWith('AMATH_EQ_V1:')).toBe(true);
    expect(decodeMathAltText(encoded)).toEqual({
      latex: '\\sqrt[3]{2x - 1}',
      notationMode: 'arabic',
      numeralSystem: 'eastern',
      displayMode: true,
      fontSizePt: 14,
    });
    expect(decodeMathAltText('unrelated picture description')).toBeNull();
    expect(decodeMathAltText('AMATH_EQ_V1:{bad json')).toBeNull();

    const mathSvg = buildArabicMathSvg('\\sqrt{x + 4}', {
      displayMode: true,
      numeralSystem: 'eastern',
      fontSizePt: 14,
      widthPx: 140,
      heightPx: 42,
    });
    expect(mathSvg).toContain('<foreignObject');
    expect(mathSvg).toContain('dir="rtl"');
    expect(mathSvg).toContain('<msqrt>');
    expect(mathSvg).toContain('<mi>س</mi>');

    const tinyPng = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
      0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
      0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
      0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41,
      0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
      0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00,
      0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
      0x42, 0x60, 0x82,
    ]);

    let arabicMathCalls = 0;
    const arDoc = createExamFromPreset('general-arabic');
    const arBytes = await buildExamDocxBytes(arDoc, {
      rasterizeSvg: async () => tinyPng,
      rasterizeMath: async () => {
        arabicMathCalls += 1;
        return { bytes: tinyPng, widthPx: 90, heightPx: 32 };
      },
    });
    expect(arabicMathCalls).toBeGreaterThan(0);
    expect(arBytes[0]).toBe(0x50);
    expect(arBytes[1]).toBe(0x4b);

    let latinMathCalls = 0;
    const latDoc = createExamFromPreset('general-latin');
    const latBytes = await buildExamDocxBytes(latDoc, {
      rasterizeSvg: async () => tinyPng,
      rasterizeMath: async () => {
        latinMathCalls += 1;
        return { bytes: tinyPng, widthPx: 90, heightPx: 32 };
      },
    });
    expect(latinMathCalls).toBe(0);
    expect(latBytes[0]).toBe(0x50);
    expect(latBytes[1]).toBe(0x4b);
  });
});
