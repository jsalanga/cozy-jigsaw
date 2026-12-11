import * as THREE from 'three';
import type { Cut, PieceShape } from '../core/cuts';

export interface PieceGeometryOptions {
  /** Body thickness (without bevels). */
  depth: number;
  bevel: number;
  curveSegments: number;
  bevelSegments: number;
}

export function geometryOptions(pieceCount: number, cell: number): PieceGeometryOptions {
  return {
    depth: cell * 0.055,
    bevel: cell * 0.022,
    curveSegments: pieceCount <= 48 ? 8 : pieceCount <= 150 ? 5 : 4,
    bevelSegments: pieceCount <= 100 ? 2 : 1,
  };
}

export const pieceThickness = (o: PieceGeometryOptions): number => o.depth + o.bevel * 2;

/**
 * Build one piece: the outline is extruded and bevelled, the picture is mapped across the top
 * using puzzle-space UVs, and an `aTop` attribute (1 on the top face, 0 on sides/bottom) lets
 * the shared material paint everything else in a cardboard colour.
 *
 * The result is centred on the piece's cell centre, top face up (+Y), bottom at y = 0.
 */
export function buildPieceGeometry(
  piece: PieceShape,
  cut: Cut,
  o: PieceGeometryOptions,
): THREE.BufferGeometry {
  const p = piece.path;
  const shape = new THREE.Shape();
  shape.moveTo(p[0]!, p[1]!);
  for (let i = 2; i < p.length; i += 6) {
    shape.bezierCurveTo(p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!, p[i + 4]!, p[i + 5]!);
  }
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: o.depth,
    bevelEnabled: true,
    bevelThickness: o.bevel,
    bevelSize: o.bevel,
    bevelOffset: -o.bevel, // keep the body on the cut line so neighbours don't overlap
    bevelSegments: o.bevelSegments,
    curveSegments: o.curveSegments,
  });
  // Extrusion runs along +Z from the front cap at z = -bevel. Rotating +90deg about X maps
  // (x, y, z) -> (x, -z, y): the front cap faces up and puzzle y becomes world z.
  geo.rotateX(Math.PI / 2);
  geo.translate(0, o.depth + o.bevel, 0);

  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const nrm = geo.getAttribute('normal') as THREE.BufferAttribute;
  const n = pos.count;
  const uv = new Float32Array(n * 2);
  const top = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    uv[i * 2] = pos.getX(i) / cut.width;
    uv[i * 2 + 1] = pos.getZ(i) / cut.height;
    top[i] = nrm.getY(i) > 0.55 ? 1 : 0;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('aTop', new THREE.BufferAttribute(top, 1));
  geo.translate(-piece.cx, 0, -piece.cy);
  geo.clearGroups();
  return geo;
}
