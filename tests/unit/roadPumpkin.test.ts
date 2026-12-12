import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ObjectSpawner } from '../../src/world/ObjectSpawner';
import { RoadGenerator } from '../../src/world/RoadGenerator';
import { getPreset } from '../../src/world/presets';
import type { ConeState } from '../../src/world/coneContact';

describe('roadside pumpkins', () => {
  it('rolls after one hit, stays inside the fence, and resets when recycled', () => {
    const p=getPreset('farm');
    const road=new RoadGenerator(p.road.curve);
    const props=new ObjectSpawner(road,p.props,1);
    const pool=(props as unknown as {pools:Map<string,{pumpkins:ConeState[];mesh:THREE.InstancedMesh}>}).pools.get('roadPumpkin')!;
    props.populate(0,2);
    const pumpkin=pool.pumpkins[0];
    const start=new THREE.Matrix4(),end=new THREE.Matrix4();
    pool.mesh.getMatrixAt(0,start);
    expect(start.determinant()).toBeGreaterThan(0);
    const bus={s:pumpkin.s-3.5,previousS:pumpkin.s-4,d:pumpkin.d-Math.sign(pumpkin.d),previousD:pumpkin.d-Math.sign(pumpkin.d),yaw:0,previousYaw:0,speed:6};
    expect(props.updatePumpkins(0.1,bus)).toBe(1);
    expect(props.updatePumpkins(0.1,bus)).toBe(0);
    props.updatePumpkins(2);
    pool.mesh.getMatrixAt(0,end);
    expect(end.elements).not.toEqual(start.elements);
    expect(Math.abs(pumpkin.d)+0.85+0.62*pumpkin.scale).toBeLessThan(7.5);
    props.updatePumpkins(1);
    const settled=new THREE.Matrix4();
    pool.mesh.getMatrixAt(0,settled);
    expect(settled.elements).toEqual(end.elements);
    props.populate(0,2);
    expect(props.updatePumpkins(0.1,bus)).toBe(1);
  });
});
