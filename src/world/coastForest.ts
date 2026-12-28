import * as THREE from 'three';
import { CONFIG } from '../game/config';
import { buildColoredGeometry, cone, cyl } from './geometry';
import { createRng, hashInt } from './random';
import type { RoadGenerator } from './RoadGenerator';

/** 14 stationary silhouettes per chunk slot; one draw call, no per-frame work. */
export const COAST_TREES_PER_CHUNK = 14;
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

export interface CoastTree { s: number; offset: number; scale: number; yaw: number; tint: number }

/** Keep broad clearings at the gondola and its parking, including neighbor chunks.
 * Distances use a world-X offset, not the road normal, to avoid overlap on bends. */
export function coastTrees(index: number): CoastTree[] {
  const phase = ((index % 13) + 13) % 13;
  if (phase >= 3 && phase <= 6) return [];
  const rng = createRng(hashInt(index, 112));
  return Array.from({ length: COAST_TREES_PER_CHUNK }, (_, i) => {
    const row = i < 7 ? 0 : 1;
    return {
      s: (index + ((i % 7) + 0.18 + rng() * 0.64) / 7) * CONFIG.world.chunkLength,
      offset: 43 + row * 24 + rng() * 16, scale: 0.85 + rng() * 0.8,
      yaw: rng() * Math.PI * 2, tint: 0.78 + rng() * 0.22,
    };
  });
}

/** A low-detail 3D forest layer, behind the existing roadside props and railway.
 * Reuses fixed slots assigned by ChunkManager. No shadows or animated parts. */
export class CoastForest {
  readonly mesh: THREE.InstancedMesh;
  private readonly dummy = new THREE.Object3D();
  private readonly tint = new THREE.Color();

  constructor(private readonly road: RoadGenerator, slots: number) {
    const geometry = buildColoredGeometry([
      { geometry: cyl(0.13, 0.23, 2.2, 5), color: '#675743', position: [0, 1.1, 0] },
      { geometry: cone(1.8, 3.4, 6), color: '#245c45', position: [0, 3.25, 0] },
      { geometry: cone(1.4, 3.1, 6), color: '#326d50', position: [0, 4.65, 0] },
      { geometry: cone(0.95, 2.6, 6), color: '#3d7c58', position: [0, 6.0, 0] },
    ]);
    this.mesh = new THREE.InstancedMesh(geometry,
      new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), slots * COAST_TREES_PER_CHUNK);
    this.mesh.name = 'coast-midground-forest';
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < this.mesh.count; i++) {
      this.mesh.setMatrixAt(i, ZERO);
      this.mesh.setColorAt(i, this.tint.setScalar(1));
    }
  }

  assign(slot: number, index: number): void {
    const trees = coastTrees(index);
    for (let i = 0; i < COAST_TREES_PER_CHUNK; i++) {
      const id = slot * COAST_TREES_PER_CHUNK + i;
      const tree = trees[i];
      if (!tree) { this.mesh.setMatrixAt(id, ZERO); continue; }
      this.dummy.position.set(this.road.centerX(tree.s) + tree.offset, 0, -tree.s);
      this.dummy.rotation.set(0, tree.yaw, 0);
      this.dummy.scale.setScalar(tree.scale);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(id, this.dummy.matrix);
      this.mesh.setColorAt(id, this.tint.setScalar(tree.tint));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
