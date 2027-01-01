import * as THREE from 'three';

export type ExcavatorRig = 'standalone' | 'trench';
export type ExcavatorPart = 'house' | 'boom' | 'stick' | 'bucket' | 'soil';
export type DigAnim = { type:'dig'; rig:ExcavatorRig; part:ExcavatorPart };
type V3 = [number,number,number];
type Key = [time:number,yaw:number,reach:number,height:number,pitch:number,load:number];
interface Rig { house:V3; root:V3; elbow:V3; wrist:V3; soil:V3; axis:'x'|'z'; keys:readonly Key[] }
export const DIG_PERIOD = 10;
/** Metre-space pivots are shared with the offline baked groups. Keyframes drive
 * the wrist towards a dig, curl the scoop, lift clear, slew and tip the load. */
export const DIG_RIGS:Record<ExcavatorRig,Rig>={
  standalone:{house:[0,1.16,.06],root:[.6,1.9,-.9],elbow:[.6,4.1,-2.82],wrist:[.6,2,-3.18],soil:[.6,1.95,-3.48],axis:'x',keys:[
    [0,0,3.35,1.45,-.15,0], [1.5,0,3.6,.67,-.37,0], [3,0,2.7,.56,.63,1],
    [4.3,0,3.1,2.65,.42,1], [5.8,.75,3.15,2.65,.42,1], [6.65,.75,3.15,2.65,-.94,0],
    [7.35,.75,3.15,2.65,-.45,0], [8.8,0,3.1,2.45,-.12,0], [10,0,3.35,1.45,-.15,0],
  ]},
  trench:{house:[5,1.12,8.6],root:[4.2,1.5,8.6],elbow:[2,3.8,8.6],wrist:[.2,-.4,8.6],soil:[.2,-.56,8.6],axis:'z',keys:[
    [0,0,4.05,.75,-.12,0], [1.5,0,4.1,-1.10,-.38,0], [3,0,3.65,-.96,.62,1],
    [4.3,0,4.0,2.8,.42,1], [5.8,-1.15,4.0,2.8,.42,1], [6.65,-1.15,4.0,2.8,-.94,0],
    [7.35,-1.15,4.0,2.8,-.45,0], [8.8,0,4.0,2.65,-.12,0], [10,0,4.05,.75,-.12,0],
  ]},
};
export interface DigPose {yaw:number; boom:number; stick:number; bucket:number; load:number; fall:number}
export const newDigPose=():DigPose=>({yaw:0,boom:0,stick:0,bucket:0,load:0,fall:0});

/** Analytic two-link IK in the arm's plane. Smoothstep segments give the
 * machine readable slow work phases without snapping at the loop boundary. */
export function digPose(rigName:ExcavatorRig,time:number,phase=0,out:DigPose=newDigPose()):DigPose {
  const rig=DIG_RIGS[rigName], keys=rig.keys;
  const t=((time+phase)%DIG_PERIOD+DIG_PERIOD)%DIG_PERIOD;
  let i=0;while(i<keys.length-2&&t>=keys[i+1][0])i++;
  const a=keys[i],b=keys[i+1],k=THREE.MathUtils.smoothstep(t,a[0],b[0]);
  const lerp=(n:number)=>THREE.MathUtils.lerp(a[n],b[n],k);
  const forward=rig.axis==='x'?2:0;
  const aF=rig.root[forward]-rig.elbow[forward],aY=rig.elbow[1]-rig.root[1];
  const bF=rig.elbow[forward]-rig.wrist[forward],bY=rig.wrist[1]-rig.elbow[1];
  const l1=Math.hypot(aF,aY),l2=Math.hypot(bF,bY);
  const f=lerp(2),y=lerp(3)-rig.root[1];
  const r=THREE.MathUtils.clamp(Math.hypot(f,y),Math.abs(l1-l2)+.001,l1+l2-.001);
  const boom=Math.atan2(y,f)+Math.acos(THREE.MathUtils.clamp((l1*l1+r*r-l2*l2)/(2*l1*r),-1,1));
  const effectiveF=r*Math.cos(Math.atan2(y,f)),effectiveY=r*Math.sin(Math.atan2(y,f));
  const stick=Math.atan2(effectiveY-l1*Math.sin(boom),effectiveF-l1*Math.cos(boom));
  const d1=boom-Math.atan2(aY,aF),d2=stick-Math.atan2(bY,bF);
  const sign=rig.axis==='x'?1:-1;
  out.yaw=lerp(1);out.boom=sign*d1;out.stick=sign*(d2-d1);out.bucket=sign*(lerp(4)-d2);out.load=lerp(5);out.fall=t>=6.05&&t<=6.65?2*THREE.MathUtils.smoothstep(t,6.05,6.65):0;
  return out;
}

/** Write part transform in model coordinates, retaining the instanced base.
 * Each link rotates at its baked pin, and inherits all earlier transforms.
 * The soil clump is a single pooled geometry; no terrain edits or particles. */
export function digPartMatrix(anim:DigAnim,pose:DigPose,base:THREE.Matrix4,pivot:THREE.Vector3,out:THREE.Matrix4,tmp:THREE.Matrix4,v:THREE.Vector3):void {
  const rig=DIG_RIGS[anim.rig];out.copy(base);
  const rotate=(axis:'x'|'y'|'z',angle:number,p:V3)=>{
    if(axis==='x')tmp.makeRotationX(angle);else if(axis==='y')tmp.makeRotationY(angle);else tmp.makeRotationZ(angle);
    v.set(...p).applyMatrix4(tmp);v.set(p[0]-v.x,p[1]-v.y,p[2]-v.z);tmp.setPosition(v);out.multiply(tmp);
  };
  rotate('y',pose.yaw,rig.house);
  if(anim.part!=='house')rotate(rig.axis,pose.boom,rig.root);
  if(anim.part==='stick'||anim.part==='bucket'||anim.part==='soil')rotate(rig.axis,pose.stick,rig.elbow);
  if(anim.part==='bucket'||anim.part==='soil')rotate(rig.axis,pose.bucket,rig.wrist);
  tmp.makeTranslation(pivot.x,pivot.y,pivot.z);out.multiply(tmp);
  if(anim.part==='soil'){out.elements[13]-=pose.fall*base.elements[5];tmp.makeScale(pose.load,pose.load,pose.load);out.multiply(tmp);}
}
