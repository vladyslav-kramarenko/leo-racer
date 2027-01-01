import * as THREE from 'three';
import { softSpriteTexture } from './softSprite';

const PAIRS=96, INTERVAL=.055, LIFETIME=PAIRS*INTERVAL;
/** Two finite trains of soft white condensation puffs left in world space.
 * Puffs fade independently and remain after the jet leaves the flight path. */
export class JetContrail {
  readonly points:THREE.Points;
  private readonly positions=new THREE.Float32BufferAttribute(new Float32Array(PAIRS*2*3),3);
  private readonly colors=new THREE.Float32BufferAttribute(new Float32Array(PAIRS*2*4),4);
  private readonly ages=new Float32Array(PAIRS);
  private readonly point=new THREE.Vector3();
  private cursor=0;
  private untilNext=0;
  constructor(){
    this.ages.fill(LIFETIME);
    this.positions.setUsage(THREE.DynamicDrawUsage);this.colors.setUsage(THREE.DynamicDrawUsage);
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',this.positions);geometry.setAttribute('color',this.colors);
    const material=new THREE.PointsMaterial({
      size:5.3,vertexColors:true,map:softSpriteTexture(32),transparent:true,depthWrite:false,
      fog:false,alphaTest:.015,sizeAttenuation:true,
    });
    this.points=new THREE.Points(geometry,material);
    this.points.name='construction-jet-contrail';this.points.visible=false;this.points.frustumCulled=false;
  }
  update(dt:number,airplane:THREE.Group):void {
    if(dt<=0)return;
    for(let i=0;i<PAIRS;i++)this.ages[i]=Math.min(LIFETIME,this.ages[i]+dt);
    this.untilNext-=dt;
    if(airplane.visible&&this.untilNext<=0){
      const slot=this.cursor;
      for(let i=0;i<2;i++){
        this.point.set(i===0?-2.4:2.4,-.73,.36).applyQuaternion(airplane.quaternion).add(airplane.position);
        this.positions.setXYZ(slot*2+i,this.point.x,this.point.y,this.point.z);
      }
      this.ages[slot]=0;this.cursor=(slot+1)%PAIRS;this.untilNext=Math.max(0,this.untilNext+INTERVAL);
      this.positions.needsUpdate=true;
    }
    if(!airplane.visible)this.untilNext=0;
    let visible=false;
    for(let i=0;i<PAIRS;i++){
      const t=this.ages[i]/LIFETIME;
      const alpha=.68*(1-t)**1.4;
      visible ||= alpha>.015;
      for(let j=0;j<2;j++)this.colors.setXYZW(i*2+j,1,1,1,alpha);
    }
    this.colors.needsUpdate=true;this.points.visible=visible;
  }
}
