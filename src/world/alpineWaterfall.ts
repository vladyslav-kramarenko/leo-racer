import { box, buildColoredGeometry, ico, rbox, type ColoredPart } from './geometry';
import type { PropModel } from './props';

/** A small alpine cascade at the edge of a forest clearing, facing the road (-Z). */
export function alpineWaterfall(): PropModel {
  const parts: ColoredPart[] = [];
  const stone = ['#777e79', '#8c928b', '#a0a298', '#65716c'];
  // Broad cliff with staggered rock strata and an irregular top.
  for (let row = 0; row < 3; row++) {
    for (let col = -2; col <= 2; col++) {
      const edge = Math.abs(col);
      const h = 2.2 - edge * 0.28;
      parts.push({ geometry: ico(1, 1), color: stone[(row + col + 4) % stone.length],
        position: [col * 1.65 + Math.sin(row * 2 + col) * 0.22, 0.85 + row * 1.45, 0.6 + row * 0.23],
        scale: [1.45, h * 0.72, 1.6] });
    }
  }
  // Source pool, waterfall curtain and plunge pool, with a low rocky rim.
  parts.push(
    { geometry: ico(1, 2), color: '#59adba', position: [0, 5.05, 0.4], scale: [1.45, 0.16, 1.05] },
    { geometry: rbox(1.95, 4.65, 0.35, 0.14, 2), color: '#75c9d4', position: [0, 2.73, -0.99], rotation: [-0.08, 0, 0] },
    { geometry: rbox(1.25, 4.45, 0.18, 0.07), color: '#c9e9e8', position: [-0.15, 2.72, -1.2], rotation: [-0.08, 0, 0] },
    { geometry: ico(1, 2), color: '#399da7', position: [0, 0.22, -2.35], scale: [2.7, 0.17, 2.45] },
    { geometry: ico(1, 2), color: '#a9e0df', position: [0, 0.37, -1.45], scale: [1.25, 0.13, 0.82] },
  );
  for (let j = 0; j < 11; j++) {
    const a = j / 11 * Math.PI * 2;
    if (Math.sin(a) > 0.55) continue;
    parts.push({ geometry: ico(1, 1), color: stone[j % stone.length],
      position: [Math.cos(a) * 2.6, 0.21, -2.35 + Math.sin(a) * 2.3], scale: [0.72, 0.45, 0.56] });
  }
  // Water streaks in a single moving mesh; their endpoints stay inside the curtain.
  const streaks: ColoredPart[] = [];
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 4; j++) {
      const y = 1.15 + i * 0.65 + j * 0.055;
      streaks.push({ geometry: box(0.055 + (j % 2) * 0.035, 0.29 + (i % 2) * 0.1, 0.025),
        color: j % 2 ? '#f4ffff' : '#9ddce2', position: [-0.67 + j * 0.43, y, -1.38 - (2.8 - y) * 0.08] });
    }
  }
  return {
    body: buildColoredGeometry(parts),
    placementExclusion: [12, 13],
    parts: [{ geometry: buildColoredGeometry(streaks), pivot: [0, 0, 0],
      anim: { type: 'slide', vector: [0, -0.65, -0.052], period: 0.46 }, unlit: true }],
  };
}
