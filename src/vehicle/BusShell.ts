import * as THREE from 'three';

type Point = [number, number];

/** One continuous cross-section: rounded lower corners, straight sides and a
 * broad, gently crowned roof. All coordinates are in the existing bus space. */
function outline(): Point[] {
  const points: Point[] = [];
  const width = 1.25, eave = 2.42, rise = 0.52;
  const steps = 32;
  for (let i = 0; i <= steps; i++) {
    const a = Math.PI * i / steps;
    const c = Math.cos(a), s = Math.sin(a);
    points.push([width * Math.sign(c) * Math.pow(Math.abs(c), 0.78),
      eave + rise * Math.pow(s, 0.78)]);
  }
  // Vertical side walls and softly rounded lower corners.
  for (let i = 0; i <= 6; i++) {
    const a = Math.PI + Math.PI / 2 * i / 6;
    points.push([-1.10 + 0.15 * Math.cos(a), 0.70 + 0.15 * Math.sin(a)]);
  }
  for (let i = 0; i <= 6; i++) {
    const a = -Math.PI / 2 + Math.PI / 2 * i / 6;
    points.push([1.10 + 0.15 * Math.cos(a), 0.70 + 0.15 * Math.sin(a)]);
  }
  return points;
}

/** The rear cap rolls into the roof over 32 cm, not a separate cylinder or
 * raised sign board. The flat rear face still supports the existing lamps,
 * emergency door, and SCHOOL BUS sign at their original mounting positions. */
export function busShellGeometry(): THREE.BufferGeometry {
  const profile = outline();
  const rings: { z: number; round: number }[] = [];
  const front = -2.70, back = 3.50;
  const frontRadius = 0.17, rearRadius = 0.32;
  for (let i = 8; i >= 0; i--) {
    const a = Math.PI / 2 * i / 8;
    rings.push({ z: front + frontRadius * (1 - Math.sin(a)), round: (1 - Math.cos(a)) * 0.65 });
  }
  for (let i = 1; i <= 12; i++) {
    const t = i / 12;
    rings.push({ z: THREE.MathUtils.lerp(front + frontRadius, back - rearRadius, t), round: 0 });
  }
  for (let i = 1; i <= 10; i++) {
    const a = Math.PI / 2 * i / 10;
    rings.push({ z: back - rearRadius + rearRadius * Math.sin(a), round: 1 - Math.cos(a) });
  }
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const yellow = new THREE.Color('#ffc21a'), roof = new THREE.Color('#ffd34f');
  const color = new THREE.Color();
  const n = profile.length;
  for (const ring of rings) {
    for (const [x, y] of profile) {
      // The upper rear rolls down into the vertical back panel; the
      // lower side panels and bumper retain their original dimensions.
      const top = THREE.MathUtils.smoothstep(y, 2.15, 2.94);
      const bottom = 1 - THREE.MathUtils.smoothstep(y, 0.55, 0.85);
      const px = x * (1 - 0.038 * ring.round);
      const py = y - 0.14 * top * ring.round + 0.075 * bottom * ring.round;
      positions.push(px, py, ring.z);
      const tint = THREE.MathUtils.smoothstep(y, 2.38, 2.94) * (1 - 0.38 * ring.round);
      color.copy(yellow).lerp(roof, tint * 0.78);
      colors.push(color.r, color.g, color.b);
    }
  }
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n, a = i*n+j, b = i*n+k, c = (i+1)*n+j, d = (i+1)*n+k;
      indices.push(a,b,c,b,d,c);
    }
  }
  // Flat closed caps share the final rounded perimeter, without overlapping faces.
  const frontCenter = positions.length / 3;
  positions.push(0, 1.64, front);
  colors.push(yellow.r,yellow.g,yellow.b);
  const backCenter = positions.length / 3;
  positions.push(0, 1.64, back);
  colors.push(yellow.r,yellow.g,yellow.b);
  for (let j=0;j<n;j++) {
    const k=(j+1)%n, last=(rings.length-1)*n;
    indices.push(frontCenter,k,j,backCenter,last+j,last+k);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}
