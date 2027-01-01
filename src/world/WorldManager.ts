import * as THREE from 'three';
import { CONFIG } from '../game/config';
import { farmHills, farmSkyDecor } from './FarmScenery';
import { ChunkManager } from './ChunkManager';
import { AlpineScenery, alpinePropClear, alpineGroundHeight } from './AlpineScenery';
import { Guideway } from './Guideway';
import { FreightRailway } from './FreightRailway';
import { Snowfall } from './Snowfall';
import { NatureWeather } from './NatureWeather';
import { SantaSleigh } from './SantaSleigh';
import { CropDuster } from './CropDuster';
import { PassengerFlypast } from './PassengerFlypast';
import { NightLighting } from './NightLighting';
import { applyGroundCutouts } from './groundCutouts';
import { box, buildColoredGeometry, cone, makeCanvas, rbox } from './geometry';
import { ObjectSpawner } from './ObjectSpawner';
import type { HillsPreset, SkylinePreset, SkyPreset, TerrainPreset, WorldPreset } from './presets/types';
import { createRng } from './random';
import { createMountainRange } from './mountains';
import { constructionHorizon } from './constructionHorizon';
import { CONSTRUCTION_VIEW } from './constructionView';
import { RoadGenerator } from './RoadGenerator';
import { ConstructionDistrict, districtReserved } from './ConstructionDistrict';
import { districtCrossingHalfWidth, districtShoulderSide } from './constructionPlan';

/**
 * Builds a world from a preset: sky, lights, terrain, endless road and props.
 * Knows nothing about input devices or drawings.
 */
export class WorldManager {
  readonly group = new THREE.Group();
  readonly road: RoadGenerator;
  readonly chunks: ChunkManager;
  readonly props: ObjectSpawner;
  private readonly terrain: THREE.Mesh;
  private readonly terrainTexture: THREE.Texture;
  private readonly sky: THREE.Mesh;
  private readonly hills: THREE.Mesh;
  private readonly skyline: THREE.Group | null;
  private readonly alpine: AlpineScenery | null;
  readonly nightLighting: NightLighting | null;
  readonly guideway: Guideway | null;
  readonly freightRailway: FreightRailway | null;
  readonly constructionDistrict: ConstructionDistrict | null;
  readonly snowfall: Snowfall | null;
  readonly weather: NatureWeather | null;
  private readonly hemi: THREE.HemisphereLight;
  private readonly clearTint = new THREE.Color('#ffffff');
  private readonly rainTint = new THREE.Color('#b9c3ce');
  readonly santaSleigh: SantaSleigh | null;
  readonly cropDuster: CropDuster | null;
  readonly passengerFlypast: PassengerFlypast | null;
  private readonly sun: THREE.DirectionalLight;
  private readonly terrainTile = 24;
  private readonly skyStyle: SkyPreset;
  private readonly scenicHigh: boolean;
  private readonly farmDecor: THREE.Group | null;
  private readonly fog: THREE.Fog;
  private readonly rainFogColor = new THREE.Color('#bacbd7');

  constructor(
    readonly preset: WorldPreset,
    scene: THREE.Scene,
    dynamicShadows = preset.alpineScenery === true,
    highRenderer?: THREE.WebGLRenderer,
  ) {
    this.road = new RoadGenerator(preset.road.curve);

    this.scenicHigh = !!highRenderer && !!preset.alpineScenery;
    const farmHigh = !!highRenderer && preset.id === 'farm';
    this.skyStyle = farmHigh ? { ...preset.sky, top:'#3199e6', horizon:'#bde4f5', fogColor:'#c8e3d9', fogNear:125, fogFar:260,
      sunColor:'#fff0ce', sunIntensity:2.15, hemiSky:'#deefff', hemiGround:'#8ea34d', hemiIntensity:1.25 } : this.scenicHigh ? {
      ...preset.sky,
      top: '#268ee5', horizon: '#acd9f5', fogColor: '#9dc9ed', fogNear: 170, fogFar: 430,
      sunColor: '#fff3da', sunIntensity: 2.15, hemiSky: '#d6ecff', hemiGround: '#68844a', hemiIntensity: 1.20,
      hills: { ...preset.sky.hills, colors: ['#567699', '#6d859f', '#496987', '#8293a6'], height: [35, 61], width: [26, 45] },
    } : preset.sky;
    const sky = this.skyStyle;
    this.fog = new THREE.Fog(sky.fogColor, sky.fogNear, sky.fogFar);
    scene.fog = this.fog;
    scene.background = new THREE.Color(sky.horizon);

    this.hemi = new THREE.HemisphereLight(sky.hemiSky, sky.hemiGround, sky.hemiIntensity);
    this.sun = new THREE.DirectionalLight(sky.sunColor, sky.sunIntensity);
    this.sun.position.set(-40, 80, 30);
    if (dynamicShadows) {
      this.sun.castShadow = true;
      this.sun.shadow.mapSize.set(1024, 1024);
      const camera = this.sun.shadow.camera;
      camera.left = -48;
      camera.right = 48;
      camera.top = 48;
      camera.bottom = -48;
      camera.near = 1;
      camera.far = 180;
      camera.updateProjectionMatrix();
      this.sun.shadow.bias = -0.00015;
      this.sun.shadow.normalBias = 0.035;
      this.sun.shadow.radius = 2;
    }
    this.group.add(this.hemi, this.sun, this.sun.target);

    this.sky = createSkyDome(sky, this.scenicHigh || farmHigh);
    this.hills = preset.id === 'construction' ? constructionHorizon() : farmHigh ? farmHills() : createHills(sky.hills, !!highRenderer);
    if(preset.id==='construction')this.hills.scale.setScalar(CONSTRUCTION_VIEW.horizonScale);
    this.farmDecor = preset.id === 'farm' ? farmSkyDecor(farmHigh) : null;
    if (this.farmDecor) this.group.add(this.farmDecor);
    this.skyline = preset.sky.skyline ? createSkyline(preset.sky.skyline, preset.sky.night?.windowColors) : null;
    if (this.skyline) this.group.add(this.skyline);
    this.terrainTexture = createTerrainTexture(farmHigh ? { ...preset.terrain, base:'#8caf43', speckles:['#83a341','#a6bd55','#71983c'], patches:['#a9be55','#7b9f43','#9eb94e'] } : this.scenicHigh ? { ...preset.terrain, base: '#79a84a', speckles: ['#5b9039', '#a6c85c', '#497f35'], patches: ['#b2ce70', '#568b40', '#90b552'] } : preset.terrain);
    const size = CONFIG.world.terrainSize;
    this.terrainTexture.repeat.set(size / this.terrainTile, size / this.terrainTile);
    this.terrain = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshLambertMaterial({ map: this.terrainTexture }),
    );
    this.terrain.rotation.x = -Math.PI / 2;
    this.terrain.receiveShadow = preset.alpineScenery === true;
    this.group.add(this.sky, this.hills, this.terrain);

    const farmBands = farmHigh ? preset.terrain.bands?.flatMap(b => Array.from({length:Math.ceil((b.to-b.from)/3.5)},(_,i)=>({...b,from:b.from+i*3.5,to:Math.min(b.to,b.from+(i+1)*3.5),color:(b.color==='#b58c5c'||b.color==='#a47a56') ? ['#b8a25c','#c4b270'][i%2] : ['#a3b64b','#bac459','#c6bc57'][i%3]}))) : preset.terrain.bands;
    this.chunks = new ChunkManager(this.road, farmHigh ? {...preset.road,asphalt:'#a97249',asphaltSpeckle:'#c18c5e',shoulder:'#c5a76b'} : preset.road, farmBands, !!highRenderer && !!preset.alpineScenery, preset.id === 'construction' ? districtCrossingHalfWidth : undefined, preset.id === 'construction' ? CONSTRUCTION_VIEW.chunksAhead : undefined);
    if (preset.alpineScenery) this.chunks.group.traverse(object => {
      if (object instanceof THREE.Mesh) object.receiveShadow = true;
    });
    this.alpine = preset.alpineScenery ? new AlpineScenery(this.road, this.chunks, this.scenicHigh) : null;
    if (this.alpine) {
      this.group.add(this.alpine.group);
      if (highRenderer) this.alpine.enableReflections(highRenderer, this.sky, this.hills);
    }
    const props = this.scenicHigh ? { ...preset.props, perChunk: [24, 30] as [number, number],
      items: preset.props.items.map(item => item.kind === 'flowers' ? { ...item, weight: 7, maxPerChunk: 5 } : item) } : preset.props;
    this.props = new ObjectSpawner(this.road, props, this.chunks.poolSize, preset.sky.night,
      this.alpine ? alpinePropClear : undefined, this.alpine ? alpineGroundHeight : undefined, !!highRenderer, farmHigh, preset.freightRailway?.offset,
      preset.id === 'construction' ? districtReserved : undefined,
      preset.id === 'construction' ? districtShoulderSide : undefined);
    applyGroundCutouts(this.terrain.material as THREE.MeshLambertMaterial, this.props.groundCutouts, this.props.groundCutoutRotations);
    this.chunks.onChunkAssigned((slot, index) => this.props.populate(slot, index));
    this.nightLighting = preset.sky.night ? new NightLighting(this.road, preset.props, preset.sky.night, this.chunks.poolSize) : null;
    if (this.nightLighting) {
      const night = this.nightLighting;
      this.chunks.onChunkAssigned((slot, index) => night.assign(slot, index));
      this.group.add(night.group);
    }
    this.guideway = preset.guideway ? new Guideway(this.road, preset.guideway, this.chunks.poolSize) : null;
    if (this.guideway) {
      const guideway = this.guideway;
      this.chunks.onChunkAssigned((slot, index) => guideway.assign(slot, index));
      this.group.add(guideway.group);
    }
    this.freightRailway = preset.freightRailway ? new FreightRailway(this.road, preset.freightRailway, this.chunks.poolSize) : null;
    if (this.freightRailway) {
      const railway = this.freightRailway;
      this.chunks.onChunkAssigned((slot, index) => railway.assign(slot, index));
      this.group.add(railway.group);
    }
    this.constructionDistrict = preset.id === 'construction' ? new ConstructionDistrict(this.road, this.chunks.poolSize) : null;
    if (this.constructionDistrict) {
      const district = this.constructionDistrict;
      this.chunks.onChunkAssigned((slot, index) => district.assign(slot, index));
      this.group.add(district.group);
    }
    this.chunks.reset(0);
    this.snowfall = preset.snowfall ? new Snowfall(preset.snowfall.count, preset.snowfall.speed) : null;
    if (this.snowfall) this.group.add(this.snowfall.points);
    this.weather = preset.weather ? new NatureWeather(preset.weather) : null;
    if (this.weather) this.group.add(this.weather.group);
    this.santaSleigh = preset.santaSleigh ? new SantaSleigh(this.road, preset.santaSleigh) : null;
    if (this.santaSleigh) this.group.add(this.santaSleigh.group);
    this.cropDuster = preset.cropDuster ? new CropDuster(this.road, preset.cropDuster) : null;
    if (this.cropDuster) this.group.add(this.cropDuster.group);
    this.passengerFlypast = preset.passengerFlypast ? new PassengerFlypast(this.road, preset.passengerFlypast) : null;
    if (this.passengerFlypast) this.group.add(this.passengerFlypast.group);
    this.group.add(this.chunks.group, this.props.group);
    scene.add(this.group);
  }

  /** Keep the endless world centred around the vehicle and animate props. */
  update(progress: number, focus: THREE.Vector3, timeSec: number, dt = 0, weatherActive = false, busD = 0): void {
    this.chunks.update(progress);
    this.props.animate(timeSec, dt, this.alpine ? { s: progress, d: busD } : undefined);
    this.alpine?.update(focus, timeSec);
    this.guideway?.update(dt, progress);
    this.freightRailway?.update(dt, progress);
    this.snowfall?.update(dt, focus);
    if (this.weather) {
      const { rain } = this.weather.update(dt, focus, Math.atan(this.road.slope(progress)), weatherActive);
      this.chunks.updateWetness(rain, dt);
      this.alpine?.setRain(rain);
      this.sun.intensity = this.skyStyle.sunIntensity * (1 - 0.42 * rain);
      this.hemi.intensity = this.skyStyle.hemiIntensity * (1 - 0.12 * rain);
      (this.sky.material as THREE.MeshBasicMaterial).color.copy(this.clearTint).lerp(this.rainTint, rain * 0.65);
      if (this.scenicHigh) {
        this.fog.near = THREE.MathUtils.lerp(this.skyStyle.fogNear, 85, rain);
        this.fog.far = THREE.MathUtils.lerp(this.skyStyle.fogFar, 270, rain);
        this.fog.color.set(this.skyStyle.fogColor).lerp(this.rainFogColor, rain);
      }
    }
    this.santaSleigh?.update(dt, progress);
    this.cropDuster?.update(dt, progress);
    this.passengerFlypast?.update(dt, progress);
    this.nightLighting?.update(progress, focus);

    // Terrain follows the vehicle while its texture stays fixed in world space.
    this.terrain.position.set(focus.x, 0, focus.z);
    this.terrainTexture.offset.set(focus.x / this.terrainTile, -focus.z / this.terrainTile);

    this.sky.position.set(focus.x, 0, focus.z);
    this.hills.position.set(focus.x, 0, focus.z);
    this.farmDecor?.position.set(focus.x,0,focus.z);
    this.skyline?.position.set(focus.x, 0, focus.z);
    if (this.alpine) {
      // Follow the visible road rather than spending shadow resolution behind the bus.
      this.sun.target.position.set(focus.x, 0, focus.z - 21);
      this.sun.position.set(focus.x - 42, 68, focus.z + 7);
    } else {
      this.sun.position.set(focus.x - 40, 80, focus.z + 30);
      this.sun.target.position.set(focus.x, 0, focus.z);
    }
  }
}

function createSkyDome(sky: SkyPreset, detailed = false): THREE.Mesh {
  const radius = CONFIG.camera.far * 0.9;
  const geometry = new THREE.SphereGeometry(radius, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  const top = new THREE.Color(sky.top);
  const horizon = new THREE.Color(sky.horizon);
  const pos = geometry.getAttribute('position');
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const t = Math.pow(Math.max(0, pos.getY(i) / radius), detailed ? 0.30 : 0.6);
    c.copy(horizon).lerp(top, t);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * Distant tower silhouettes in hazy colours (no fog, like the hills). Leaves a gap straight
 * ahead and behind, where the road runs, so no tower stands on the road.
 */
function createSkyline(skyline: SkylinePreset, windowColors?: string[]): THREE.Group {
  const rng = createRng(17);
  const parts: Parameters<typeof buildColoredGeometry>[0] = [];
  const windows: Parameters<typeof buildColoredGeometry>[0] = [];
  const radius = CONFIG.camera.far * 0.64;
  for (let i = 0; i < skyline.count; i++) {
    const angle = (i / skyline.count) * Math.PI * 2 + rng() * 0.05;
    // Angle 0 / π = along X; the road runs along Z, i.e. at ±π/2.
    const fromRoad = Math.abs(Math.abs(Math.sin(angle)) - 1);
    if (fromRoad < 0.12) continue;
    // The road heads along -Z, so its right-hand side is +X.
    const x0 = Math.cos(angle);
    if ((skyline.side === 'right' && x0 < 0) || (skyline.side === 'left' && x0 > 0)) continue;
    const r = radius + rng() * 18;
    const h = skyline.height[0] + rng() * (skyline.height[1] - skyline.height[0]);
    const w = skyline.width[0] + rng() * (skyline.width[1] - skyline.width[0]);
    const color = skyline.colors[i % skyline.colors.length];
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    parts.push({ geometry: rbox(w, h, w * 0.8, 0.6), color, position: [x, h / 2 - 1, z], rotation: [0, -angle, 0] });
    if (windowColors) for (let row = 0; row < Math.floor(h / 4); row++) for (let col = 0; col < 3; col++) {
      if ((i + row * 3 + col) % 4 === 0) continue;
      for (let face = 0; face < 4; face++) {
        const theta = -angle + face * Math.PI / 2;
        const lateral = (col - 1) * w * 0.24;
        const depth = face % 2 ? w / 2 + 0.03 : w * 0.4 + 0.03;
        windows.push({ geometry: box(w * 0.12, 0.7, 0.06), color: windowColors[(i + col + row) % windowColors.length],
          position: [x + Math.cos(theta) * lateral + Math.sin(theta) * depth, 2 + row * 4,
            z - Math.sin(theta) * lateral + Math.cos(theta) * depth], rotation: [0, theta, 0] });
      }
    }
    if (rng() < 0.35) {
      parts.push({ geometry: box(w * 0.5, 3, w * 0.4), color, position: [x, h + 0.5, z], rotation: [0, -angle, 0] });
    }
  }
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, fog: false });
  const mesh = new THREE.Mesh(buildColoredGeometry(parts), material);
  mesh.frustumCulled = false;
  const group = new THREE.Group();
  group.add(mesh);
  if (windows.length) group.add(new THREE.Mesh(buildColoredGeometry(windows), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })));
  return group;
}

/** A ring of hills or mountains on the horizon; follows the vehicle so it never gets closer. */
function createHills(hills: HillsPreset, detailed = false): THREE.Mesh {
  const rng = createRng(42);
  const parts: Parameters<typeof buildColoredGeometry>[0] = [];
  const radius = CONFIG.camera.far * 0.75;
  const count = hills.alpineRelief ? 25 : 46;
  if (hills.snowCap || detailed || hills.alpineRelief) {
    const mesh = new THREE.Mesh(createMountainRange(hills, radius, count, detailed),
      new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, fog: hills.alpineRelief === true }));
    mesh.frustumCulled = false;
    return mesh;
  }
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + rng() * 0.08;
    const r = radius + rng() * 12;
    const h = hills.height[0] + rng() * (hills.height[1] - hills.height[0]);
    const w = hills.width[0] + rng() * (hills.width[1] - hills.width[0]);
    const yaw = rng() * Math.PI;
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    parts.push({
      geometry: cone(w, h, 7),
      color: hills.colors[i % hills.colors.length],
      position: [x, h / 2 - 1, z],
      rotation: [0, yaw, 0],
    });

  }
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, fog: false });
  const mesh = new THREE.Mesh(buildColoredGeometry(parts), material);
  mesh.frustumCulled = false;
  return mesh;
}

function createTerrainTexture(terrain: TerrainPreset): THREE.Texture {
  const S = 256;
  const { canvas, ctx } = makeCanvas(S, S);
  const rng = createRng(7);
  ctx.fillStyle = terrain.base;
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 18; i++) {
    ctx.fillStyle = terrain.patches[i % terrain.patches.length];
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    const x = rng() * S;
    const y = rng() * S;
    const r = 10 + rng() * 30;
    // Draw wrapped copies so the texture tiles seamlessly.
    for (const [dx, dy] of [
      [0, 0],
      [S, 0],
      [-S, 0],
      [0, S],
      [0, -S],
    ]) {
      ctx.moveTo(x + dx + r, y + dy);
      ctx.ellipse(x + dx, y + dy, r, r * 0.7, rng() * Math.PI, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 2200; i++) {
    ctx.fillStyle = terrain.speckles[i % terrain.speckles.length];
    ctx.fillRect(rng() * S, rng() * S, 2, 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
