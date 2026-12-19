import * as THREE from 'three';
import type { ColoredPart } from './geometry';
import { ellipsoid, union, sculpt, faceDetail } from './plushDeer';

type V3 = [number, number, number];
const fur = new THREE.Color('#b66a2c'), golden = new THREE.Color('#d68b43'), cream = new THREE.Color('#ffe0ab');
const { smoothstep } = THREE.MathUtils;
function soft(color: string, position: V3, scale: V3, detailed: boolean, rotation?: V3): ColoredPart {
  return { geometry: new THREE.SphereGeometry(1, detailed ? 18 : 12, detailed ? 12 : 8), color, position, scale, rotation };
}
function warm(y: number): THREE.Color {
  return fur.clone().lerp(golden, smoothstep(y, 0.4, 2.1) * 0.65);
}

/** Reference bear: sculpted continuous torso/neck, raised head, compact muzzle,
 * visible legs and rounded ears. Same silhouette in both quality modes. */
export function plushBear(articulate: boolean, detailed: boolean) {
  const step = detailed ? 0.125 : 0.19;
  const torso = union(ellipsoid(0,1.22,0.12,0.64,0.57,1.04),
    ellipsoid(0,1.23,0.62,0.57,0.56,0.57),0.16);
  const chest = ellipsoid(0,1.26,-0.57,0.56,0.56,0.60);
  const neck = ellipsoid(0,1.40,-0.91,0.43,0.48,0.43);
  const field = union(union(torso,chest,0.20),neck,0.18);
  const body: ColoredPart[] = [
    sculpt(field,(x,y,z)=>{
      const patch = (1-smoothstep(y,0.79,1.07))*(1-smoothstep(Math.abs(x),0.35,0.52));
      const bib = (1-smoothstep(z,-1.06,-0.78))*(1-smoothstep(Math.abs(x),0.28,0.43))*(1-smoothstep(y,1.30,1.48));
      return warm(y).lerp(cream,Math.max(patch,bib));
    },[-0.85,0.50,-1.53],[0.85,2.02,1.40],step),
    soft('#bd7436',[0,1.33,1.16],[0.18,0.20,0.19],detailed),
  ];
  const pivot: V3=[0,1.47,-0.91];
  const headField=union(ellipsoid(0,1.75,-1.21,0.58,0.55,0.53),
    ellipsoid(0,1.57,-1.60,0.36,0.29,0.28),0.13);
  const head: ColoredPart[]=[
    sculpt(headField,(_x,y,z)=>warm(y).lerp(cream,1-smoothstep(z,-1.65,-1.47)),
      [-0.72,1.12,-1.99],[0.72,2.40,-0.55],detailed?0.085:0.14),
    soft('#51301f',[0,1.68,-1.86],[0.16,0.10,0.08],detailed),
    soft('#8a5835',[-0.045,1.72,-1.923],[0.045,0.020,0.012],false),
  ];
  // A short friendly smile, mapped to the muzzle rather than a long snout.
  const smile=new THREE.CatmullRomCurve3([[-0.18,1.53,-1.823],[-0.11,1.46,-1.865],[0,1.44,-1.877],[0.11,1.46,-1.865],[0.18,1.53,-1.823]].map(p=>new THREE.Vector3(...p)));
  head.push({geometry:new THREE.TubeGeometry(smile,12,0.018,6,false),color:'#573323'});
  for(const side of [-1,1]){
    head.push(
      soft('#bb7133',[side*0.40,2.18,-1.13],[0.23,0.24,0.145],detailed),
      soft('#eec28a',[side*0.41,2.20,-1.25],[0.15,0.16,0.045],detailed),
      faceDetail(headField,[0,1.75,-1.21],[side*0.76,0.13,-0.65],0.088,0.115,0.032,'#30241c',0.006),
      faceDetail(headField,[0,1.75,-1.21],[side*0.74,0.22,-0.65],0.027,0.028,0.014,'#fff5e2',0.035),
    );
  }
  const legs: {parts:ColoredPart[];pivot:V3;phase:number}[]=[];
  for(const x of [-0.39,0.39])for(const z of [-0.64,0.72]){
    const upper=ellipsoid(x,0.77,z,0.25,0.57,z>0?0.34:0.27);
    const paw=ellipsoid(x,0.19,z-0.075,0.25,0.19,0.30);
    const lower=ellipsoid(x,0.39,z-0.02,0.215,0.38,0.23);
    const f=union(union(upper,lower,0.16),paw,0.13);
    const parts:ColoredPart[]=[sculpt(f,(_x,y)=>warm(y),[x-0.38,-0.06,z-0.46],[x+0.38,1.43,z+0.46],detailed?0.105:0.16)];
    if(detailed)for(const dx of [-0.12,0,0.12]){
      parts.push(soft('#b76b2d',[x+dx,0.16,z-0.29],[0.080,0.09,0.075],false));
    }
    if(articulate)legs.push({parts,pivot:[x,1.10,z],phase:x*z>0?0:Math.PI});else body.push(...parts);
  }
  return {body,head,pivot,legs};
}
