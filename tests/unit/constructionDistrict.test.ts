import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../../src/game/config';
import { ConstructionDistrict, DISTRICT_BLOCKS } from '../../src/world/ConstructionDistrict';
import { construction } from '../../src/world/presets/construction';
import { RoadGenerator } from '../../src/world/RoadGenerator';

const length = CONFIG.world.chunkLength;
function setup() {
  const road = new RoadGenerator(construction.road.curve);
  const district = new ConstructionDistrict(road);
  district.update(0, 0);
  return { road, district };
}
function meshes(root: THREE.Object3D) {
  const list: THREE.Mesh[] = [];
  root.traverse(o => { if (o instanceof THREE.Mesh) list.push(o); });
  return list;
}
describe('construction district', () => {
  it('recycles a fixed number of baked parcels and aligns them to the curved road', () => {
    const { road, district } = setup();
    const original = meshes(district.group);
    expect(district.group.children).toHaveLength(DISTRICT_BLOCKS);
    expect(original.length).toBeLessThanOrEqual(16);
    for (const progress of [0, 39, 40, 199, 400, 801, 0, 20_000]) {
      district.update(progress, 5);
      const first = Math.floor(progress / length) - CONFIG.world.chunksBehind;
      for (let n = first; n < first + DISTRICT_BLOCKS; n++) {
        const id = ((n % DISTRICT_BLOCKS) + DISTRICT_BLOCKS) % DISTRICT_BLOCKS;
        const parcel = district.group.getObjectByName('district-' + id)!;
        const frame = road.frame((n + 0.5) * length);
        expect(parcel.position.x).toBeCloseTo(frame.x);
        expect(parcel.position.z).toBeCloseTo(frame.z);
        expect(parcel.rotation.y).toBeCloseTo(-frame.heading);
      }
      expect(meshes(district.group)).toEqual(original);
    }
  });
  it('keeps bridge and crane clear of the driving and shoulder corridor', () => {
    const { district } = setup();
    const edge = CONFIG.road.halfWidth + CONFIG.road.shoulderWidth;
    for (const root of district.group.children) {
      root.updateMatrixWorld(true);
      for (const mesh of meshes(root)) {
        const position = mesh.geometry.getAttribute('position');
        const v = new THREE.Vector3();
        for (let i = 0; i < position.count; i++) {
          v.fromBufferAttribute(position, i).applyMatrix4(mesh.matrix);
          if (Math.abs(v.x) < edge + 1) expect(v.y).toBeGreaterThan(7.5);
        }
      }
    }
  });
  it('animates machines off-road and advances construction only by recycled district lap', () => {
    const { district } = setup();
    const stages = meshes(district.group).filter(mesh => mesh.name.startsWith('building-stage-'));
    const crane = district.group.getObjectByName('crane-trolley')!;
    const roller = district.group.getObjectByName('road-roller')!;
    expect(stages.map(stage => stage.visible)).toEqual([true, false, false, false]);
    district.update(20, 3);
    expect(crane.position.x).not.toBe(0);
    expect(roller.position.x).toBe(-15);
    expect(roller.position.z).not.toBe(0);
    expect(stages[0].visible).toBe(true);
    district.update(DISTRICT_BLOCKS * length, 4);
    expect(stages.map(stage => stage.visible)).toEqual([false, true, false, false]);
    district.update(20 * DISTRICT_BLOCKS * length, 5);
    expect(stages.map(stage => stage.visible)).toEqual([false, false, false, true]);
  });
  it('schedules existing large work equipment only in dedicated parcels', () => {
    const items = construction.props.items;
    for (const [kind, side, offset] of [
      ['quarry', 'right', 1], ['pipeTrench', 'left', 3], ['excavator', 'right', 2], ['dumpTruck', 'right', 6],
    ] as const) {
      const item = items.find(p => p.kind === kind);
      expect(item?.side).toBe(side);
      expect(item?.every).toEqual({ chunks: DISTRICT_BLOCKS, offset });
    }
    expect(items.filter(p => !p.every).map(p => p.kind)).toEqual(['barrier', 'sign', 'concreteBlock']);
  });
});
