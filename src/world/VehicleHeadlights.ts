import * as THREE from 'three';
import type { TrafficKind } from './presets/types';

type Layout = [x: number, y: number, z: number, radius: number];
const LAYOUTS: Partial<Record<TrafficKind, Layout>> = {
  car: [0.6, 0.78, -2.04, 0.13],
  pickup: [0.66, 0.98, -2.54, 0.13],
  van: [0.7, 0.95, -2.45, 0.13],
  cityBus: [0.85, 0.9, -5.04, 0.14],
  police: [0.68, 1.08, -2.45, 0.12],
  sportsCar: [0.55, 0.68, -2.34, 0.13],
};

const lens = new THREE.CircleGeometry(1, 12).rotateY(Math.PI);
const lensMaterial = new THREE.MeshBasicMaterial({ color: '#fff2cf', toneMapped: false });
let haloMaterial: THREE.SpriteMaterial | undefined;
let roadMaterial: THREE.MeshBasicMaterial | undefined;
const roadGeometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

function softTexture(): THREE.DataTexture {
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const r = Math.hypot((x + 0.5) / size * 2 - 1, (y + 0.5) / size * 2 - 1);
    const i = (y * size + x) * 4;
    data[i] = data[i+1] = data[i+2] = 255;
    data[i+3] = Math.round(255 * Math.pow(Math.max(0, 1 - r), 2.1));
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** Fixed, low-intensity lens glow and one feathered ground patch per vehicle. */
export class VehicleHeadlights {
  readonly group = new THREE.Group();
  private readonly lenses: THREE.Mesh[] = [];
  private readonly halos: THREE.Sprite[] = [];
  private readonly patch: THREE.Mesh;
  constructor() {
    const texture = softTexture();
    haloMaterial ??= new THREE.SpriteMaterial({ map: texture, color: '#ffe5b0', opacity: 0.30,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    roadMaterial ??= new THREE.MeshBasicMaterial({ map: haloMaterial.map, color: '#ffe7b6', transparent: true,
      opacity: 0.15, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true,
      polygonOffsetFactor: -3, polygonOffsetUnits: -3, toneMapped: false });
    if (haloMaterial.map !== texture) texture.dispose();
    for (let i = 0; i < 2; i++) {
      const lamp = new THREE.Mesh(lens, lensMaterial);
      const halo = new THREE.Sprite(haloMaterial);
      this.lenses.push(lamp);
      this.halos.push(halo);
      this.group.add(lamp, halo);
    }
    this.patch = new THREE.Mesh(roadGeometry, roadMaterial);
    this.group.add(this.patch);
    this.group.name = 'soft-headlights';
    this.configure('bus');
  }
  configure(kind: TrafficKind | 'bus', halfLength = 2.5, halfWidth = 1): void {
    const [x, y, z, r] = kind === 'bus' ? [0.8, 1.16, -4.25, 0.15]
      : LAYOUTS[kind] ?? [halfWidth * 0.65, 0.85, -halfLength - 0.02, 0.13];
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      this.lenses[i].position.set(side * x, y, z);
      this.lenses[i].scale.setScalar(r);
      this.halos[i].position.set(side * x, y, z - 0.04);
      this.halos[i].scale.setScalar(r * 5.1);
    }
    const length = kind === 'bus' ? 20 : 13;
    this.patch.position.set(0, 0.09, z - length * 0.43);
    this.patch.scale.set(kind === 'bus' ? 6.3 : 4.7, 1, length);
  }
}
