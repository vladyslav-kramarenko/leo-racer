import * as THREE from 'three';
import { buildScultaProp, scultaEnabled, scultaBridgeElk, scultaSnowmanFragments } from '../assets/scultaGeometry';
import { CONFIG } from '../game/config';
import { railwayPropClear } from './railClearance';
import { snowmanFragments } from './winterProps';
import { trafficImpact, type TrafficMotion, type SnowmanState, snowballPose, SNOWMAN_FALL_SECONDS } from './snowmanContact';
import { conePose, touchesCone, CONE_FALL_SECONDS, type ConeState, type ConeBus } from './coneContact';
import { contactShadowGeometry, contactShadowMaterial } from './contactShadow';
import { circuitPose, type CircuitPose } from './circuitPath';
import { digPose, digPartMatrix, newDigPose } from './excavation';
import { buildPropModel, type PartAnim, type PropModel } from './props';
import { nightPropGeometry } from './nightProps';
import type { NightPreset, PropKind, PropSpec, PropsPreset } from './presets/types';
import { createRng, hashInt, randRange } from './random';
import type { RoadGenerator } from './RoadGenerator';

interface PartPool {
  mesh: THREE.InstancedMesh;
  pivot: THREE.Vector3;
  anim: PartAnim;
}

interface PropPool {
  kind: PropKind;
  shadow?: THREE.InstancedMesh;
  mesh: THREE.InstancedMesh;
  perSlot: number;
  parts: PartPool[];
  tints: THREE.Color[] | null;
  /** Placed instance matrices (needed to drive animated parts). */
  base: THREE.Matrix4[];
  active: boolean[];
  cones?: ConeState[];
  pumpkins?: ConeState[];
  snowmen?: SnowmanState[];
  fragments?: THREE.InstancedMesh[];
  animals?: { s: number; d: number; homeD: number; scale: number; yaw: number; stride: number; moving: number }[];
  cutout?: { offset: number; footprint: NonNullable<PropModel['groundCutout']> };
  exclusion?: { offset: number; size: [number, number] };
}

const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const EDGE = CONFIG.road.halfWidth + CONFIG.road.shoulderWidth;

/**
 * Roadside props. One InstancedMesh per prop kind (one draw call each), plus one per
 * animated part. Every road-chunk slot owns a fixed range of instances that is rewritten
 * on recycle — nothing is allocated while driving.
 */
export class ObjectSpawner {
  readonly group = new THREE.Group();
  readonly groundCutouts: THREE.Vector4[] = [];
  readonly groundCutoutRotations: THREE.Vector2[] = [];
  private readonly exclusionAreas: { bounds: THREE.Vector4; rotation: THREE.Vector2 }[] = [];
  private readonly pools = new Map<PropKind, PropPool>();
  private readonly lit = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  private readonly wildlifeMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: false });
  private readonly unlit = new THREE.MeshBasicMaterial({ vertexColors: true });
  private readonly totalWeight: number;
  /** Randomly picked roadside items vs. landmarks placed every N chunks. */
  private readonly randomItems: PropSpec[];
  private readonly landmarks: PropSpec[];
  private readonly shoulderProp: PropKind;
  private readonly m = new THREE.Matrix4();
  private readonly m2 = new THREE.Matrix4();
  private readonly m3 = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly coneTilt = new THREE.Quaternion();
  private readonly coneAxis = new THREE.Vector3(0, 0, 1);
  private readonly pumpkinRollAxis = new THREE.Vector3(1,0,0);
  private readonly v = new THREE.Vector3();
  private readonly sc = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly circuit: CircuitPose = { x: 0, z: 0, yaw: 0 };
  private readonly digging = newDigPose();
  private readonly tow: CircuitPose = { x: 0, z: 0, yaw: 0 };

  constructor(
    private readonly road: RoadGenerator,
    private readonly preset: PropsPreset,
    slots: number,
    night?: NightPreset,
    private readonly placementAllowed?: (s: number, d: number, scale: number) => boolean,
    private readonly groundHeight?: (s: number, d: number) => number,
    detailedFoliage = false,
    farmShadows = false,
    private readonly railwayOffset?: number,
    private readonly districtChunk?: (index: number) => boolean,
    private readonly districtShoulderSide?: (index: number) => -1 | 1 | null,
  ) {
    this.shoulderProp = preset.shoulderProp ?? 'cone';
    const shadowMaterial = this.placementAllowed || farmShadows ? contactShadowMaterial() : null;
    const kinds = new Map<PropKind, number>();
    for (const item of preset.items) kinds.set(item.kind, Math.max(kinds.get(item.kind) ?? 0, item.maxPerChunk));
    if (preset.shoulderCones > 0) {
      kinds.set(this.shoulderProp, (kinds.get(this.shoulderProp) ?? 0) + preset.shoulderCones * (preset.shoulderBothSides ? 2 : 1));
    }

    for (const [kind, perSlot] of kinds) {
      let model = (scultaEnabled() ? buildScultaProp(kind) : undefined)
        ?? buildPropModel(kind, detailedFoliage && (kind !== 'flowers' || !!this.groundHeight));
      if (kind === 'wildlifeBridge' && scultaEnabled()) model = scultaBridgeElk(model);
      const glow = night ? nightPropGeometry(kind, night) : null;
      if (glow) (model.parts ??= []).push({ geometry: glow, pivot: [0, 0, 0], anim: { type: 'steady' }, unlit: true });
      const capacity = perSlot * slots;
      const cutout = model.groundCutout ? { offset: this.groundCutouts.length, footprint: model.groundCutout } : undefined;
      const exclusion = model.placementExclusion ? { offset: this.exclusionAreas.length, size: model.placementExclusion } : undefined;
      if (exclusion) {
        for (let i = 0; i < capacity; i++) this.exclusionAreas.push({ bounds: new THREE.Vector4(), rotation: new THREE.Vector2(1, 0) });
      }
      if (cutout) {
        for (let i = 0; i < capacity; i++) {
          this.groundCutouts.push(new THREE.Vector4());
          this.groundCutoutRotations.push(new THREE.Vector2(1, 0));
        }
      }
      const isWildlife = ['elk', 'moose', 'bear', 'bighorn', 'wolf'].includes(kind);
      const litMaterial = (this.groundHeight && isWildlife) || (detailedFoliage && kind === 'autumnTree') ? this.wildlifeMaterial : this.lit;
      const mesh = this.instanced(model.body, litMaterial, capacity);
      const sunShadow = !!this.groundHeight && (kind === 'alpinePine' || kind === 'wildlifeBridge' || kind === 'roundTree');
      mesh.castShadow = sunShadow;
      mesh.receiveShadow = !!this.groundHeight;
      const shadow = shadowMaterial && kind !== 'wildlifeBridge' && kind !== 'flowers'
        && (!farmShadows || ['barn','autumnTree','cow','sheep','hayBale','tractor','silo'].includes(kind))
        ? this.instanced(contactShadowGeometry(), shadowMaterial, capacity) : undefined;
      const parts = (model.parts ?? []).map((p) => ({
        mesh: this.instanced(p.geometry, p.unlit ? this.unlit : detailedFoliage && kind === 'wildlifeBridge' && p.anim.type === 'crossing' ? this.wildlifeMaterial : litMaterial, capacity),
        pivot: new THREE.Vector3(...p.pivot),
        anim: p.anim,
      }));
      // Large quarry tires should read as grounded even in unlit compatibility mode.
      // The two-triangle shadow follows the existing maneuver matrix, no shadow map.
      if (kind === 'quarry' && this.districtChunk && parts[0]?.anim.type === 'maneuver') {
        const g = contactShadowGeometry().scale(11, 1, 15).translate(0, .155, 0);
        parts.push({ mesh: this.instanced(g, contactShadowMaterial(), capacity), pivot: parts[0].pivot, anim: parts[0].anim });
      }
      for (const part of parts) {
        part.mesh.castShadow = sunShadow;
        part.mesh.receiveShadow = !!this.groundHeight;
      }
      const tints = model.tints?.map((c) => new THREE.Color(c)) ?? null;
      if (tints) for (let i = 0; i < capacity; i++) mesh.setColorAt(i, tints[0]);
      this.pools.set(kind, {
        kind,
        shadow,
        mesh,
        perSlot,
        parts,
        tints,
        base: Array.from({ length: capacity }, () => new THREE.Matrix4()),
        active: new Array(capacity).fill(false),
        fragments: kind === 'snowman' ? (scultaSnowmanFragments() ?? snowmanFragments()).map(g => this.instanced(g, this.lit, capacity)) : undefined,
        snowmen: kind === 'snowman' ? Array.from({ length: capacity }, () => ({ s: 0, d: 0, scale: 1, yaw: 0, elapsed: -1, side: 1, push: 0 })) : undefined,
        pumpkins: kind === 'roadPumpkin' ? Array.from({ length: capacity }, () => ({ s: 0, d: 0, scale: 1, yaw: 0, elapsed: -1, side: 1, push: 0 })) : undefined,
        cones: kind === 'cone' ? Array.from({ length: capacity }, () => ({ s: 0, d: 0, scale: 1, yaw: 0, elapsed: -1, side: 1, push: 0 })) : undefined,
        animals: isWildlife ? Array.from({ length: capacity }, () => ({ s: 0, d: 0, homeD: 0, scale: 1, yaw: 0, stride: 0, moving: 0 })) : undefined,
        cutout,
        exclusion,
      });
    }
    this.randomItems = preset.items.filter((i) => !i.every);
    this.landmarks = preset.items.filter((i) => i.every);
    this.totalWeight = this.randomItems.reduce((sum, p) => sum + p.weight, 0);
  }

  get drawCalls(): number {
    let n = 0;
    for (const pool of this.pools.values()) n += 1 + pool.parts.length + (pool.fragments?.length ?? 0) + (pool.shadow ? 1 : 0);
    return n;
  }

  /** Regenerate props for a chunk slot. Deterministic per chunk index. */
  populate(slot: number, chunkIndex: number): void {
    const rng = createRng(hashInt(chunkIndex, 7));
    const used = new Map<PropKind, number>();
    const L = CONFIG.world.chunkLength;
    const s0 = chunkIndex * L;

    for (const pool of this.pools.values()) {
      for (let i = 0; i < pool.perSlot; i++) {
        const idx = slot * pool.perSlot + i;
        pool.mesh.setMatrixAt(idx, ZERO);
        pool.shadow?.setMatrixAt(idx, ZERO);
        pool.active[idx] = false;
        for (const fragment of pool.fragments ?? []) { fragment.setMatrixAt(idx, ZERO); fragment.instanceMatrix.needsUpdate = true; }
        if (pool.cutout) this.groundCutouts[pool.cutout.offset + idx].set(0, 0, 0, 0);
        if (pool.exclusion) this.exclusionAreas[pool.exclusion.offset + idx].bounds.set(0, 0, 0, 0);
        for (const part of pool.parts) part.mesh.setMatrixAt(idx, ZERO);
      }
    }

    // A tidy row along the shoulder (cones, fences, street lamps), alternating sides per chunk.
    const rowSide = chunkIndex % 2 === 0 ? 1 : -1;
    const rowDistance = this.preset.shoulderDistance ?? -1.6;
    const siteSide = this.districtShoulderSide?.(chunkIndex);
    const sides = this.districtShoulderSide ? (siteSide == null ? [] : [siteSide]) : this.districtChunk?.(chunkIndex) ? [] : this.preset.shoulderBothSides ? [-1, 1] : [rowSide];
    for (const side of sides) {
      for (let i = 0; i < this.preset.shoulderCones; i++) {
        const s = s0 + ((i + 0.5) / this.preset.shoulderCones) * L;
        const yaw = this.shoulderProp === 'cone' ? rng() * Math.PI : this.yawFor('road', s, side, rng);
        this.place(slot, used, this.shoulderProp, s, side * (EDGE + rowDistance), 1, yaw, rng);
        if (this.shoulderProp === 'fence') {
          const pool = this.pools.get('fence')!;
          const idx = slot * pool.perSlot + used.get('fence')! - 1;
          // Join the rails across curved road segments; keep post height and depth unchanged.
          const a = this.road.point(s - L / this.preset.shoulderCones / 2, side * (EDGE + rowDistance));
          const b = this.road.point(s + L / this.preset.shoulderCones / 2, side * (EDGE + rowDistance));
          const length = Math.hypot(b.x - a.x, b.z - a.z);
          this.v.set((a.x + b.x) / 2, 0, (a.z + b.z) / 2);
          this.q.setFromAxisAngle(this.up, Math.atan2(a.z - b.z, b.x - a.x));
          this.sc.set((length + 0.08) / 3.9, 1, 1);
          pool.base[idx].compose(this.v, this.q, this.sc);
          pool.mesh.setMatrixAt(idx, pool.base[idx]);
        }
      }
    }

    // Landmarks: exactly one in every N-th chunk, in the middle of it.
    for (const spec of this.landmarks) {
      const { chunks, offset = 0 } = spec.every!;
      if ((((chunkIndex - offset) % chunks) + chunks) % chunks !== 0) continue;
      const side = pickSide(spec, rng);
      const s = s0 + L * (0.4 + rng() * 0.2);
      const d = spec.roadCentered ? 0 : side * (EDGE + randRange(rng, spec.minDistance, spec.maxDistance));
      const before = used.get(spec.kind) ?? 0;
      this.place(slot, used, spec.kind, s, d, randRange(rng, spec.scale[0], spec.scale[1]), this.yawFor(spec.facing, s, side, rng), rng);
      if ((used.get(spec.kind) ?? 0) === before) continue;
      const pool = this.pools.get(spec.kind);
      if (pool?.exclusion) {
        const idx = slot * pool.perSlot + (used.get(spec.kind) ?? 1) - 1;
        this.clearReservedArea(this.exclusionAreas[pool.exclusion.offset + idx]);
      }
    }

    const count = this.randomItems.length && !this.districtChunk?.(chunkIndex) ? Math.floor(randRange(rng, this.preset.perChunk[0], this.preset.perChunk[1] + 1)) : 0;
    for (let n = 0; n < count; n++) {
      const spec = this.pick(rng);
      const side = pickSide(spec, rng);
      const s = s0 + rng() * L;
      const d = side * (EDGE + randRange(rng, spec.minDistance, spec.maxDistance));
      const scale = randRange(rng, spec.scale[0], spec.scale[1]);
      if (this.placementAllowed && !this.placementAllowed(s, d, scale)) continue;
      const point = this.road.point(s, d);
      if (this.exclusionAreas.some(({ bounds, rotation }) => {
        const dx = point.x - bounds.x;
        const dz = point.z - bounds.y;
        return bounds.z > 0 && Math.abs(dx * rotation.x - dz * rotation.y) < bounds.z
          && Math.abs(dx * rotation.y + dz * rotation.x) < bounds.w;
      })) continue;
      // Keep random machinery and supplies out of the open excavation and its work area.
      if (this.groundCutouts.some((hole, index) => {
        if (hole.z === 0) return false;
        const rotation = this.groundCutoutRotations[index];
        const dx = point.x - hole.x;
        const dz = point.z - hole.y;
        return Math.abs(dx * rotation.x - dz * rotation.y) < hole.z + 7
          && Math.abs(dx * rotation.y + dz * rotation.x) < hole.w + 5;
      })) continue;
      this.place(slot, used, spec.kind, s, d, scale, this.yawFor(spec.facing, s, side, rng), rng);
    }

    for (const pool of this.pools.values()) {
      pool.mesh.instanceMatrix.needsUpdate = true;
      if (pool.shadow) pool.shadow.instanceMatrix.needsUpdate = true;
      if (pool.mesh.instanceColor) pool.mesh.instanceColor.needsUpdate = true;
      for (const part of pool.parts) part.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** Drive animated parts (crane jibs, windmill blades, beacons…). Cheap: only placed instances. */
  animate(timeSec: number, dt = 0, bus?: { s: number; d: number }): void {
    for (const pool of this.pools.values()) {
      if (!pool.parts.length) continue;
      const dig = pool.parts[0]?.anim;
      let hasDig = false, hasSoil = false;
      for (let idx = 0; idx < pool.active.length; idx++) {
        if (!pool.active[idx]) continue;
        const phase = (idx * 1.618) % 6.283;
        const animal = pool.animals?.[idx];
        if (animal && bus && dt > 0) this.retreatAnimal(pool, idx, animal, bus, dt);
        if (dig?.type === 'dig') {
          digPose(dig.rig, timeSec, phase, this.digging);
          hasDig = true;
          hasSoil ||= this.digging.load > .001;
        }
        for (const part of pool.parts) {
          this.partMatrix(part, pool.base[idx], timeSec, phase, animal?.stride ?? 0, animal?.moving ?? 0);
          part.mesh.setMatrixAt(idx, this.m);
        }
      }
      for (const part of pool.parts) {
        if (dig?.type === 'dig') {
          part.mesh.visible = hasDig && (part.anim.type !== 'dig' || part.anim.part !== 'soil' || hasSoil);
        }
        part.mesh.instanceMatrix.needsUpdate = true;
      }
    }
  }

  /** Knock down individual cones using their existing instance matrices. Returns new hits only. */
  updateCones(dt: number, bus?: ConeBus): number {
    const pool = this.pools.get('cone');
    if (!pool?.cones || dt <= 0) return 0;
    let hits = 0;
    let dirty = false;
    for (let i = 0; i < pool.cones.length; i++) {
      if (!pool.active[i]) continue;
      const cone = pool.cones[i];
      if (cone.elapsed < 0) {
        if (!bus || !touchesCone(cone, bus)) continue;
        cone.elapsed = 0;
        cone.side = Math.sign(cone.d) || Math.sign(cone.d - bus.d) || 1;
        cone.push = Math.min(2.3, 0.9 + bus.speed * 0.08);
        hits++;
      }
      if (cone.elapsed >= CONE_FALL_SECONDS) continue;
      cone.elapsed = Math.min(CONE_FALL_SECONDS, cone.elapsed + dt);
      const pose = conePose(cone);
      const p = this.road.point(pose.s, pose.d);
      const heading = this.road.frame(pose.s).heading;
      this.q.setFromAxisAngle(this.up, -heading + pose.spin);
      this.coneTilt.setFromAxisAngle(this.coneAxis, pose.tilt);
      this.q.multiply(this.coneTilt);
      this.v.set(p.x, pose.y, p.z);
      this.sc.setScalar(cone.scale);
      pool.mesh.setMatrixAt(i, this.m.compose(this.v, this.q, this.sc));
      dirty = true;
    }
    if (dirty) pool.mesh.instanceMatrix.needsUpdate = true;
    return hits;
  }

  /** Roll pumpkins along the shoulder, never through the farm fence. */
  updatePumpkins(dt: number, bus?: ConeBus): number {
    const pool = this.pools.get('roadPumpkin');
    if (!pool?.pumpkins || dt <= 0) return 0;
    let hits = 0, dirty = false;
    for (let i = 0; i < pool.pumpkins.length; i++) {
      if (!pool.active[i]) continue;
      const pumpkin = pool.pumpkins[i];
      if (pumpkin.elapsed < 0) {
        if (!bus || !touchesCone(pumpkin, bus, 0.62)) continue;
        pumpkin.elapsed = 0;
        pumpkin.side = Math.sign(pumpkin.d) || 1;
        pumpkin.push = Math.min(3.8, 1.5 + bus.speed * 0.15);
        hits++;
      }
      if (pumpkin.elapsed >= 1.5) continue;
      pumpkin.elapsed = Math.min(1.5, pumpkin.elapsed + dt);
      const t = pumpkin.elapsed / 1.5;
      const slide = 1 - Math.pow(1-t,3);
      const s = pumpkin.s + pumpkin.push * slide;
      const d = pumpkin.d + pumpkin.side * Math.min(0.85, pumpkin.push * 0.35) * slide;
      const p = this.road.point(s,d);
      const heading = this.road.frame(s).heading;
      const radius = 0.62 * pumpkin.scale;
      const roll = -pumpkin.push * slide / radius;
      this.q.setFromAxisAngle(this.up,-heading);
      this.coneTilt.setFromAxisAngle(this.coneAxis, pumpkin.side * slide * 0.26);
      this.q.multiply(this.coneTilt);
      // Use local X to roll along the road, with a small outward wobble.
      this.coneTilt.setFromAxisAngle(this.pumpkinRollAxis,roll);
      this.q.multiply(this.coneTilt);
      const height = radius * Math.sqrt(0.75*0.75*Math.cos(roll)**2+Math.sin(roll)**2);
      const hop = radius*0.28*Math.sin(Math.PI*Math.min(1,t*2));
      this.sc.setScalar(pumpkin.scale);
      this.v.set(0,0.77*radius,0).applyQuaternion(this.q);
      this.v.set(p.x-this.v.x,height+hop-this.v.y,p.z-this.v.z);
      pool.mesh.setMatrixAt(i,this.m.compose(this.v,this.q,this.sc));
      dirty = true;
    }
    if (dirty) pool.mesh.instanceMatrix.needsUpdate = true;
    return hits;
  }

  updateSnowmen(dt: number, bus?: ConeBus, traffic: readonly TrafficMotion[] = []): number {
    const pool = this.pools.get('snowman');
    if (!pool?.snowmen || !pool.fragments || dt <= 0) return 0;
    let hits = 0;
    let dirty = false;
    for (let i = 0; i < pool.snowmen.length; i++) {
      if (!pool.active[i]) continue;
      const snowman = pool.snowmen[i];
      if (snowman.elapsed < 0) {
        // Count only player contacts for local bump audio.
        const playerHit = bus && touchesCone(snowman, bus, 0.75);
        const impact = playerHit ? bus.speed : trafficImpact(snowman, traffic, dt);
        if (!impact) continue;
        if (playerHit) hits++;
        snowman.direction = Math.sign(impact);
        snowman.elapsed = 0;
        snowman.side = Math.sign(snowman.d) || 1;
        snowman.push = Math.min(2.8, 1.2 + Math.abs(impact) * 0.1);
        pool.mesh.setMatrixAt(i, ZERO);
        pool.mesh.instanceMatrix.needsUpdate = true;
      }
      if (snowman.elapsed >= SNOWMAN_FALL_SECONDS) continue;
      snowman.elapsed = Math.min(SNOWMAN_FALL_SECONDS, snowman.elapsed + dt);
      for (let j = 0; j < pool.fragments.length; j++) {
        const pose = snowballPose(snowman, j);
        const p = this.road.point(pose.s, pose.d);
        this.q.setFromAxisAngle(this.up, pose.yaw);
        this.coneTilt.setFromAxisAngle(this.coneAxis, pose.roll);
        this.q.multiply(this.coneTilt);
        this.v.set(p.x, pose.y, p.z);
        this.sc.setScalar(snowman.scale);
        pool.fragments[j].setMatrixAt(i, this.m.compose(this.v, this.q, this.sc));
      }
      dirty = true;
    }
    if (dirty) for (const fragment of pool.fragments) fragment.instanceMatrix.needsUpdate = true;
    return hits;
  }

  /** Retreat on the same side of the road; never cross into the bus's path or lake. */
  private retreatAnimal(pool: PropPool, idx: number, animal: NonNullable<PropPool['animals']>[number],
    bus: { s: number; d: number }, dt: number): void {
    const ds = animal.s - bus.s;
    const side = Math.sign(animal.homeD) || 1;
    const near = ds > -7 && ds < 38 && Math.abs(animal.d - bus.d) < 10;
    const target = near ? side * Math.max(Math.abs(animal.homeD), Math.abs(bus.d) + 9, 14) : animal.d;
    const step = Math.min(4.5 * dt, Math.abs(target - animal.d));
    const nextD = animal.d + Math.sign(target - animal.d) * step;
    let nextS = animal.s;
    let acceptedD = animal.d;
    if (near && step > 0 && (!this.placementAllowed || this.placementAllowed(animal.s, nextD, animal.scale))) {
      acceptedD = nextD;
    } else if (near && step > 0) {
      // Where water blocks outward movement, move parallel to the shore instead.
      const candidate = animal.s + (ds >= 0 ? 1 : -1) * 3.2 * dt;
      if (!this.placementAllowed || this.placementAllowed(candidate, animal.d, animal.scale)) nextS = candidate;
    }
    const moved = Math.hypot(nextS - animal.s, acceptedD - animal.d);
    animal.moving += ((moved > 0.0001 ? 1 : 0) - animal.moving) * (1 - Math.exp(-8 * dt));
    if (moved <= 0.0001) return;
    const old = this.road.point(animal.s, animal.d);
    const p = this.road.point(nextS, acceptedD);
    const heading = Math.atan2(old.x - p.x, old.z - p.z);
    const delta = Math.atan2(Math.sin(heading - animal.yaw), Math.cos(heading - animal.yaw));
    animal.yaw += delta * (1 - Math.exp(-8 * dt));
    animal.s = nextS;
    animal.d = acceptedD;
    animal.stride += moved * 7.5;
    const y = this.groundHeight?.(animal.s, animal.d) ?? 0;
    this.q.setFromAxisAngle(this.up, animal.yaw);
    this.v.set(p.x, y, p.z);
    this.sc.setScalar(animal.scale);
    pool.base[idx].compose(this.v, this.q, this.sc);
    pool.mesh.setMatrixAt(idx, pool.base[idx]);
    pool.mesh.instanceMatrix.needsUpdate = true;
    if (pool.shadow) {
      this.v.set(p.x, y + 0.055, p.z);
      this.sc.set(1.8 * animal.scale, 1, 3 * animal.scale);
      this.m.compose(this.v, this.q, this.sc);
      pool.shadow.setMatrixAt(idx, this.m);
      pool.shadow.instanceMatrix.needsUpdate = true;
    }
  }

  /** A new landmark can overlap a neighbouring chunk populated earlier. */
  private clearReservedArea(area: { bounds: THREE.Vector4; rotation: THREE.Vector2 }): void {
    for (const spec of this.randomItems) {
      const pool = this.pools.get(spec.kind)!;
      for (let idx = 0; idx < pool.active.length; idx++) {
        if (!pool.active[idx]) continue;
        const dx = pool.base[idx].elements[12] - area.bounds.x;
        const dz = pool.base[idx].elements[14] - area.bounds.y;
        if (Math.abs(dx * area.rotation.x - dz * area.rotation.y) >= area.bounds.z
          || Math.abs(dx * area.rotation.y + dz * area.rotation.x) >= area.bounds.w) continue;
        pool.active[idx] = false;
        pool.mesh.setMatrixAt(idx, ZERO);
        pool.mesh.instanceMatrix.needsUpdate = true;
        if (pool.shadow) {
          pool.shadow.setMatrixAt(idx, ZERO);
          pool.shadow.instanceMatrix.needsUpdate = true;
        }
        for (const part of pool.parts) {
          part.mesh.setMatrixAt(idx, ZERO);
          part.mesh.instanceMatrix.needsUpdate = true;
        }
        if (pool.cutout) this.groundCutouts[pool.cutout.offset + idx].set(0, 0, 0, 0);
        if (pool.exclusion) this.exclusionAreas[pool.exclusion.offset + idx].bounds.set(0, 0, 0, 0);
      }
    }
  }

  private partMatrix(part: PartPool, base: THREE.Matrix4, t: number, phase: number, stride = 0, moving = 0): void {
    const a = part.anim;
    let angle = 0;
    let visible = true;
    switch (a.type) {
      case 'dig':
        digPartMatrix(a,this.digging,base,part.pivot,this.m,this.m2,this.v);
        return;
      case 'chain': {
        this.m.copy(base);
        // T(p) R T(-p) for every ancestor, then T(part pivot).
        // All matrices and vectors are reused like the other instanced animations.
        for (const joint of a.joints) {
          const angle = joint.amplitude * Math.sin(joint.speed * t + phase + joint.phase);
          this.m2.makeRotationX(angle);
          this.v.set(...joint.pivot).applyMatrix4(this.m2).negate().add(this.sc.set(...joint.pivot));
          this.m2.setPosition(this.v);
          this.m.multiply(this.m2);
        }
        this.m2.makeTranslation(part.pivot.x, part.pivot.y, part.pivot.z);
        this.m.multiply(this.m2);
        return;
      }
      case 'wildlifeStride':
        angle = 0.43 * moving * Math.sin(stride + a.phase);
        break;
      case 'spin':
      case 'axialSpin':
        angle = a.speed * t + phase;
        break;
      case 'swing':
        angle = (a.bias ?? 0) + a.amplitude * Math.sin(a.speed * t + phase);
        break;
      case 'blink':
        visible = ((t * a.hz + phase / 6.283) % 1) < a.duty;
        break;
      case 'cycle': {
        const f = ((t + phase) / a.period) % 1;
        visible = f >= a.from && f < a.to;
        break;
      }
      case 'shuttle': {
        // Smooth back-and-forth (ease in/out at both ends).
        const k = 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / a.period + phase);
        this.m2.makeTranslation(
          part.pivot.x + a.vector[0] * k,
          part.pivot.y + a.vector[1] * k,
          part.pivot.z + a.vector[2] * k,
        );
        this.m.multiplyMatrices(base, this.m2);
        return;
      }
      case 'maneuver': {
        const turn = a.angle * Math.sin((2 * Math.PI * t) / a.period + phase);
        this.m2.makeRotationY(-turn);
        this.m2.setPosition(
          part.pivot.x + a.radius * (1 - Math.cos(turn)),
          part.pivot.y,
          part.pivot.z - a.radius * Math.sin(turn),
        );
        this.m.multiplyMatrices(base, this.m2);
        return;
      }
      case 'crossing': {
        const cycle = (2 * Math.PI * t) / a.period + phase;
        const k = 0.5 - 0.5 * Math.cos(cycle);
        // Turn gradually while slowing at the ends instead of flipping instantly.
        this.m2.makeRotationY(-Math.PI / 2 * Math.tanh(Math.sin(cycle) * 6));
        // All parts share the same path and heading. The legs swing in animal-local space.
        const moving = Math.abs(Math.sin(cycle));
        const stride = a.span * k / 0.65 * Math.PI * 2;
        const bob = 0.025 * moving * (1 - Math.cos(stride * 2));
        this.m2.setPosition(part.pivot.x + a.span * k, part.pivot.y + bob, part.pivot.z);
        if (a.legPivot) {
          this.m3.makeRotationX(0.29 * moving * Math.sin(stride + (a.stridePhase ?? 0)));
          this.m3.setPosition(...a.legPivot);
          this.m2.multiply(this.m3);
        }
        this.m.multiplyMatrices(base, this.m2);
        return;
      }
      case 'slide': {
        const f = (t / a.period + phase / 6.283) % 1;
        this.m2.makeTranslation(
          part.pivot.x + a.vector[0] * f,
          part.pivot.y + a.vector[1] * f,
          part.pivot.z + a.vector[2] * f,
        );
        this.m.multiplyMatrices(base, this.m2);
        return;
      }
      case 'orbit': {
        const angle = (2 * Math.PI * t) / a.period + phase;
        // Local forward is -Z; the ellipse derivative determines the heading.
        this.m2.makeRotationY(Math.atan2(a.radius[0] * Math.sin(angle), -a.radius[1] * Math.cos(angle)));
        this.m2.setPosition(part.pivot.x + a.radius[0] * Math.cos(angle), part.pivot.y,
          part.pivot.z + a.radius[1] * Math.sin(angle));
        this.m.multiplyMatrices(base, this.m2);
        return;
      }
      case 'circuit': {
        const length = 4 * a.halfStraight + 2 * Math.PI * a.radius;
        const distance = (t / a.period + phase / (2 * Math.PI)) * length - a.behind;
        const p = circuitPose(distance, a.radius, a.halfStraight, this.circuit);
        this.m2.makeRotationY(p.yaw);
        this.m2.setPosition(part.pivot.x + p.x, part.pivot.y, part.pivot.z + p.z);
        if (a.towTo !== undefined) {
          // Join the actual rear/front hitches, including when successive vehicles turn.
          const lead = circuitPose(distance + a.towTo, a.radius, a.halfStraight, this.tow);
          const x0 = p.x - Math.sin(p.yaw) * 2;
          const z0 = p.z - Math.cos(p.yaw) * 2;
          const x1 = lead.x + Math.sin(lead.yaw) * 1.9;
          const z1 = lead.z + Math.cos(lead.yaw) * 1.9;
          this.m2.makeRotationY(Math.atan2(x1 - x0, z1 - z0));
          this.m2.scale(this.sc.set(1, 1, Math.hypot(x1 - x0, z1 - z0)));
          this.m2.setPosition(part.pivot.x + (x0 + x1) / 2, part.pivot.y, part.pivot.z + (z0 + z1) / 2);
        }
        this.m.multiplyMatrices(base, this.m2);
        return;
      }
    }
    if (!visible) {
      this.m.copy(ZERO);
      return;
    }
    if (a.type === 'wildlifeStride') {
      this.m2.makeRotationX(angle);
    } else if (a.type === 'axialSpin') {
      this.m2.makeRotationAxis(this.v.set(...a.axis).normalize(), angle);
    } else if (a.type === 'spin' || a.type === 'swing') {
      if (a.axis === 'x') this.m2.makeRotationX(angle);
      else if (a.axis === 'y') this.m2.makeRotationY(angle);
      else this.m2.makeRotationZ(angle);
    } else {
      this.m2.identity();
    }
    this.m2.setPosition(part.pivot);
    this.m.multiplyMatrices(base, this.m2);
  }

  private instanced(geometry: THREE.BufferGeometry, material: THREE.Material, capacity: number): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(geometry, material, capacity);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // Instances span the whole visible road; per-frame culling of the pool is not worth it.
    mesh.frustumCulled = false;
    for (let i = 0; i < capacity; i++) mesh.setMatrixAt(i, ZERO);
    this.group.add(mesh);
    return mesh;
  }

  private pick(rng: () => number): PropSpec {
    let r = rng() * this.totalWeight;
    for (const item of this.randomItems) {
      r -= item.weight;
      if (r <= 0) return item;
    }
    return this.randomItems[this.randomItems.length - 1];
  }

  private yawFor(facing: PropSpec['facing'], s: number, side: number, rng: () => number): number {
    const f = this.road.frame(s);
    switch (facing) {
      case 'road':
        // Model front (-Z) points across the road.
        return Math.atan2(side * f.rx, side * f.rz);
      case 'away':
        return Math.atan2(-side * f.rx, -side * f.rz);
      case 'traffic':
        // Front faces the approaching bus (opposite to road forward).
        return Math.atan2(f.fx, f.fz);
      default:
        return rng() * Math.PI * 2;
    }
  }

  private place(
    slot: number,
    used: Map<PropKind, number>,
    kind: PropKind,
    s: number,
    d: number,
    scale: number,
    yaw: number,
    rng: () => number,
  ): void {
    const pool = this.pools.get(kind);
    if (!pool) return;
    const n = used.get(kind) ?? 0;
    if (n >= pool.perSlot) return;
    if (this.railwayOffset !== undefined) {
      if (!pool.mesh.geometry.boundingBox) pool.mesh.geometry.computeBoundingBox();
      const bounds = pool.mesh.geometry.boundingBox;
      if (bounds && !railwayPropClear(this.road, this.railwayOffset, s, d, scale, yaw, bounds)) return;
    }
    used.set(kind, n + 1);
    const idx = slot * pool.perSlot + n;
    const p = this.road.point(s, d);
    this.q.setFromAxisAngle(this.up, yaw);
    const groundY = this.groundHeight?.(s, d) ?? 0;
    this.v.set(p.x, groundY, p.z);
    this.sc.setScalar(scale);
    pool.base[idx].compose(this.v, this.q, this.sc);
    pool.mesh.setMatrixAt(idx, pool.base[idx]);
    pool.active[idx] = true;
    const snowman = pool.snowmen?.[idx];
    if (snowman) Object.assign(snowman, { s, d, scale, yaw, elapsed: -1, side: 1, push: 0 });
    const pumpkin = pool.pumpkins?.[idx];
    if (pumpkin) Object.assign(pumpkin, { s, d, scale, yaw, elapsed: -1, side: 1, push: 0 });
    const cone = pool.cones?.[idx];
    if (cone) Object.assign(cone, { s, d, scale, yaw: 0, elapsed: -1, side: 1, push: 0 });
    const animal = pool.animals?.[idx];
    if (animal) Object.assign(animal, { s, d, homeD: d, scale, yaw, stride: 0, moving: 0 });
    if (pool.shadow) {
      const tree = kind === 'alpinePine' || kind === 'roundTree' || kind === 'autumnTree';
      const w = kind === 'barn' ? 16 : tree ? 4.8 : kind === 'rock' || kind === 'bush' ? 3.1 : 1.8;
      const l = kind === 'barn' ? 11 : tree ? 5.5 : kind === 'rock' || kind === 'bush' ? 2.5 : 3.0;
      this.v.set(p.x - (tree ? 0.55 * scale : 0), groundY + 0.055, p.z + (tree ? 0.6 * scale : 0));
      if (groundY > 0.1 && this.groundHeight) {
        const f = this.road.frame(s);
        const ds = (this.groundHeight(s + 0.5, d) - this.groundHeight(s - 0.5, d));
        const dd = (this.groundHeight(s, d + 0.5) - this.groundHeight(s, d - 0.5));
        this.sc.set(-f.fx * ds - f.rx * dd, 1, -f.fz * ds - f.rz * dd).normalize();
        this.q.setFromUnitVectors(this.up, this.sc);
      }
      this.sc.set(w * scale, 1, l * scale);
      this.m.compose(this.v, this.q, this.sc);
      pool.shadow.setMatrixAt(idx, this.m);
    }
    if (pool.exclusion) {
      const area = this.exclusionAreas[pool.exclusion.offset + idx];
      area.bounds.set(p.x, p.z, pool.exclusion.size[0] * scale / 2, pool.exclusion.size[1] * scale / 2);
      area.rotation.set(Math.cos(yaw), Math.sin(yaw));
    }
    if (pool.cutout) {
      const { center, size } = pool.cutout.footprint;
      const cos = Math.cos(yaw);
      const sin = Math.sin(yaw);
      const hole = pool.cutout.offset + idx;
      this.groundCutouts[hole].set(p.x + scale * (cos * center[0] + sin * center[1]),
        p.z + scale * (-sin * center[0] + cos * center[1]), size[0] * scale / 2, size[1] * scale / 2);
      this.groundCutoutRotations[hole].set(cos, sin);
    }
    if (pool.tints) pool.mesh.setColorAt(idx, pool.tints[Math.floor(rng() * pool.tints.length)]);
  }
}

function pickSide(spec: PropSpec, rng: () => number): number {
  if (spec.side === 'left') return -1;
  if (spec.side === 'right') return 1;
  return rng() < 0.5 ? -1 : 1;
}
