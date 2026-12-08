import * as THREE from 'three';
import { box, buildColoredGeometry, cone, cyl, ico, rbox, type ColoredPart } from './geometry';
import type { PropModel } from './props';
import { firTier } from './firGeometry';

export type WildlifeKind = 'elk' | 'moose' | 'bear' | 'bighorn' | 'wolf';

type V3 = [number, number, number];

/** A tapered bone or antler branch joining two points. */
function limb(a: V3, b: V3, ra: number, rb: number, color: string): ColoredPart {
  const start = new THREE.Vector3(...a);
  const end = new THREE.Vector3(...b);
  const delta = end.clone().sub(start);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.clone().normalize());
  const e = new THREE.Euler().setFromQuaternion(q);
  return { geometry: cyl(rb, ra, delta.length(), 7), color,
    position: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
    rotation: [e.x, e.y, e.z] };
}

/** Original rounded toy animals; all face -Z with hooves/paws on the ground. */
export function animalParts(kind: WildlifeKind, articulate = false, plush = false): { body: ColoredPart[]; head: ColoredPart[]; pivot: V3; legs: { parts: ColoredPart[]; pivot: V3; phase: number }[] } {
  const legs: { parts: ColoredPart[]; pivot: V3; phase: number }[] = [];
  const bear = kind === 'bear';
  const wolf = kind === 'wolf';
  const moose = kind === 'moose';
  const ram = kind === 'bighorn';
  const friendly = kind === 'elk' && plush;
  const color = bear ? '#805336' : wolf ? '#879397' : moose ? '#66503b' : ram ? '#b29b7b' : friendly ? '#bd773c' : '#bc8953';
  const legHeight = friendly ? 0.86 : bear ? 0.5 : wolf ? 0.6 : moose ? 1.3 : ram ? 0.7 : 1;
  const bodyY = legHeight + 0.4;
  const width = friendly ? 1.0 : bear ? 1.3 : wolf ? 0.65 : moose ? 1.1 : 0.85;
  const length = friendly ? 1.85 : bear ? 2.1 : moose ? 2.4 : 1.8;
  // One continuous torso instead of intersecting low-poly belly and rump shells.
  // The shoulder and hip subtly widen, and the belly is rounder than the back.
  const torso = new THREE.SphereGeometry(1, 24, 16);
  const pos = torso.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const shoulder = Math.exp(-Math.pow((z + 0.42) / 0.34, 2));
    const hip = Math.exp(-Math.pow((z - 0.44) / 0.34, 2));
    pos.setXYZ(i, x * (1 + 0.10 * shoulder + 0.07 * hip),
      y * (y < 0 ? 1.07 : 1) + 0.06 * shoulder, z);
  }
  torso.computeVertexNormals();
  const body: ColoredPart[] = [
    { geometry: torso, color, position: [0, bodyY, 0], scale: [width * 0.56, bear ? 0.64 : friendly ? 0.59 : 0.52, length * 0.59] },
  ];
  for (const x of [-width * 0.32, width * 0.32]) {
    for (const z of [-length * 0.32, length * 0.32]) {
      const leg: ColoredPart[] = [];
      const jointZ = z + (z > 0 ? 0.16 : -0.08);
      leg.push(limb([x, legHeight + 0.25, z], [x, legHeight * 0.54, jointZ], bear ? 0.24 : 0.14, bear ? 0.18 : 0.085, color));
      leg.push(limb([x, legHeight * 0.54, jointZ], [x, 0.1, z], bear ? 0.18 : friendly ? 0.10 : 0.085, bear ? 0.15 : friendly ? 0.085 : 0.07, bear || friendly ? color : '#625344'));
      leg.push({ geometry: rbox(bear ? 0.32 : 0.2, 0.14, bear ? 0.36 : 0.28, 0.04), color: '#39342f', position: [x, 0.07, z - 0.04] });
      if (!bear && !wolf) leg.push({ geometry: box(0.025, 0.06, 0.1), color: '#201f20', position: [x, 0.09, z - 0.15] });
      if (articulate) legs.push({ parts: leg, pivot: [x, legHeight + 0.25, z], phase: x * z > 0 ? 0 : Math.PI });
      else body.push(...leg);
    }
  }
  body.push({ geometry: ico(wolf ? 0.24 : 0.15, 1), color: wolf ? '#bcc4c4' : '#ddcfb5', position: [0, bodyY, length / 2], scale: [0.6, wolf ? 0.7 : 1, wolf ? 2.6 : 1] });
  if (bear) body.push({ geometry: ico(0.55, 1), color, position: [0, bodyY + 0.4, -0.6], scale: [1.1, 0.85, 1] });
  const neckY = bodyY + (bear || wolf ? 0.3 : friendly ? 0.89 : 0.8);
  const headZ = -length / 2 - 0.2;
  const pivot: [number, number, number] = [0, neckY - 0.1, headZ + 0.2];
  const head: ColoredPart[] = [
    { geometry: ico(1, 2), color, position: [0, neckY, headZ], scale: [bear ? 0.46 : 0.34, bear ? 0.4 : 0.37, 0.43] },
    { geometry: ico(1, 2), color: bear ? '#bc9570' : wolf ? '#d5d5cb' : moose ? '#846e55' : '#d1b18b',
      position: [0, neckY - 0.14, headZ - 0.45], scale: [bear ? 0.28 : 0.23, 0.19, moose ? 0.42 : 0.32] },
    { geometry: ico(1, 1), color: '#5d493a', position: [0, neckY - 0.25, headZ - 0.47], scale: [0.19, 0.07, 0.2] },
    { geometry: ico(0.11, 1), color: '#2c3031', position: [0, neckY - 0.08, headZ - (moose ? 0.84 : 0.71)], scale: [1.3, 0.75, 0.6] },
  ];
  if (!bear && !wolf && !friendly) head.push({ geometry: rbox(0.48, 0.95, 0.55, 0.15), color: moose ? '#4c3d32' : '#805534', position: [0, bodyY + 0.38, headZ + 0.3], rotation: [-0.25, 0, 0] });
  if (friendly) {
    // Plush forest deer: the large head and chest are smoothly rounded, not faceted boxes.
    for (const p of head) p.geometry.dispose();
    head.length = 0;
    const soft = (color: string, position: V3, scale: V3, rotation?: V3): ColoredPart =>
      ({ geometry: new THREE.SphereGeometry(1, 12, 8), color, position, scale, rotation });
    body.push(soft('#ba753c', [0, bodyY + 0.37, -0.64], [0.36, 0.73, 0.40], [-0.23, 0, 0]));
    body.push(soft('#f4d7a6', [0, bodyY + 0.35, -0.91], [0.29, 0.55, 0.19], [-0.24, 0, 0]));
    body.push(soft('#eac694', [0, bodyY - 0.27, 0.08], [0.38, 0.29, 0.78]));
    // Light decorative coat spots follow the torso rather than appearing as floating spheres.
    for (const side of [-1, 1]) for (const [z, y, x] of [[-0.30, 0.30, 0.45], [0.08, 0.40, 0.43], [0.43, 0.27, 0.43], [0.68, 0.06, 0.40]]) {
      body.push(soft('#f9dfb1', [side * x, bodyY + y, z], [0.085, 0.082, 0.10], [0, side * 0.15, 0]));
    }
    head.push(
      soft('#ce8846', [0, neckY, headZ], [0.45, 0.46, 0.47]),
      soft('#f4d8b0', [0, neckY - 0.14, headZ - 0.32], [0.32, 0.27, 0.34]),
      soft('#eacaa1', [0, neckY - 0.29, headZ - 0.27], [0.25, 0.12, 0.27]),
      soft('#33251f', [0, neckY - 0.045, headZ - 0.61], [0.14, 0.095, 0.075]),
    );
    for (const side of [-1, 1]) {
      head.push(
        soft('#ad6734', [side * 0.40, neckY + 0.37, headZ + 0.03], [0.18, 0.31, 0.12], [0, side * 0.28, -side * 0.65]),
        soft('#e7b796', [side * 0.43, neckY + 0.40, headZ - 0.045], [0.11, 0.22, 0.065], [0, side * 0.28, -side * 0.65]),
        // Flattened eyes follow the curved face. No protruding cream eyeballs.
        soft('#9f6239', [side * 0.343, neckY + 0.10, headZ - 0.281], [0.105, 0.115, 0.033], [0, -side * 0.86, 0]),
        soft('#32251f', [side * 0.355, neckY + 0.10, headZ - 0.292], [0.078, 0.088, 0.028], [0, -side * 0.86, 0]),
        soft('#fff5df', [side * 0.373, neckY + 0.13, headZ - 0.316], [0.019, 0.022, 0.009], [0, -side * 0.86, 0]),
      );
      const root: V3 = [side * 0.23, neckY + 0.34, headZ + 0.08];
      const fork: V3 = [side * 0.36, neckY + 0.63, headZ + 0.14];
      const tip: V3 = [side * 0.52, neckY + 0.98, headZ + 0.27];
      const tine: V3 = [side * 0.23, neckY + 0.85, headZ - 0.045];
      const antler = '#e1c29a';
      head.push(limb(root, fork, 0.075, 0.065, antler), limb(fork, tip, 0.065, 0.037, antler),
        limb(fork, tine, 0.053, 0.03, antler), soft(antler, tip, [0.038, 0.038, 0.038]),
        soft(antler, tine, [0.031, 0.031, 0.031]), soft(antler, fork, [0.065, 0.065, 0.065]));
    }
    return { body, head, pivot, legs };
  }
  for (const side of [-1, 1]) {
    head.push({ geometry: ico(0.12, 1), color: bear ? '#a57a56' : '#e0c5a5', position: [side * (bear ? 0.37 : 0.27), neckY + 0.12, headZ - 0.22], scale: [0.58, 0.85, 1] });
    head.push({ geometry: ico(0.07, 1), color: '#26282c', position: [side * (bear ? 0.42 : 0.33), neckY + 0.12, headZ - 0.24] });
    head.push({ geometry: ico(0.022, 0), color: '#ffffff', position: [side * (bear ? 0.46 : 0.37), neckY + 0.14, headZ - 0.26] });
    head.push({ geometry: bear ? ico(0.18, 1) : cone(0.15, wolf ? 0.4 : 0.3, 6), color,
      position: [side * 0.33, neckY + 0.44, headZ + 0.1], rotation: [0, 0, side * -0.3], scale: [1, 1, bear ? 0.55 : 0.65] });
    head.push({ geometry: ico(1, 1), color: bear ? '#ad8263' : '#c29d83', position: [side * 0.35, neckY + 0.45, headZ + 0.02], scale: [0.09, bear ? 0.11 : 0.14, 0.045], rotation: [0, 0, -side * 0.25] });
    if (ram) {
      head.push({ geometry: new THREE.TorusGeometry(0.32, 0.1, 6, 16, Math.PI * 1.7), color: '#d3c2a1', position: [side * 0.39, neckY + 0.14, headZ], rotation: [0, Math.PI / 2, 0] });
    }
    if (kind === 'elk' || moose) {
      const antler = '#dcc69d';
      const root: V3 = [side * 0.25, neckY + 0.29, headZ + 0.11];
      const fork: V3 = [side * 0.53, neckY + 0.70, headZ + 0.25];
      const upper: V3 = [side * (moose ? 0.83 : 0.73), neckY + 1.1, headZ + 0.43];
      head.push(limb(root, fork, 0.085, 0.06, antler), limb(fork, upper, 0.06, 0.034, antler));
      if (moose) {
        head.push({ geometry: ico(1, 1), color: antler, position: [side * 0.86, neckY + 1.04, headZ + 0.35], scale: [0.48, 0.28, 0.12], rotation: [0, -side * 0.15, -side * 0.45] });
      }
      for (let tine = 0; tine < 3; tine++) {
        const base: V3 = [side * (0.48 + tine * 0.13), neckY + 0.64 + tine * 0.18, headZ + 0.28 + tine * 0.07];
        const tip: V3 = [side * (0.57 + tine * 0.16), neckY + 0.93 + tine * 0.23, headZ + 0.03 + tine * 0.13];
        head.push(limb(base, tip, 0.043, 0.008, antler));
      }
      head.push(limb(upper, [side * 0.94, neckY + 1.39, headZ + 0.47], 0.034, 0.006, antler));
    }
  }
  return { body, head, pivot, legs };
}

export function wildlife(kind: WildlifeKind, plush = false): PropModel {
  const { body, head, pivot, legs } = animalParts(kind, true, plush);
  const headGeometry = buildColoredGeometry(head, true);
  headGeometry.translate(-pivot[0], -pivot[1], -pivot[2]);
  return { body: buildColoredGeometry(body, true), parts: [
    { geometry: headGeometry, pivot, anim: { type: 'swing', axis: 'y', amplitude: 0.16, speed: 0.5 } },
    ...legs.map(leg => {
      const geometry = buildColoredGeometry(leg.parts, true);
      geometry.translate(-leg.pivot[0], -leg.pivot[1], -leg.pivot[2]);
      return { geometry, pivot: leg.pivot, anim: { type: 'wildlifeStride' as const, phase: leg.phase } };
    }),
  ] };
}

/** Broad grass-covered crossing, with a clear arch for the bus and animals above it. */
export function wildlifeBridge(detailedFoliage = false): PropModel {
  const parts: ColoredPart[] = [];
  // One continuous cross-section: road portal below, soil-covered habitat above.
  const profile: [number, number][] = [
    [-32, 0], [-11, 8.25], [11, 8.25], [32, 0], [11, 0], [9, 4.8], [7, 6.5], [-7, 6.5], [-9, 4.8], [-11, 0],
  ];
  const shape = new THREE.Shape(profile.map(([x, y]) => new THREE.Vector2(x, y)));
  const arch = new THREE.ExtrudeGeometry(shape, { depth: 14, bevelEnabled: false });
  arch.translate(0, 0, -7);
  parts.push({ geometry: arch, color: '#98958a' });
  // Stone voussoirs follow the existing portal without reducing vehicle clearance.
  const portal: V3[] = [[-11, 0, 0], [-9, 4.8, 0], [-7, 6.5, 0], [7, 6.5, 0], [9, 4.8, 0], [11, 0, 0]];
  for (const faceZ of [-7.12, 7.12]) {
    for (let segment = 0; segment < portal.length - 1; segment++) {
      const a = portal[segment], b = portal[segment + 1];
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const length = Math.hypot(dx, dy);
      const count = Math.ceil(length / 1.15);
      for (let j = 0; j < count; j++) {
        const t = (j + 0.5) / count;
        const palette = ['#c1b8a5', '#aba897', '#b5b19e', '#9e9c8c'];
        parts.push({ geometry: rbox(length / count - 0.055, 0.48, 0.24, 0.055),
          color: palette[(segment + j) % palette.length],
          position: [a[0] + dx * t - dy / length * 0.25, a[1] + dy * t + dx / length * 0.25, faceZ],
          rotation: [0, 0, Math.atan2(dy, dx)] });
      }
    }
    // Rounded rock clusters and shrubs turn the broad concrete wings into rocky slopes.
    for (const side of [-1, 1]) {
      for (let j = 0; j < 6; j++) {
        const x = side * (13 + j * 2.9);
        const y = 8.25 * (32 - Math.abs(x)) / 21;
        parts.push({ geometry: ico(1, 1), color: j % 2 ? '#858b81' : '#a4a497',
          position: [x, y * 0.43, faceZ + Math.sign(faceZ) * 0.12], scale: [1.5, 0.9, 0.45] });
        parts.push({ geometry: ico(1, 1), color: j % 2 ? '#547947' : '#62884f',
          position: [x, Math.max(0.3, y * 0.85), faceZ + Math.sign(faceZ) * 0.15], scale: [1.1, 0.6, 0.45] });
      }
    }
  }
  const turfProfile: [number, number][] = [[-32, 0.2], [-11, 8.5], [11, 8.5], [32, 0.2], [32, 0], [11, 8.25], [-11, 8.25], [-32, 0]];
  const turfShape = new THREE.Shape(turfProfile.map(([x, y]) => new THREE.Vector2(x, y)));
  const turf = new THREE.ExtrudeGeometry(turfShape, { depth: 14.6, bevelEnabled: false });
  turf.translate(0, 0, -7.3);
  parts.push({ geometry: turf, color: '#70934e' });
  // Habitat shrubs and pines soften the ramp edges; central walking strip stays open.
  for (const x of [-25, -18, -10, 10, 18, 25]) {
    const groundY = Math.abs(x) <= 11 ? 8.5 : 8.5 * (32 - Math.abs(x)) / 21;
    for (const z of [-5.5, 5.5]) {
      parts.push({ geometry: ico(1.3, 1), color: '#527941', position: [x, groundY + 0.65, z], scale: [1, 0.7, 1] });
      parts.push({ geometry: cyl(0.16, 0.22, 2, 6), color: '#70543b', position: [x, groundY + 1, z] });
      // Same alpine crown language as roadside trees, scaled to keep the animal path clear.
      const scale = 0.83 + 0.11 * Math.sin(x * 1.37 + z);
      const layers = detailedFoliage ? 6 : 4;
      const greens = detailedFoliage ? ['#285d32', '#34723b', '#3f8340', '#509345', '#609e44', '#72ac49'] : ['#28543b', '#326448', '#3b7050', '#467c56', '#4f865d', '#578d62'];
      for (let layer = 0; layer < layers; layer++) {
        const t = layer / (layers - 1);
        const radius = (1.62 - 1.17 * t) * scale;
        const height = (1.85 - 0.48 * t) * scale;
        const y = groundY + (1.75 + 3.0 * t) * scale;
        parts.push({
          geometry: detailedFoliage ? firTier(radius, height, layer + Math.round(x + z), 12) : cone(radius, height, 8),
          color: greens[Math.round(t * (greens.length - 1))],
          position: [x, y, z], rotation: [0, layer * 0.55 + x, 0],
        });
      }
      parts.push({ geometry: cone(0.33 * scale, 0.9 * scale, 8), color: '#51885d',
        position: [x, groundY + 5.0 * scale, z] });
    }
  }
  // Low wooden screens along each edge, following the grass slopes.
  for (const z of [-7.2, 7.2]) {
    for (let x = -30; x <= 30; x += 3) {
      const y = Math.abs(x) <= 11 ? 8.5 : 8.5 * (32 - Math.abs(x)) / 21;
      parts.push({ geometry: box(0.14, 1.1, 0.14), color: '#786445', position: [x, y + 0.55, z] });
      if (x < 30) {
        const nextY = Math.abs(x + 3) <= 11 ? 8.5 : 8.5 * (32 - Math.abs(x + 3)) / 21;
        parts.push({ geometry: box(Math.hypot(3, nextY - y), 0.12, 0.12), color: '#9b855d', position: [x + 1.5, (y + nextY) / 2 + 0.95, z], rotation: [0, 0, Math.atan2(nextY - y, 3)] });
      }
    }
  }
  const elk = animalParts('elk', true, detailedFoliage);
  const crossingPivot: V3 = [-8, 8.5, 0];
  const animated: NonNullable<PropModel['parts']> = [
    { geometry: buildColoredGeometry([...elk.body, ...elk.head], true),
      pivot: crossingPivot, anim: { type: 'crossing', span: 16, period: 36 } },
  ];
  for (const leg of elk.legs) {
    const geometry = buildColoredGeometry(leg.parts, true);
    geometry.translate(-leg.pivot[0], -leg.pivot[1], -leg.pivot[2]);
    animated.push({ geometry, pivot: crossingPivot, anim: { type: 'crossing', span: 16, period: 36,
      legPivot: leg.pivot, stridePhase: leg.phase } });
  }
  return { body: buildColoredGeometry(parts), placementExclusion: [68, 24], parts: animated };
}
