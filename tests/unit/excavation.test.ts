import {beforeAll,describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {DIG_RIGS,DIG_PERIOD,digPose,digPartMatrix,type ExcavatorRig,type ExcavatorPart} from '../../src/world/excavation';
import {prepareScultaAssets,buildScultaProp} from '../../src/assets/scultaGeometry';
import {buildPropModel,type PropModel} from '../../src/world/props';
const matrix=(rig:ExcavatorRig,part:ExcavatorPart,pivot:number[],t:number)=>{
  const out=new THREE.Matrix4();digPartMatrix({type:'dig',rig,part},digPose(rig,t),new THREE.Matrix4(),new THREE.Vector3(...pivot),out,new THREE.Matrix4(),new THREE.Vector3());return out;
};
const center=(rig:ExcavatorRig,part:ExcavatorPart,pivot:number[],t:number)=>new THREE.Vector3().setFromMatrixPosition(matrix(rig,part,pivot,t));
describe('excavator work cycle',()=>{
  beforeAll(async()=>{await prepareScultaAssets(['excavator','pipeTrench']);});
  it.each(['standalone','trench'] as const)('links all three pins throughout the %s cycle and loops continuously',rig=>{
    const r=DIG_RIGS[rig];
    for(let t=0;t<=DIG_PERIOD;t+=.1){
      const elbowFromBoom=new THREE.Vector3(...r.elbow).sub(new THREE.Vector3(...r.root)).applyMatrix4(matrix(rig,'boom',r.root,t));
      expect(elbowFromBoom.distanceTo(center(rig,'stick',r.elbow,t))).toBeLessThan(1e-5);
      const wristFromStick=new THREE.Vector3(...r.wrist).sub(new THREE.Vector3(...r.elbow)).applyMatrix4(matrix(rig,'stick',r.elbow,t));
      expect(wristFromStick.distanceTo(center(rig,'bucket',r.wrist,t))).toBeLessThan(1e-5);
    }
    expect(center(rig,'bucket',r.wrist,0).distanceTo(center(rig,'bucket',r.wrist,DIG_PERIOD))).toBeLessThan(.001);
    expect(digPose(rig,1.5).load).toBe(0);expect(digPose(rig,3).load).toBeCloseTo(1);expect(digPose(rig,5.8).load).toBeCloseTo(1);expect(digPose(rig,6.65).load).toBeCloseTo(0);expect(digPose(rig,6.4).fall).toBeGreaterThan(0);
    expect(center(rig,'bucket',r.wrist,4.3).y-center(rig,'bucket',r.wrist,1.5).y).toBeGreaterThan(1.8);
    expect(Math.abs(digPose(rig,5.8).yaw)).toBeGreaterThan(.5);
  });
  it.each(['excavator','pipeTrench'] as const)('%s Sculta and fallback dip the scoop to a safe digging depth',kind=>{
    const rig=kind==='excavator'?'standalone':'trench';
    for(const m of [buildScultaProp(kind)!,buildPropModel(kind)] satisfies PropModel[]){
      const bucket=m.parts!.find(p=>p.anim.type==='dig'&&p.anim.part==='bucket')!;
      const p=bucket.geometry.getAttribute('position');let min=Infinity;
      for(let t=0;t<10;t+=.05){
        const mat=matrix(rig,'bucket',bucket.pivot,t);
        for(let i=0;i<p.count;i++){
          const point=new THREE.Vector3().fromBufferAttribute(p,i).applyMatrix4(mat);min=Math.min(min,point.y);
          if(rig==='trench'&&point.y<-.07){expect(Math.abs(point.x)).toBeLessThan(1.92);expect(point.z).toBeGreaterThan(4.1);expect(point.z).toBeLessThan(11.9);}
        }
      }
      if(rig==='standalone'){expect(min).toBeGreaterThan(-.12);expect(min).toBeLessThan(.23);}else{expect(min).toBeGreaterThan(-2.12);expect(min).toBeLessThan(-1.55);}
      m.body.dispose();m.parts?.forEach(part=>part.geometry.dispose());
    }
  });
});
