import * as THREE from 'three';
import { CONFIG } from '../game/config';
import { buildColoredGeometry, ico, makeCanvas, type ColoredPart } from './geometry';
import { createMountainRange } from './mountains';
import { captureAlpineHorizon, rippleNormalTexture } from './alpineSurfaces';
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
  private readonly waterMaterial: THREE.MeshPhongMaterial;
  private rippleNormals: THREE.DataTexture | null = null;
  private horizonCapture: THREE.WebGLCubeRenderTarget | null = null;
  private readonly lakeMeshes: THREE.Mesh[] = [];
  private readonly reliefMeshes: THREE.Mesh[] = [];
  private readonly shoreMeshes: THREE.Mesh[] = [];
  private readonly segments = CONFIG.world.segmentsPerChunk;

  constructor(private readonly road: RoadGenerator, chunks: ChunkManager, private readonly detailed = false) {
    // The distant range peeks above the existing, darker foreground range.
    const distant = createMountainRange({
      colors: detailed ? ['#779abe', '#88a5c7', '#6b8eaf', '#a0b6cd'] : ['#738b9e', '#8298aa', '#6f879c', '#8c9fac'],
      height: [44, 72], width: [24, 35], snowCap: '#eaf3fa', alpineRelief: true,
    }, CONFIG.camera.far * 0.79, 23, detailed);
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
      for (let j = 0; j < (detailed ? 9 : 5); j++) {
        cloudParts.push({
          geometry: ico(1, 2),
          color: j === 0 ? '#d0dce7' : '#ffffff',
          position: [x + (detailed ? (j % 5 - 2) * 4.8 : (j - 2) * 5.3), y + (detailed ? (j >= 5 ? 5.3 : 0) : j === 2 ? 3.5 : 0) + rng() * 3, z + (rng() - 0.5) * 6],
          scale: [6 + rng() * 4, (detailed ? 4.8 : 3.8) + rng() * 3, 5 + rng() * 4],
        });
      }
    }
    this.clouds = new THREE.Group();
    const cloudGeometry = buildColoredGeometry(cloudParts, detailed);
    // Primitive bake flattens normals; an altitude-based shade restores the soft cloud volume.
    const cloudPos = cloudGeometry.getAttribute('position');
    const cloudColor = cloudGeometry.getAttribute('color');
    for (let i = 0; i < cloudPos.count; i++) {
      const shade = detailed ? 0.72 + 0.28 * Math.max(0, cloudGeometry.getAttribute('normal').getY(i)) : 0.82 + 0.18 * THREE.MathUtils.smoothstep(cloudPos.getY(i), 38, 67);
      cloudColor.setXYZ(i, cloudColor.getX(i) * shade, cloudColor.getY(i) * shade, cloudColor.getZ(i) * shade);
    }
    this.clouds.add(new THREE.Mesh(cloudGeometry,
      new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })));
    this.group.add(this.clouds);

    this.waterTexture = createWaterTexture();
    const material = this.waterMaterial = new THREE.MeshPhongMaterial({
      map: this.waterTexture, vertexColors: true, side: THREE.DoubleSide,
      emissive: detailed ? '#08777d' : '#164d53', emissiveIntensity: detailed ? 0.23 : 0.17,
      shininess: 72, specular: '#667c85',
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    const rows = this.segments + 1;
    const across = 5;
    const colors = (detailed ? ['#8acbb4', '#42d4d0', '#08b8c6', '#078dad', '#6abdb5'] : ['#9db6a0', '#68c5bc', '#30aaa9', '#228b9c', '#8ba99b']).map(c => new THREE.Color(c));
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
      const normals = new Float32Array(rows * across * 3);
      for (let i = 0; i < rows * across; i++) normals[i * 3 + 1] = 1;
      geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
      const mesh = new THREE.Mesh(geometry, material);
      mesh.receiveShadow = true;
      this.lakeMeshes.push(mesh);
      this.group.add(mesh);
    }
    const reliefMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const shoreMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    for (let slot = 0; slot < chunks.poolSize; slot++) {
      const relief = new THREE.Mesh(makeStrip(this.segments, 9), reliefMaterial);
      const shore = new THREE.Mesh(makeStrip(this.segments, 3), shoreMaterial);
      relief.receiveShadow = true;
      shore.receiveShadow = true;
      this.reliefMeshes.push(relief);
      this.shoreMeshes.push(shore);
      this.group.add(relief, shore);
    }
    chunks.onChunkAssigned((slot, index) => {
      this.assignLake(slot, index);
      this.assignRelief(slot, index);
    });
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

  private assignRelief(slot: number, index: number): void {
    const relief = this.reliefMeshes[slot];
    const shore = this.shoreMeshes[slot];
    const pos = relief.geometry.getAttribute('position');
    const colors = relief.geometry.getAttribute('color');
    const shorePos = shore.geometry.getAttribute('position');
    const shoreColors = shore.geometry.getAttribute('color');
    const offsets = [12, 16, 22, 30, 40, 52, 64, 79, 98];
    const grass = new THREE.Color(this.detailed ? '#85b345' : '#789b58');
    const moss = new THREE.Color(this.detailed ? '#507b35' : '#436e4a');
    const stone = new THREE.Color('#96978b');
    const c = new THREE.Color();
    const p = { x: 0, z: 0 };
    let shoreVisible = false;
    for (let i = 0; i <= this.segments; i++) {
      const s = (index + i / this.segments) * CONFIG.world.chunkLength;
      for (let j = 0; j < offsets.length; j++) {
        const d = offsets[j];
        const h = alpineGroundHeight(s, d);
        this.road.point(s, d, p);
        const k = i * offsets.length + j;
        pos.setXYZ(k, p.x, h + 0.012, p.z);
        c.copy(grass).lerp(moss, 0.15 + 0.25 * (0.5 + 0.5 * Math.sin(s * 0.071 + d * 0.1)));
        c.lerp(stone, THREE.MathUtils.smoothstep(h, 5, 12) * 0.55);
        colors.setXYZ(k, c.r, c.g, c.b);
      }
      const width = lakeWidth(s);
      shoreVisible ||= width > 0.05;
      const inner = lakeInner(s);
      const band = Math.min(2.2, width * 0.2);
      for (let j = 0; j < 3; j++) {
        this.road.point(s, -(inner - band + j * band * 0.65), p);
        const k = i * 3 + j;
        shorePos.setXYZ(k, p.x, 0.035 + Math.sin(j * Math.PI / 2) * 0.025, p.z);
        c.set(j === 0 ? '#a7a58a' : j === 1 ? '#c2b8a0' : '#8caaa2');
        shoreColors.setXYZ(k, c.r, c.g, c.b);
      }
    }
    for (const mesh of [relief, shore]) {
      mesh.geometry.getAttribute('position').needsUpdate = true;
      mesh.geometry.getAttribute('color').needsUpdate = true;
      mesh.geometry.computeVertexNormals();
      mesh.geometry.computeBoundingSphere();
    }
    shore.visible = shoreVisible;
  }

  /** High only: capture the surrounding mountain/sky geometry once. */
  enableReflections(renderer: THREE.WebGLRenderer, sky: THREE.Mesh, hills: THREE.Mesh): void {
    if (this.horizonCapture) return;
    try {
      this.horizonCapture = captureAlpineHorizon(renderer, [sky, hills, this.peaks]);
      this.waterMaterial.envMap = this.horizonCapture.texture;
      this.waterMaterial.combine = THREE.MixOperation;
      this.waterMaterial.reflectivity = this.detailed ? 0.32 : 0.42;
      this.rippleNormals = rippleNormalTexture();
      this.waterMaterial.normalMap = this.rippleNormals;
      this.waterMaterial.normalScale.set(0.45, 0.45);
      this.waterMaterial.needsUpdate = true;
    } catch (error) {
      // The existing lake remains playable if the optional cube capture fails.
      console.warn('[leo] alpine reflections unavailable', error);
    }
  }

  setRain(rain: number): void {
    if (!this.rippleNormals) return;
    this.waterMaterial.normalScale.setScalar(0.42 + 0.48 * rain);
    this.waterMaterial.reflectivity = (this.detailed ? 0.32 : 0.42) - 0.14 * rain;
  }

  update(focus: THREE.Vector3, timeSec: number): void {
    this.peaks.position.set(focus.x, 0, focus.z);
    this.clouds.position.set(focus.x, 0, focus.z);
    this.clouds.rotation.y = timeSec * 0.0015;
    this.waterTexture.offset.set(timeSec * 0.012, timeSec * 0.006);
    this.rippleNormals?.offset.set(-timeSec * 0.017, timeSec * 0.011);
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
  return 15.5 + 1.8 * Math.sin(s * 0.045);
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

/** Smooth, road-relative hills on the forest side; zero across the wildlife crossing. */
export function alpineGroundHeight(s: number, d: number): number {
  if (d <= 12 || d >= 98) return 0;
  const phase = ((s % 320) + 320) % 320;
  const bridgeClear = THREE.MathUtils.smoothstep(Math.abs(phase - 100), 20, 44);
  const edge = THREE.MathUtils.smoothstep(d, 12, 40) * (1 - THREE.MathUtils.smoothstep(d, 70, 98));
  const rolling = 5 + 2.5 * Math.sin(s * 0.035) + 1.8 * Math.sin(s * 0.019 + d * 0.09);
  return bridgeClear * edge * rolling;
}

function makeStrip(segments: number, across: number): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const count = (segments + 1) * across;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage));
  const index: number[] = [];
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < across - 1; j++) {
      const a = i * across + j;
      index.push(a, a + 1, a + across, a + 1, a + across + 1, a + across);
    }
  }
  g.setIndex(index);
  return g;
}
