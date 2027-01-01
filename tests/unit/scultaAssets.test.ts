import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { catalog, assetGroups } from '../../src/assets/scultaCatalog';
import { buildScultaProp, buildScultaTraffic, scultaSnowmanFragments, scultaMesh, prepareScultaAssets } from '../../src/assets/scultaGeometry';
import { buildTrafficGeometries, HALF_WIDTH } from '../../src/traffic/TrafficVehicle';
import { ObjectSpawner } from '../../src/world/ObjectSpawner';
import { RoadGenerator } from '../../src/world/RoadGenerator';
import { getPreset } from '../../src/world/presets';
import type { PropKind, TrafficKind } from '../../src/world/presets/types';

const triangles = (g: THREE.BufferGeometry) => (g.index?.count ?? g.getAttribute('position').count)/3;
function check(g: THREE.BufferGeometry) {
  const pos = g.getAttribute('position'), normals = g.getAttribute('normal'), colors = g.getAttribute('color');
  expect(pos.count).toBeGreaterThan(0);
  expect(normals.count).toBe(pos.count);
  expect(colors.count).toBe(pos.count);
  expect(Array.from(pos.array).every(Number.isFinite)).toBe(true);
  expect(Array.from(normals.array).every(Number.isFinite)).toBe(true);
  expect(Array.from(colors.array).every(c=>c>=0 && c<=1)).toBe(true);
  expect(Array.from(g.index!.array).every(i=>i<pos.count)).toBe(true);
}

describe('Sculta baked assets', () => {
  beforeAll(async () => { expect(await prepareScultaAssets(Object.keys(assetGroups))).toBe(true); });
  it('replaces every road traffic kind, preserves collision bounds, and lowers combined triangle count', () => {
    const kinds = Object.keys(HALF_WIDTH) as TrafficKind[];
    const old = buildTrafficGeometries(kinds);
    const newer = buildScultaTraffic(kinds);
    let before = 0, after = 0;
    for (const kind of kinds) {
      const legacy=old.get(kind)!, variants=newer.get(kind)!;
      expect(variants.length,kind).toBe(legacy.length);
      for (const [i,g] of variants.entries()) {
        check(g);legacy[i].computeBoundingBox();g.computeBoundingBox();
        for (const axis of ['x','y','z'] as const) {
          expect(g.boundingBox!.min[axis],kind).toBeCloseTo(legacy[i].boundingBox!.min[axis], 2);
          expect(g.boundingBox!.max[axis],kind).toBeCloseTo(legacy[i].boundingBox!.max[axis], 2);
        }
        before+=triangles(legacy[i]);after+=triangles(g);
        g.dispose();legacy[i].dispose();
      }
    }
    expect(after).toBeLessThan(before);
  }, 20000);
  it('keeps the polished traffic within the original single-model budget and has readable painted cabins', () => {
    const kinds = Object.keys(HALF_WIDTH) as TrafficKind[];
    const legacy = buildTrafficGeometries(kinds);
    const polished = buildScultaTraffic(kinds);
    let before = 0, after = 0;
    for (const kind of kinds) {
      const previous = legacy.get(kind)![0], next = polished.get(kind)![0];
      before += triangles(previous); after += triangles(next);
      // A recognisable blue windshield and light-coloured lamps, not a dark glass block.
      expect(catalog[kind].groups.body.palette, kind).toContain('#77aaca');
      expect(catalog[kind].groups.body.palette, kind).toContain('#fff1bd');
      const normals = next.getAttribute('normal');
      for (let i = 0; i < normals.count; i++) {
        expect(Math.hypot(normals.getX(i), normals.getY(i), normals.getZ(i))).toBeCloseTo(1, 1);
      }
      legacy.get(kind)!.forEach(g => g.dispose()); polished.get(kind)!.forEach(g => g.dispose());
    }
    expect(after).toBeLessThan(before);
  });
  it('has an elevated tapered mixer drum and a separate tread palette on the tractor', () => {
    const g = buildScultaTraffic(['mixer']).get('mixer')![0];
    const pos = g.getAttribute('position'), col = g.getAttribute('color');
    const drumColor = new THREE.Color('#ee893b');
    const points: { y: number; z: number }[] = [];
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(col.getX(i)-drumColor.r)+Math.abs(col.getY(i)-drumColor.g)+Math.abs(col.getZ(i)-drumColor.b)<.002) {
        points.push({y:pos.getY(i),z:pos.getZ(i)});
      }
    }
    expect(points.length).toBeGreaterThan(40);
    const front = Math.min(...points.map(p=>p.z)), rear = Math.max(...points.map(p=>p.z));
    const mean = (list: typeof points) => list.reduce((sum,p)=>sum+p.y,0)/list.length;
    expect(mean(points.filter(p=>p.z>rear-(rear-front)*.19)) - mean(points.filter(p=>p.z<front+(rear-front)*.19))).toBeGreaterThan(.2);
    expect(catalog.tractor.groups.body.palette).toContain('#3b4149');
    g.dispose();
  });
  it('recolors the paint and preserves the identical two safe police flash frames', () => {
    const cars=buildScultaTraffic(['car']).get('car')!;
    expect(Array.from(cars[0].getAttribute('color').array)).not.toEqual(Array.from(cars[1].getAttribute('color').array));
    for(const regional of [false,true]){
      const [a,b]=buildScultaTraffic(['police'],regional).get('police')!;
      expect(Array.from(a.getAttribute('position').array)).toEqual(Array.from(b.getAttribute('position').array));
      expect(Array.from(a.getAttribute('color').array)).not.toEqual(Array.from(b.getAttribute('color').array));
    }
  });
  it('has recognizable original meshes and retained moving heads/legs for every roadside animal', () => {
    const animals: PropKind[] = ['elk','moose','bear','bighorn','wolf','cow','sheep','fox','hare'];
    for (const kind of animals) {
      const m=buildScultaProp(kind)!;
      check(m.body);expect(m.parts!.some(p=>p.anim.type==='swing'),kind).toBe(true);
      if (['elk','moose','bear','bighorn','wolf'].includes(kind)) {
        expect(m.parts!.filter(p=>p.anim.type==='wildlifeStride'), kind).toHaveLength(4);
      }
      m.parts!.forEach(p=>check(p.geometry));
    }
  });
  it('has independently linked house, boom, stick, scoop and soil and animates the bucket', () => {
    const m=buildScultaProp('excavator')!;
    expect(m.parts!.map(p=>p.anim.type==='dig'?p.anim.part:null)).toEqual(['house','boom','stick','bucket','soil']);
    const preset=getPreset('construction'), road=new RoadGenerator(preset.road.curve);
    const props=new ObjectSpawner(road,{perChunk:[1,1],shoulderCones:0,items:[{kind:'excavator',weight:1,minDistance:12,maxDistance:12,scale:[1,1],maxPerChunk:1}]},1);
    const pool=(props as unknown as {pools: Map<string,{parts:{mesh:THREE.InstancedMesh}[]}>}).pools.get('excavator')!;
    const bucket=pool.parts[3].mesh, soil=pool.parts[4].mesh, matrix=new THREE.Matrix4();
    props.animate(0);expect(bucket.visible).toBe(false);
    props.populate(0,0);
    props.animate(0);expect(bucket.visible).toBe(true);expect(soil.visible).toBe(false);
    bucket.getMatrixAt(0,matrix);const start=new THREE.Vector3().setFromMatrixPosition(matrix);
    props.animate(2);bucket.getMatrixAt(0,matrix);const end=new THREE.Vector3().setFromMatrixPosition(matrix);
    expect(start.distanceTo(end)).toBeGreaterThan(.04);
    props.animate(3);expect(soil.visible).toBe(true);
    props.animate(8);expect(soil.visible).toBe(false);
  });
  it('uses the exact baked snowman pieces for the breakable body', () => {
    const whole=buildScultaProp('snowman')!.body, fragments=scultaSnowmanFragments()!;
    expect(fragments).toHaveLength(3);
    expect(triangles(whole)).toBe(fragments.reduce((n,g)=>n+triangles(g),0));
  });
  it('contains all separate animated rail and flight mesh shapes', () => {
    for(const key of ['locomotive','driverWheel','tender','oreWagon','caboose','skyTrain','biplane','propeller']){
      expect(catalog[key]).toBeDefined();check(scultaMesh(key)!);
    }
  });
});
