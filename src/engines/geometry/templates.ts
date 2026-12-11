import type {
  GeometryBlock,
  NotationMode,
  NumeralSystem,
} from '../../types/exam';
import {
  GEOMETRY_STARTERS,
  createStarterScene,
  mergeStarterIntoScene,
  resolveGeometryScene,
} from './scene';
import { renderGeometrySceneSvg } from './sceneRenderer';

export {
  GEOMETRY_STARTERS,
  createStarterScene,
  mergeStarterIntoScene,
  resolveGeometryScene,
};

export function generateGeometrySvg(
  block: GeometryBlock,
  notationMode: NotationMode,
  numeralSystem: NumeralSystem,
): string {
  const scene = resolveGeometryScene(block, notationMode);
  return renderGeometrySceneSvg(scene, notationMode, numeralSystem, {
    widthPx: block.widthPx,
    heightPx: block.heightPx,
    uid: block.id,
  });
}
