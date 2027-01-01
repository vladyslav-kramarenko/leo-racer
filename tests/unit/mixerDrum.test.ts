import { beforeAll, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { buildScultaMixer, buildScultaTraffic, prepareScultaAssets } from '../../src/assets/scultaGeometry';
import { catalog } from '../../src/assets/scultaCatalog';
import { TrafficManager } from '../../src/traffic/TrafficManager';
import { RoadGenerator } from '../../src/world/RoadGenerator';
import { getPreset } from '../../src/world/presets';

describe('articulated Sculta mixer', () => {
  const preset = getPreset('construction');
  const road = new RoadGenerator(preset.road.curve);
  beforeAll(async () => { expect(await prepareScultaAssets(['mixer', 'car'])).toBe(true); });
  it('keeps the whole mixer fit, separate shell and visible moving paintwork', () => {
    const model = buildScultaMixer()!;
    const joined = buildScultaTraffic(['mixer']).get('mixer')![0];
    const asset = catalog.mixer;
    expect(Object.keys(asset.groups).sort()).toEqual(['body','drum']);
    expect(asset.groups.drum.palette).toContain('#f7f3e9');
    expect(asset.groups.drum.palette).toContain('#ee893b');
    expect(model.axis.y).toBeGreaterThan(.2);
    expect(model.axis.z).toBeGreaterThan(.9);
    expect(model.axis.length()).toBeCloseTo(1, 8);
    const p = model.drum.getAttribute('position');
    const v = new THREE.Vector3(), result = model.body.boundingBox!.clone();
    for (let i = 0; i < p.count; i++) result.expandByPoint(v.fromBufferAttribute(p,i).applyMatrix4(model.drumBase));
    for (const k of ['x','y','z'] as const) {
      expect(result.min[k]).toBeCloseTo(joined.boundingBox!.min[k], 4);
      expect(result.max[k]).toBeCloseTo(joined.boundingBox!.max[k], 4);
    }
    expect(model.drum.index!.count + model.body.index!.count).toEqual(joined.index!.count);
    // A complete turn preserves the fixed axle endpoints and stays within the
    // original bumper/wheel collision footprint. No centre drift or orbiting.
    const m = new THREE.Matrix4(), r = new THREE.Matrix4();
    const axisPoint = model.axis.clone().multiplyScalar(2);
    const expected = axisPoint.clone().applyMatrix4(model.drumBase);
    const expectedOrigin = new THREE.Vector3().applyMatrix4(model.drumBase);
    for (let i=0;i<=36;i++) {
      m.multiplyMatrices(model.drumBase,r.makeRotationAxis(model.axis,i*Math.PI/18));
      expect(axisPoint.clone().applyMatrix4(m).distanceTo(expected)).toBeLessThan(1e-8);
      expect(new THREE.Vector3().applyMatrix4(m).distanceTo(expectedOrigin)).toBeLessThan(1e-8);
      for (let j=0;j<p.count;j++) {
        v.fromBufferAttribute(p,j).applyMatrix4(m);
        if (v.x < joined.boundingBox!.min.x-.03 || v.x > joined.boundingBox!.max.x+.03 ||
            v.z < joined.boundingBox!.min.z-.03 || v.z > joined.boundingBox!.max.z+.03) throw new Error('Drum exceeds collision bounds');
      }
    }
  });
  it('spins only the drum of active mixers, and hides it on recycled non-mixers', () => {
    let random=0;
    const manager = new TrafficManager(road,{...preset.traffic,vehicles:['mixer','car']},'low',()=>random);
    manager.seedInitial({s:0,d:0},0);
    const v = manager.vehicleMotions.find(v=>v.active)!;
    const drum = v.mesh.getObjectByName('mixer-drum') as THREE.Mesh;
    expect(v.kind).toBe('mixer');
    expect(drum.visible).toBe(true);
    expect((drum.material as THREE.MeshLambertMaterial).flatShading).toBe(false);
    const original = drum.matrix.clone(), fixedChassis = v.mesh.geometry;
    const halfWidth = v.halfWidth, halfLength = v.halfLength;
    manager.update(.02,1,{s:0,d:0,speed:0});
    expect(drum.matrix.equals(original)).toBe(false);
    expect(v.mesh.geometry).toBe(fixedChassis);
    expect(v.halfWidth).toBe(halfWidth);
    expect(v.halfLength).toBe(halfLength);
    manager.setDensity('off');
    expect(drum.visible).toBe(false);
    manager.setDensity('normal');
    random=.9;
    manager.update(2,3,{s:0,d:0,speed:0});
    expect(v.active).toBe(true);
    expect(v.kind).toBe('car');
    expect(drum.visible).toBe(false);
    expect(v.mesh.geometry).not.toBe(fixedChassis);
  });
  it('does not allocate a drum for traffic with no mixer or in legacy mode', async () => {
    const car = new TrafficManager(road,{...preset.traffic,vehicles:['car']});
    expect(car.group.getObjectByName('mixer-drum')).toBeUndefined();
    vi.stubGlobal('location',new URL('https://example.invalid/?assets=legacy'));
    try {
      expect(await prepareScultaAssets(['mixer'])).toBe(false);
      const legacy = new TrafficManager(road,{...preset.traffic,vehicles:['mixer']},'low',()=>0);
      legacy.seedInitial({s:0,d:0},0);
      expect(legacy.activeCount()).toBeGreaterThan(0);
      expect(legacy.group.getObjectByName('mixer-drum')).toBeUndefined();
    } finally {
      vi.unstubAllGlobals();
      await prepareScultaAssets(['mixer','car']);
    }
  });
});
