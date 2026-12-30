import * as THREE from 'three';

/** Irregular layered fir foliage, with drooping branch tips and a faceted silhouette.
 * A single closed mesh per tier, baked into the existing instanced crown. */
export function firTier(radius: number, height: number, layer: number, segments = 18): THREE.BufferGeometry {
  const positions: number[] = [];
  const rings: number[][][] = [];
  const profile = [[0.50, -0.48], [1, -0.38], [0.72, -0.04], [0.37, 0.30], [0.07, 0.52]];
  for (let r = 0; r < profile.length; r++) {
    const [width, y] = profile[r];
    const ring: number[][] = [];
    for (let i = 0; i < segments; i++) {
      const a = i / segments * Math.PI * 2 + layer * 0.73;
      const tip = i % 2 === 0;
      const uneven = 1 + 0.075 * Math.sin(i * 2.37 + layer * 1.7);
      const lobes = r === 1 ? (tip ? 1 : 0.68) : r === 2 ? (tip ? 1 : 0.85) : 1;
      const droop = r === 1 ? (tip ? -0.10 : 0.04) : 0;
      const rad = radius * width * uneven * lobes;
      ring.push([Math.cos(a) * rad, height * (y + droop + 0.025 * Math.sin(a * 3 + layer)), Math.sin(a) * rad]);
    }
    rings.push(ring);
  }
  const tri = (a: number[], b: number[], c: number[]) => positions.push(...a, ...b, ...c);
  for (let i = 0; i < segments; i++) {
    const j = (i + 1) % segments;
    for (let r = 0; r < rings.length - 1; r++) {
      const lo = rings[r], hi = rings[r + 1];
      tri(lo[i], hi[i], lo[j]); tri(lo[j], hi[i], hi[j]);
    }
    tri([0, -0.48 * height, 0], rings[0][i], rings[0][j]);
    const top = rings[rings.length - 1];
    tri([0, 0.53 * height, 0], top[j], top[i]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

