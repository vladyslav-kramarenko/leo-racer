import { CONSTRUCTION_VIEW } from '../world/constructionView';
import { StartLights } from '../ui/StartLights';
import * as THREE from 'three';
import type { AudioManager } from '../audio/AudioManager';
import type { LiveDiagnostics } from '../diagnostics/Diagnostics';
import { SessionMetrics } from '../diagnostics/Diagnostics';
import { DrawingSpriteLayer, type SpriteSource } from '../drawings/DrawingSprite';
import { Autopilot } from '../driving/Autopilot';
import { SteeringMixer } from '../driving/SteeringMixer';
import { VehicleController } from '../driving/VehicleController';
import { AutomaticGearbox, type TransmissionMode } from '../driving/AutomaticGearbox';
import { TiltInput } from '../input/TiltInput';
import { InputManager } from '../input/InputManager';
import { roadEdgeStrength } from '../input/HapticFeedback';
import type { WheelCalibration } from '../input/SteeringState';
import { SessionManager } from '../session/SessionManager';
import type { SessionPhase } from '../session/SessionState';
import { TrafficManager, type TrafficDensity } from '../traffic/TrafficManager';
import { Bus } from '../vehicle/Bus';
import { VehicleHeadlights } from '../world/VehicleHeadlights';
import type { VehicleModel } from '../vehicle/VehicleModel';
import type { WorldPreset } from '../world/presets/types';
import { WorldManager } from '../world/WorldManager';
import { CameraRig } from './CameraRig';
import { CONFIG } from './config';
import { GameLoop } from './GameLoop';
import { SceneManager } from './SceneManager';

export interface GameOptions {
  playTimeMinutes: number | null;
  trafficDensity: TrafficDensity;
  /** Override for automated tests only. */
  endingDurationMs?: number;
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Wires the independent layers together:
 *   DRIVE   (input → mixer ↔ autopilot → vehicle controller)
 *   WORLD   (preset → road, chunks, props, traffic)
 *   CREATE  (drawings → sprites), fed in through setDrawings()
 *   SESSION (play-time limit → gentle ending)
 */
export class Game {
  readonly scenes: SceneManager;
  readonly input = new InputManager();
  readonly metrics = new SessionMetrics();
  readonly session: SessionManager;
  readonly traffic: TrafficManager;
  private readonly mixer = new SteeringMixer();
  private readonly autopilot = new Autopilot();
  private readonly vehicle: VehicleController;
  private readonly boundary: { softLimit: number; hardLimit: number; fenceOffset?: number };
  private readonly automaticGearbox = new AutomaticGearbox();
  private transmission: TransmissionMode | null = null;
  private readonly world: WorldManager;
  private readonly bus: VehicleModel;
  private readonly cameraRig: CameraRig;
  private readonly sprites: DrawingSpriteLayer;
  private readonly loop: GameLoop;
  private readonly busPosition = new THREE.Vector3();
  private readonly phaseListeners: ((phase: SessionPhase) => void)[] = [];
  private readonly gearListeners: ((gear: number, previous: number) => void)[] = [];
  private driving = false;
  private paused = false;
  private timeSec = 0;
  private autoSteer = 0;
  private mixedSteer = 0;
  private wasBraking = false;
  private trafficContacts = 0;
  private lastPhase: SessionPhase = 'idle';
  private lights?: StartLights;
  private engineLevel = 1;

  constructor(
    container: HTMLElement,
    readonly preset: WorldPreset,
    private readonly audio: AudioManager,
    options: GameOptions,
  ) {
    this.boundary = preset.alpineScenery ? CONFIG.natureBoundary : preset.props.shoulderProp === 'fence'
      ? { ...CONFIG.shoulderBoundary, fenceOffset: CONFIG.road.halfWidth + CONFIG.road.shoulderWidth + (preset.props.shoulderDistance ?? 1) }
      : CONFIG.shoulderBoundary;
    this.vehicle = new VehicleController(CONFIG.driving, this.boundary);
    this.scenes = new SceneManager(container, preset.alpineScenery === true);
    if(preset.id==='construction'){this.scenes.camera.far=CONSTRUCTION_VIEW.cameraFar;this.scenes.camera.updateProjectionMatrix();}
    this.world = new WorldManager(preset, this.scenes.scene, this.scenes.renderer.shadowMap.enabled,
      this.scenes.graphicsMode === 'high' ? this.scenes.renderer : undefined);
    this.bus = new Bus();
    if (preset.sky.night) this.bus.object.add(new VehicleHeadlights().group);
    this.scenes.scene.add(this.bus.object);
    if (this.scenes.renderer.shadowMap.enabled) this.bus.object.traverse(object => {
      if (object instanceof THREE.Mesh && !Array.isArray(object.material) && !object.material.transparent) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
    const trafficPreset = this.scenes.graphicsMode === 'low' ? { ...preset.traffic, polishedMaterials: false } : preset.traffic;
    this.traffic = new TrafficManager(this.world.road, trafficPreset, options.trafficDensity, Math.random, !!preset.sky.night);
    this.scenes.scene.add(this.traffic.group);
    const district = this.world.constructionDistrict;
    if (district) this.traffic.setSpawnGuard(s => district.spawnClear(s));
    this.traffic.onPass(() => {
      if (this.driving && !this.paused) this.audio.zoom();
    });
    this.sprites = new DrawingSpriteLayer(this.world.road);
    const contact = () => {
      if (this.driving && !this.paused && !this.isEnding()) {
        if (this.isAutomaticTransmission()) this.changeGear(this.automaticGearbox.contact(this.vehicle.gearbox.getGear()));
        this.input.gamepad.haptics.impact(performance.now());
      }
    };
    this.traffic.onContact(side => {
      if (!this.driving || this.paused || this.isEnding()) return;
      this.scenes.renderer.domElement.dataset.trafficContacts = String(++this.trafficContacts);
      this.vehicle.softBump();
      if (this.bus instanceof Bus) this.bus.softBump(side);
      this.audio.softBump();
      contact();
    });
    this.sprites.onContact(contact);
    this.sprites.onSpawn((id) => this.metrics.markImpression(id));
    this.scenes.scene.add(this.sprites.group);
    this.cameraRig = new CameraRig(this.scenes.camera, this.world.road);
    this.session = new SessionManager(options.playTimeMinutes, options.endingDurationMs);
    this.loop = new GameLoop((dt, now) => this.frame(dt, now));

    this.input.onHorn((variant) => {
      if (!this.driving || this.paused || this.lights?.waiting) return;
      this.metrics.markHorn();
      if (this.bus instanceof Bus) this.bus.flashHorn(this.timeSec);
      this.audio.horn(variant);
    });
    this.input.onShift((direction) => {
      if (!this.driving || this.paused || this.isEnding()) return;
      if (!this.isAutomaticTransmission() && !this.vehicle.state.braking && this.vehicle.gearbox.getGear() !== 0) this.changeGear(Math.max(1, this.vehicle.gearbox.getGear() + direction));
    });
  }

  /** Autopilot attract mode runs behind the start screen right away. */
  boot(): void {
    // A resumed world enters the start-light countdown before the first RAF.
    // Initialize the stationary scene independently of simulation: red/amber
    // and paused frames can render without advancing vehicle or session time.
    const state = this.vehicle.state;
    this.placeBus();
    this.world.update(state.progress, this.busPosition, this.timeSec, 0, false, state.lateralOffset);
    this.traffic.seedInitial({s:state.progress,d:state.lateralOffset},this.timeSec);
    this.cameraRig.update(0, state.progress, state.lateralOffset, this.mixedSteer);
    this.loop.start();
  }

  /** START DRIVING: enable input and sound; the play-time countdown starts now. */
  startDriving(): void {
    if (this.driving) return;
    this.driving = true;
    this.automaticGearbox.reset();
    this.input.attach(this.scenes.renderer.domElement);
    this.metrics.markDrivingStarted();
    this.session.start();
    this.vehicle.gearbox.setGear(0);
    this.vehicle.state.speed = 0;
    if (!this.isEnding()) this.beginStartLights();
    else this.changeGear(1);
  }

  private beginStartLights(): void {
    this.lights?.remove();
    this.lights = new StartLights(this.scenes.renderer.domElement.parentElement!);
  }

  isWaitingForStart(): boolean {
    return this.lights?.waiting ?? false;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.input.gamepad.haptics.stop();
      this.audio.setRainLevel(0);
      this.audio.setTrainSound(this.world.freightRailway?.soundDistance(this.busPosition) ?? Infinity, false);
      this.audio.setSantaSound(this.world.santaSleigh?.isFlying() ? this.world.santaSleigh.group.position.distanceTo(this.busPosition) : Infinity, false);
    }
    this.input.touchBrake.setEnabled(!paused && !this.isEnding());
  }

  isPaused(): boolean {
    return this.paused;
  }

  // ---------------------------------------------------------------- session

  setPlayTimeMinutes(minutes: number | null): void {
    this.session.setLimitMinutes(minutes);
  }

  /** Parent-triggered (or time limit) gentle ending. */
  beginEndingSequence(): void {
    this.session.beginEnding();
  }

  isEnding(): boolean {
    return this.session.phase === 'ending' || this.session.phase === 'finished';
  }

  /** Parent action only: start a fresh session after the ending. */
  restartSession(): void {
    this.session.restart();
    this.automaticGearbox.reset();
    this.world.weather?.reset();
    this.vehicle.gearbox.setGear(0);
    this.vehicle.state.speed = 0;
    this.beginStartLights();
    this.vehicle.setCruiseScale(1);
    this.mixer.setForcedAutopilot(false);
    this.input.touchBrake.setEnabled(!this.paused);
    this.audio.prepareStart(true);
    this.engineLevel = 0;
    // Hide the finished screen immediately, not only when the light turns green.
    this.onPhaseChange('running');
  }

  onSessionPhase(listener: (phase: SessionPhase) => void): void {
    this.phaseListeners.push(listener);
  }

  setTransmission(mode: TransmissionMode | null): void {
    this.transmission = mode;
    this.automaticGearbox.reset();
  }

  isAutomaticTransmission(): boolean {
    return this.transmission === 'automatic' || (this.transmission === null && TiltInput.isTouchFirst()
      && !this.input.gamepad.getConnected() && this.input.getSource() !== 'keyboard');
  }

  private changeGear(gear: number): void {
    const previous = this.vehicle.gearbox.getGear();
    this.vehicle.gearbox.setGear(gear);
    const current = this.vehicle.gearbox.getGear();
    if (current !== previous) this.gearListeners.forEach(listener => listener(current, previous));
  }

  onGearChange(listener: (gear: number, previous: number) => void): void {
    this.gearListeners.push(listener);
  }

  // ---------------------------------------------------------------- world / drawings

  setTrafficDensity(density: TrafficDensity): void {
    this.traffic.setDensity(density);
  }

  setCalibration(cal: WheelCalibration | null): void {
    this.input.setCalibration(cal);
  }

  setDrawings(sources: readonly SpriteSource[]): void {
    this.sprites.setSources(sources);
  }

  showDrawingSoon(id: string): void {
    void this.sprites.spawnSoon(id, this.vehicle.state.progress);
  }

  // ---------------------------------------------------------------- loop

  private frame(dt: number, now: number): void {
    if (!this.paused) this.simulate(dt, now);
    this.scenes.render();
  }

  private simulate(dt: number, now: number): void {
    const dtMs = dt * 1000;
    if (this.lights) {
      const phase = this.isEnding() ? 'done' : this.lights.update(dt, () => {
        this.audio.ignite(this.preset.audio, Boolean(this.preset.santaSleigh));
        this.engineLevel = 1;
      });
      if (phase === 'wait') { this.input.update(dtMs); return; }
      if (phase === 'done') { this.lights.remove(); this.lights = undefined; }
    }
    this.timeSec += dt;
    const state = this.vehicle.state;

    // Paused frames never reach here, so Parent Menu time never counts.
    if (this.driving) this.session.tick(dtMs, true);
    const phase = this.session.phase;
    const ending = phase === 'ending' || phase === 'finished';
    if (phase !== this.lastPhase) this.onPhaseChange(phase);

    let manual = 0;
    let held = false;
    let braking = false;
    let speedMultiplier = 1;
    if (this.driving) {
      this.input.update(dtMs);
      // During the ending driving inputs are ignored; the horn still works.
      if (!ending) {
        manual = this.input.getSteering();
        held = this.input.isHeldActive();
        braking = this.input.isBraking();
        speedMultiplier = this.input.getSpeedMultiplier();
      }
    }
    if (braking && !this.wasBraking) {
      this.audio.airBrake();
      this.metrics.markBrake();
    }
    this.wasBraking = braking;
    const automatic = this.isAutomaticTransmission();
    const currentGear = this.vehicle.gearbox.getGear();
    const gear = this.automaticGearbox.update(dt, currentGear,
      this.driving && !ending && automatic, braking,
      Math.abs(state.lateralOffset) >= CONFIG.automaticGearbox.asphaltLimit, state.speed > 0.001);
    if (this.driving && !ending) {
      // Keep P engaged while stationary on the brake, including manual mode.
      this.changeGear(braking && state.speed <= 0.001 ? 0 : !braking && currentGear === 0 ? 1 : gear);
    } else this.changeGear(gear);
    this.scenes.renderer.domElement.dataset.transmission = automatic ? 'Automatic' : 'Manual';

    // Ending: autopilot pulls over to the shoulder, then slows to a gentle stop.
    const p = this.session.endingProgress();
    const pullOver = ending ? smoothstep(0, CONFIG.session.slowFrom, p) : 0;
    const cruise = ending ? 1 - smoothstep(CONFIG.session.slowFrom, CONFIG.session.stopAt, p) : 1;
    this.vehicle.setCruiseScale(cruise);
    if (ending) this.setEngineLevel(phase === 'finished' ? 0 : 0.35 + 0.65 * cruise);

    this.autoSteer = this.autopilot.getSteering({
      timeSec: this.timeSec,
      dtSec: dt,
      lateralOffset: state.lateralOffset,
      lateralVelocity: state.lateralVelocity,
      curvatureAhead: this.world.road.curvature(state.progress + CONFIG.autopilot.lookahead),
      pullOver,
      pullOverOffset: CONFIG.session.pullOverOffset,
    });
    const before = this.mixer.getLastActivityMs();
    this.mixedSteer = this.mixer.update(manual, this.autoSteer, now, dtMs, held);
    if (this.mixer.getLastActivityMs() !== before) this.metrics.markInput();

    const previousS = state.progress;
    const previousD = state.lateralOffset;
    const previousYaw = state.yaw;
    this.vehicle.update(dt, this.mixedSteer, braking, speedMultiplier);
    if (this.driving && !ending && braking && state.speed <= 0.001) this.changeGear(0);
    this.traffic.update(dt, this.timeSec, { s: state.progress, d: state.lateralOffset, speed: state.speed, previousS, previousD, yaw: state.yaw, previousYaw,
      stopArmActive: this.bus instanceof Bus && this.bus.isStopArmActive(state) });
    if (this.driving && !ending) {
      this.input.gamepad.haptics.roadEdge(now, roadEdgeStrength(state.lateralOffset, manual, state.speed, this.boundary));
    }

    this.placeBus();
    this.bus.animate(dt, state, this.timeSec);

    this.world.update(state.progress, this.busPosition, this.timeSec, dt, this.driving && phase === 'running', state.lateralOffset);
    this.world.constructionDistrict?.update(dt, { s: state.progress, speed: state.speed }, this.traffic);
    const propBus = this.driving && !ending ? {
      s: state.progress, d: state.lateralOffset, yaw: state.yaw, previousS, previousD, previousYaw, speed: state.speed,
    } : undefined;
    const coneHits = this.world.props.updateCones(dt, propBus);
    const snowmanHits = this.world.props.updateSnowmen(dt, propBus, this.traffic.vehicleMotions);
    const pumpkinHits = this.world.props.updatePumpkins(dt, propBus);
    if (pumpkinHits > 0) this.audio.softBump(0.33);
    if (snowmanHits > 0) this.audio.softBump(0.28);
    if (coneHits > 0) this.audio.softBump(0.45);
    if (this.world.weather) this.audio.setRainLevel(this.world.weather.rainAmount);
    const soundActive = this.driving && phase === 'running';
    if (this.world.freightRailway) this.audio.setTrainSound(this.world.freightRailway.soundDistance(this.busPosition), soundActive);
    const santa = this.world.santaSleigh;
    if (santa) this.audio.setSantaSound(santa.isFlying() ? santa.group.position.distanceTo(this.busPosition) : Infinity, soundActive, santa.getFlightProgress());
    this.sprites.update(dt, state.progress, state.lateralOffset);
    this.cameraRig.update(dt, state.progress, state.lateralOffset, this.mixedSteer);
    this.audio.update(dt, this.mixedSteer, state.speed / CONFIG.driving.speed, this.driving,
      braking ? 1 : speedMultiplier, this.vehicle.gearbox.getRatios().rpm);
    if (this.driving) this.metrics.tick(dtMs, this.mixer.getMode(), this.loop.getFps());
  }

  /** Position the bus without advancing gameplay, including before the first frame. */
  private placeBus(): void {
    const state = this.vehicle.state;
    const frame = this.world.road.frame(state.progress);
    this.busPosition.set(frame.x + frame.rx * state.lateralOffset, 0, frame.z + frame.rz * state.lateralOffset);
    this.bus.object.position.copy(this.busPosition);
    this.bus.object.rotation.y = -(frame.heading + state.yaw);
  }

  private onPhaseChange(phase: SessionPhase): void {
    this.lastPhase = phase;
    if (phase === 'ending') {
      this.input.gamepad.haptics.stop();
      this.mixer.setForcedAutopilot(true);
      this.input.touchBrake.setEnabled(false);
    }
    if (phase === 'finished') this.metrics.markSessionFinished('timeLimit');
    for (const listener of this.phaseListeners) listener(phase);
  }

  private setEngineLevel(level: number): void {
    if (Math.abs(level - this.engineLevel) < 0.02) return;
    this.engineLevel = level;
    this.audio.setEngineLevel(level);
  }

  // ---------------------------------------------------------------- diagnostics

  getLive(): LiveDiagnostics {
    const cal = this.input.gamepad.getCalibration();
    const pad = this.input.gamepad.getConnected();
    const res = this.scenes.resolution();
    const tilt = this.input.tilt;
    const remaining = this.session.remainingMs();
    return {
      fps: this.loop.getFps(),
      resolution: `${res.width}×${res.height}`,
      devicePixelRatio: window.devicePixelRatio,
      inputSource: this.input.getSource(),
      gamepadId: pad?.id ?? '(none)',
      haptics: this.input.gamepad.haptics.getStatus(),
      gear: `${this.vehicle.gearbox.getGear() === 0 ? 'P' : this.vehicle.gearbox.getGear()} / 5 (cruise ${(this.vehicle.getCruisingSpeed() * 3.6).toFixed(1)} km/h)`,
      steeringAxis: cal && pad && cal.gamepadId === pad.id ? `${cal.steeringAxis}${cal.invertAxis ? ' (inv)' : ''}` : `${CONFIG.gamepad.defaultAxis} (default)`,
      rawSteering: this.input.gamepad.getRaw(),
      gamepadAxes: pad ? pad.axes.map((value, axis) => `${axis}:${value.toFixed(3)}`).join(' ') : '(none)',
      pedalBrake: cal?.brake && pad?.id === cal.gamepadId
        ? `axis ${cal.brake.axis}: ${Math.round(this.input.gamepad.getBrake() * 100)}%`
        : '(not calibrated)',
      pedalThrottle: cal?.throttle && pad?.id === cal.gamepadId
        ? `axis ${cal.throttle.axis}: ${Math.round(this.input.gamepad.getThrottle() * 100)}%`
        : '(not calibrated)',
      normalizedSteering: this.input.getSteering(),
      tilt: !tilt.isEnabled() ? 'off' : tilt.hasSignal() ? `${tilt.getSignalSource()}: ${tilt.getRelativeAngle().toFixed(1)}° → ${tilt.getSteering().toFixed(2)}` : 'no signal',
      speedKmh: this.vehicle.state.speed * 3.6,
      braking: this.vehicle.state.braking,
      mode: this.mixer.getMode(),
      manualWeight: this.mixer.getManualWeight(),
      session: `${this.session.phase}${remaining === null ? ' (unlimited)' : ` (${Math.ceil(remaining / 1000)} s left)`}`,
      world: this.preset.id,
      worldChunks: this.world.chunks.activeIndices().join(','),
      activeSprites: this.sprites.activeCount(),
      traffic: this.traffic.activeCount(),
      drawCalls: this.scenes.drawCalls(),
      triangles: this.scenes.triangles(),
      appVersion: __APP_VERSION__,
    };
  }

  getTakeoverCounts(): { manual: number; autopilot: number } {
    return this.mixer.getTakeoverCounts();
  }

  /** Read-only snapshot for automated tests and the diagnostics overlay. */
  debugState() {
    const s = this.vehicle.state;
    return {
      driving: this.driving,
      paused: this.paused,
      world: this.preset.id,
      weather: this.world.weather?.phase ?? 'clear',
      phase: this.session.phase,
      elapsedActiveMs: this.session.snapshot().elapsedActiveMs,
      progress: s.progress,
      cameraHeight: this.scenes.camera.position.y,
      cameraBehindBus: this.scenes.camera.position.z - this.bus.object.position.z,
      lateralOffset: s.lateralOffset,
      speed: s.speed,
      braking: s.braking,
      steering: this.mixedSteer,
      manualSteering: this.input.getSteering(),
      mode: this.mixer.getMode(),
      activeSprites: this.sprites.activeCount(),
      traffic: this.traffic.activeCount(),
      hornPresses: this.metrics.getHornPresses(),
    };
  }
}
