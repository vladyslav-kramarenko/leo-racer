import * as THREE from 'three';
import { CONFIG } from '../game/config';
import { box, buildColoredGeometry, cyl, ico, type ColoredPart } from './geometry';
import type { RoadGenerator } from './RoadGenerator';

const gold = '#ffb41c', teal = '#178985', coral = '#ee6241', steel = '#465668';
const ivory = '#fff3d7', glass = '#5296b1', slab = '#c2c9c7';
const finish = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });

/** All fixed details on a parcel are baked together. */
class Kit {
  parts: ColoredPart[] = [];
  block(c: string, x: number, y: number, z: number, w: number, h: number, d: number, roll = 0) {
    this.parts.push({ geometry: box(w,h,d), position: [x,y,z], color: c, rotation: [0,0,roll] });
  }
  tree(x: number, z: number, height: number) {
    this.block('#805437', x, height * 0.27, z, 0.42, height * 0.54, 0.42);
    this.parts.push({ geometry: ico(height * 0.34, 1), color: height > 5 ? '#368469' : '#84b746',
      position: [x, height * 0.69, z], scale: [0.84, 1.05, 0.84] });
    this.parts.push({ geometry: ico(height * 0.21), color: '#5eaa66',
      position: [x + height * 0.12, height * 0.89, z - height * 0.09] });
    this.parts.push({ geometry: cyl(1.4, 1.4, 0.05), color: '#689452', position: [x, 0.04, z] });
  }
  yard(x: number, z: number, w: number, d: number, color = '#bfac8b') {
    this.block(color, x, 0.075, z, w, 0.13, d);
  }
  building(x: number, z: number, floors: number, paint: string, open = false) {
    const roadSide = -Math.sign(x);
    this.yard(x, z, 15, 15, open ? '#bba180' : '#bfc0b3');
    this.block('#819080', x, 0.16, z, 13, 0.30, 11);
    if (!open) {
      // A short entrance walk into the parcel, separated from the road shoulder.
      const inner = Math.abs(x) - 7.5;
      if (inner > 10.5) this.yard(roadSide * -(inner + 10.5) / 2, z, inner - 10.5, 2.6, '#e5e0d0');
    }
    for (let i = 0; i < floors; i++) {
      const y = i * 3.4;
      this.block(open ? slab : ivory, x, y + 3.4, z, 12.2, 0.34, 10.2);
      if (open) {
        for (const side of [-1, 1]) for (const column of [-5, 0, 5])
          this.block(slab, x + column, y + 1.7, z + side * 4.4, 0.7, 3.4, 0.7);
        // Side facing the bus has a recognisable temporary railing.
        for (const rail of [0.55, 1.05]) this.block(gold, x + roadSide * 5.9, y + rail, z, 0.12, 0.10, 9.6);
        for (const dz of [-4.5, 0, 4.5]) this.block(coral, x + roadSide * 5.9, y + 0.58, z + dz, 0.12, 1.15, 0.12);
      } else {
        this.block(paint, x, y + 1.7, z, 11.7, 3.2, 9.7);
        // Individual recessed-looking windows, lintels and sills rather than a solid glass strip.
        for (const side of [-1, 1]) {
          for (const dz of [-3, 0, 3]) {
            if (i === 0 && side === roadSide && dz === 0) {
              this.block(steel, x + side * 5.89, y + 1.42, z, 0.14, 2.6, 1.65);
              this.block('#83afbc', x + side * 5.98, y + 1.65, z, 0.12, 1.85, 1.18);
              continue;
            }
            this.block(steel, x + side * 5.88, y + 1.9, z + dz, 0.13, 1.8, 1.85);
            this.block(dz === 0 ? '#81b6c9' : glass, x + side * 5.96, y + 1.92, z + dz, 0.10, 1.48, 1.55);
            this.block(ivory, x + side * 6.02, y + 1.0, z + dz, 0.31, 0.13, 2);
          }
          for (const dx of [-3.7, 0, 3.7]) {
            this.block(steel, x + dx, y + 1.9, z + side * 4.87, 2.05, 1.75, 0.12);
            this.block(glass, x + dx, y + 1.9, z + side * 4.95, 1.72, 1.43, 0.10);
          }
        }
      }
    }
    if (!open) {
      const top = floors * 3.4;
      this.block(paint, x, top + 0.6, z, 6, 1.1, 5);
      this.block(steel, x, top + 1.2, z, 6.4, 0.18, 5.4);
      this.block(gold, x + roadSide * 6.7, 2.92, z, 2, 0.22, 3.4);
      this.tree(x, z - 10, 4.5);
    } else {
      // Exposed roof slab and a few vertical reinforcing bars.
      for (const dz of [-4, 4]) this.block(steel, x + roadSide * 5, floors * 3.4 + 0.55, z + dz, 0.12, 1, 0.12);
    }
  }
  mesh(parent: THREE.Group) {
    const mesh = new THREE.Mesh(buildColoredGeometry(this.parts), finish);
    parent.add(mesh);
    return mesh;
  }
}

function gantry(k: Kit) {
  for (const x of [-17,-15]) k.block(gold,x,10,0,0.38,20,1.9);
  for (let i=0;i<10;i++) k.block(gold,-16,1+2*i,1,0.24,2.83,0.24,i%2 ? 0.78 : -0.78);
  for (const y of [19.4,21]) k.block(gold,-5,y,0,39,0.35,1.5);
  for (let i=0;i<19;i++) k.block(gold,-23+i*2,20.2,0,0.23,2.6,0.9,i%2 ? 0.9 : -0.9);
  k.block(steel,-22,18,0,4,2.5,2.3);
  k.block(gold,-13.4,18,0,3,2.7,2.5);
  k.block('#26618a',-13.4,18.2,0,3.05,1.65,2.56);
  k.block(coral,-16,22,0,1,1.9,1);
}

function bridge(k: Kit) {
  // Wide clear opening: columns remain entirely outside the shoulder on bends.
  for (const side of [-1, 1]) {
    for (const x of [13, 28]) {
      k.block(slab, x * side, 4.3, 0, 2.4, 8.6, 6);
      k.block(ivory, x * side, 8.45, 0, 4, 1, 8);
    }
    k.block(steel, side * 23, 9.25, 0, 16, 1, 7.6);
    // The side spans still have exposed beams; only the central span has its deck.
    for (const z of [-2.5, 0, 2.5]) k.block(slab, side * 23, 10, z, 16, 0.28, 0.65);
    for (let i = 0; i < 11; i++) k.block(coral, side * (i + 1), 11.0, 3.8, 0.12, 1.6, 0.12);
  }
  k.block(steel, 0, 9.25, 0, 30, 1, 7.6);
  k.block(slab, 0, 10, 0, 30, 0.65, 8);
  for (const y of [11, 11.8]) k.block(gold, 0, y, 3.8, 26, 0.12, 0.18);
  for (let i = -5; i <= 5; i++) k.block(i % 2 ? '#242f39' : gold, i * 0.72, 9.32, 3.85, 0.76, 0.83, 0.16);
}
function plant(k: Kit) {
  k.block('#c8ad85',20,0.04,0,22,0.08,29);
  for (const z of [-7,0,7]) {
    for (const side of [-1,1]) k.block(steel,20+side*1.9,3,z,0.45,6,0.5);
    for (const [y,h,r,base,c] of [[4,3,2.8,0.6,steel],[11,11,2.8,2.8,ivory],
      [13,2,2.83,2.83,teal],[16.8,0.8,1,2.8,coral]] as const)
      k.parts.push({geometry:cyl(r,base,h,14),color:c,position:[20,y,z]});
  }
  k.block(steel,14,4,0,12,0.65,2,0.56);
  k.block(gold,14,4.36,1,12,0.3,0.2,0.56);
}

function playground(k: Kit) {
  k.block('#f1d295',-16,0.08,0,14,0.16,16);
  for (const x of [-19,-16]) for (const z of [-1,2]) k.block(teal,x,2,z,0.25,4,0.25);
  k.block(gold,-17.5,2,0.5,3.6,0.35,3.6);
  k.parts.push({geometry:cyl(0,3.4,2.2,4),color:coral,position:[-17.5,5,0.5],rotation:[0,0.785,0]});
  k.block('#21aac7',-13.6,1.12,0.5,5.1,0.26,1.7,-0.39);
  for (const z of [-0.4,1.4]) k.block(gold,-13.6,1.36,z,5.1,0.37,0.17,-0.39);
}

function roller(parent: THREE.Group) {
  const k = new Kit();
  k.block(gold,0,1.45,0,2.5,1.1,4.3);
  k.block(glass,0,2.7,-0.6,2.05,1.7,2.2);
  k.block(gold,0,3.64,-0.6,2.45,0.25,2.6);
  for (const z of [-1.65,1.65]) k.parts.push({geometry:cyl(0.96,0.96,2.75,16),
    color:z>0 ? '#909ba2' : steel,position:[0,1,z],rotation:[0,0,Math.PI/2]});
  return k.mesh(parent);
}

export const DISTRICT_BLOCKS = 10;
const COUNT = DISTRICT_BLOCKS;
const length = CONFIG.world.chunkLength;

/** One reusable scene per block. Move it only after the previous copy is behind the camera. */
export class ConstructionDistrict {
  readonly group = new THREE.Group();
  private readonly blocks = Array.from({length:COUNT}, () => new THREE.Group());
  private readonly trolley: THREE.Mesh;
  private readonly roller: THREE.Mesh;
  private readonly stages: THREE.Mesh[] = [];
  private first = NaN;

  constructor(private readonly road: RoadGenerator) {
    this.group.name = 'construction-district';
    for (const [i,root] of this.blocks.entries()) {
      const k = new Kit();
      root.name = 'district-' + i;
      this.group.add(root);
      if (i === 0) {
        k.building(-20,0,4,coral);
        k.building(22,0,3,teal,true);
        for (const z of [-12,12]) k.tree(-13,z,5);
        k.yard(22,12,13,6);
        for (let j=0;j<4;j++) k.block(slab,18+j*2.3,0.45,12,1.7,0.7,2.6);
      }
      if (i === 1) k.building(-22,0,3,teal,true);
      if (i === 2) {
        k.building(-23,0,5,teal,true);
        k.yard(21,0,20,29);
        for (const z of [-10,-6,10]) k.block(coral,13,0.6,z,0.45,1.2,3);
      }
      if (i === 3) k.building(21,0,3,coral,true);
      if (i === 4) {
        k.yard(-18,0,13,25);
        gantry(k);
        for (let stage=0;stage<4;stage++) {
          const tower = new Kit();
          tower.building(21,0,stage+1,teal,stage<3);
          if (stage===3) for (const z of [-9,9]) tower.tree(15,z,5);
          const mesh = tower.mesh(root);
          mesh.name = 'building-stage-' + stage;
          this.stages.push(mesh);
        }
      }
      if (i === 5) bridge(k);
      if (i === 6) {
        k.yard(-15,0,8,30,'#525d69');
        k.yard(21,0,19,26);
        for (let j=0;j<6;j++) k.block(j%2 ? ivory : coral,-10.6,0.48,j*5-12,0.55,0.96,4.9);
      }
      if (i === 7) { plant(k); k.building(-23,0,2,'#bd8754'); }
      if (i === 8) { playground(k); k.building(18,0,4,teal); }
      if (i === 9) { k.building(-21,0,4,teal); k.building(22,0,4,'#ceab65'); }
      for (const sign of [-1,1]) {
        if ((sign>0 && (i===0 || i===1 || i===2 || i===7)) || (sign<0 && i===3) || i===5) continue;
        for (let n=0;n<5;n++) k.tree(sign*(32+(n*7+i)%9),n*7-14,5+(n+i)%4);
        if (i>=8 && !(sign<0 && i===8))
          for (const z of [-12,12]) k.tree(sign*12,z,5);
      }
      k.mesh(root);
    }
    const lift = new Kit();
    lift.block(steel,0,19,0,2,0.8,1.8);
    for (const x of [-0.8,0.8]) lift.block(steel,x,15.6,0,0.09,6,0.09);
    lift.block(coral,0,12,0,5.4,1.6,2.8);
    lift.block(ivory,0,12,0,5.43,0.42,2.83);
    this.trolley = lift.mesh(this.blocks[4]);
    this.trolley.name = 'crane-trolley';
    this.roller = roller(this.blocks[6]);
    this.roller.name = 'road-roller';
  }

  update(progress: number, time: number) {
    const first = Math.floor(progress / length) - CONFIG.world.chunksBehind;
    if (first !== this.first) {
      this.first = first;
      for (let n=first; n<first+COUNT; n++) {
        const i = ((n%COUNT)+COUNT)%COUNT;
        const frame = this.road.frame((n+0.5)*length);
        const root = this.blocks[i];
        root.position.set(frame.x,0,frame.z);
        root.rotation.y = -frame.heading;
        if (i===4) {
          const stage = Math.min(3, Math.max(0,Math.floor(n/COUNT)));
          this.stages.forEach((mesh,j) => { mesh.visible = j===stage; });
        }
      }
    }
    this.trolley.position.x = 10*Math.sin(time*0.48);
    this.roller.position.set(-15,0,10*Math.sin(time*0.34));
  }
}
