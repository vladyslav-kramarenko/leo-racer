import * as THREE from 'three';
import { buildScultaMixer, buildScultaTraffic, scultaEnabled, type ScultaMixerModel } from '../assets/scultaGeometry';
import { CONFIG } from '../game/config';
import { VehicleHeadlights } from '../world/VehicleHeadlights';
import { contactShadowGeometry, contactShadowMaterial } from '../world/contactShadow';
import { stepTraffic, type ContactBus } from './softContact';
import { passingClear, followingLimit, guardNpcMotion } from './trafficSpacing';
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

type MovingVehicle = TrafficVehicle & { previousS: number; previousD: number; previousYaw: number };

export type BusState = Pick<ContactBus, 's' | 'd'> & Partial<Pick<ContactBus, 'speed' | 'previousS' | 'previousD' | 'yaw' | 'previousYaw'>> & { stopArmActive?: boolean };

/**
 * Built-in traffic so the world feels alive without any drawings.
 * Vehicles follow predefined road-coordinate movement in their lane
 * (same direction ahead of the bus, or oncoming) and make way for the bus.
 * Gentle contact resolution, no damage or route planning. A fixed pool — nothing is allocated while driving.
 */
export class TrafficManager {
  readonly group = new THREE.Group();
  private readonly pool: MovingVehicle[] = [];

  get vehicleMotions(): readonly Readonly<MovingVehicle>[] {
    return this.pool;
  }
  private readonly headlights = new Map<TrafficVehicle, VehicleHeadlights>();
  private readonly shadows = new Map<TrafficVehicle, THREE.Mesh>();
  private readonly mixerDrums = new Map<TrafficVehicle, THREE.Mesh>();
  private readonly mixerModel?: ScultaMixerModel;
  private readonly mixerRotation = new THREE.Matrix4();
  private readonly geometries: Map<TrafficKind, THREE.BufferGeometry[]>;
  private readonly material: THREE.Material;
  private readonly bcPoliceMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: false });
  private density: TrafficDensity;
  private nextSpawnIn = 2;
  private initialSeeded = false;
  private passListener: ((kind: TrafficKind) => void) | null = null;
  private spawnGuard: ((s: number) => boolean) | null = null;
  private contactListener: ((side: number) => void) | null = null;

  constructor(
    private readonly road: RoadGenerator,
    private readonly preset: TrafficPreset,
    density: TrafficDensity = 'normal',
    private readonly rng: () => number = Math.random,
    night = false,
  ) {
    this.density = preset.enabled ? density : 'off';
    this.material = preset.polishedMaterials
      ? new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 45, specular: '#353c43' })
      : new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    this.geometries = scultaEnabled()
      ? buildScultaTraffic(preset.enabled ? preset.vehicles : [], preset.bcPolice)
      : buildTrafficGeometries(preset.enabled ? preset.vehicles : [], preset.polishedMaterials, preset.bcPolice);
    this.mixerModel = scultaEnabled() && preset.enabled && preset.vehicles.includes('mixer') ? buildScultaMixer() : undefined;
    // Use the authored smooth normals on the curved drum rather than flat-shaded faces.
    const mixerMaterial = this.mixerModel ? new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: false }) : undefined;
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
        previousS: 0, previousD: 0, previousYaw: 0,
        kind: 'car',
        s: 0,
        d: 0,
        laneD: 0,
        speed: 0,
        halfWidth: 1,
        halfLength: 2.5,
        yaw: 0,
        speedScale: 1,
        contactSide: 0,
        contactActive: false,
        avoidanceD: undefined,
        age: 0,
        overtaking: false,
        passed: false,
      });
      if (this.mixerModel && mixerMaterial) {
        const drum = new THREE.Mesh(this.mixerModel.drum, mixerMaterial);
        drum.name = 'mixer-drum';
        drum.visible = false;
        drum.matrixAutoUpdate = false;
        drum.castShadow = mesh.castShadow;
        drum.receiveShadow = mesh.receiveShadow;
        mesh.add(drum);
        this.mixerDrums.set(this.pool[this.pool.length - 1], drum);
      }
      if (night) {
        const lamps = new VehicleHeadlights();
        mesh.add(lamps.group);
        this.headlights.set(this.pool[this.pool.length - 1], lamps);
      }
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

  setSpawnGuard(guard: (s: number) => boolean): void { this.spawnGuard = guard; }

  /** Side-street cars reuse the road traffic geometry rather than allocate another catalog. */
  crossingGeometry(kind: TrafficKind, variant: number): THREE.BufferGeometry | undefined {
    const models = this.geometries.get(kind);
    return models?.length ? models[((variant % models.length) + models.length) % models.length] : undefined;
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

  onContact(listener: (side: number) => void): void {
    this.contactListener = listener;
  }

  /** Called prior to the very first rendered frame. This avoids a long empty
   * road while the first fog-hidden vehicles approach. Never seed mid-drive. */
  seedInitial(bus:BusState,timeSec:number):void {
    if(this.initialSeeded)return;this.initialSeeded=true;
    const settings=this.preset.distantSpawn;if(!settings)return;
    const max=CONFIG.traffic.density[this.density].max;
    const count=Math.min(settings.initialDistances.length,Math.ceil(max/2));
    for(let i=0;i<count;i++)this.spawn(bus,{distance:settings.initialDistances[i],oncoming:i%2===0});
    for(const v of this.pool)if(v.active)this.pose(v,timeSec);
  }

  update(dt: number, timeSec: number, bus: BusState): void {
    const density = CONFIG.traffic.density[this.density];
    this.nextSpawnIn -= dt;
    if (this.nextSpawnIn <= 0) {
      if (this.activeCount() < density.max) this.spawn(bus);
      const [min, max] = density.intervalSec;
      this.nextSpawnIn = min + this.rng() * (max - min);
    }

    // Process the nearest car first in each direction so followers queue behind it.
    const vehicles = bus.stopArmActive
      ? this.pool.filter(v => v.active).sort((a, b) => Math.sign(a.speed) - Math.sign(b.speed) || Math.sign(a.speed) * (b.s - a.s))
      : this.pool;
    let forwardLeader: TrafficVehicle | undefined;
    let oncomingLeader: TrafficVehicle | undefined;
    for (const v of vehicles) {
      if (!v.active) continue;
      v.age += dt;
      const speed = bus.speed ?? CONFIG.driving.speed;
      const direction = Math.sign(v.speed) || 1;
      const gap = 4.3 + v.halfLength;
      const approaching = direction * (bus.s - v.s) >= -gap;
      let stopAt: number | undefined;
      if (bus.stopArmActive && approaching) {
        const { bumperGap, queueGap } = CONFIG.traffic.stopArm;
        stopAt = bus.s - direction * (gap + bumperGap);
        const leader = direction > 0 ? forwardLeader : oncomingLeader;
        if (leader) {
          const queued = leader.s - direction * (leader.halfLength + v.halfLength + queueGap);
          stopAt = direction > 0 ? Math.min(stopAt, queued) : Math.max(stopAt, queued);
        }
        // If already inside the stopping zone, hold here rather than reversing or teleporting.
        stopAt = direction > 0 ? Math.max(v.s, stopAt) : Math.min(v.s, stopAt);
        if (direction > 0) forwardLeader = v;
        else oncomingLeader = v;
      }
      const contactBus = { ...bus, speed, previousS: bus.previousS ?? bus.s - speed * dt, stopAt };
      let targetD: number | undefined;
      let speedLimit = Math.abs(v.speed);
      if (v.overtaking) {
        const gapToBus = bus.s - v.s - 4.3 - v.halfLength;
        const fullyAhead = gapToBus < -(8.6 + v.halfLength * 2 + 5);
        const clear = !bus.stopArmActive && passingClear(v, contactBus, this.pool);
        // Approach in the normal lane; only enter the passing lane with a clear window.
        if (fullyAhead) targetD = CONFIG.lanes.laneOffset;
        else if (clear && gapToBus < 35) {
          targetD = Math.abs(bus.d + CONFIG.lanes.laneOffset) > 1.35 + v.halfWidth + 0.3
            ? -CONFIG.lanes.laneOffset : bus.d > -2.5 ? -CONFIG.lanes.shoulderOffset : CONFIG.lanes.laneOffset;
        } else if (gapToBus > 0) {
          targetD = CONFIG.lanes.laneOffset;
          speedLimit = Math.min(speedLimit, Math.max(0, speed + (gapToBus - 5) * 0.65));
        } else {
          // Finish an already-started pass if the bus is alongside; the pair guard
          // still prevents contact with an unexpected NPC.
          targetD = v.d;
        }
      }
      speedLimit = Math.min(speedLimit, followingLimit(v, this.pool, targetD ?? v.laneD));
      v.previousS = v.s;
      v.previousD = v.d;
      v.previousYaw = v.yaw;
      const old = { s: v.s, d: v.d, yaw: v.yaw };
      const result = stepTraffic(v, { ...contactBus, targetD, speedLimit }, dt);
      guardNpcMotion(v, old, this.pool, dt);
      if (result.contact) {
        v.mesh.rotation.z = result.side * Math.sign(v.speed) * 0.065;
        this.contactListener?.(result.side);
      }
      v.mesh.rotation.z *= Math.exp(-3.8 * dt);
      const ds = v.s - bus.s;
      if (!bus.stopArmActive && v.overtaking && !v.passed && ds > 4.3 + v.halfLength) {
        v.passed = true;
        this.passListener?.(v.kind);
      }
      const behindLimit = v.overtaking && !v.passed ? -100 : -30;
      // Recycle only off-camera, never because of a bump.
      const far=this.preset.distantSpawn?.recycleAhead??280;
      const expired = !this.preset.distantSpawn && v.age > 120 && Math.abs(ds) > 60;
      if (stopAt === undefined && (ds < behindLimit || ds > far || expired)) {
        this.release(v);
        continue;
      }
      this.pose(v, timeSec);
    }
  }

  private spawn(bus: BusState,initial?:{distance:number;oncoming:boolean}): void {
    const v = this.pool.find((p) => !p.active);
    if (!v || !this.preset.vehicles.length) return;
    const kind = this.preset.vehicles[Math.floor(this.rng() * this.preset.vehicles.length)];
    const variants = this.geometries.get(kind);
    if (!variants?.length) return;

    const cruise = CONFIG.driving.speed * (SPEED_FACTOR[kind] ?? 1);
    const overtaking = this.preset.overtaking?.includes(kind) ?? false;
    const oncoming = !overtaking && (initial?.oncoming ?? this.rng() < 0.6);
    // Overtakers approach from behind in the normal lane before choosing a safe pass.
    const laneD = oncoming ? -CONFIG.lanes.laneOffset : CONFIG.lanes.laneOffset;
    const range=this.preset.distantSpawn?.range;
    const distance=initial?.distance??(range?range[0]+this.rng()*(range[1]-range[0]):oncoming?190+this.rng()*30:130+this.rng()*40);
    const s=overtaking?bus.s-75:bus.s+distance;
    if (this.spawnGuard && !this.spawnGuard(s)) return;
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
    v.speedScale = 1;
    v.contactActive = false;
    v.contactSide = 0;
    v.avoidanceD = undefined;
    v.yaw = 0;
    v.mesh.rotation.z = 0;
    v.overtaking = overtaking;
    v.passed = false;
    v.mesh.material = this.preset.bcPolice && kind === 'police' ? this.bcPoliceMaterial : this.material;
    v.mesh.geometry = FLASHING.has(kind) ? variants[0] : variants[Math.floor(this.rng() * variants.length)];
    // Keep the collision and contact-shadow dimensions from the complete static model.
    if (!v.mesh.geometry.boundingBox) v.mesh.geometry.computeBoundingBox();
    const bounds = v.mesh.geometry.boundingBox;
    const drum = this.mixerDrums.get(v);
    if (drum) {
      drum.visible = kind === 'mixer';
      if (drum.visible && this.mixerModel) {
        v.mesh.geometry = this.mixerModel.body;
        v.mesh.material = drum.material;
      }
    }
    if (bounds) v.halfWidth = Math.max(v.halfWidth, Math.abs(bounds.min.x), Math.abs(bounds.max.x));
    v.halfLength = bounds ? Math.max(Math.abs(bounds.min.z), Math.abs(bounds.max.z)) : 2.5;
    this.headlights.get(v)?.configure(v.kind, v.halfLength, v.halfWidth);
    v.mesh.visible = true;
  }

  private release(v: TrafficVehicle): void {
    v.active = false;
    v.mesh.visible = false;
    const drum = this.mixerDrums.get(v);
    if (drum) drum.visible = false;
    const shadow = this.shadows.get(v);
    if (shadow) shadow.visible = false;
  }

  private pose(v: TrafficVehicle, timeSec: number): void {
    if (FLASHING.has(v.kind)) {
      const frames = this.geometries.get(v.kind)!;
      v.mesh.geometry = frames[Math.floor(timeSec * FLASH_HZ * 2) % frames.length];
    }
    const drum = this.mixerDrums.get(v);
    if (drum?.visible && this.mixerModel) {
      // Stable per-mesh phase; mixing continues while stopped, no per-frame allocations.
      const angle = timeSec * this.mixerModel.speed + v.mesh.id * 1.618;
      this.mixerRotation.makeRotationAxis(this.mixerModel.axis, angle);
      drum.matrix.multiplyMatrices(this.mixerModel.drumBase, this.mixerRotation);
      drum.matrixWorldNeedsUpdate = true;
    }
    const f = this.road.frame(v.s);
    v.mesh.position.set(f.x + f.rx * v.d, Math.abs(Math.sin(timeSec * 7 + v.s)) * 0.02 * v.speedScale, f.z + f.rz * v.d);
    // Face the direction of travel (including sideways motion while making way).
    const heading = Math.atan2(-f.fx * Math.sign(v.speed), -f.fz * Math.sign(v.speed));
    v.mesh.rotation.y = heading - v.yaw;
    const shadow = this.shadows.get(v);
    if (shadow) {
      shadow.visible = true;
      shadow.position.set(v.mesh.position.x, 0.045, v.mesh.position.z);
      shadow.rotation.y = v.mesh.rotation.y;
      shadow.scale.set(v.halfWidth * 2.8, 1, v.kind === 'pickup' || v.kind === 'camper' ? 5.7 : 5.1);
    }
  }
}
