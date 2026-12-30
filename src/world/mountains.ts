import * as THREE from 'three';
import type { HillsPreset } from './presets/types';
import { createRng, hashInt } from './random';

const SIDES = 12;
type Point = [number, number, number];

/** Static, faceted alpine skyline. Each peak has irregular buttresses, a shoulder,
 * a broken snow line and an offset summit. All faces share one vertex-coloured
 * geometry/material; no textures, additional draw calls or per-frame generation. */
export function createMountainRange(hills: HillsPreset, radius: number, count = 46, detailed = false): THREE.BufferGeometry {
  const layout = createRng(42);
  const positions: number[] = [];
  const colors: number[] = [];
  const snow = new THREE.Color(hills.snowCap ?? '#f4f8fb');
  const sculpted = hills.alpineRelief === true;
  const rich = detailed;
  const snowy = hills.snowCap !== undefined;
  const sides = rich ? 32 : SIDES;

  for (let i = 0; i < count; i++) {
    // Preserve the original horizon layout, height ranges and seeded placement.
    const angle = i / count * Math.PI * 2 + layout() * 0.08;
    const distance = radius + layout() * 12;
    const height = (hills.height[0] + layout() * (hills.height[1] - hills.height[0])) * (sculpted ? 0.72 + 0.28 * Math.pow(Math.abs(Math.cos(angle)), 0.6) : 1);
    const width = hills.width[0] + layout() * (hills.width[1] - hills.width[0]);
    const yaw = layout() * Math.PI;
    const cx = Math.cos(angle) * distance;
    const cz = Math.sin(angle) * distance;
    const rng = createRng(hashInt(i, 137));
    const rock = new THREE.Color(hills.colors[i % hills.colors.length]);
    const ridge = rock.clone().lerp(new THREE.Color('#8d969d'), 0.16);
    const offsetX = (rng() - 0.5) * width * 0.22;
    const offsetZ = (rng() - 0.5) * width * 0.22;
    const ridgeScale = Array.from({ length: sides }, (_, j) =>
      (rich ? snowy ? 0.88 + 0.18 * Math.cos(j * 1.57) + 0.10 * Math.sin(j * 0.83) : 0.97 + 0.045 * Math.sin(j * 0.51 + i) : j % 2 === 0 ? 1.04 : 0.82) * (0.9 + rng() * 0.2));
    const angles = Array.from({ length: sides }, (_, j) => yaw + j / sides * Math.PI * 2);
    const ring = (level: number, spread: number, jitter: number): Point[] =>
      angles.map((theta, j) => {
        const t = level + (rng() - 0.5) * jitter * (rich && !snowy ? 0.35 : 1);
        const r = width * (rich && !snowy ? 0.92 * Math.sqrt(Math.max(0, 1 - level * level)) : spread)
          * ridgeScale[j] * (rich && !snowy ? 0.97 + rng() * 0.06 : 0.91 + rng() * 0.18);
        return [cx + offsetX * t + Math.cos(theta) * r, -1 + height * t,
          cz + offsetZ * t + Math.sin(theta) * r];
      });
    const base = ring(0, 0.92, 0);
    const shoulder = ring(0.35, 0.63, 0.16);
    const strata = sculpted ? ring(0.51, 0.46, 0.10) : null;
    const snowline = ring(0.68, 0.32, 0.20);
    const summit: Point = [cx + offsetX, height - 1, cz + offsetZ];

    const face = (a: Point, b: Point, c: Point, palette: THREE.Color, variation: number) => {
      const tone = palette.clone().multiplyScalar(variation);
      positions.push(...a, ...b, ...c);
      for (let k = 0; k < 3; k++) colors.push(tone.r, tone.g, tone.b);
    };
    const strip = (lower: Point[], upper: Point[], palette: THREE.Color) => {
      for (let j = 0; j < sides; j++) {
        const next = (j + 1) % sides;
        const shade = 0.91 + rng() * 0.16;
        face(lower[j], upper[j], lower[next], palette, shade);
        face(lower[next], upper[j], upper[next], palette, shade * (0.97 + rng() * 0.06));
      }
    };
    if (rich) {
      const ledges = [base, ring(0.15, 0.81, 0.10), ring(0.28, 0.71, 0.12), shoulder,
        ring(0.45, 0.54, 0.12), ring(0.55, 0.43, 0.12), ring(0.64, 0.35, 0.14),
        ring(0.73, 0.26, 0.12), ring(0.83, 0.19, 0.09), ring(0.92, 0.10, 0.05)];
      const slate = sculpted ? rock.clone().lerp(new THREE.Color('#365979'), 0.30) : rock.clone().multiplyScalar(snowy ? 0.83 : 0.96);
      const granite = sculpted ? rock.clone().lerp(new THREE.Color('#b4b3ab'), 0.28) : rock.clone().multiplyScalar(snowy ? 1.20 : 1.04);
      const icy = snow.clone().lerp(sculpted ? new THREE.Color('#719cc7') : rock, 0.28);
      for (let k = 0; k < ledges.length - 1; k++) {
        for (let j = 0; j < sides; j++) {
          const n = (j + 1) % sides;
          const gully = Math.sin(j * 1.17 + i * 2.3) + 0.42 * Math.cos(j * 0.61 + i);
          const threshold = snowy ? (hills.detailedSnowline ?? 6.0) + gully * 1.65 : Infinity;
          const a = k >= threshold ? snow : k % 3 === 1 ? granite : slate;
          const b = k + 0.55 >= threshold ? (gully > 0.3 ? icy : snow) : k % 3 === 1 ? rock : granite;
          const shade = snowy ? 0.88 + 0.18 * rng() : 0.96 + 0.08 * rng();
          face(ledges[k][j], ledges[k+1][j], ledges[k][n], a, shade);
          face(ledges[k][n], ledges[k+1][j], ledges[k+1][n], b, shade * (0.94 + 0.12 * rng()));
        }
      }
      const upper = ledges[ledges.length - 1];
      for (let j = 0; j < sides; j++) face(upper[j], summit, upper[(j + 1) % sides], snowy ? (j % 3 === 0 ? icy : snow) : rock, 0.96 + rng() * 0.04);
      continue;
    }
    strip(base, shoulder, rock);
    if (strata) {
      strip(shoulder, strata, rock.clone().lerp(new THREE.Color('#a0a3a0'), 0.24));
      strip(strata, snowline, ridge);
    } else strip(shoulder, snowline, ridge);
    if (sculpted) {
      const upper = ring(0.88, 0.17, 0.06);
      strip(snowline, upper, snow.clone().lerp(rock, 0.14));
      for (let j = 0; j < sides; j++) face(upper[j], summit, upper[(j + 1) % sides], snow, 0.92 + rng() * 0.08);
    } else {
      for (let j = 0; j < sides; j++) face(snowline[j], summit, snowline[(j + 1) % sides], snow, 0.94 + rng() * 0.06);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}
