import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { PartAnim, PartModel, PropModel } from '../world/props';
import type { PropKind, TrafficKind, WorldPreset } from '../world/presets/types';
import { catalog, loadCatalog } from './scultaCatalog';

interface PackedGeometry {
  scale: number;
  p: string;
  n: string;
  c: string;
  i: string;
  palette: string[];
}
interface PackedPart { pivot: [number, number, number]; anim: PartAnim; unlit?: boolean }
export interface PackedAsset { groups: Record<string, PackedGeometry>; parts: Record<string, PackedPart>; meta?: Omit<PropModel, "body" | "parts"> }
export type AssetCatalog = Record<string, PackedAsset>;

const PAINT = '#f020ab';
const RED = '#fa0001';
const BLUE = '#0100fa';

type Palette = Record<string, string>;

function bytes(encoded: string): Uint8Array {
  return Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
}

/** Compact offline mesh, decoded once per model/variant during world construction.
 * No Sculta, GLTF loader, filesystem, WASM, network or frame-time allocation.
 * Always return owned geometry: the existing world pools may dispose it.
 */
function unpack(data: PackedGeometry, palette: Palette = {}): THREE.BufferGeometry {
  const pos = bytes(data.p);
  const pv = new DataView(pos.buffer);
  const normal = bytes(data.n);
  const colors = bytes(data.c);
  const index = bytes(data.i);
  const iv = new DataView(index.buffer);
  const positions = new Float32Array(pos.length / 2);
  const normals = new Float32Array(normal.length);
  const vertexColors = new Float32Array(colors.length * 3);
  const indices = new Uint16Array(index.length / 2);
  const swatches = data.palette.map(c => new THREE.Color(palette[c] ?? c));
  for (let i = 0; i < positions.length; i++) positions[i] = pv.getInt16(i * 2, true) * data.scale;
  for (let i = 0; i < normals.length; i++) normals[i] = (normal[i] > 127 ? normal[i] - 256 : normal[i]) / 127;
  for (let i = 0; i < colors.length; i++) {
    const c = swatches[colors[i]];
    vertexColors.set([c.r, c.g, c.b], i * 3);
  }
  for (let i = 0; i < indices.length; i++) indices[i] = iv.getUint16(i * 2, true);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(vertexColors, 3));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}
function joined(asset: PackedAsset, palette: Palette): THREE.BufferGeometry {
  const geometries = Object.entries(asset.groups).map(([name, data]) => {
    const g = unpack(data, palette);
    const part = asset.parts[name];
    if (part) g.translate(...part.pivot);
    return g;
  });
  if (geometries.length === 1) return geometries[0];
  const result = mergeGeometries(geometries, false);
  geometries.forEach(g => g.dispose());
  if (!result) throw new Error('Invalid baked Sculta mesh groups');
  return result;
}

let active = false;
/** Legacy is retained for an exact visual A/B and as the fail-safe if a chunk cannot load. */
export function scultaEnabled(): boolean { return active; }
export async function prepareScultaAssets(keys: readonly string[]): Promise<boolean> {
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('assets') === 'legacy') { active = false; return false; }
  try { await loadCatalog(keys); active = true; return true; }
  catch (error) { active = false; console.warn('Leo Racer: baked assets unavailable; using original models', error); return false; }
}
export function prepareScultaWorld(preset: WorldPreset): Promise<boolean> {
  const keys: string[] = [
    ...preset.traffic.vehicles,
    ...preset.props.items.map(p => p.kind),
  ];
  if (preset.props.shoulderCones > 0) keys.push(preset.props.shoulderProp ?? 'cone');
  if (preset.traffic.bcPolice) keys.push('bcPolice');
  if (keys.includes('parkedCar')) keys.push('car');
  if (keys.includes('wildlifeBridge')) keys.push('elk');
  if (keys.includes('snowman')) keys.push('snowmanBase','snowmanTorso','snowmanHead');
  if (preset.freightRailway) keys.push('locomotive','driverWheel','tender','oreWagon','caboose');
  if (preset.guideway) keys.push('skyTrain');
  if (preset.cropDuster) keys.push('biplane','propeller');
  return prepareScultaAssets(keys);
}
const CAR = ['#e8453c', '#3d7be0', '#f2c230', '#46b05a', '#f2f2f2', '#9b59d0', '#ff8a3d'];
const PAINTS: Partial<Record<TrafficKind, string[]>> = {
  car: CAR,
  pickup: ['#3d7be0', '#e8453c', '#6b6f75'],
  skiPickup: ['#318caa', '#c65a53'],
  van: ['#2fb5a8', '#f2f2f2', '#f2c230'],
  alpineSuv: ['#a64637', '#286b83', '#e4e2d8', '#48684e'],
  canoeVan: ['#469d9b', '#d4d5c4'],
  sportsCar: ['#e8302a', '#f2f2f2', '#ffc21a'],
};
// Baseline measured from DEV 0782f25; keep actual collision boxes, including
// the asymmetric plow blade and rear mixer chute. The old headlights stay aligned.
const TRAFFIC_BOUNDS: Record<TrafficKind, [number[], number[]]> = {
  car: [[-1.0399999618530273, 0, -2.0999999046325684], [1.0399999618530273, 1.6200000047683716, 2.0999999046325684]],
  pickup: [[-1.1200000047683716, 0, -2.5999999046325684], [1.1200000047683716, 2, 2.5999999046325684]],
  skiPickup: [[-1.1200000047683716, 0, -2.5999999046325684], [1.1200000047683716, 2.3455302715301514, 2.5999999046325684]],
  snowplow: [[-1.4586684703826904, 0, -3.382641315460205], [1.4586684703826904, 2.190000057220459, 2.5999999046325684]],
  van: [[-1.149999976158142, 0, -2.5], [1.149999976158142, 2.3499999046325684, 2.5]],
  dumpTruck: [[-1.475000023841858, 0, -2.740000009536743], [1.475000023841858, 2.924999952316284, 2.6449999809265137]],
  mixer: [[-1.4600000381469727, 0, -3.119999885559082], [1.4600000381469727, 3.894815683364868, 3.748379707336426]],
  tractor: [[-1.2799999713897705, 0, -1.8350000381469727], [1.2799999713897705, 2.890000104904175, 1.850000023841858]],
  cityBus: [[-1.3899999856948853, 0, -5.099999904632568], [1.3899999856948853, 4.437177658081055, 5.1298747062683105]],
  camper: [[-1.149999976158142, 0, -2.5], [1.149999976158142, 2.7899999618530273, 2.5]],
  alpineSuv: [[-1.1200000047683716, 0, -2.490000009536743], [1.1200000047683716, 2.1549999713897705, 2.4100000858306885]],
  canoeVan: [[-1.149999976158142, 0, -2.5], [1.149999976158142, 2.9600000381469727, 2.5]],
  parkShuttle: [[-1.149999976158142, 0, -2.5], [1.149999976158142, 2.3499999046325684, 2.5]],
  sportsCar: [[-1.1200000047683716, 0, -2.3531723022460938], [1.1200000047683716, 1.3700000047683716, 2.359999895095825]],
  police: [[-1.1299999952316284, 0, -2.559999942779541], [1.1299999952316284, 2.4100000858306885, 2.5]],
};

function fitBox(g: THREE.BufferGeometry, [min, max]: [number[],number[]]): THREE.BufferGeometry {
  g.computeBoundingBox();
  const b = g.boundingBox!;
  const scale = new THREE.Vector3(
    (max[0] - min[0]) / (b.max.x - b.min.x),
    (max[1] - min[1]) / (b.max.y - b.min.y),
    (max[2] - min[2]) / (b.max.z - b.min.z),
  );
  const translation = new THREE.Vector3(...min).sub(b.min.clone().multiply(scale));
  g.scale(scale.x, scale.y, scale.z);
  g.translate(translation.x, translation.y, translation.z);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

export function buildScultaTraffic(kinds: readonly TrafficKind[], bcPolice = false): Map<TrafficKind, THREE.BufferGeometry[]> {
  const result = new Map<TrafficKind, THREE.BufferGeometry[]>();
  for (const kind of new Set(kinds)) {
    const asset = catalog[kind === 'police' && bcPolice ? 'bcPolice' : kind];
    const palettes: Palette[] = kind === 'police'
      ? [{ [RED]: '#ff3838', [BLUE]: '#243a61' }, { [RED]: '#582c35', [BLUE]: '#398cff' }]
      : (PAINTS[kind] ?? ['#f7f3e9']).map(color => ({ [PAINT]: color }));
    result.set(kind, palettes.map(p => fitBox(joined(asset, p), TRAFFIC_BOUNDS[kind])));
  }
  return result;
}

/** Mixer body and drum share the exact full-vehicle fit. The drum rotates in
 * author space before that affine fit; a non-uniform fit cannot skew its axle
 * or make the shell wobble. The joined static variant remains available for
 * collision bounds, previews and any non-animated consumer. */
export interface ScultaMixerModel {
  body: THREE.BufferGeometry;
  drum: THREE.BufferGeometry;
  drumBase: THREE.Matrix4;
  axis: THREE.Vector3;
  speed: number;
}
export function buildScultaMixer(): ScultaMixerModel | undefined {
  const asset = catalog.mixer;
  const part = asset?.parts.drum;
  if (!part || part.anim.type !== 'axialSpin') return undefined;
  const body = unpack(asset.groups.body);
  const drum = unpack(asset.groups.drum);
  const pivot = new THREE.Vector3(...part.pivot);
  const bounds = body.boundingBox!.clone().union(drum.boundingBox!.clone().translate(pivot));
  const [min, max] = TRAFFIC_BOUNDS.mixer;
  const scale = new THREE.Vector3(...max).sub(new THREE.Vector3(...min)).divide(bounds.getSize(new THREE.Vector3()));
  const translation = new THREE.Vector3(...min).sub(bounds.min.clone().multiply(scale));
  body.scale(scale.x, scale.y, scale.z).translate(translation.x, translation.y, translation.z);
  body.computeBoundingBox(); body.computeBoundingSphere();
  const drumBase = new THREE.Matrix4().makeScale(scale.x, scale.y, scale.z)
    .setPosition(pivot.multiply(scale).add(translation));
  return { body, drum, drumBase, axis: new THREE.Vector3(...part.anim.axis).normalize(), speed: part.anim.speed };
}

const PROP_BOUNDS: Partial<Record<PropKind, [number[], number[]]>> = {
  concreteBlock: [[-1, -0.02846834436058998, -0.4514571726322174], [1.2790396213531494, 0.8500000238418579, 1.8279235363006592]],
  pipes: [[-1.600000023841858, 1.7881393032936899e-09, -1.6100000143051147], [1.600000023841858, 2.430000066757202, 1.6100000143051147]],
  gravel: [[-2.429999828338623, -0.7299999594688416, -2.1599998474121094], [2.8299999237060547, 1.4299999475479126, 2.1599998474121094]],
  rock: [[-1.2999999523162842, -0.30000001192092896, -1], [1.5, 1.1399999856948853, 1.0049999952316284]],
  bush: [[-1.149999976158142, -0.2500000298023224, -0.8500000238418579], [1.3000000715255737, 1.4500000476837158, 0.8500000238418579]],
  flowers: [[-0.9750000238418579, -0.05999999865889549, -0.824999988079071], [0.9750000238418579, 0.6382792592048645, 0.824999988079071]],
  log: [[-1.5299999713897705, 5.960464122267695e-09, -0.3499999940395355], [1.5299999713897705, 1.0199999809265137, 0.3499999940395355]],
  hayBale: [[-0.6299999952316284, -0.019999992102384567, -0.8199999928474426], [0.6299999952316284, 1.6200000047683716, 0.8199999928474426]],
  silo: [[-1.649999976158142, 0, -1.684999942779541], [1.649999976158142, 10.850000381469727, 1.649999976158142]],
  roadPumpkin: [[-0.6200000047683716, 0.012399996630847454, -0.6200000047683716], [0.6200000047683716, 1.1018900871276855, 0.6200000047683716]],
  pumpkinPile: [[-1.600000023841858, 0.027999987825751305, -1.25], [1.5499999523162842, 1.44179368019104, 0.8500000238418579]],
  leafPile: [[-1.5132579803466797, -0.10499999672174454, -1.024621844291687], [1.2570940256118774, 0.4650000035762787, 1.0579344034194946]],
  fence: [[-1.9500000476837158, -0.004999976139515638, -0.07778174430131912], [1.9500000476837158, 1.190000057220459, 0.08999999612569809]],
  house: [[-2.9000000953674316, -2.3841858265427618e-08, -3], [2.9000000953674316, 5.400000095367432, 2.9000000953674316]],
  snowbank: [[-1.600000023841858, -0.3100000023841858, -0.8799999952316284], [2.200000047683716, 0.8100000023841858, 0.8799999952316284]],
  snowFort: [[-2.0999999046325684, -2.9802322831784522e-09, -0.3499999940395355], [2.0999999046325684, 1.5199999809265137, 1.899999976158142]],
  snowPine: [[-1.7000000476837158, -2.3841858265427618e-08, -1.7000000476837158], [1.7000000476837158, 6.079999923706055, 1.7000000476837158]],
  autumnTree: [[-2.549999952316284, 2.3841858265427618e-08, -1.899999976158142], [2.3499999046325684, 6.884999752044678, 1.899999976158142]],
  scarecrow: [[-1.2404608726501465, 2.3841858265427618e-08, -0.550000011920929], [1.2404608726501465, 3.4200000762939453, 0.550000011920929]],
  viewpoint: [[-0.8999999761581421, 2.3841858265427618e-08, -0.0989999994635582], [0.8999999761581421, 2.0999999046325684, 0.07000000029802322]],
};
const PROP_ALIASES: Partial<Record<PropKind, string>> = { parkedCar: 'car' };
/** Special traffic factories own and animate these meshes using their existing pivots. */
export function scultaMesh(key: string, palette: Palette = {}): THREE.BufferGeometry | undefined {
  return scultaEnabled() && catalog[key] ? joined(catalog[key], palette) : undefined;
}
export function scultaSnowmanFragments(): THREE.BufferGeometry[] | undefined {
  if (!scultaEnabled() || !catalog.snowmanBase) return undefined;
  return ['snowmanBase', 'snowmanTorso', 'snowmanHead'].map(key => joined(catalog[key], {}));
}
function snowmanBody(): THREE.BufferGeometry | undefined {
  const fragments = scultaSnowmanFragments();
  if (!fragments) return undefined;
  fragments.forEach((g,i) => g.translate(0, [0.65, 1.65, 2.42][i], 0));
  const full = mergeGeometries(fragments, false)!;
  fragments.forEach(g => g.dispose());
  full.computeBoundingBox();full.computeBoundingSphere();
  return full;
}
/** Keep the existing bridge's clearance, footprint and crossing route, replacing only its elk. */
export function scultaBridgeElk(legacy: PropModel): PropModel {
  const elk = buildScultaProp('elk');
  if (!elk) return legacy;
  const head = elk.parts!.find(part => part.anim.type === 'swing')!;
  head.geometry.translate(...head.pivot);
  const body = mergeGeometries([elk.body, head.geometry], false)!;
  elk.body.dispose();head.geometry.dispose();
  const pivot: [number,number,number] = [-8,8.5,0];
  const parts: PartModel[] = [{ geometry: body,pivot,anim:{type:'crossing',span:16,period:36} }];
  for (const leg of elk.parts!) if (leg.anim.type === 'wildlifeStride') {
    parts.push({geometry:leg.geometry,pivot,anim:{type:'crossing',span:16,period:36,legPivot:leg.pivot,stridePhase:leg.anim.phase}});
  }
  legacy.parts?.forEach(part => part.geometry.dispose());
  return {...legacy,parts};
}
export function buildScultaProp(kind: PropKind): PropModel | undefined {
  if (kind === 'snowman') {
    const body = snowmanBody();
    return body ? {body} : undefined;
  }
  const key = PROP_ALIASES[kind] ?? kind;
  const asset = catalog[key];
  if (!asset) return undefined;
  const palette = { [PAINT]: kind === 'parkedCar' ? '#ffffff' : '#eea83d' };
  const body = unpack(asset.groups.body, palette);
  const bounds = PROP_BOUNDS[kind];
  if (bounds) fitBox(body, bounds);
  if (kind === 'parkedCar' || kind === 'tractor') fitBox(body, TRAFFIC_BOUNDS[kind === 'parkedCar' ? 'car' : 'tractor']);
  const parts = Object.entries(asset.parts).map(([name, part]) => ({
    geometry: unpack(asset.groups[name], palette),
    pivot: part.pivot,
    anim: part.anim,
    unlit: part.unlit ?? (part.anim.type === 'cycle' || part.anim.type === 'blink'),
  }));
  return {
    body,
    ...asset.meta,
    ...(parts.length ? { parts } : {}),
    ...(kind === 'parkedCar' ? { tints: CAR } : {}),
  };
}
