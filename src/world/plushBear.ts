import * as THREE from 'three';
import { rbox, type ColoredPart } from './geometry';

type V3 = [number, number, number];
const fur = '#a9612c', golden = '#bd7539', cream = '#f3d5a2';
function soft(color: string, position: V3, scale: V3, detailed: boolean, rotation?: V3): ColoredPart {
  return { geometry: new THREE.SphereGeometry(1, detailed ? 18 : 12, detailed ? 12 : 8), color, position, scale, rotation };
}

/** A broad, continuous back, no separate shoulder hump. Four independent
 * legs preserve the existing wildlife retreat/stride animation. Faces -Z. */
export function plushBear(articulate: boolean, detailed: boolean) {
  const torso = new THREE.SphereGeometry(1, detailed ? 32 : 20, detailed ? 20 : 12);
  const p = torso.getAttribute('position');
  const colors = new Float32Array(p.count * 3);
  const brown = new THREE.Color(fur), warm = new THREE.Color(golden), belly = new THREE.Color(cream);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    // Slightly square the ellipsoid along its length; shoulder and rump
    // have essentially the same height instead of a protruding hump.
    const px = x * (1 + 0.09 * Math.exp(-((z + 0.43) ** 2) / 0.15));
    const py = Math.sign(y) * Math.pow(Math.abs(y), 0.83);
    p.setXYZ(i, px * 0.66, 0.94 + py * 0.61, z * 1.18);
    const patch = (1 - THREE.MathUtils.smoothstep(y, -0.7, -0.38)) *
      (1 - THREE.MathUtils.smoothstep(Math.abs(x), 0.56, 0.82));
    c.copy(brown).lerp(warm, THREE.MathUtils.smoothstep(y, -0.4, 1) * 0.56).lerp(belly, patch);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  torso.computeVertexNormals();
  torso.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const body: ColoredPart[] = [
    { geometry: torso, color: '#ffffff', preserveColor: true },
    soft(fur, [0, 1.03, 1.11], [0.17, 0.19, 0.19], detailed),
    // A short neck embedded in the torso and head, not a raised shoulder.
    soft(fur, [0, 1.12, -0.77], [0.49, 0.49, 0.48], detailed),
    soft(cream, [0, 0.92, -1.01], [0.30, 0.39, 0.18], detailed),
  ];
  const pivot: V3 = [0, 1.20, -0.88];
  const head: ColoredPart[] = [
    soft(golden, [0, 1.35, -1.16], [0.53, 0.49, 0.51], detailed),
    soft(cream, [0, 1.20, -1.55], [0.32, 0.26, 0.25], detailed),
    soft('#573322', [0, 1.31, -1.76], [0.155, 0.095, 0.075], detailed),
    soft('#422a22', [0, 1.11, -1.746], [0.12, 0.045, 0.018], detailed),
  ];
  for (const side of [-1, 1]) {
    head.push(
      soft(fur, [side * 0.36, 1.73, -1.09], [0.20, 0.22, 0.13], detailed),
      soft(cream, [side * 0.36, 1.75, -1.19], [0.125, 0.14, 0.045], detailed),
      soft('#30251e', [side * 0.30, 1.47, -1.54], [0.077, 0.10, 0.037], detailed, [0, -side * 0.43, 0]),
      soft('#fff5db', [side * 0.29, 1.50, -1.573], [0.022, 0.025, 0.012], false),
    );
  }
  const legs: { parts: ColoredPart[]; pivot: V3; phase: number }[] = [];
  for (const x of [-0.39, 0.39]) for (const z of [-0.69, 0.71]) {
    const parts: ColoredPart[] = [
      soft(fur, [x, 0.55, z], [0.235, 0.51, z > 0 ? 0.32 : 0.25], detailed),
      { geometry: rbox(0.43, 0.23, 0.48, 0.105, detailed ? 2 : 1), color: golden, position: [x, 0.115, z - 0.07] },
    ];
    if (detailed) for (const dx of [-0.12, 0, 0.12]) {
      parts.push(soft('#ad682f', [x + dx, 0.12, z - 0.265], [0.078, 0.09, 0.075], false));
    }
    if (articulate) legs.push({ parts, pivot: [x, 0.88, z], phase: x * z > 0 ? 0 : Math.PI });
    else body.push(...parts);
  }
  return { body, head, pivot, legs };
}
