import * as THREE from 'three';
import type { WeatherPreset } from './presets/types';
import { createRng } from './random';
import { WeatherCycle, type WeatherState } from './WeatherCycle';

const wrap = (v: number, min: number, span: number): number => min + ((v - min) % span + span) % span;

/** Seven soft colour bands, one transparent mesh, no texture or extra lights. */
export function rainbowGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  // Continuous spectral gradients and transparent edges; no hard coloured stripes.
  const palette = ['#f24b49', '#ffa33e', '#ffe65d', '#62d47d', '#58cde9', '#6686ef', '#b07ce3'].map(c => new THREE.Color(c));
  const steps = 42;
  const angles = 80;
  const sample = (j: number, k: number) => {
    const t = k / steps;
    const angle = j / angles * Math.PI;
    const r = 40 - t * 6.6;
    const p = t * (palette.length - 1);
    const lo = Math.floor(p);
    const c = palette[lo].clone().lerp(palette[Math.min(lo + 1, palette.length - 1)], p - lo);
    const edge = Math.min(1, t * 9, (1 - t) * 9);
    const alpha = Math.pow(edge, 0.85) * (0.66 + 0.34 * Math.sin(angle));
    positions.push(r * Math.cos(angle), r * Math.sin(angle), 0);
    colors.push(c.r, c.g, c.b, alpha);
  };
  for (let k = 0; k < steps; k++) {
    for (let j = 0; j < angles; j++) {
      sample(j, k); sample(j, k + 1); sample(j + 1, k);
      sample(j + 1, k); sample(j, k + 1); sample(j + 1, k + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  g.computeBoundingSphere();
  return g;
}

/** Lightweight rain: fixed pool of short world-space streaks, drawn in one call. */
export class NatureWeather {
  readonly group = new THREE.Group();
  readonly cycle: WeatherCycle;
  private readonly drops: Float32Array;
  private readonly velocities: Float32Array;
  private readonly rain: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private readonly rainbow: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly previous = new THREE.Vector3();
  private state: WeatherState = { phase: 'clear', rain: 0, rainbow: 0 };

  constructor(preset: WeatherPreset) {
    this.cycle = new WeatherCycle(preset);
    const rng = createRng(571);
    this.drops = new Float32Array(preset.drops * 3);
    this.velocities = new Float32Array(preset.drops);
    for (let i = 0; i < preset.drops; i++) {
      this.drops.set([rng() * 64 - 32, rng() * 22 + 0.5, rng() * 84 - 64], i * 3);
      this.velocities[i] = 9 + rng() * 5;
    }
    const lines = new THREE.BufferGeometry();
    lines.setAttribute('position', new THREE.BufferAttribute(new Float32Array(preset.drops * 6), 3).setUsage(THREE.DynamicDrawUsage));
    this.rain = new THREE.LineSegments(lines, new THREE.LineBasicMaterial({
      color: '#c8deee', transparent: true, opacity: 0, depthWrite: false,
    }));
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    this.rainbow = new THREE.Mesh(rainbowGeometry(), new THREE.MeshBasicMaterial({
      vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0,
      depthWrite: false, fog: false,
    }));
    this.rainbow.visible = false;
    this.group.add(this.rain, this.rainbow);
  }

  reset(): void {
    this.cycle.reset();
    this.state = { phase: 'clear', rain: 0, rainbow: 0 };
    this.rain.visible = false;
    this.rainbow.visible = false;
  }

  get rainAmount(): number { return this.state.rain; }
  get phase(): string { return this.state.phase; }

  update(dt: number, focus: THREE.Vector3, heading: number, active: boolean): WeatherState {
    this.state = active ? this.cycle.update(dt) : { phase: 'clear', rain: 0, rainbow: 0 };
    const { rain, rainbow } = this.state;
    this.rain.visible = rain > 0.001;
    this.rain.material.opacity = rain * 0.48;
    const dx = focus.x - this.previous.x;
    const dz = focus.z - this.previous.z;
    this.previous.copy(focus);
    if (this.rain.visible) {
      const attr = this.rain.geometry.getAttribute('position') as THREE.BufferAttribute;
      const v = attr.array as Float32Array;
      for (let i = 0; i < this.velocities.length; i++) {
        const j = i * 3;
        const x = this.drops[j] = wrap(this.drops[j] - dx + 1.8 * dt, -32, 64);
        const y = this.drops[j + 1] = wrap(this.drops[j + 1] - this.velocities[i] * dt, 0.5, 22);
        const z = this.drops[j + 2] = wrap(this.drops[j + 2] - dz, -64, 84);
        v.set([x, y, z, x - 0.12, y + 0.75, z], i * 6);
      }
      attr.needsUpdate = true;
      this.rain.position.set(focus.x, 0, focus.z);
    }
    this.rainbow.visible = rainbow > 0.001;
    this.rainbow.material.opacity = rainbow * 0.78;
    // Offset into the right-hand sky, ahead of the distant mountains. Trees may occlude it.
    const sin = Math.sin(heading), cos = Math.cos(heading);
    this.rainbow.position.set(focus.x + sin * 110 + cos * 17, -4, focus.z - cos * 110 + sin * 17);
    this.rainbow.rotation.y = -heading;
    return this.state;
  }
}
