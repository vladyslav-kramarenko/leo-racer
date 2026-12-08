import * as THREE from 'three';
import { CONFIG } from '../game/config';
import { buildColoredGeometry, ico, makeCanvas, type ColoredPart } from './geometry';
import { createMountainRange } from './mountains';
import { createRng } from './random';
import type { RoadGenerator } from './RoadGenerator';
import type { ChunkManager } from './ChunkManager';

/** Banff-inspired scenery: bounded, deterministic geometry and one shared water texture.
 * The lake never intersects the road or the recurring wildlife crossing. */
export class AlpineScenery {
  readonly group = new THREE.Group();
  private readonly peaks: THREE.Mesh;
  private readonly clouds: THREE.Group;
  private readonly waterTexture: THREE.CanvasTexture;
  private readonly lakeMeshes: THREE.Mesh[] = [];
  private readonly segments = CONFIG.world.segmentsPerChunk;

  constructor(private readonly road: RoadGenerator, chunks: ChunkManager) {
    // The distant range peeks above the existing, darker foreground range.
    const distant = createMountainRange({
      colors: ['#8da4b8', '#9aafbe', '#849bad', '#a4b8c5'],
      height: [44, 72], width: [24, 35], snowCap: '#eaf3fa', alpineRelief: true,
    }, CONFIG.camera.far * 0.79, 23);
    this.peaks = new THREE.Mesh(distant, new THREE.MeshBasicMaterial({
      vertexColors: true, fog: false,
    }));
    this.peaks.frustumCulled = false;
    this.group.add(this.peaks);

    const cloudParts: ColoredPart[] = [];
    const rng = createRng(2027);
    for (let i = 0; i < 12; i++) {
      const angle = i / 12 * Math.PI * 2 + rng() * 0.15;
      const radius = 135 + rng() * 35;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const y = 45 + rng() * 20;
      for (let j = 0; j < 5; j++) {
        cloudParts.push({
          geometry: ico(1, 2),
          color: j === 0 ? '#dde8f0' : '#f4f8fc',
          position: [x + (j - 2) * 6, y + rng() * 3, z + (rng() - 0.5) * 6],
          scale: [7 + rng() * 5, 2.4 + rng() * 3, 5 + rng() * 4],
        });
      }
    }
    this.clouds = new THREE.Group();
    this.clouds.add(new THREE.Mesh(buildColoredGeometry(cloudParts),
      new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })));
    this.group.add(this.clouds);

    this.waterTexture = createWaterTexture();
    const material = new THREE.MeshBasicMaterial({
      map: this.waterTexture, vertexColors: true, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    const rows = this.segments + 1;
    const across = 5;
    const colors = ['#9db6a0', '#68c5bc', '#30aaa9', '#228b9c', '#8ba99b'].map(c => new THREE.Color(c));
    const index: number[] = [];
    for (let i = 0; i < this.segments; i++) {
      for (let j = 0; j < across - 1; j++) {
        const a = i * across + j;
        index.push(a, a + across, a + 1, a + 1, a + across, a + across + 1);
      }
    }
    for (let slot = 0; slot < chunks.poolSize; slot++) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(rows * across * 3), 3).setUsage(THREE.DynamicDrawUsage));
      geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(rows * across * 2), 2).setUsage(THREE.DynamicDrawUsage));
      const color = new Float32Array(rows * across * 3);
      for (let i = 0; i < rows; i++) {
        for (let j = 0; j < across; j++) {
          const c = colors[j];
          color.set([c.r, c.g, c.b], (i * across + j) * 3);
        }
      }
      geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
      geometry.setIndex(index);
      const mesh = new THREE.Mesh(geometry, material);
      this.lakeMeshes.push(mesh);
      this.group.add(mesh);
    }
    chunks.onChunkAssigned((slot, index) => this.assignLake(slot, index));
  }

  private assignLake(slot: number, index: number): void {
    const mesh = this.lakeMeshes[slot];
    const positions = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    const uv = mesh.geometry.getAttribute('uv') as THREE.BufferAttribute;
    const fractions = [0, 0.07, 0.35, 0.86, 1];
    let visible = false;
    const point = { x: 0, z: 0 };
    for (let i = 0; i <= this.segments; i++) {
      const s = (index + i / this.segments) * CONFIG.world.chunkLength;
      // Wildlife bridge is near s=100 in every 320m cycle. Lakes open afterwards.
      const width = lakeWidth(s);
      const inner = lakeInner(s);
      visible ||= width > 0.05;
      for (let j = 0; j < fractions.length; j++) {
        this.road.point(s, -(inner + width * fractions[j]), point);
        const k = i * fractions.length + j;
        positions.setXYZ(k, point.x, 0.065, point.z);
        uv.setXY(k, point.x / 22, point.z / 22);
      }
    }
    positions.needsUpdate = true;
    uv.needsUpdate = true;
    mesh.geometry.computeBoundingSphere();
    mesh.visible = visible;
  }

  update(focus: THREE.Vector3, timeSec: number): void {
    this.peaks.position.set(focus.x, 0, focus.z);
    this.clouds.position.set(focus.x, 0, focus.z);
    this.clouds.rotation.y = timeSec * 0.0015;
    this.waterTexture.offset.set(timeSec * 0.012, timeSec * 0.006);
  }
}

function createWaterTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = '#e4efef';
  ctx.fillRect(0, 0, 256, 256);
  const rng = createRng(83);
  for (let i = 0; i < 190; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    const w = 5 + rng() * 28;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.48)' : 'rgba(155,194,202,0.18)';
    ctx.fillRect(x, y, w, 1 + rng() * 1.4);
    if (x + w > 256) ctx.fillRect(x - 256, y, w, 1.6);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function lakeWidth(s: number): number {
  const phase = ((s % 320) + 320) % 320;
  const t = Math.max(0, Math.min(1, (phase - 146) / 156));
  return 58 * Math.pow(Math.sin(Math.PI * t), 1.15);
}

function lakeInner(s: number): number {
  return 12 + 1.8 * Math.sin(s * 0.045);
}

/** Keep dry-land props clear of the lake and shoreline, including their footprint. */
export function alpinePropClear(s: number, d: number, scale: number): boolean {
  if (d >= 0) return true;
  const margin = 3.8 * scale;
  for (const sample of [s - margin, s, s + margin]) {
    const width = lakeWidth(sample);
    if (width > 0.05 && -d + margin > lakeInner(sample)
        && -d - margin < lakeInner(sample) + width) return false;
  }
  return true;
}
