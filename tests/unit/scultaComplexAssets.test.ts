import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { assetGroups, catalog } from '../../src/assets/scultaCatalog';
import { prepareScultaAssets, buildScultaProp } from '../../src/assets/scultaGeometry';
import { PROP_KINDS, buildPropModel, type PropModel } from '../../src/world/props';
import { circuitPose } from '../../src/world/circuitPath';
import type { PropKind } from '../../src/world/presets/types';

const COMPLEX = ['pipeTrench','quarry','unfinishedBuilding','alpineWaterfall','gondola','gondolaParking','chalet','skiSlope','iceRink','sledHill','barn','pumpkinPatch','harvestStand','harvestRide','cornRows','glassTower','scienceWorld','canadaPlace','harbourCentre','steamClock'] as const satisfies readonly PropKind[];
const triangles=(g:THREE.BufferGeometry)=>(g.index?.count??g.getAttribute('position').count)/3;
const total=(m:PropModel)=>triangles(m.body)+(m.parts??[]).reduce((n,p)=>n+triangles(p.geometry),0);
const dispose=(m:PropModel)=>{m.body.dispose();m.parts?.forEach(p=>p.geometry.dispose());};
const box=(m:PropModel)=>{
  m.body.computeBoundingBox();const b=m.body.boundingBox!.clone();
  for (const p of m.parts??[]) {p.geometry.computeBoundingBox();b.union(p.geometry.boundingBox!.clone().translate(new THREE.Vector3(...p.pivot)));}
  return b;
};
function approximately(actual: unknown, expected: unknown) {
  if (typeof expected === 'number') {expect(actual).toBeCloseTo(expected, 5);return;}
  if (Array.isArray(expected)) {expect(actual).toHaveLength(expected.length);expected.forEach((v,i)=>approximately((actual as unknown[])[i],v));return;}
  if (expected && typeof expected === 'object') {const defined=(o:object)=>Object.keys(o).filter(k=>(o as Record<string,unknown>)[k]!==undefined).sort();expect(defined(actual as object)).toEqual(defined(expected));Object.entries(expected).forEach(([k,v])=>approximately((actual as Record<string,unknown>)[k],v));return;}
  expect(actual).toEqual(expected);
}

describe('Sculta complex assemblies',()=>{
  beforeAll(async()=>{expect(await prepareScultaAssets(Object.keys(assetGroups))).toBe(true);});
  it('has an authored replacement for every standalone prop, with the crossing elk handled separately',()=>{
    expect(PROP_KINDS).toHaveLength(69);
    for (const kind of PROP_KINDS) {
      if (kind==='wildlifeBridge') continue;
      const m=buildScultaProp(kind);expect(m,kind).toBeDefined();if(m)dispose(m);
    }
  });
  it('preserves open terrain cutout and the surfaces under the animated routes',()=>{
    const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
    const height=(m:PropModel,x:number,z:number,startY=100)=>{
      const mesh=new THREE.Mesh(m.body,material);mesh.updateMatrixWorld();
      const ray=new THREE.Raycaster(new THREE.Vector3(x,startY,z),new THREE.Vector3(0,-1,0));
      return ray.intersectObject(mesh)[0]?.point.y;
    };
    const trench=buildScultaProp('pipeTrench')!;
    expect(height(trench,0,5.4)).toBeLessThan(-1.9);
    expect(height(trench,0,-8.5)).toBeLessThan(-.55);
    expect(height(trench,0,-8.5)).toBeGreaterThan(-.85);
    const ski=buildScultaProp('skiSlope')!,sled=buildScultaProp('sledHill')!;
    for(const z of [4,10,18,28,40])expect(height(ski,0,z)).toBeCloseTo(z/2+.30,0);
    for(const z of [2,5,10,16])expect(height(sled,0,z)).toBeCloseTo(z*5/18+.22,0);
    const gondola=buildScultaProp('gondola')!;
    for (const t of [.30,.45,.60,.75,.85]) for (const x of [-1.4,1.4]) {
      const surface=height(gondola,x,-12.5+39*t,5.4+31.9*t-.95);
      if(surface!==undefined) expect(surface).toBeLessThan(5.4+31.9*t-2.5);
    }
    const ride=buildScultaProp('harvestRide')!;
    const length=4*9+2*Math.PI*9;
    for(let i=0;i<64;i++){const p=circuitPose(length*i/64,9,9);expect(height(ride,p.x,p.z)).toBeCloseTo(.18,2);}
    const ice=buildScultaProp('iceRink')!;
    for(let i=0;i<12;i++){const a=2*Math.PI*i/12;expect(height(ice,6.5*Math.cos(a),4.5*Math.sin(a))).toBeCloseTo(.21,1);}
    material.dispose();[trench,ski,sled,gondola,ride,ice].forEach(dispose);
  });
  it('details the mining hauler in its original single moving group with ground-level tyres',()=>{
    const quarry=buildScultaProp('quarry')!;
    const truck=quarry.parts![0];
    expect(quarry.parts).toHaveLength(1);
    expect(truck.pivot).toEqual([-5,0,2]);
    expect(truck.anim.type).toBe('maneuver');
    expect(triangles(truck.geometry)).toBeLessThanOrEqual(2800);
    truck.geometry.computeBoundingBox();
    const b=truck.geometry.boundingBox!;
    expect(b.min.y).toBeGreaterThan(-.15);
    expect(b.min.y).toBeLessThan(.20);
    expect(b.max.y).toBeGreaterThan(7.3);
    expect(b.max.x-b.min.x).toBeLessThan(10.2);
    expect(catalog.quarry.groups.haulTruck.palette).toEqual(expect.arrayContaining(['#6998ad','#3b4145','#d34f41']));
    dispose(quarry);
  });
  it('keeps the 20 complex meshes within the approved experimental triangle envelope',()=>{
    let before=0,after=0;
    for(const kind of COMPLEX){const old=buildPropModel(kind),next=buildScultaProp(kind)!;before+=total(old);after+=total(next);dispose(old);dispose(next);}
    // New geometry intentionally adds detail but never grows this low-detail comparison by >15%.
    expect(after).toBeLessThanOrEqual(before*1.15);
  });
  it.each(COMPLEX)('%s retains motion, pivots, exclusions, cutouts, and tint contracts',kind=>{
    const next=buildScultaProp(kind)!, old=buildPropModel(kind);
    expect(next).toBeDefined();approximately(next.placementExclusion,old.placementExclusion);
    approximately(next.groundCutout,old.groundCutout);approximately(next.tints,old.tints);
    const p=next.parts??[], q=old.parts??[];expect(p).toHaveLength(q.length);
    for (const [i,part] of p.entries()) {
      approximately(part.pivot,q[i].pivot);approximately(part.anim,q[i].anim);expect(!!part.unlit).toBe(!!q[i].unlit);
    }
    for (const geometry of [next.body,...p.map(v=>v.geometry)]) {
      const pos=geometry.getAttribute('position'),normal=geometry.getAttribute('normal'),color=geometry.getAttribute('color');
      expect(pos.count).toBeGreaterThan(0);expect(normal.count).toBe(pos.count);expect(color.count).toBe(pos.count);
      expect(Array.from(pos.array).every(Number.isFinite)).toBe(true);expect(Array.from(normal.array).every(Number.isFinite)).toBe(true);
      expect(Array.from(geometry.index!.array).every(v=>v<pos.count)).toBe(true);
    }
    const a=box(old),b=box(next);const s=a.getSize(new THREE.Vector3()),t=b.getSize(new THREE.Vector3());
    console.log('SCULTA_MODEL',kind,total(old),total(next), 'old',a.min.toArray().map(v=>+v.toFixed(2)),a.max.toArray().map(v=>+v.toFixed(2)),'new',b.min.toArray().map(v=>+v.toFixed(2)),b.max.toArray().map(v=>+v.toFixed(2)));
    // Guard against e.g. accidental coordinate inversion or 10x-scale geometry.
    for (const axis of ['x','y','z'] as const) {expect(t[axis]).toBeGreaterThan(s[axis]*.75);expect(t[axis]).toBeLessThan(s[axis]*1.25+.1);expect(Math.abs(b.min[axis]-a.min[axis])).toBeLessThan(Math.max(.5,s[axis]*.12));}
    dispose(next);dispose(old);
  });
});
