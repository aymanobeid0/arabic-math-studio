import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Check,
  CheckSquare,
  Circle as CircleIcon,
  Compass,
  Grid3X3,
  Magnet,
  Minus,
  MousePointer2,
  Move,
  Pentagon,
  Plus,
  Redo2,
  RotateCcw,
  Trash2,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import {
  DEFAULT_CANVAS_HEIGHT,
  DEFAULT_CANVAS_WIDTH,
  GEOMETRY_STARTERS,
  createStarterScene,
  mergeStarterIntoScene,
  nextGeomId,
  resolveGeometryScene,
  type GeometryStarterCategory,
} from '../../engines/geometry/scene';
import {
  ellipseArcPath,
  getAngleGeometry,
  getSegmentLabelCoords,
} from '../../engines/geometry/sceneRenderer';
import { formatNumber } from '../../engines/math/rtlMapper';
import { useExamStore } from '../../store/useExamStore';
import type {
  GeometryAngle,
  GeometryArrowEnd,
  GeometryAxes,
  GeometryBlock,
  GeometryCircle,
  GeometryElement,
  GeometryEllipse,
  GeometryParallelMark,
  GeometryPoint,
  GeometryPolygon,
  GeometryScene,
  GeometrySegment,
  GeometryStarterId,
  GeometryStrokeStyle,
  GeometryTextLabel,
  GeometryTickMark,
} from '../../types/exam';

type DrawTool =
  | 'select'
  | 'move-all'
  | 'point'
  | 'segment'
  | 'polygon'
  | 'circle'
  | 'angle'
  | 'label';

type SelectionRef =
  | { kind: 'point'; id: string }
  | { kind: 'element'; id: string }
  | null;

type DragOp =
  | { kind: 'point'; id: string; moved: boolean }
  | { kind: 'group-move'; pointIds: string[]; elementIds: string[]; startX: number; startY: number; moved: boolean }
  | { kind: 'label'; id: string; dx: number; dy: number; moved: boolean }
  | { kind: 'seg-label'; id: string; startX: number; startY: number; origDx: number; origDy: number; moved: boolean }
  | { kind: 'angle-label'; id: string; startX: number; startY: number; origDx: number; origDy: number; moved: boolean }
  | { kind: 'circle-rim'; id: string; centerX: number; centerY: number; moved: boolean }
  | { kind: 'ellipse-move'; id: string; startX: number; startY: number; origCx: number; origCy: number; moved: boolean }
  | { kind: 'ellipse-rx'; id: string; cx: number; moved: boolean }
  | { kind: 'ellipse-ry'; id: string; cy: number; moved: boolean }
  | { kind: 'axes-move'; id: string; startX: number; startY: number; origX: number; origY: number; moved: boolean };

const GRID_STEP = 16;

const COLOR_SWATCHES = [
  '#0f172a',
  '#1d4ed8',
  '#0f766e',
  '#b91c1c',
  '#7c3aed',
  '#475569',
];

const QUICK_LABEL_TOKENS = ['°', 'سم', 'م', 'س', 'ص', 'π', '√'];

function cloneScene(scene: GeometryScene): GeometryScene {
  return JSON.parse(JSON.stringify(scene)) as GeometryScene;
}

function dashForStyle(style?: GeometryStrokeStyle): string | undefined {
  if (style === 'dashed') return '6 4';
  if (style === 'dotted') return '2 3.5';
  return undefined;
}

const TOOL_HINTS: Record<DrawTool, string> = {
  select: 'اسحب أي نقطة أو اسحب مربع تحديد حول الشكل لتحريكه كاملاً • انقر على ضلع لتعديل نصه',
  'move-all': 'اسحب في أي مكان على اللوحة لتحريك الشكل بالكامل بحرية',
  point: 'انقر في أي مكان لإضافة نقطة واضحة على اللوحة',
  segment: 'انقر لنقطة البداية ثم انقر لنقطة النهاية (يلتقط النقاط القريبة تلقائياً)',
  polygon: 'انقر متتالياً لرسم رؤوس المضلع • انقر على الرأس الأول أو اضغط «إغلاق» للانتهاء',
  circle: 'انقر لتحديد مركز الدائرة ثم انقر لتحديد نصف القطر',
  angle: 'انقر على ٣ نقاط بالترتيب: طرف أول ← رأس الزاوية ← طرف ثانٍ',
  label: 'انقر في أي مكان على اللوحة لكتابة قياس أو تسمية حرة',
};

export const GeometryEditorModal: React.FC = () => {
  const editingTarget = useExamStore((s) => s.editingGeometryTarget);
  const questions = useExamStore((s) => s.document.questions);
  const notationMode = useExamStore((s) => s.document.settings.notationMode);
  const numeralSystem = useExamStore((s) => s.document.settings.numeralSystem);
  const updateBlock = useExamStore((s) => s.updateBlock);
  const setMcqGroupItemFigure = useExamStore((s) => s.setMcqGroupItemFigure);
  const closeGeometryEditor = useExamStore((s) => s.closeGeometryEditor);

  const targetBlock = useMemo<GeometryBlock | null>(() => {
    if (!editingTarget) return null;
    const q = questions.find((item) => item.id === editingTarget.questionId);
    if (!q) return null;
    if (editingTarget.mcqItemId) {
      const mcqItem = q.mcqGroupItems?.find(
        (m) => m.id === editingTarget.mcqItemId,
      );
      return mcqItem?.figure?.type === 'geometry' ? mcqItem.figure : null;
    }
    const blk = q.blocks.find((b) => b.id === editingTarget.blockId);
    return blk?.type === 'geometry' ? blk : null;
  }, [editingTarget, questions]);

  const [scene, setScene] = useState<GeometryScene>(() =>
    createStarterScene('right-triangle', 'arabic'),
  );
  const [history, setHistory] = useState<GeometryScene[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);

  const [tool, setTool] = useState<DrawTool>('select');
  const [selection, setSelection] = useState<SelectionRef>(null);
  const [selectedPointIds, setSelectedPointIds] = useState<string[]>([]);
  const [selectedElementIds, setSelectedElementIds] = useState<string[]>([]);
  const [marquee, setMarquee] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } | null>(null);
  const [starterCategory, setStarterCategory] =
    useState<GeometryStarterCategory>('2d');
  const [insertMode, setInsertMode] = useState<'replace' | 'add'>('replace');

  // Interactive multi-click drawing state
  const [pendingPoints, setPendingPoints] = useState<string[]>([]);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(
    null,
  );
  const [dragOp, setDragOp] = useState<DragOp | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const textInputRef = useRef<HTMLInputElement | null>(null);
  const preDragSceneRef = useRef<GeometryScene | null>(null);

  const canvasW = scene.canvasWidth ?? DEFAULT_CANVAS_WIDTH;
  const canvasH = scene.canvasHeight ?? DEFAULT_CANVAS_HEIGHT;

  // Initialize state whenever modal opens for a target block
  useEffect(() => {
    if (!editingTarget || !targetBlock) return;
    const initial = cloneScene(resolveGeometryScene(targetBlock, notationMode));
    setScene(initial);
    setHistory([initial]);
    setHistoryIdx(0);
    setSelection(null);
    setSelectedPointIds([]);
    setSelectedElementIds([]);
    setMarquee(null);
    setPendingPoints([]);
    setTool('select');
    setInsertMode(
      initial.points.length === 0 && initial.elements.length === 0
        ? 'replace'
        : 'replace',
    );
  }, [editingTarget?.questionId, editingTarget?.blockId, editingTarget?.mcqItemId]); // eslint-disable-line react-hooks/exhaustive-deps

  const commitScene = useCallback(
    (next: GeometryScene) => {
      const cloned = cloneScene(next);
      setScene(cloned);
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIdx + 1);
        const updated = [...sliced, cloned].slice(-40);
        setHistoryIdx(updated.length - 1);
        return updated;
      });
    },
    [historyIdx],
  );

  const undo = useCallback(() => {
    if (historyIdx <= 0) return;
    const nextIdx = historyIdx - 1;
    setHistoryIdx(nextIdx);
    setScene(cloneScene(history[nextIdx]));
    setSelection(null);
    setPendingPoints([]);
  }, [history, historyIdx]);

  const redo = useCallback(() => {
    if (historyIdx >= history.length - 1) return;
    const nextIdx = historyIdx + 1;
    setHistoryIdx(nextIdx);
    setScene(cloneScene(history[nextIdx]));
    setSelection(null);
    setPendingPoints([]);
  }, [history, historyIdx]);

  const selectAll = useCallback(() => {
    setSelection(null);
    setSelectedPointIds(scene.points.map((p) => p.id));
    setSelectedElementIds(scene.elements.map((e) => e.id));
    setTool('select');
  }, [scene.elements, scene.points]);

  const deleteSelection = useCallback(() => {
    if (selectedPointIds.length > 0 || selectedElementIds.length > 0) {
      const ptSet = new Set(selectedPointIds);
      const elSet = new Set(selectedElementIds);
      const next: GeometryScene = {
        ...scene,
        points: scene.points.filter((p) => !ptSet.has(p.id)),
        elements: scene.elements.filter((el) => {
          if (elSet.has(el.id)) return false;
          if (el.type === 'segment') return !ptSet.has(el.p1) && !ptSet.has(el.p2);
          if (el.type === 'polygon') return !el.points.some((pid) => ptSet.has(pid));
          if (el.type === 'circle') return !ptSet.has(el.center);
          if (el.type === 'angle') {
            return !ptSet.has(el.p1) && !ptSet.has(el.vertex) && !ptSet.has(el.p2);
          }
          if (el.type === 'label') {
            return !el.anchorPointId || !ptSet.has(el.anchorPointId);
          }
          return true;
        }),
      };
      commitScene(next);
      setSelection(null);
      setSelectedPointIds([]);
      setSelectedElementIds([]);
      return;
    }

    if (!selection) return;
    if (selection.kind === 'point') {
      const pid = selection.id;
      const next: GeometryScene = {
        ...scene,
        points: scene.points.filter((p) => p.id !== pid),
        elements: scene.elements.filter((el) => {
          if (el.type === 'segment') return el.p1 !== pid && el.p2 !== pid;
          if (el.type === 'polygon') return !el.points.includes(pid);
          if (el.type === 'circle') return el.center !== pid;
          if (el.type === 'angle') {
            return el.p1 !== pid && el.vertex !== pid && el.p2 !== pid;
          }
          if (el.type === 'label') return el.anchorPointId !== pid;
          return true;
        }),
      };
      commitScene(next);
      setSelection(null);
    } else {
      const eid = selection.id;
      const next: GeometryScene = {
        ...scene,
        elements: scene.elements.filter((el) => el.id !== eid),
      };
      commitScene(next);
      setSelection(null);
    }
  }, [commitScene, scene, selectedElementIds, selectedPointIds, selection]);

  // Keyboard shortcuts inside modal
  useEffect(() => {
    if (!editingTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA';

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a' && !isTyping) {
        e.preventDefault();
        selectAll();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !isTyping) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !isTyping) {
        e.preventDefault();
        redo();
        return;
      }
      if (e.key === 'Escape') {
        if (pendingPoints.length > 0) {
          setPendingPoints([]);
        } else if (tool !== 'select') {
          setTool('select');
        } else {
          setSelection(null);
          setSelectedPointIds([]);
          setSelectedElementIds([]);
        }
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && !isTyping) {
        e.preventDefault();
        deleteSelection();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteSelection, editingTarget, pendingPoints.length, redo, selectAll, tool, undo]);

  const toCanvasCoords = useCallback(
    (clientX: number, clientY: number): { x: number; y: number } => {
      const svg = svgRef.current;
      if (!svg) return { x: canvasW / 2, y: canvasH / 2 };
      const rect = svg.getBoundingClientRect();
      const rawX = ((clientX - rect.left) / Math.max(1, rect.width)) * canvasW;
      const rawY = ((clientY - rect.top) / Math.max(1, rect.height)) * canvasH;
      const x = Math.max(8, Math.min(canvasW - 8, rawX));
      const y = Math.max(8, Math.min(canvasH - 8, rawY));
      if (scene.snapToGrid) {
        return {
          x: Math.round(x / GRID_STEP) * GRID_STEP,
          y: Math.round(y / GRID_STEP) * GRID_STEP,
        };
      }
      return { x: Math.round(x), y: Math.round(y) };
    },
    [canvasH, canvasW, scene.snapToGrid],
  );

  const findNearestPoint = useCallback(
    (x: number, y: number, threshold = 13): GeometryPoint | null => {
      let best: GeometryPoint | null = null;
      let bestDist = threshold;
      for (const p of scene.points) {
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bestDist) {
          best = p;
          bestDist = d;
        }
      }
      return best;
    },
    [scene.points],
  );

  const ptMap = useMemo(
    () => new Map(scene.points.map((p) => [p.id, p])),
    [scene.points],
  );

  const multiBounds = useMemo(() => {
    if (selectedPointIds.length === 0 && selectedElementIds.length === 0) {
      return null;
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    const expand = (x: number, y: number) => {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    };
    const ptSet = new Set(selectedPointIds);
    const elSet = new Set(selectedElementIds);
    for (const p of scene.points) {
      if (ptSet.has(p.id)) expand(p.x, p.y);
    }
    for (const el of scene.elements) {
      if (!elSet.has(el.id)) continue;
      if (el.type === 'circle') {
        const c = ptMap.get(el.center);
        if (c) {
          expand(c.x - el.radius, c.y - el.radius);
          expand(c.x + el.radius, c.y + el.radius);
        }
      } else if (el.type === 'ellipse') {
        expand(el.cx - el.rx, el.cy - el.ry);
        expand(el.cx + el.rx, el.cy + el.ry);
      } else if (el.type === 'label') {
        expand(el.x - 18, el.y - 12);
        expand(el.x + 18, el.y + 12);
      } else if (el.type === 'axes') {
        expand(el.originX + el.xMin * el.stepPx, el.originY - el.yMax * el.stepPx);
        expand(el.originX + el.xMax * el.stepPx, el.originY - el.yMin * el.stepPx);
      }
    }
    if (!Number.isFinite(minX)) return null;
    return {
      x: minX - 12,
      y: minY - 12,
      w: Math.max(24, maxX - minX + 24),
      h: Math.max(24, maxY - minY + 24),
    };
  }, [ptMap, scene.elements, scene.points, selectedElementIds, selectedPointIds]);

  const ensurePointAt = useCallback(
    (
      workingScene: GeometryScene,
      x: number,
      y: number,
      visible = false,
    ): { point: GeometryPoint; scene: GeometryScene } => {
      const near = workingScene.points.find(
        (p) => Math.hypot(p.x - x, p.y - y) < 13,
      );
      if (near) {
        return { point: near, scene: workingScene };
      }
      const pt: GeometryPoint = {
        id: nextGeomId('pt'),
        x: Math.round(x),
        y: Math.round(y),
        visible,
      };
      return {
        point: pt,
        scene: {
          ...workingScene,
          points: [...workingScene.points, pt],
        },
      };
    },
    [],
  );

  const finishPolygon = useCallback(
    (pointIds: string[]) => {
      if (pointIds.length < 3) {
        setPendingPoints([]);
        return;
      }
      const poly: GeometryPolygon = {
        id: nextGeomId('el'),
        type: 'polygon',
        points: pointIds,
        stroke: 'none',
        fill: 'rgba(30, 64, 175, 0.07)',
      };
      const existingSegments = scene.elements.filter(
        (e): e is GeometrySegment => e.type === 'segment',
      );
      const newSegments: GeometrySegment[] = [];
      for (let i = 0; i < pointIds.length; i += 1) {
        const p1 = pointIds[i];
        const p2 = pointIds[(i + 1) % pointIds.length];
        const exists = existingSegments.some(
          (s) => (s.p1 === p1 && s.p2 === p2) || (s.p1 === p2 && s.p2 === p1),
        );
        if (!exists) {
          newSegments.push({
            id: nextGeomId('el'),
            type: 'segment',
            p1,
            p2,
          });
        }
      }
      const next: GeometryScene = {
        ...scene,
        elements: [...scene.elements, poly, ...newSegments],
      };
      commitScene(next);
      setPendingPoints([]);
      if (newSegments[0]) {
        setSelection({ kind: 'element', id: newSegments[0].id });
      }
    },
    [commitScene, scene],
  );

  const handleCanvasPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    const pos = toCanvasCoords(e.clientX, e.clientY);

    if (tool === 'move-all') {
      e.preventDefault();
      preDragSceneRef.current = cloneScene(scene);
      setDragOp({
        kind: 'group-move',
        pointIds: scene.points.map((p) => p.id),
        elementIds: scene.elements.map((el) => el.id),
        startX: pos.x,
        startY: pos.y,
        moved: false,
      });
      return;
    }

    if (tool === 'select') {
      if (e.target === svgRef.current) {
        setSelection(null);
        setSelectedPointIds([]);
        setSelectedElementIds([]);
        setMarquee({ x1: pos.x, y1: pos.y, x2: pos.x, y2: pos.y });
      }
      return;
    }

    if (tool === 'point') {
      const pt: GeometryPoint = {
        id: nextGeomId('pt'),
        x: pos.x,
        y: pos.y,
        visible: true,
      };
      const next = { ...scene, points: [...scene.points, pt] };
      commitScene(next);
      setSelection({ kind: 'point', id: pt.id });
      return;
    }

    if (tool === 'label') {
      const near = findNearestPoint(pos.x, pos.y, 16);
      const lbl: GeometryTextLabel = {
        id: nextGeomId('el'),
        type: 'label',
        x: pos.x,
        y: pos.y,
        text: notationMode === 'arabic' ? 'تسمية' : 'A',
        fontSize: 13,
        bold: true,
        anchorPointId: near?.id,
      };
      const next = { ...scene, elements: [...scene.elements, lbl] };
      commitScene(next);
      setSelection({ kind: 'element', id: lbl.id });
      setTool('select');
      requestAnimationFrame(() => textInputRef.current?.select());
      return;
    }

    if (tool === 'segment') {
      const res = ensurePointAt(scene, pos.x, pos.y);
      if (res.scene !== scene) {
        setScene(res.scene);
      }
      if (pendingPoints.length === 0) {
        setPendingPoints([res.point.id]);
      } else {
        const p1 = pendingPoints[0];
        const p2 = res.point.id;
        if (p1 === p2) return;
        const seg: GeometrySegment = {
          id: nextGeomId('el'),
          type: 'segment',
          p1,
          p2,
        };
        const next: GeometryScene = {
          ...res.scene,
          elements: [...res.scene.elements, seg],
        };
        commitScene(next);
        setPendingPoints([]);
        setSelection({ kind: 'element', id: seg.id });
      }
      return;
    }

    if (tool === 'polygon') {
      const firstId = pendingPoints[0];
      const firstPt = firstId ? ptMap.get(firstId) : undefined;
      if (
        pendingPoints.length >= 3 &&
        firstPt &&
        Math.hypot(firstPt.x - pos.x, firstPt.y - pos.y) < 14
      ) {
        finishPolygon(pendingPoints);
        return;
      }
      const res = ensurePointAt(scene, pos.x, pos.y);
      if (res.scene !== scene) {
        setScene(res.scene);
      }
      if (!pendingPoints.includes(res.point.id)) {
        setPendingPoints([...pendingPoints, res.point.id]);
      }
      return;
    }

    if (tool === 'circle') {
      const res = ensurePointAt(scene, pos.x, pos.y, pendingPoints.length === 0);
      if (res.scene !== scene) {
        setScene(res.scene);
      }
      if (pendingPoints.length === 0) {
        setPendingPoints([res.point.id]);
      } else {
        const centerId = pendingPoints[0];
        const centerPt = res.scene.points.find((p) => p.id === centerId);
        if (!centerPt) {
          setPendingPoints([]);
          return;
        }
        const radius = Math.max(
          16,
          Math.round(Math.hypot(pos.x - centerPt.x, pos.y - centerPt.y)),
        );
        const circ: GeometryCircle = {
          id: nextGeomId('el'),
          type: 'circle',
          center: centerId,
          radius,
          showCenter: true,
        };
        // Keep only the center point unless rim snapped to an existing point
        const next: GeometryScene = {
          ...scene,
          points: scene.points.some((p) => p.id === centerId)
            ? scene.points
            : [...scene.points, centerPt],
          elements: [...scene.elements, circ],
        };
        commitScene(next);
        setPendingPoints([]);
        setSelection({ kind: 'element', id: circ.id });
        setTool('select');
      }
      return;
    }

    if (tool === 'angle') {
      const res = ensurePointAt(scene, pos.x, pos.y);
      if (res.scene !== scene) {
        setScene(res.scene);
      }
      const nextPending = [...pendingPoints, res.point.id];
      if (nextPending.length < 3) {
        setPendingPoints(nextPending);
      } else {
        const [p1, vertex, p2] = nextPending;
        if (p1 === vertex || p2 === vertex || p1 === p2) {
          setPendingPoints([]);
          return;
        }
        const ang: GeometryAngle = {
          id: nextGeomId('el'),
          type: 'angle',
          p1,
          vertex,
          p2,
          kind: 'arc',
          label: '60°',
        };
        const next: GeometryScene = {
          ...res.scene,
          elements: [...res.scene.elements, ang],
        };
        commitScene(next);
        setPendingPoints([]);
        setSelection({ kind: 'element', id: ang.id });
        setTool('select');
      }
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const pos = toCanvasCoords(e.clientX, e.clientY);
    setCursorPos(pos);

    if (marquee) {
      setMarquee((m) => (m ? { ...m, x2: pos.x, y2: pos.y } : null));
      return;
    }

    if (!dragOp) return;

    setScene((prev) => {
      if (dragOp.kind === 'group-move') {
        const base = preDragSceneRef.current ?? prev;
        const dx = pos.x - dragOp.startX;
        const dy = pos.y - dragOp.startY;
        const ptSet = new Set(dragOp.pointIds);
        const elSet = new Set(dragOp.elementIds);
        return {
          ...base,
          points: base.points.map((p) =>
            ptSet.has(p.id) ? { ...p, x: p.x + dx, y: p.y + dy } : p,
          ),
          elements: base.elements.map((el) => {
            if (el.type === 'label') {
              if (
                elSet.has(el.id) ||
                (el.anchorPointId && ptSet.has(el.anchorPointId))
              ) {
                return { ...el, x: el.x + dx, y: el.y + dy };
              }
            }
            if (el.type === 'ellipse' && elSet.has(el.id)) {
              return { ...el, cx: el.cx + dx, cy: el.cy + dy };
            }
            if (el.type === 'axes' && elSet.has(el.id)) {
              return { ...el, originX: el.originX + dx, originY: el.originY + dy };
            }
            return el;
          }),
        };
      }

      if (dragOp.kind === 'point') {
        const oldPt = prev.points.find((p) => p.id === dragOp.id);
        const dx = oldPt ? pos.x - oldPt.x : 0;
        const dy = oldPt ? pos.y - oldPt.y : 0;
        return {
          ...prev,
          points: prev.points.map((p) =>
            p.id === dragOp.id ? { ...p, x: pos.x, y: pos.y } : p,
          ),
          elements: prev.elements.map((el) =>
            el.type === 'label' && el.anchorPointId === dragOp.id
              ? { ...el, x: el.x + dx, y: el.y + dy }
              : el,
          ),
        };
      }

      if (dragOp.kind === 'label') {
        return {
          ...prev,
          elements: prev.elements.map((el) =>
            el.id === dragOp.id && el.type === 'label'
              ? { ...el, x: pos.x - dragOp.dx, y: pos.y - dragOp.dy, anchorPointId: undefined }
              : el,
          ),
        };
      }

      if (dragOp.kind === 'seg-label') {
        const dx = dragOp.origDx + (pos.x - dragOp.startX);
        const dy = dragOp.origDy + (pos.y - dragOp.startY);
        return {
          ...prev,
          elements: prev.elements.map((el) =>
            el.id === dragOp.id && el.type === 'segment'
              ? { ...el, labelOffset: { dx: Math.round(dx), dy: Math.round(dy) } }
              : el,
          ),
        };
      }

      if (dragOp.kind === 'angle-label') {
        const dx = dragOp.origDx + (pos.x - dragOp.startX);
        const dy = dragOp.origDy + (pos.y - dragOp.startY);
        return {
          ...prev,
          elements: prev.elements.map((el) =>
            el.id === dragOp.id && el.type === 'angle'
              ? { ...el, labelOffset: { dx: Math.round(dx), dy: Math.round(dy) } }
              : el,
          ),
        };
      }

      if (dragOp.kind === 'circle-rim') {
        const r = Math.max(
          16,
          Math.round(Math.hypot(pos.x - dragOp.centerX, pos.y - dragOp.centerY)),
        );
        return {
          ...prev,
          elements: prev.elements.map((el) =>
            el.id === dragOp.id && el.type === 'circle'
              ? { ...el, radius: r }
              : el,
          ),
        };
      }

      if (dragOp.kind === 'ellipse-move') {
        const cx = Math.round(dragOp.origCx + (pos.x - dragOp.startX));
        const cy = Math.round(dragOp.origCy + (pos.y - dragOp.startY));
        return {
          ...prev,
          elements: prev.elements.map((el) =>
            el.id === dragOp.id && el.type === 'ellipse'
              ? { ...el, cx, cy }
              : el,
          ),
        };
      }

      if (dragOp.kind === 'ellipse-rx') {
        const rx = Math.max(12, Math.round(Math.abs(pos.x - dragOp.cx)));
        return {
          ...prev,
          elements: prev.elements.map((el) =>
            el.id === dragOp.id && el.type === 'ellipse' ? { ...el, rx } : el,
          ),
        };
      }

      if (dragOp.kind === 'ellipse-ry') {
        const ry = Math.max(8, Math.round(Math.abs(pos.y - dragOp.cy)));
        return {
          ...prev,
          elements: prev.elements.map((el) =>
            el.id === dragOp.id && el.type === 'ellipse' ? { ...el, ry } : el,
          ),
        };
      }

      if (dragOp.kind === 'axes-move') {
        const originX = Math.round(dragOp.origX + (pos.x - dragOp.startX));
        const originY = Math.round(dragOp.origY + (pos.y - dragOp.startY));
        return {
          ...prev,
          elements: prev.elements.map((el) =>
            el.id === dragOp.id && el.type === 'axes'
              ? { ...el, originX, originY }
              : el,
          ),
        };
      }

      return prev;
    });

    if (!dragOp.moved) {
      setDragOp((d) => (d ? { ...d, moved: true } : null));
    }
  };

  const handleCanvasPointerUp = () => {
    if (marquee) {
      const minX = Math.min(marquee.x1, marquee.x2);
      const maxX = Math.max(marquee.x1, marquee.x2);
      const minY = Math.min(marquee.y1, marquee.y2);
      const maxY = Math.max(marquee.y1, marquee.y2);
      if (maxX - minX > 6 || maxY - minY > 6) {
        const inBox = (x: number, y: number) =>
          x >= minX && x <= maxX && y >= minY && y <= maxY;
        const ptIds = scene.points
          .filter((p) => inBox(p.x, p.y))
          .map((p) => p.id);
        const ptSet = new Set(ptIds);
        const elIds = scene.elements
          .filter((el) => {
            if (el.type === 'segment') return ptSet.has(el.p1) || ptSet.has(el.p2);
            if (el.type === 'polygon') return el.points.some((pid) => ptSet.has(pid));
            if (el.type === 'circle') return ptSet.has(el.center);
            if (el.type === 'angle') return ptSet.has(el.vertex);
            if (el.type === 'label') {
              return (
                inBox(el.x, el.y) ||
                Boolean(el.anchorPointId && ptSet.has(el.anchorPointId))
              );
            }
            if (el.type === 'ellipse') return inBox(el.cx, el.cy);
            if (el.type === 'axes') return inBox(el.originX, el.originY);
            return false;
          })
          .map((el) => el.id);
        setSelectedPointIds(ptIds);
        setSelectedElementIds(elIds);
      }
      setMarquee(null);
      return;
    }

    if (dragOp) {
      if (dragOp.moved) {
        commitScene(scene);
      } else if (preDragSceneRef.current) {
        setScene(preDragSceneRef.current);
      }
      preDragSceneRef.current = null;
      setDragOp(null);
    }
  };

  const hasMultiSelection =
    selectedPointIds.length + selectedElementIds.length > 0;

  const isPtSelected = (id: string) =>
    (selection?.kind === 'point' && selection.id === id) ||
    selectedPointIds.includes(id);

  const isElSelected = (id: string) =>
    (selection?.kind === 'element' && selection.id === id) ||
    selectedElementIds.includes(id);

  const startGroupMoveFromCurrent = (
    e: React.PointerEvent,
    fallbackPointIds: string[],
    fallbackElementIds: string[],
    sel: SelectionRef,
  ) => {
    if (tool !== 'select') return;
    e.stopPropagation();
    e.preventDefault();
    const pos = toCanvasCoords(e.clientX, e.clientY);
    preDragSceneRef.current = cloneScene(scene);

    if (
      hasMultiSelection &&
      ((sel?.kind === 'point' && selectedPointIds.includes(sel.id)) ||
        (sel?.kind === 'element' && selectedElementIds.includes(sel.id)) ||
        !sel)
    ) {
      setDragOp({
        kind: 'group-move',
        pointIds: selectedPointIds,
        elementIds: selectedElementIds,
        startX: pos.x,
        startY: pos.y,
        moved: false,
      });
      return;
    }

    setSelectedPointIds([]);
    setSelectedElementIds([]);
    setSelection(sel);
    setDragOp({
      kind: 'group-move',
      pointIds: fallbackPointIds,
      elementIds: fallbackElementIds,
      startX: pos.x,
      startY: pos.y,
      moved: false,
    });
  };

  const beginDrag = (e: React.PointerEvent, op: DragOp, sel: SelectionRef) => {
    if (tool !== 'select') return;
    if (
      hasMultiSelection &&
      ((sel?.kind === 'point' && selectedPointIds.includes(sel.id)) ||
        (sel?.kind === 'element' && selectedElementIds.includes(sel.id)))
    ) {
      startGroupMoveFromCurrent(e, selectedPointIds, selectedElementIds, sel);
      return;
    }
    e.stopPropagation();
    e.preventDefault();
    setSelectedPointIds([]);
    setSelectedElementIds([]);
    preDragSceneRef.current = cloneScene(scene);
    setSelection(sel);
    setDragOp(op);
  };

  const updateSelectedElement = (patch: Partial<GeometryElement>) => {
    if (!selection || selection.kind !== 'element') return;
    const next: GeometryScene = {
      ...scene,
      elements: scene.elements.map((el) =>
        el.id === selection.id ? ({ ...el, ...patch } as GeometryElement) : el,
      ),
    };
    commitScene(next);
  };

  const updateSelectedPoint = (patch: Partial<GeometryPoint>) => {
    if (!selection || selection.kind !== 'point') return;
    const next: GeometryScene = {
      ...scene,
      points: scene.points.map((p) =>
        p.id === selection.id ? { ...p, ...patch } : p,
      ),
    };
    commitScene(next);
  };

  const handleStarterClick = (starterId: GeometryStarterId) => {
    const next =
      insertMode === 'add'
        ? mergeStarterIntoScene(scene, starterId, notationMode)
        : createStarterScene(starterId, notationMode);
    commitScene(next);
    setSelection(null);
    setSelectedPointIds([]);
    setSelectedElementIds([]);
    setMarquee(null);
    setPendingPoints([]);
    setTool('select');
  };

  const handleClearCanvas = () => {
    commitScene({
      ...scene,
      points: [],
      elements: [],
    });
    setSelection(null);
    setPendingPoints([]);
  };

  const handleSave = () => {
    if (!editingTarget || !targetBlock) return;
    if (editingTarget.mcqItemId) {
      const updatedFigure: GeometryBlock = {
        ...targetBlock,
        scene: cloneScene(scene),
      };
      setMcqGroupItemFigure(
        editingTarget.questionId,
        editingTarget.mcqItemId,
        updatedFigure,
      );
    } else {
      updateBlock(editingTarget.questionId, editingTarget.blockId, {
        scene: cloneScene(scene),
      });
    }
    closeGeometryEditor();
  };

  if (!editingTarget || !targetBlock) return null;

  const selectedPoint =
    selection?.kind === 'point'
      ? scene.points.find((p) => p.id === selection.id) ?? null
      : null;
  const selectedElement =
    selection?.kind === 'element'
      ? scene.elements.find((el) => el.id === selection.id) ?? null
      : null;

  const filteredStarters = GEOMETRY_STARTERS.filter(
    (s) => s.category === starterCategory,
  );

  const appendTokenToSelected = (token: string) => {
    if (!selectedElement) return;
    if (selectedElement.type === 'segment') {
      const cur = selectedElement.label ?? '';
      updateSelectedElement({ label: cur ? `${cur} ${token}` : token });
    } else if (selectedElement.type === 'angle') {
      const cur = selectedElement.label ?? '';
      updateSelectedElement({ label: `${cur}${token}` });
    } else if (selectedElement.type === 'label') {
      updateSelectedElement({ text: `${selectedElement.text}${token}` });
    }
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 backdrop-blur-[1px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeGeometryEditor();
      }}
    >
      <div className="flex h-[90vh] w-[96vw] max-w-[1220px] flex-col overflow-hidden rounded-lg border border-slate-300 bg-white shadow-2xl">
        {/* Top Modal Header */}
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <Compass className="h-4.5 w-4.5 text-teal-700" />
              <span>استوديو الرسم الهندسي الحر</span>
            </div>
            <span className="hidden rounded bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800 sm:inline">
              رسم حر غير مقيد بالقياسات
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={undo}
              disabled={historyIdx <= 0}
              title="تراجع (Ctrl+Z)"
              className="flex items-center gap-1 border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              <Undo2 className="h-3.5 w-3.5" />
              <span>تراجع</span>
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={historyIdx >= history.length - 1}
              title="إعادة (Ctrl+Y)"
              className="flex items-center gap-1 border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              <Redo2 className="h-3.5 w-3.5" />
              <span>إعادة</span>
            </button>

            <span className="mx-1 h-4 w-px bg-slate-300" />

            <button
              type="button"
              onClick={() =>
                setScene((s) => ({ ...s, showGrid: !(s.showGrid ?? true) }))
              }
              className={`flex items-center gap-1 border px-2 py-1 text-xs font-semibold transition ${
                scene.showGrid !== false
                  ? 'border-blue-600 bg-blue-50 text-blue-800'
                  : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Grid3X3 className="h-3.5 w-3.5" />
              <span>الشبكة</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setScene((s) => ({ ...s, snapToGrid: !s.snapToGrid }))
              }
              className={`flex items-center gap-1 border px-2 py-1 text-xs font-semibold transition ${
                scene.snapToGrid
                  ? 'border-blue-600 bg-blue-50 text-blue-800'
                  : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Magnet className="h-3.5 w-3.5" />
              <span>التقاط للشبكة</span>
            </button>
            <button
              type="button"
              onClick={handleClearCanvas}
              className="flex items-center gap-1 border border-rose-200 bg-white px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>تفريغ اللوحة</span>
            </button>

            <span className="mx-1 h-4 w-px bg-slate-300" />

            <button
              type="button"
              onClick={closeGeometryEditor}
              className="flex items-center gap-1 border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <X className="h-3.5 w-3.5" />
              <span>إلغاء</span>
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="flex items-center gap-1.5 bg-teal-700 px-3.5 py-1 text-xs font-bold text-white shadow-xs hover:bg-teal-800"
            >
              <Check className="h-3.5 w-3.5" />
              <span>حفظ وإدراج في الورقة</span>
            </button>
          </div>
        </header>

        {/* Drawing Tools Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-1.5">
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { id: 'select', label: 'تحديد وتحريك', icon: <MousePointer2 className="h-3.5 w-3.5" /> },
                { id: 'move-all', label: 'تحريك الكل', icon: <Move className="h-3.5 w-3.5" /> },
                { id: 'segment', label: 'قطعة / خط', icon: <Minus className="h-3.5 w-3.5 -rotate-45" /> },
                { id: 'polygon', label: 'مضلع حر', icon: <Pentagon className="h-3.5 w-3.5" /> },
                { id: 'circle', label: 'دائرة', icon: <CircleIcon className="h-3.5 w-3.5" /> },
                { id: 'angle', label: 'علامة زاوية', icon: <Compass className="h-3.5 w-3.5" /> },
                { id: 'point', label: 'نقطة', icon: <Plus className="h-3.5 w-3.5" /> },
                { id: 'label', label: 'نص / قياس', icon: <Type className="h-3.5 w-3.5" /> },
              ] as Array<{ id: DrawTool; label: string; icon: React.ReactNode }>
            ).map((t) => {
              const active = tool === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setTool(t.id);
                    setPendingPoints([]);
                  }}
                  className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-semibold transition ${
                    active
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={selectAll}
              title="تحديد كل عناصر الشكل (Ctrl+A)"
              className="flex items-center gap-1 rounded border border-teal-700 bg-teal-50 px-2 py-1 text-xs font-bold text-teal-800 hover:bg-teal-100"
            >
              <CheckSquare className="h-3.5 w-3.5" />
              <span>تحديد الكل</span>
            </button>

            {tool === 'polygon' && pendingPoints.length >= 3 && (
              <button
                type="button"
                onClick={() => finishPolygon(pendingPoints)}
                className="mr-2 rounded bg-teal-700 px-2.5 py-1 text-xs font-bold text-white hover:bg-teal-800"
              >
                إغلاق المضلع ({formatNumber(pendingPoints.length, numeralSystem)})
              </button>
            )}
          </div>

          <span className="text-[11px] font-medium text-slate-500">
            {TOOL_HINTS[tool]}
          </span>
        </div>

        {/* Main 3-Column Studio Body */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* Right Sidebar: Starter Library */}
          <aside className="flex w-60 shrink-0 flex-col border-l border-slate-200 bg-slate-50/70">
            <div className="border-b border-slate-200 p-2.5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">
                  أشكال جاهزة للبداية
                </span>
              </div>
              <div className="grid grid-cols-2 border border-slate-300 bg-white text-[11px]">
                <button
                  type="button"
                  onClick={() => setInsertMode('replace')}
                  className={`py-1 font-semibold ${
                    insertMode === 'replace'
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  استبدال اللوحة
                </button>
                <button
                  type="button"
                  onClick={() => setInsertMode('add')}
                  className={`py-1 font-semibold ${
                    insertMode === 'add'
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  إضافة فوق الرسم
                </button>
              </div>
            </div>

            {/* Category Tabs */}
            <div className="grid grid-cols-3 border-b border-slate-200 bg-white text-[11px] font-bold">
              {(
                [
                  ['2d', 'مستوية'],
                  ['3d', 'مجسمات'],
                  ['axes', 'إحداثيات'],
                ] as const
              ).map(([cat, title]) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setStarterCategory(cat)}
                  className={`border-b-2 py-2 transition ${
                    starterCategory === cat
                      ? 'border-teal-700 bg-teal-50/50 text-teal-800'
                      : 'border-transparent text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {title}
                </button>
              ))}
            </div>

            <div className="flex-1 space-y-1.5 overflow-y-auto p-2.5">
              {filteredStarters.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => handleStarterClick(st.id)}
                  className="w-full border border-slate-200 bg-white p-2 text-right transition hover:border-teal-600 hover:bg-teal-50/30"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-slate-800">
                      {st.name}
                    </span>
                    {st.category === '3d' && (
                      <Box className="h-3.5 w-3.5 shrink-0 text-teal-700" />
                    )}
                  </div>
                  <p className="mt-0.5 text-[10.5px] leading-snug text-slate-500">
                    {st.description}
                  </p>
                </button>
              ))}
            </div>
          </aside>

          {/* Center Interactive SVG Canvas */}
          <main className="flex min-w-0 flex-1 items-center justify-center overflow-auto bg-slate-100 p-4">
            <div className="relative w-full max-w-[780px] rounded border border-slate-300 bg-white shadow-sm">
              <svg
                ref={svgRef}
                viewBox={`0 0 ${canvasW} ${canvasH}`}
                className={`block h-auto w-full select-none ${
                  tool === 'move-all'
                    ? 'cursor-move'
                    : tool === 'select'
                      ? 'cursor-default'
                      : 'cursor-crosshair'
                }`}
                style={{ fontFamily: "'Cairo', 'Amiri', sans-serif", direction: 'ltr' }}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onDoubleClick={() => {
                  if (tool === 'polygon' && pendingPoints.length >= 3) {
                    finishPolygon(pendingPoints);
                  }
                }}
              >
                <defs>
                  <marker
                    id="studio-arr-end"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto"
                  >
                    <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="context-stroke" />
                  </marker>
                  <marker
                    id="studio-arr-start"
                    viewBox="0 0 10 10"
                    refX="2"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto"
                  >
                    <path d="M 10 1.5 L 1 5 L 10 8.5 z" fill="context-stroke" />
                  </marker>
                </defs>

                {/* Editor Background Grid */}
                {scene.showGrid !== false && (
                  <g className="pointer-events-none">
                    {Array.from(
                      { length: Math.floor(canvasW / GRID_STEP) },
                      (_, i) => (i + 1) * GRID_STEP,
                    ).map((gx) => (
                      <line
                        key={`gx_${gx}`}
                        x1={gx}
                        y1={0}
                        x2={gx}
                        y2={canvasH}
                        stroke={gx % (GRID_STEP * 4) === 0 ? '#e2e8f0' : '#f1f5f9'}
                        strokeWidth={1}
                      />
                    ))}
                    {Array.from(
                      { length: Math.floor(canvasH / GRID_STEP) },
                      (_, i) => (i + 1) * GRID_STEP,
                    ).map((gy) => (
                      <line
                        key={`gy_${gy}`}
                        x1={0}
                        y1={gy}
                        x2={canvasW}
                        y2={gy}
                        stroke={gy % (GRID_STEP * 4) === 0 ? '#e2e8f0' : '#f1f5f9'}
                        strokeWidth={1}
                      />
                    ))}
                  </g>
                )}

                {/* Scene content wrapper: passes pointer events straight to canvas in move-all mode */}
                <g className={tool === 'move-all' ? 'pointer-events-none' : undefined}>
                {/* Multi-selection drag zone behind elements */}
                {multiBounds && tool === 'select' && (
                  <rect
                    x={multiBounds.x}
                    y={multiBounds.y}
                    width={multiBounds.w}
                    height={multiBounds.h}
                    fill="rgba(15, 118, 110, 0.05)"
                    stroke="#0f766e"
                    strokeDasharray="5 3"
                    strokeWidth={1.2}
                    className="cursor-move"
                    onPointerDown={(e) =>
                      startGroupMoveFromCurrent(
                        e,
                        selectedPointIds,
                        selectedElementIds,
                        null,
                      )
                    }
                  />
                )}

                {/* 1. Coordinate Axes */}
                {scene.elements
                  .filter((e): e is GeometryAxes => e.type === 'axes')
                  .map((ax) => {
                    const isSel = isElSelected(ax.id);
                    const left = ax.originX + ax.xMin * ax.stepPx;
                    const right = ax.originX + ax.xMax * ax.stepPx;
                    const top = ax.originY - ax.yMax * ax.stepPx;
                    const bottom = ax.originY - ax.yMin * ax.stepPx;
                    const xs: number[] = [];
                    for (let x = ax.xMin; x <= ax.xMax; x += 1) xs.push(x);
                    const ys: number[] = [];
                    for (let y = ax.yMin; y <= ax.yMax; y += 1) ys.push(y);

                    return (
                      <g
                        key={ax.id}
                        onPointerDown={(e) => {
                          if (tool !== 'select') return;
                          const pos = toCanvasCoords(e.clientX, e.clientY);
                          beginDrag(
                            e,
                            {
                              kind: 'axes-move',
                              id: ax.id,
                              startX: pos.x,
                              startY: pos.y,
                              origX: ax.originX,
                              origY: ax.originY,
                              moved: false,
                            },
                            { kind: 'element', id: ax.id },
                          );
                        }}
                        className={tool === 'select' ? 'cursor-move' : undefined}
                      >
                        {ax.showGrid && (
                          <>
                            {xs.map((x) => (
                              <line
                                key={`axg_${x}`}
                                x1={ax.originX + x * ax.stepPx}
                                y1={top}
                                x2={ax.originX + x * ax.stepPx}
                                y2={bottom}
                                stroke="#cbd5e1"
                                strokeWidth={1}
                              />
                            ))}
                            {ys.map((y) => (
                              <line
                                key={`ayg_${y}`}
                                x1={left}
                                y1={ax.originY - y * ax.stepPx}
                                x2={right}
                                y2={ax.originY - y * ax.stepPx}
                                stroke="#cbd5e1"
                                strokeWidth={1}
                              />
                            ))}
                          </>
                        )}
                        <line
                          x1={left - 10}
                          y1={ax.originY}
                          x2={right + 12}
                          y2={ax.originY}
                          stroke={isSel ? '#0f766e' : '#334155'}
                          strokeWidth={isSel ? 2.2 : 1.6}
                          markerStart="url(#studio-arr-start)"
                          markerEnd="url(#studio-arr-end)"
                        />
                        <line
                          x1={ax.originX}
                          y1={bottom + 10}
                          x2={ax.originX}
                          y2={top - 12}
                          stroke={isSel ? '#0f766e' : '#334155'}
                          strokeWidth={isSel ? 2.2 : 1.6}
                          markerStart="url(#studio-arr-start)"
                          markerEnd="url(#studio-arr-end)"
                        />
                        {ax.showNumbers &&
                          xs.map((x) =>
                            x === 0 ? null : (
                              <text
                                key={`txn_${x}`}
                                x={ax.originX + x * ax.stepPx}
                                y={ax.originY + 14}
                                textAnchor="middle"
                                fontSize={10}
                                fill="#475569"
                              >
                                {formatNumber(String(x), numeralSystem)}
                              </text>
                            ),
                          )}
                        {ax.showNumbers &&
                          ys.map((y) =>
                            y === 0 ? null : (
                              <text
                                key={`tyn_${y}`}
                                x={ax.originX - 8}
                                y={ax.originY - y * ax.stepPx + 3.5}
                                textAnchor="end"
                                fontSize={10}
                                fill="#475569"
                              >
                                {formatNumber(String(y), numeralSystem)}
                              </text>
                            ),
                          )}
                        {ax.xLabel && (
                          <text
                            x={right + 18}
                            y={ax.originY + 4}
                            fontSize={12.5}
                            fontWeight={700}
                            fill="#0f172a"
                          >
                            {ax.xLabel}
                          </text>
                        )}
                        {ax.yLabel && (
                          <text
                            x={ax.originX}
                            y={top - 18}
                            textAnchor="middle"
                            fontSize={12.5}
                            fontWeight={700}
                            fill="#0f172a"
                          >
                            {ax.yLabel}
                          </text>
                        )}
                      </g>
                    );
                  })}

                {/* 2. Polygons */}
                {scene.elements
                  .filter((e): e is GeometryPolygon => e.type === 'polygon')
                  .map((poly) => {
                    const pts = poly.points
                      .map((pid) => ptMap.get(pid))
                      .filter((p): p is GeometryPoint => Boolean(p));
                    if (pts.length < 3) return null;
                    const isSel = isElSelected(poly.id);
                    return (
                      <polygon
                        key={poly.id}
                        points={pts.map((p) => `${p.x},${p.y}`).join(' ')}
                        fill={poly.fill ?? 'rgba(30, 64, 175, 0.06)'}
                        stroke={isSel ? '#0f766e' : (poly.stroke ?? 'none')}
                        strokeWidth={poly.strokeWidth ?? 1.5}
                        strokeDasharray={dashForStyle(poly.style)}
                        className={tool === 'select' ? 'cursor-move' : undefined}
                        onPointerDown={(e) =>
                          startGroupMoveFromCurrent(
                            e,
                            poly.points,
                            [poly.id],
                            { kind: 'element', id: poly.id },
                          )
                        }
                      />
                    );
                  })}

                {/* 3. Circles & Ellipses */}
                {scene.elements
                  .filter((e): e is GeometryCircle => e.type === 'circle')
                  .map((circ) => {
                    const center = ptMap.get(circ.center);
                    if (!center) return null;
                    const isSel = isElSelected(circ.id);
                    return (
                      <g key={circ.id}>
                        <circle
                          cx={center.x}
                          cy={center.y}
                          r={circ.radius}
                          fill={circ.fill ?? 'none'}
                          stroke={isSel ? '#0f766e' : (circ.stroke ?? '#0f172a')}
                          strokeWidth={isSel ? 2.6 : (circ.strokeWidth ?? 2)}
                          strokeDasharray={dashForStyle(circ.style)}
                          onPointerDown={(e) =>
                            startGroupMoveFromCurrent(
                              e,
                              [circ.center],
                              [circ.id],
                              { kind: 'element', id: circ.id },
                            )
                          }
                          className={tool === 'select' ? 'cursor-move' : undefined}
                        />
                        {isSel && tool === 'select' && (
                          <circle
                            cx={center.x + circ.radius}
                            cy={center.y}
                            r={5.5}
                            fill="#0f766e"
                            stroke="#ffffff"
                            strokeWidth={1.5}
                            className="cursor-ew-resize"
                            onPointerDown={(e) =>
                              beginDrag(
                                e,
                                {
                                  kind: 'circle-rim',
                                  id: circ.id,
                                  centerX: center.x,
                                  centerY: center.y,
                                  moved: false,
                                },
                                { kind: 'element', id: circ.id },
                              )
                            }
                          />
                        )}
                      </g>
                    );
                  })}

                {scene.elements
                  .filter((e): e is GeometryEllipse => e.type === 'ellipse')
                  .map((el) => {
                    const isSel = isElSelected(el.id);
                    const stroke = isSel ? '#0f766e' : (el.stroke ?? '#0f172a');
                    const sw = isSel ? 2.6 : (el.strokeWidth ?? 2);
                    const dash = dashForStyle(el.style);
                    return (
                      <g key={el.id}>
                        {el.startDeg !== undefined && el.endDeg !== undefined ? (
                          <path
                            d={ellipseArcPath(el)}
                            fill={el.fill ?? 'none'}
                            stroke={stroke}
                            strokeWidth={sw}
                            strokeDasharray={dash}
                            strokeLinecap="round"
                            className={tool === 'select' ? 'cursor-move' : undefined}
                            onPointerDown={(e) => {
                              if (tool !== 'select') return;
                              const pos = toCanvasCoords(e.clientX, e.clientY);
                              beginDrag(
                                e,
                                {
                                  kind: 'ellipse-move',
                                  id: el.id,
                                  startX: pos.x,
                                  startY: pos.y,
                                  origCx: el.cx,
                                  origCy: el.cy,
                                  moved: false,
                                },
                                { kind: 'element', id: el.id },
                              );
                            }}
                          />
                        ) : (
                          <ellipse
                            cx={el.cx}
                            cy={el.cy}
                            rx={el.rx}
                            ry={el.ry}
                            fill={el.fill ?? 'none'}
                            stroke={stroke}
                            strokeWidth={sw}
                            strokeDasharray={dash}
                            className={tool === 'select' ? 'cursor-move' : undefined}
                            onPointerDown={(e) => {
                              if (tool !== 'select') return;
                              const pos = toCanvasCoords(e.clientX, e.clientY);
                              beginDrag(
                                e,
                                {
                                  kind: 'ellipse-move',
                                  id: el.id,
                                  startX: pos.x,
                                  startY: pos.y,
                                  origCx: el.cx,
                                  origCy: el.cy,
                                  moved: false,
                                },
                                { kind: 'element', id: el.id },
                              );
                            }}
                          />
                        )}
                        {isSel && tool === 'select' && (
                          <>
                            <circle
                              cx={el.cx + el.rx}
                              cy={el.cy}
                              r={5}
                              fill="#0f766e"
                              stroke="#ffffff"
                              strokeWidth={1.5}
                              className="cursor-ew-resize"
                              onPointerDown={(e) =>
                                beginDrag(
                                  e,
                                  {
                                    kind: 'ellipse-rx',
                                    id: el.id,
                                    cx: el.cx,
                                    moved: false,
                                  },
                                  { kind: 'element', id: el.id },
                                )
                              }
                            />
                            <circle
                              cx={el.cx}
                              cy={el.cy + el.ry}
                              r={5}
                              fill="#0f766e"
                              stroke="#ffffff"
                              strokeWidth={1.5}
                              className="cursor-ns-resize"
                              onPointerDown={(e) =>
                                beginDrag(
                                  e,
                                  {
                                    kind: 'ellipse-ry',
                                    id: el.id,
                                    cy: el.cy,
                                    moved: false,
                                  },
                                  { kind: 'element', id: el.id },
                                )
                              }
                            />
                          </>
                        )}
                      </g>
                    );
                  })}

                {/* 4. Angles */}
                {scene.elements
                  .filter((e): e is GeometryAngle => e.type === 'angle')
                  .map((ang) => {
                    const p1 = ptMap.get(ang.p1);
                    const v = ptMap.get(ang.vertex);
                    const p2 = ptMap.get(ang.p2);
                    if (!p1 || !v || !p2) return null;
                    const isSel = isElSelected(ang.id);
                    const color = isSel ? '#1d4ed8' : (ang.color ?? '#0f766e');
                    const r = ang.radius ?? (ang.kind === 'right' ? 14 : 24);
                    const g = getAngleGeometry(p1, v, p2, r);
                    const labelDist = r + (ang.kind === 'double-arc' ? 17 : 13);
                    const lx =
                      v.x + labelDist * Math.cos(g.midAngle) + (ang.labelOffset?.dx ?? 0);
                    const ly =
                      v.y + labelDist * Math.sin(g.midAngle) + (ang.labelOffset?.dy ?? 0);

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

                    return (
                      <g
                        key={ang.id}
                        className={tool === 'select' ? 'cursor-pointer' : undefined}
                        onClick={(e) => {
                          if (tool !== 'select') return;
                          e.stopPropagation();
                          setSelection({ kind: 'element', id: ang.id });
                        }}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          setSelection({ kind: 'element', id: ang.id });
                          requestAnimationFrame(() => textInputRef.current?.focus());
                        }}
                      >
                        {ang.kind === 'right' ? (
                          <polyline
                            points={`${v.x + a1x},${v.y + a1y} ${v.x + a1x + a2x},${v.y + a1y + a2y} ${v.x + a2x},${v.y + a2y}`}
                            fill="none"
                            stroke={color}
                            strokeWidth={isSel ? 2.4 : 1.7}
                          />
                        ) : ang.kind === 'sector' ? (
                          <path
                            d={`M ${v.x} ${v.y} L ${g.x1} ${g.y1} A ${r} ${r} 0 ${g.largeArc} ${g.sweep} ${g.x2} ${g.y2} Z`}
                            fill="rgba(15, 118, 110, 0.16)"
                            stroke={color}
                            strokeWidth={isSel ? 2.2 : 1.6}
                          />
                        ) : (
                          <>
                            <path
                              d={`M ${g.x1} ${g.y1} A ${r} ${r} 0 ${g.largeArc} ${g.sweep} ${g.x2} ${g.y2}`}
                              fill="none"
                              stroke={color}
                              strokeWidth={isSel ? 2.4 : 1.7}
                            />
                            {ang.kind === 'double-arc' && (
                              <path
                                d={`M ${getAngleGeometry(p1, v, p2, r + 5).x1} ${getAngleGeometry(p1, v, p2, r + 5).y1} A ${r + 5} ${r + 5} 0 ${g.largeArc} ${g.sweep} ${getAngleGeometry(p1, v, p2, r + 5).x2} ${getAngleGeometry(p1, v, p2, r + 5).y2}`}
                                fill="none"
                                stroke={color}
                                strokeWidth={1.5}
                              />
                            )}
                          </>
                        )}

                        {ang.label && ang.label.trim() !== '' && (
                          <text
                            x={lx}
                            y={ly}
                            textAnchor="middle"
                            dominantBaseline="middle"
                            fontSize={12}
                            fontWeight={700}
                            fill={color}
                            stroke="#ffffff"
                            strokeWidth={3}
                            paintOrder="stroke"
                            className={tool === 'select' ? 'cursor-move' : undefined}
                            onPointerDown={(e) => {
                              if (tool !== 'select') return;
                              const pos = toCanvasCoords(e.clientX, e.clientY);
                              beginDrag(
                                e,
                                {
                                  kind: 'angle-label',
                                  id: ang.id,
                                  startX: pos.x,
                                  startY: pos.y,
                                  origDx: ang.labelOffset?.dx ?? 0,
                                  origDy: ang.labelOffset?.dy ?? 0,
                                  moved: false,
                                },
                                { kind: 'element', id: ang.id },
                              );
                            }}
                          >
                            {formatNumber(ang.label, numeralSystem)}
                          </text>
                        )}
                      </g>
                    );
                  })}

                {/* 5. Segments */}
                {scene.elements
                  .filter((e): e is GeometrySegment => e.type === 'segment')
                  .map((seg) => {
                    const a = ptMap.get(seg.p1);
                    const b = ptMap.get(seg.p2);
                    if (!a || !b) return null;
                    const isSel = isElSelected(seg.id);
                    const stroke = isSel
                      ? '#1d4ed8'
                      : (seg.stroke ?? '#0f172a');
                    const sw = isSel ? Math.max(2.8, seg.strokeWidth ?? 2) : (seg.strokeWidth ?? 2);
                    const labelPos = getSegmentLabelCoords(a, b, seg.labelOffset);

                    return (
                      <g key={seg.id}>
                        {/* Invisible wide hit area */}
                        <line
                          x1={a.x}
                          y1={a.y}
                          x2={b.x}
                          y2={b.y}
                          stroke="transparent"
                          strokeWidth={14}
                          className={tool === 'select' ? 'cursor-move' : undefined}
                          onPointerDown={(e) =>
                            startGroupMoveFromCurrent(
                              e,
                              [seg.p1, seg.p2],
                              [seg.id],
                              { kind: 'element', id: seg.id },
                            )
                          }
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            setSelectedPointIds([]);
                            setSelectedElementIds([]);
                            setSelection({ kind: 'element', id: seg.id });
                            requestAnimationFrame(() => textInputRef.current?.focus());
                          }}
                        />
                        <line
                          x1={a.x}
                          y1={a.y}
                          x2={b.x}
                          y2={b.y}
                          stroke={stroke}
                          strokeWidth={sw}
                          strokeLinecap="round"
                          strokeDasharray={dashForStyle(seg.style)}
                          markerStart={
                            seg.arrows === 'start' || seg.arrows === 'both'
                              ? 'url(#studio-arr-start)'
                              : undefined
                          }
                          markerEnd={
                            seg.arrows === 'end' || seg.arrows === 'both'
                              ? 'url(#studio-arr-end)'
                              : undefined
                          }
                          className="pointer-events-none"
                        />

                        {/* Ticks & Parallel marks preview */}
                        {(() => {
                          const dx = b.x - a.x;
                          const dy = b.y - a.y;
                          const len = Math.hypot(dx, dy);
                          if (len < 12) return null;
                          const ux = dx / len;
                          const uy = dy / len;
                          const nx = -uy;
                          const ny = ux;
                          const elems: React.ReactNode[] = [];
                          const tc = seg.ticks ?? 0;
                          if (tc > 0) {
                            const mx = (a.x + b.x) / 2;
                            const my = (a.y + b.y) / 2;
                            const startIdx = -((tc - 1) / 2);
                            for (let i = 0; i < tc; i += 1) {
                              const sh = (startIdx + i) * 4.5;
                              const cx = mx + ux * sh;
                              const cy = my + uy * sh;
                              elems.push(
                                <line
                                  key={`tk_${i}`}
                                  x1={cx - nx * 5}
                                  y1={cy - ny * 5}
                                  x2={cx + nx * 5}
                                  y2={cy + ny * 5}
                                  stroke={stroke}
                                  strokeWidth={1.6}
                                  className="pointer-events-none"
                                />,
                              );
                            }
                          }
                          const pc = seg.parallel ?? 0;
                          if (pc > 0) {
                            const tBase = tc > 0 ? 0.34 : 0.5;
                            const startIdx = -((pc - 1) / 2);
                            for (let i = 0; i < pc; i += 1) {
                              const sh = (startIdx + i) * 5.5;
                              const cx = a.x + dx * tBase + ux * sh;
                              const cy = a.y + dy * tBase + uy * sh;
                              elems.push(
                                <polyline
                                  key={`pr_${i}`}
                                  points={`${cx - ux * 3 + nx * 4.5},${cy - uy * 3 + ny * 4.5} ${cx + ux * 4.5},${cy + uy * 4.5} ${cx - ux * 3 - nx * 4.5},${cy - uy * 3 - ny * 4.5}`}
                                  fill="none"
                                  stroke={stroke}
                                  strokeWidth={1.6}
                                  className="pointer-events-none"
                                />,
                              );
                            }
                          }
                          return elems;
                        })()}

                        {seg.label && seg.label.trim() !== '' && (
                          <text
                            x={labelPos.x}
                            y={labelPos.y}
                            textAnchor="middle"
                            dominantBaseline="middle"
                            fontSize={12.5}
                            fontWeight={700}
                            fill={isSel ? '#1d4ed8' : '#0f172a'}
                            stroke="#ffffff"
                            strokeWidth={3.2}
                            paintOrder="stroke"
                            className={tool === 'select' ? 'cursor-move' : undefined}
                            onPointerDown={(e) => {
                              if (tool !== 'select') return;
                              const pos = toCanvasCoords(e.clientX, e.clientY);
                              beginDrag(
                                e,
                                {
                                  kind: 'seg-label',
                                  id: seg.id,
                                  startX: pos.x,
                                  startY: pos.y,
                                  origDx: seg.labelOffset?.dx ?? 0,
                                  origDy: seg.labelOffset?.dy ?? 0,
                                  moved: false,
                                },
                                { kind: 'element', id: seg.id },
                              );
                            }}
                            onDoubleClick={(e) => {
                              e.stopPropagation();
                              setSelection({ kind: 'element', id: seg.id });
                              requestAnimationFrame(() => textInputRef.current?.focus());
                            }}
                          >
                            {formatNumber(seg.label, numeralSystem)}
                          </text>
                        )}
                      </g>
                    );
                  })}

                {/* 6. Free Text Labels */}
                {scene.elements
                  .filter((e): e is GeometryTextLabel => e.type === 'label')
                  .map((lbl) => {
                    const isSel = isElSelected(lbl.id);
                    return (
                      <g key={lbl.id}>
                        {isSel && (
                          <rect
                            x={lbl.x - Math.max(18, lbl.text.length * 4.5)}
                            y={lbl.y - 12}
                            width={Math.max(36, lbl.text.length * 9)}
                            height={24}
                            rx={3}
                            fill="rgba(29, 78, 216, 0.08)"
                            stroke="#1d4ed8"
                            strokeDasharray="3 2"
                            strokeWidth={1}
                            className="pointer-events-none"
                          />
                        )}
                        <text
                          x={lbl.x}
                          y={lbl.y}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fontSize={lbl.fontSize ?? 13}
                          fontWeight={lbl.bold ? 700 : 600}
                          fill={isSel ? '#1d4ed8' : (lbl.color ?? '#0f172a')}
                          stroke="#ffffff"
                          strokeWidth={3}
                          paintOrder="stroke"
                          className={tool === 'select' ? 'cursor-move' : undefined}
                          onPointerDown={(e) => {
                            if (tool !== 'select') return;
                            const pos = toCanvasCoords(e.clientX, e.clientY);
                            beginDrag(
                              e,
                              {
                                kind: 'label',
                                id: lbl.id,
                                dx: pos.x - lbl.x,
                                dy: pos.y - lbl.y,
                                moved: false,
                              },
                              { kind: 'element', id: lbl.id },
                            );
                          }}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            setSelection({ kind: 'element', id: lbl.id });
                            requestAnimationFrame(() => textInputRef.current?.select());
                          }}
                        >
                          {formatNumber(lbl.text, numeralSystem)}
                        </text>
                      </g>
                    );
                  })}

                {/* 7. In-progress rubber-band preview */}
                {pendingPoints.length > 0 && cursorPos && (
                  <g className="pointer-events-none">
                    {tool === 'segment' && ptMap.get(pendingPoints[0]) && (
                      <line
                        x1={ptMap.get(pendingPoints[0])!.x}
                        y1={ptMap.get(pendingPoints[0])!.y}
                        x2={cursorPos.x}
                        y2={cursorPos.y}
                        stroke="#0f766e"
                        strokeWidth={2}
                        strokeDasharray="5 4"
                      />
                    )}
                    {tool === 'polygon' && (
                      <polyline
                        points={[
                          ...pendingPoints
                            .map((pid) => ptMap.get(pid))
                            .filter((p): p is GeometryPoint => Boolean(p))
                            .map((p) => `${p.x},${p.y}`),
                          `${cursorPos.x},${cursorPos.y}`,
                        ].join(' ')}
                        fill="none"
                        stroke="#0f766e"
                        strokeWidth={2}
                        strokeDasharray="5 4"
                      />
                    )}
                    {tool === 'circle' && ptMap.get(pendingPoints[0]) && (
                      <circle
                        cx={ptMap.get(pendingPoints[0])!.x}
                        cy={ptMap.get(pendingPoints[0])!.y}
                        r={Math.max(
                          12,
                          Math.hypot(
                            cursorPos.x - ptMap.get(pendingPoints[0])!.x,
                            cursorPos.y - ptMap.get(pendingPoints[0])!.y,
                          ),
                        )}
                        fill="none"
                        stroke="#0f766e"
                        strokeWidth={1.8}
                        strokeDasharray="5 4"
                      />
                    )}
                  </g>
                )}

                {/* 8. Draggable Vertex Handles */}
                {scene.points.map((pt) => {
                  const isSel = isPtSelected(pt.id);
                  const isPending = pendingPoints.includes(pt.id);
                  return (
                    <g key={pt.id}>
                      {/* Larger invisible hit target */}
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={10}
                        fill="transparent"
                        className={tool === 'select' ? 'cursor-move' : 'pointer-events-none'}
                        onPointerDown={(e) => {
                          if (tool !== 'select') return;
                          beginDrag(
                            e,
                            { kind: 'point', id: pt.id, moved: false },
                            { kind: 'point', id: pt.id },
                          );
                        }}
                      />
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isSel || isPending ? 5.5 : pt.visible ? 4 : 3.5}
                        fill={
                          isPending
                            ? '#0f766e'
                            : isSel
                              ? '#1d4ed8'
                              : pt.visible
                                ? '#0f172a'
                                : '#ffffff'
                        }
                        stroke={isSel ? '#1d4ed8' : '#0f766e'}
                        strokeWidth={1.8}
                        className="pointer-events-none"
                      />
                    </g>
                  );
                })}
                </g>

                {/* 9. Marquee Drag Selection Box */}
                {marquee && (
                  <rect
                    x={Math.min(marquee.x1, marquee.x2)}
                    y={Math.min(marquee.y1, marquee.y2)}
                    width={Math.abs(marquee.x2 - marquee.x1)}
                    height={Math.abs(marquee.y2 - marquee.y1)}
                    fill="rgba(29, 78, 216, 0.08)"
                    stroke="#1d4ed8"
                    strokeDasharray="4 3"
                    strokeWidth={1.3}
                    className="pointer-events-none"
                  />
                )}
              </svg>
            </div>
          </main>

          {/* Left Contextual Properties Panel */}
          <aside className="flex w-64 shrink-0 flex-col border-r border-slate-200 bg-white">
            <div className="border-b border-slate-200 bg-slate-50 px-3 py-2">
              <span className="text-xs font-bold text-slate-800">
                خصائص العنصر المحدد
              </span>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-3 text-xs">
              {!selectedPoint && !selectedElement && hasMultiSelection && (
                <div className="space-y-2.5 rounded border border-teal-200 bg-teal-50/50 p-2.5">
                  <div className="font-bold text-teal-900">
                    تم تحديد {formatNumber(selectedPointIds.length, numeralSystem)} نقطة و{' '}
                    {formatNumber(selectedElementIds.length, numeralSystem)} عنصر
                  </div>
                  <p className="text-[11px] leading-relaxed text-teal-800">
                    اسحب داخل الإطار المحدد أو من أي نقطة فيه لتحريك الشكل كاملاً.
                  </p>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={deleteSelection}
                      className="flex flex-1 items-center justify-center gap-1 border border-rose-300 bg-white py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>حذف المحدد</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPointIds([]);
                        setSelectedElementIds([]);
                      }}
                      className="flex-1 border border-slate-300 bg-white py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      إلغاء التحديد
                    </button>
                  </div>
                </div>
              )}

              {!selectedPoint && !selectedElement && !hasMultiSelection && (
                <div className="space-y-2.5 text-slate-600">
                  <p className="rounded border border-slate-200 bg-slate-50 p-2.5 leading-relaxed">
                    انقر على أي <strong>ضلع</strong>، <strong>زاوية</strong>،{' '}
                    <strong>نقطة</strong>، أو <strong>نص</strong> لتعديل قياسه
                    ومظهره دون التأثير على أبعاد الرسم.
                  </p>
                  <div className="space-y-1 text-[11px] text-slate-500">
                    <div>• اسحب مربع تحديد حول الشكل أو اختر «تحريك الكل» لنقل الشكل كاملاً.</div>
                    <div>• اسحب أي نقطة زرقاء لتغيير شكل المضلع بحرية.</div>
                    <div>• اسحب القياسات مباشرة لتحريك موضعها.</div>
                    <div>• اضغط <kbd className="border px-1">Delete</kbd> لحذف المحدد.</div>
                  </div>
                </div>
              )}

              {/* Point Inspector */}
              {selectedPoint && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">رأس / نقطة</span>
                    <button
                      type="button"
                      onClick={deleteSelection}
                      className="flex items-center gap-1 text-rose-600 hover:text-rose-800"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>حذف</span>
                    </button>
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedPoint.visible)}
                      onChange={(e) =>
                        updateSelectedPoint({ visible: e.target.checked })
                      }
                      className="accent-teal-700"
                    />
                    <span>إظهار دائرة النقطة في الطباعة</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      const lbl: GeometryTextLabel = {
                        id: nextGeomId('el'),
                        type: 'label',
                        x: selectedPoint.x + 14,
                        y: selectedPoint.y - 14,
                        text: notationMode === 'arabic' ? 'أ' : 'A',
                        bold: true,
                        anchorPointId: selectedPoint.id,
                      };
                      commitScene({
                        ...scene,
                        elements: [...scene.elements, lbl],
                      });
                      setSelection({ kind: 'element', id: lbl.id });
                    }}
                    className="w-full border border-teal-700 bg-teal-50 px-2.5 py-1.5 font-semibold text-teal-800 hover:bg-teal-100"
                  >
                    + إضافة تسمية بجانب هذه النقطة
                  </button>
                </div>
              )}

              {/* Segment Inspector */}
              {selectedElement?.type === 'segment' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">ضلع / قطعة مستقيمة</span>
                    <button
                      type="button"
                      onClick={deleteSelection}
                      className="flex items-center gap-1 text-rose-600 hover:text-rose-800"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>حذف</span>
                    </button>
                  </div>

                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">
                      القياس / النص على الضلع:
                    </label>
                    <input
                      ref={textInputRef}
                      type="text"
                      value={selectedElement.label ?? ''}
                      onChange={(e) =>
                        updateSelectedElement({ label: e.target.value })
                      }
                      placeholder="مثال: 6 سم أو 2س+1"
                      className="w-full border border-slate-300 px-2.5 py-1.5 font-semibold text-slate-900 focus:border-teal-600 focus:outline-none"
                    />
                    <div className="mt-1 flex flex-wrap gap-1">
                      {QUICK_LABEL_TOKENS.map((tok) => (
                        <button
                          key={tok}
                          type="button"
                          onClick={() => appendTokenToSelected(tok)}
                          className="border border-slate-300 bg-slate-50 px-1.5 py-0.5 text-[11px] font-bold hover:bg-slate-100"
                        >
                          {tok}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="mb-1 block font-semibold text-slate-700">
                      نوع الخط:
                    </span>
                    <div className="grid grid-cols-3 border border-slate-300">
                      {(
                        [
                          ['solid', 'متصل'],
                          ['dashed', 'متقطع'],
                          ['dotted', 'منقّط'],
                        ] as const
                      ).map(([st, name]) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => updateSelectedElement({ style: st })}
                          className={`py-1 font-semibold ${
                            (selectedElement.style ?? 'solid') === st
                              ? 'bg-slate-900 text-white'
                              : 'bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {name}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="mb-1 block font-semibold text-slate-700">
                      الأسهم:
                    </span>
                    <div className="grid grid-cols-4 border border-slate-300 text-[11px]">
                      {(
                        [
                          ['none', 'بدون'],
                          ['end', 'نهاية'],
                          ['start', 'بداية'],
                          ['both', 'شعاعين'],
                        ] as Array<[GeometryArrowEnd, string]>
                      ).map(([val, name]) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => updateSelectedElement({ arrows: val })}
                          className={`py-1 font-semibold ${
                            (selectedElement.arrows ?? 'none') === val
                              ? 'bg-blue-700 text-white'
                              : 'bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {name}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="mb-1 block font-semibold text-slate-700">
                      شرطات التساوي (التطابق):
                    </span>
                    <div className="grid grid-cols-4 border border-slate-300">
                      {([0, 1, 2, 3] as GeometryTickMark[]).map((tk) => (
                        <button
                          key={tk}
                          type="button"
                          onClick={() => updateSelectedElement({ ticks: tk })}
                          className={`py-1 font-bold ${
                            (selectedElement.ticks ?? 0) === tk
                              ? 'bg-teal-700 text-white'
                              : 'bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {tk === 0 ? 'لا' : '|'.repeat(tk)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="mb-1 block font-semibold text-slate-700">
                      أسهم التوازي:
                    </span>
                    <div className="grid grid-cols-3 border border-slate-300">
                      {([0, 1, 2] as GeometryParallelMark[]).map((pm) => (
                        <button
                          key={pm}
                          type="button"
                          onClick={() => updateSelectedElement({ parallel: pm })}
                          className={`py-1 font-bold ${
                            (selectedElement.parallel ?? 0) === pm
                              ? 'bg-teal-700 text-white'
                              : 'bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {pm === 0 ? 'بدون' : '>'.repeat(pm)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="mb-1 block font-semibold text-slate-700">
                      اللون:
                    </span>
                    <div className="flex gap-1.5">
                      {COLOR_SWATCHES.map((col) => (
                        <button
                          key={col}
                          type="button"
                          onClick={() => updateSelectedElement({ stroke: col })}
                          style={{ backgroundColor: col }}
                          className={`h-5 w-5 rounded-full border-2 ${
                            (selectedElement.stroke ?? '#0f172a') === col
                              ? 'border-amber-400 scale-110'
                              : 'border-white'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Angle Inspector */}
              {selectedElement?.type === 'angle' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">علامة زاوية</span>
                    <button
                      type="button"
                      onClick={deleteSelection}
                      className="flex items-center gap-1 text-rose-600 hover:text-rose-800"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>حذف</span>
                    </button>
                  </div>

                  <div>
                    <span className="mb-1 block font-semibold text-slate-700">
                      شكل الزاوية:
                    </span>
                    <div className="grid grid-cols-2 gap-1">
                      {(
                        [
                          ['arc', 'قوس واحد'],
                          ['double-arc', 'قوسان'],
                          ['right', 'قائمة ∟'],
                          ['sector', 'قطاع مظلل'],
                        ] as const
                      ).map(([k, title]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => updateSelectedElement({ kind: k })}
                          className={`border py-1 font-semibold ${
                            selectedElement.kind === k
                              ? 'border-teal-700 bg-teal-700 text-white'
                              : 'border-slate-300 bg-white text-slate-700'
                          }`}
                        >
                          {title}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">
                      القياس / التسمية:
                    </label>
                    <input
                      ref={textInputRef}
                      type="text"
                      value={selectedElement.label ?? ''}
                      onChange={(e) =>
                        updateSelectedElement({ label: e.target.value })
                      }
                      placeholder="مثال: 60° أو س"
                      className="w-full border border-slate-300 px-2.5 py-1.5 font-semibold text-slate-900 focus:border-teal-600 focus:outline-none"
                    />
                    <div className="mt-1 flex flex-wrap gap-1">
                      {QUICK_LABEL_TOKENS.map((tok) => (
                        <button
                          key={tok}
                          type="button"
                          onClick={() => appendTokenToSelected(tok)}
                          className="border border-slate-300 bg-slate-50 px-1.5 py-0.5 text-[11px] font-bold hover:bg-slate-100"
                        >
                          {tok}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between">
                      <span className="font-semibold text-slate-700">نصف قطر القوس</span>
                      <span className="font-bold text-blue-800">
                        {formatNumber(selectedElement.radius ?? 24, numeralSystem)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={60}
                      value={selectedElement.radius ?? 24}
                      onChange={(e) =>
                        updateSelectedElement({ radius: Number(e.target.value) })
                      }
                      className="w-full accent-teal-700"
                    />
                  </div>
                </div>
              )}

              {/* Free Text Label Inspector */}
              {selectedElement?.type === 'label' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">نص / قياس حر</span>
                    <button
                      type="button"
                      onClick={deleteSelection}
                      className="flex items-center gap-1 text-rose-600 hover:text-rose-800"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>حذف</span>
                    </button>
                  </div>

                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">
                      النص:
                    </label>
                    <input
                      ref={textInputRef}
                      type="text"
                      value={selectedElement.text}
                      onChange={(e) =>
                        updateSelectedElement({ text: e.target.value })
                      }
                      className="w-full border border-slate-300 px-2.5 py-1.5 font-semibold text-slate-900 focus:border-teal-600 focus:outline-none"
                    />
                    <div className="mt-1 flex flex-wrap gap-1">
                      {QUICK_LABEL_TOKENS.map((tok) => (
                        <button
                          key={tok}
                          type="button"
                          onClick={() => appendTokenToSelected(tok)}
                          className="border border-slate-300 bg-slate-50 px-1.5 py-0.5 text-[11px] font-bold hover:bg-slate-100"
                        >
                          {tok}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between">
                      <span className="font-semibold text-slate-700">حجم الخط</span>
                      <span className="font-bold text-blue-800">
                        {formatNumber(selectedElement.fontSize ?? 13, numeralSystem)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={24}
                      value={selectedElement.fontSize ?? 13}
                      onChange={(e) =>
                        updateSelectedElement({ fontSize: Number(e.target.value) })
                      }
                      className="w-full accent-teal-700"
                    />
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedElement.bold)}
                      onChange={(e) =>
                        updateSelectedElement({ bold: e.target.checked })
                      }
                      className="accent-teal-700"
                    />
                    <span>خط عريض (Bold)</span>
                  </label>
                </div>
              )}

              {/* Circle Inspector */}
              {selectedElement?.type === 'circle' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">دائرة</span>
                    <button
                      type="button"
                      onClick={deleteSelection}
                      className="flex items-center gap-1 text-rose-600 hover:text-rose-800"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>حذف</span>
                    </button>
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between">
                      <span className="font-semibold text-slate-700">نصف القطر على اللوحة</span>
                      <span className="font-bold text-blue-800">
                        {formatNumber(selectedElement.radius, numeralSystem)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={20}
                      max={190}
                      value={selectedElement.radius}
                      onChange={(e) =>
                        updateSelectedElement({ radius: Number(e.target.value) })
                      }
                      className="w-full accent-teal-700"
                    />
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedElement.showCenter)}
                      onChange={(e) =>
                        updateSelectedElement({ showCenter: e.target.checked })
                      }
                      className="accent-teal-700"
                    />
                    <span>إظهار نقطة المركز</span>
                  </label>

                  <label className="flex cursor-pointer items-center gap-2 font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={
                        Boolean(selectedElement.fill) &&
                        selectedElement.fill !== 'none'
                      }
                      onChange={(e) =>
                        updateSelectedElement({
                          fill: e.target.checked
                            ? 'rgba(30, 64, 175, 0.06)'
                            : 'none',
                        })
                      }
                      className="accent-teal-700"
                    />
                    <span>تعبئة خفيفة</span>
                  </label>
                </div>
              )}

              {/* Ellipse Inspector */}
              {selectedElement?.type === 'ellipse' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">قطع ناقص / قاعدة مجسم</span>
                    <button
                      type="button"
                      onClick={deleteSelection}
                      className="flex items-center gap-1 text-rose-600 hover:text-rose-800"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>حذف</span>
                    </button>
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between">
                      <span className="font-semibold text-slate-700">نصف المحور الأفقي</span>
                      <span className="font-bold text-blue-800">
                        {formatNumber(selectedElement.rx, numeralSystem)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={200}
                      value={selectedElement.rx}
                      onChange={(e) =>
                        updateSelectedElement({ rx: Number(e.target.value) })
                      }
                      className="w-full accent-teal-700"
                    />
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between">
                      <span className="font-semibold text-slate-700">نصف المحور العمودي</span>
                      <span className="font-bold text-blue-800">
                        {formatNumber(selectedElement.ry, numeralSystem)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={140}
                      value={selectedElement.ry}
                      onChange={(e) =>
                        updateSelectedElement({ ry: Number(e.target.value) })
                      }
                      className="w-full accent-teal-700"
                    />
                  </div>
                </div>
              )}

              {/* Coordinate Axes Inspector */}
              {selectedElement?.type === 'axes' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">المستوى الإحداثي</span>
                    <button
                      type="button"
                      onClick={deleteSelection}
                      className="flex items-center gap-1 text-rose-600 hover:text-rose-800"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>حذف</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-0.5 block text-[11px] font-semibold">
                        نطاق X من / إلى:
                      </label>
                      <div className="flex gap-1">
                        <input
                          type="number"
                          value={selectedElement.xMin}
                          onChange={(e) =>
                            updateSelectedElement({ xMin: Number(e.target.value) })
                          }
                          className="w-full border border-slate-300 px-1.5 py-1"
                        />
                        <input
                          type="number"
                          value={selectedElement.xMax}
                          onChange={(e) =>
                            updateSelectedElement({ xMax: Number(e.target.value) })
                          }
                          className="w-full border border-slate-300 px-1.5 py-1"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[11px] font-semibold">
                        نطاق Y من / إلى:
                      </label>
                      <div className="flex gap-1">
                        <input
                          type="number"
                          value={selectedElement.yMin}
                          onChange={(e) =>
                            updateSelectedElement({ yMin: Number(e.target.value) })
                          }
                          className="w-full border border-slate-300 px-1.5 py-1"
                        />
                        <input
                          type="number"
                          value={selectedElement.yMax}
                          onChange={(e) =>
                            updateSelectedElement({ yMax: Number(e.target.value) })
                          }
                          className="w-full border border-slate-300 px-1.5 py-1"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between">
                      <span className="font-semibold text-slate-700">حجم المربع (px)</span>
                      <span className="font-bold text-blue-800">
                        {formatNumber(selectedElement.stepPx, numeralSystem)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={18}
                      max={60}
                      value={selectedElement.stepPx}
                      onChange={(e) =>
                        updateSelectedElement({ stepPx: Number(e.target.value) })
                      }
                      className="w-full accent-teal-700"
                    />
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={selectedElement.showGrid}
                      onChange={(e) =>
                        updateSelectedElement({ showGrid: e.target.checked })
                      }
                      className="accent-teal-700"
                    />
                    <span>إظهار شبكة الإحداثيات في الورقة</span>
                  </label>

                  <label className="flex cursor-pointer items-center gap-2 font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={selectedElement.showNumbers}
                      onChange={(e) =>
                        updateSelectedElement({ showNumbers: e.target.checked })
                      }
                      className="accent-teal-700"
                    />
                    <span>إظهار الأرقام على المحاور</span>
                  </label>
                </div>
              )}

              {/* Polygon Inspector */}
              {selectedElement?.type === 'polygon' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">تعبئة المضلع</span>
                    <button
                      type="button"
                      onClick={deleteSelection}
                      className="flex items-center gap-1 text-rose-600 hover:text-rose-800"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>حذف</span>
                    </button>
                  </div>
                  <label className="flex cursor-pointer items-center gap-2 font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={
                        Boolean(selectedElement.fill) &&
                        selectedElement.fill !== 'none'
                      }
                      onChange={(e) =>
                        updateSelectedElement({
                          fill: e.target.checked
                            ? 'rgba(30, 64, 175, 0.08)'
                            : 'none',
                        })
                      }
                      className="accent-teal-700"
                    />
                    <span>تظليل خفيف داخل المضلع</span>
                  </label>
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
