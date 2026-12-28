/** CPU-baked, periodic color detail. No additional shader, geometry or per-frame work. */
import { hashInt } from './random';

type Rgb = readonly [number, number, number];

function lattice(x: number, y: number, cells: number, seed: number): number {
  const wrap = (v: number) => ((v % cells) + cells) % cells;
  return hashInt(wrap(x) + wrap(y) * cells, seed) / 0xffffffff;
}

/** Periodic value noise in normalized UV space, including across negative coordinates. */
export function periodicNoise(u: number, v: number, cells: number, seed: number): number {
  const x = u * cells, y = v * cells;
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = lattice(ix, iy, cells, seed), b = lattice(ix + 1, iy, cells, seed);
  const c = lattice(ix, iy + 1, cells, seed), d = lattice(ix + 1, iy + 1, cells, seed);
  return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
}

function snow(u: number, v: number): Rgb {
  const drift = periodicNoise(u, v, 4, 71);
  const ridges = periodicNoise(u, v, 12, 79);
  const grain = periodicNoise(u, v, 64, 91);
  const light = (drift - 0.5) * 27 + (ridges - 0.5) * 11 + (grain - 0.5) * 5;
  // Blue in the hollows, nearly white on the ridges. Fine grain is deliberately subdued.
  return [220 + light * 1.35, 235 + light, 246 + light * 0.55];
}

function paved(u: number, v: number, shoulder: number): Rgb {
  const laneU = (u - shoulder) / (1 - 2 * shoulder);
  const edge = Math.min(laneU, 1 - laneU);
  const drift = periodicNoise(u, v, 8, 87);
  const grain = periodicNoise(u, v, 64, 101);
  if (edge < 0) {
    const packed = snow(u, v);
    return [packed[0] - 14, packed[1] - 12, packed[2] - 9];
  }
  // Quiet, cleared wheel paths and irregular slush at the outer road edges.
  const distance = Math.min(Math.abs(laneU - 0.14), Math.abs(laneU - 0.36),
    Math.abs(laneU - 0.64), Math.abs(laneU - 0.86));
  const wheelPath = Math.exp(-((distance / 0.05) * (distance / 0.05)));
  const slush = Math.max(0, 1 - edge / 0.06) * (0.22 + 0.40 * drift);
  const detail = (drift - 0.5) * 14 + (grain - 0.5) * 12 - 8 * wheelPath;
  return [91 + detail + slush * 102, 106 + detail + slush * 99, 120 + detail + slush * 94];
}

/** A single RGBA8 texture, identical dimensions to the classic path. */
export function winterPixels(width: number, height: number, shoulder?: number): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const u = (x + 0.5) / width, v = (y + 0.5) / height;
    const rgb = shoulder === undefined ? snow(u, v) : paved(u, v, shoulder);
    const offset = (y * width + x) * 4;
    pixels[offset] = rgb[0];
    pixels[offset + 1] = rgb[1];
    pixels[offset + 2] = rgb[2];
    pixels[offset + 3] = 255;
  }
  return pixels;
}

export function winterVisualEnabled(worldId: string, search: string): boolean {
  return worldId === 'winter' && new URLSearchParams(search).get('visual') !== 'classic';
}
