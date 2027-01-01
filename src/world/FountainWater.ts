import * as THREE from 'three';
import { softSpriteTexture } from './softSprite';

// Shared bounded spray buffer; no mesh tubes or per-frame allocation.
// Coordinates relative to the fountain bowl origin at world y=.58.
const JETS=6, DROPS=40, PLUME=38, SPLASH=12, RIPPLE=22;
const COUNT=JETS*(DROPS+SPLASH+RIPPLE)+PLUME;
export class FountainWater {
  readonly geometry=new THREE.BufferGeometry();
  readonly material=new THREE.PointsMaterial({
    size:.235,vertexColors:true,map:softSpriteTexture(32),transparent:true,depthWrite:false,
    opacity:.9,sizeAttenuation:true,alphaTest:.035,
  });
  private readonly positions=new THREE.Float32BufferAttribute(new Float32Array(COUNT*3),3);
  private readonly colors=new THREE.Float32BufferAttribute(new Float32Array(COUNT*4),4);
  constructor(){
    this.positions.setUsage(THREE.DynamicDrawUsage);this.colors.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('position',this.positions);this.geometry.setAttribute('color',this.colors);
    this.geometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,1.1,0),4.6);
    this.update(0);
  }
  update(time:number):void{
    let n=0;
    const put=(x:number,y:number,z:number,alpha:number,tint:number)=>{
      this.positions.setXYZ(n,x,y,z);
      this.colors.setXYZW(n,.63+.35*tint,.85+.15*tint,.94+.06*tint,alpha);
      n++;
    };
    for(let jet=0;jet<JETS;jet++){
      const a=jet*Math.PI*2/JETS,cs=Math.cos(a),sn=Math.sin(a);
      for(let i=0;i<DROPS;i++){
        const t=(time*.84+i/DROPS+jet*.139)%1,r=.18+3.48*t;
        const wobble=.025+.105*t*t,side=Math.sin(i*8.19+time*3.1+jet)*wobble;
        const h=.88*(1-t)-.14*t+1.72*4*t*(1-t)+.035*Math.sin(i*4.3+time*6);
        put(cs*r-sn*side,h,sn*r+cs*side,.42+.48*(.5+.5*Math.sin(i*7.17+jet)),.5+.5*Math.sin(i*3.3+time*9));
      }
      // Broken bright droplets splash at each impact; expanding pale circles
      // remain low on the water surface, then fade.
      for(let i=0;i<SPLASH;i++){
        const t=(time*1.7+i/SPLASH+jet*.17)%1,angle=i*2.399;
        const r=.08+.43*t;
        put(cs*3.66+Math.cos(angle)*r,-.135+.37*4*t*(1-t),sn*3.66+Math.sin(angle)*r,.67*(1-t),.9);
      }
      const t=(time*.72+jet*.17)%1;
      for(let i=0;i<RIPPLE;i++){
        const angle=i*2*Math.PI/RIPPLE,r=.09+.46*t;
        put(cs*3.66+Math.cos(angle)*r,-.128,sn*3.66+Math.sin(angle)*r,.46*(1-t),.58);
      }
    }
    // A soft central plume breaks into droplets as it falls into the upper tier.
    for(let i=0;i<PLUME;i++){
      const t=(time*.92+i/PLUME)%1,a=i*2.399;
      const r=.025+.41*t*t;
      put(Math.cos(a)*r,.90+1.95*4*t*(1-t),Math.sin(a)*r,.55+.38*(1-t),.88);
    }
    this.positions.needsUpdate=true;this.colors.needsUpdate=true;
  }
}
