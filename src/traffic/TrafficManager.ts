import * as THREE from 'three';
import { CONFIG } from '../game/config';
import { contactShadowGeometry, contactShadowMaterial } from '../world/contactShadow';
import { avoidanceTarget, overlapsBus } from '../world/laneAvoidance';
import type { TrafficKind, TrafficPreset } from '../world/presets/types';
import type { RoadGenerator } from '../world/RoadGenerator';
import {
  buildTrafficGeometries,
  FLASHING,
  HALF_WIDTH,
  SPEED_FACTOR,
  type TrafficVehicle,
} from './TrafficVehicle';

/** Light bar alternation for police cars, Hz per colour (well below 3 flashes/s). */
const FLASH_HZ = 1.5;

export type TrafficDensity = keyof typeof CONFIG.traffic.density;
export const TRAFFIC_DENSITIES: readonly TrafficDensity[] = ['off', 'low', 'normal', 'busy'];

export interface BusState {
  s: number;
  d: number;
}

/**
 * Built-in traffic so the world feels alive without any drawings.
 * Vehicles follow predefined road-coordinate movement in their lane
 * (same direction ahead of the bus, or oncoming) and make way for the bus.
 * No collisions, no route planning. A fixed pool — nothing is allocated while driving.
 */
export class TrafficManager {
  readonly group = new THREE.Group();
  private readonly pool: TrafficVehicle[] = [];
  private readonly shadows = new Map<TrafficVehicle, THREE.Mesh>();
  private readonly geometries: Map<TrafficKind, THREE.BufferGeometry[]>;
  private readonly material: THREE.Material;
  private density: TrafficDensity;
  private nextSpawnIn = 2;
  private passListener: ((kind: TrafficKind) => void) | null = null;
  private contactListener: (() => void) | null = null;
  /** Overtakers start making room early, from well behind the bus. */
  private readonly overtakeLanes = { ...CONFIG.lanes, lookBehind: 45 };

  constructor(
    private readonly road: RoadGenerator,
    private readonly preset: TrafficPreset,
    density: TrafficDensity = 'normal',
    private readonly rng: () => number = Math.random,
  ) {
    this.density = preset.enabled ? density : 'off';
    this.material = preset.polishedMaterials
      ? new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 45, specular: '#353c43' })
      : new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    this.geometries = buildTrafficGeometries(preset.enabled ? preset.vehicles : [], preset.polishedMaterials);
    const shadowMaterial = preset.contactShadows ? contactShadowMaterial() : null;
    const shadowGeometry = shadowMaterial ? contactShadowGeometry() : null;
    for (let i = 0; i < CONFIG.traffic.maxVehicles; i++) {
      const mesh = new THREE.Mesh(undefined, this.material);
      mesh.visible = false;
      mesh.castShadow = preset.polishedMaterials === true;
      mesh.receiveShadow = preset.polishedMaterials === true;
      mesh.matrixAutoUpdate = true;
      this.group.add(mesh);
      this.pool.push({
        mesh,
        active: false,
        kind: 'car',
        s: 0,
        d: 0,
        laneD: 0,
        speed: 0,
        halfWidth: 1,
        age: 0,
        overtaking: false,
        passed: false,
      });
      if (shadowMaterial && shadowGeometry) {
        const shadow = new THREE.Mesh(shadowGeometry, shadowMaterial);
        shadow.visible = false;
        this.shadows.set(this.pool[this.pool.length - 1], shadow);
        this.group.add(shadow);
      }
    }
  }

  setDensity(density: TrafficDensity): void {
    this.density = this.preset.enabled ? density : 'off';
    // Thin out immediately when lowering density.
    const max = CONFIG.traffic.density[this.density].max;
    let active = 0;
    for (const v of this.pool) {
      if (!v.active) continue;
      if (++active > max) this.release(v);
    }
  }

  getDensity(): TrafficDensity {
    return this.density;
  }

  activeCount(): number {
    return this.pool.reduce((n, v) => n + (v.active ? 1 : 0), 0);
  }

  /** Called when an overtaking vehicle goes past the bus (for a "zoom" sound). */
  onPass(listener: (kind: TrafficKind) => void): void {
    this.passListener = listener;
  }

  onContact(listener: () => void): void {
    this.contactListener = listener;
  }

  update(dt: number, timeSec: number, bus: BusState): void {
    const density = CONFIG.traffic.density[this.density];
    this.nextSpawnIn -= dt;
    if (this.nextSpawnIn <= 0) {
      if (this.activeCount() < density.max) this.spawn(bus);
      const [min, max] = density.intervalSec;
      this.nextSpawnIn = min + this.rng() * (max - min);
    }

    const lanes = CONFIG.lanes;
    for (const v of this.pool) {
      if (!v.active) continue;
      v.age += dt;
      v.s += v.speed * dt;
      const target = avoidanceTarget(
        { s: v.s, laneD: v.laneD, d: v.d, busS: bus.s, busD: bus.d, clearance: 1.35 + v.halfWidth },
        v.overtaking ? this.overtakeLanes : lanes,
      );
      const step = lanes.dodgeSpeed * dt;
      const vd = Math.abs(target - v.d) <= step ? 0 : Math.sign(target - v.d) * lanes.dodgeSpeed;
      v.d = Math.abs(target - v.d) <= step ? target : v.d + Math.sign(target - v.d) * step;

      const ds = v.s - bus.s;
      if (v.overtaking && !v.passed && ds > 0) {
        v.passed = true;
        this.passListener?.(v.kind);
      }
      const behindLimit = v.overtaking && !v.passed ? -100 : -30;
      const bumped = overlapsBus(v.s, v.d, bus.s, bus.d, v.halfWidth);
      if (bumped) this.contactListener?.();
      if (ds < behindLimit || ds > 280 || v.age > 120 || bumped) {
        this.release(v);
        continue;
      }
      this.pose(v, vd, timeSec);
    }
  }

  private spawn(bus: BusState): void {
    const v = this.pool.find((p) => !p.active);
    if (!v || !this.preset.vehicles.length) return;
    const kind = this.preset.vehicles[Math.floor(this.rng() * this.preset.vehicles.length)];
    const variants = this.geometries.get(kind);
    if (!variants?.length) return;

    const cruise = CONFIG.driving.speed * (SPEED_FACTOR[kind] ?? 1);
    const overtaking = this.preset.overtaking?.includes(kind) ?? false;
    const oncoming = !overtaking && this.rng() < 0.6;
    // Overtakers come from behind in the left (passing) lane.
    const laneD = oncoming || overtaking ? -CONFIG.lanes.laneOffset : CONFIG.lanes.laneOffset;
    const s = overtaking ? bus.s - 75 : oncoming ? bus.s + 190 + this.rng() * 30 : bus.s + 130 + this.rng() * 40;
    // Keep a gap to anything already in that lane.
    if (this.pool.some((o) => o.active && Math.sign(o.laneD) === Math.sign(laneD) && Math.abs(o.s - s) < 25)) return;

    v.active = true;
    v.kind = kind;
    v.s = s;
    v.laneD = laneD;
    v.d = laneD;
    v.speed = overtaking
      ? CONFIG.driving.speed * CONFIG.traffic.overtakeSpeed
      : oncoming
        ? -cruise * CONFIG.traffic.oppositeDirectionSpeed
        : cruise * CONFIG.traffic.sameDirectionSpeed;
    v.halfWidth = HALF_WIDTH[kind];
    v.age = 0;
    v.overtaking = overtaking;
    v.passed = false;
    v.mesh.geometry = FLASHING.has(kind) ? variants[0] : variants[Math.floor(this.rng() * variants.length)];
    v.mesh.visible = true;
  }

  private release(v: TrafficVehicle): void {
    v.active = false;
    v.mesh.visible = false;
    const shadow = this.shadows.get(v);
    if (shadow) shadow.visible = false;
  }

  private pose(v: TrafficVehicle, vd: number, timeSec: number): void {
    if (FLASHING.has(v.kind)) {
      const frames = this.geometries.get(v.kind)!;
      v.mesh.geometry = frames[Math.floor(timeSec * FLASH_HZ * 2) % frames.length];
    }
    const f = this.road.frame(v.s);
    v.mesh.position.set(f.x + f.rx * v.d, Math.abs(Math.sin(timeSec * 7 + v.s)) * 0.02, f.z + f.rz * v.d);
    // Face the direction of travel (including sideways motion while making way).
    const dx = f.fx * v.speed + f.rx * vd;
    const dz = f.fz * v.speed + f.rz * vd;
    v.mesh.rotation.y = Math.atan2(-dx, -dz);
    const shadow = this.shadows.get(v);
    if (shadow) {
      shadow.visible = true;
      shadow.position.set(v.mesh.position.x, 0.045, v.mesh.position.z);
      shadow.rotation.y = v.mesh.rotation.y;
      shadow.scale.set(v.halfWidth * 2.8, 1, v.kind === 'pickup' || v.kind === 'camper' ? 5.7 : 5.1);
    }
  }
}
