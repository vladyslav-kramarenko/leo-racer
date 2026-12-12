import * as THREE from 'three';
import { rbox, type ColoredPart } from './geometry';

type V3 = [number, number, number];
type Field = (x:number,y:number,z:number)=>number;
type Paint = (x:number,y:number,z:number)=>THREE.Color;
type Leg = {parts:ColoredPart[];pivot:V3;phase:number};
const { smoothstep } = THREE.MathUtils;
const fur = new THREE.Color('#c58042');
const honey = new THREE.Color('#df9c55');
const shade = new THREE.Color('#ad6837');
const cream = new THREE.Color('#ffedcf');

export function ellipsoid(cx:number,cy:number,cz:number,rx:number,ry:number,rz:number):Field {
  return (x,y,z)=>(Math.hypot((x-cx)/rx,(y-cy)/ry,(z-cz)/rz)-1)*Math.min(rx,ry,rz);
}
export function union(a:Field,b:Field,k:number):Field {
  return (x,y,z)=>{
    const d=a(x,y,z),e=b(x,y,z),h=Math.max(k-Math.abs(d-e),0)/k;
    return Math.min(d,e)-h*h*k*0.25;
  };
}

/** Smooth implicit sculpture, sampled once at model creation. */
export function sculpt(field:Field,paint:Paint,min:V3,max:V3,step:number):ColoredPart {
  const size=max.map((v,i)=>Math.ceil((v-min[i])/step));
  const positions:number[]=[],normals:number[]=[],colors:number[]=[];
  const corners:V3[]=[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]];
  const tetra=[[0,5,1,6],[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6]];
  const dx=size[0]+1,dy=size[1]+1;
  const values=new Float32Array(dx*dy*(size[2]+1));
  const at=(x:number,y:number,z:number)=>x+dx*(y+dy*z);
  const point=(x:number,y:number,z:number):V3=>[min[0]+x*step,min[1]+y*step,min[2]+z*step];
  for(let z=0;z<=size[2];z++)for(let y=0;y<=size[1];y++)for(let x=0;x<=size[0];x++)
    values[at(x,y,z)]=field(...point(x,y,z));
  const gradient=(p:V3)=>{
    const [x,y,z]=p,h=0.003;
    return new THREE.Vector3(field(x+h,y,z)-field(x-h,y,z),field(x,y+h,z)-field(x,y-h,z),field(x,y,z+h)-field(x,y,z-h)).normalize();
  };
  const emit=(a:V3,b:V3,c:V3)=>{
    const na=gradient(a);
    const ab=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),ac=new THREE.Vector3(c[0]-a[0],c[1]-a[1],c[2]-a[2]);
    if(ab.cross(ac).lengthSq()<1e-14)return;
    if(ab.dot(na)<0)[b,c]=[c,b];
    for(const p of [a,b,c]){
      const n=gradient(p),color=paint(...p);
      positions.push(...p);normals.push(n.x,n.y,n.z);colors.push(color.r,color.g,color.b);
    }
  };
  for(let z=0;z<size[2];z++)for(let y=0;y<size[1];y++)for(let x=0;x<size[0];x++){
    const v=corners.map(c=>values[at(x+c[0],y+c[1],z+c[2])]);
    if(v.every(d=>d>=0)||v.every(d=>d<0))continue;
    const p=corners.map(c=>point(x+c[0],y+c[1],z+c[2]));
    const edge=(a:number,b:number):V3=>{
      const t=v[a]/(v[a]-v[b]);
      return [p[a][0]+(p[b][0]-p[a][0])*t,p[a][1]+(p[b][1]-p[a][1])*t,p[a][2]+(p[b][2]-p[a][2])*t];
    };
    for(const ids of tetra){
      const inside=ids.filter(i=>v[i]<0),outside=ids.filter(i=>v[i]>=0);
      if(inside.length===1)emit(edge(inside[0],outside[0]),edge(inside[0],outside[1]),edge(inside[0],outside[2]));
      else if(inside.length===3)emit(edge(outside[0],inside[0]),edge(outside[0],inside[1]),edge(outside[0],inside[2]));
      else if(inside.length===2){
        const a=edge(inside[0],outside[0]),b=edge(inside[0],outside[1]),c=edge(inside[1],outside[0]),d=edge(inside[1],outside[1]);
        emit(a,b,c);emit(b,d,c);
      }
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  return {geometry,color:'#ffffff',preserveColor:true};
}

function soft(color:string,position:V3,scale:V3,rotation?:V3):ColoredPart {
  return {geometry:new THREE.SphereGeometry(1,16,10),color,position,scale,rotation};
}

/** Smooth tube with taper and rounded tips, rather than angular sticks. */
function antler(points:V3[],r0:number,r1:number,color:string):ColoredPart[] {
  const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
  const segments=14,sides=8,g=new THREE.TubeGeometry(curve,segments,1,sides,false);
  const p=g.getAttribute('position'),n=g.getAttribute('normal');
  for(let i=0;i<=segments;i++){
    const t=i/segments,c=curve.getPointAt(t),r=THREE.MathUtils.lerp(r0,r1,t);
    for(let j=0;j<=sides;j++){
      const k=i*(sides+1)+j;
      p.setXYZ(k,c.x+n.getX(k)*r,c.y+n.getY(k)*r,c.z+n.getZ(k)*r);
    }
  }
  return [{geometry:g,color},soft(color,points[points.length-1],[r1,r1,r1])];
}

/** Locate a facial detail on the sculpted skin and make it almost flush. */
export function faceDetail(field:Field,origin:V3,direction:V3,width:number,height:number,depth:number,color:string,offset=0):ColoredPart {
  const o=new THREE.Vector3(...origin),d=new THREE.Vector3(...direction).normalize();
  let lo=0,hi=1.2;
  for(let i=0;i<22;i++){
    const mid=(lo+hi)/2,p=o.clone().addScaledVector(d,mid);
    if(field(p.x,p.y,p.z)<0)lo=mid;else hi=mid;
  }
  const p=o.clone().addScaledVector(d,(lo+hi)/2+offset);
  const e=new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),d));
  return soft(color,[p.x,p.y,p.z],[width,height,depth],[e.x,e.y,e.z]);
}

export function plushDeer(articulate:boolean): {body:ColoredPart[];head:ColoredPart[];pivot:V3;legs:Leg[]} {
  const torso=union(ellipsoid(0,1.39,0.10,0.58,0.64,1.02),ellipsoid(0,1.40,0.63,0.54,0.61,0.59),0.20);
  const chest=ellipsoid(0,1.52,-0.63,0.47,0.70,0.49);
  const neck=union(ellipsoid(0,1.93,-0.80,0.35,0.78,0.40),ellipsoid(0,2.27,-0.95,0.32,0.43,0.36),0.18);
  const field=union(union(torso,chest,0.20),neck,0.22);
  const spots: [number,number,number][]=[[-0.30,1.82,0.12],[0.02,1.92,0.12],[0.35,1.83,0.14],[0.68,1.69,0.11],[0.12,1.61,0.105],[0.46,1.48,0.13]];
  const bodyPaint:Paint=(x,y,z)=>{
    const col=fur.clone().lerp(honey,smoothstep(y,1.0,2.0)*0.53).lerp(shade,(1-smoothstep(y,0.8,1.35))*0.28);
    const bib=(1-smoothstep(z,-0.96,-0.70))*(1-smoothstep(Math.abs(x),0.26,0.36));
    const belly=(1-smoothstep(y,0.94,1.12))*(1-smoothstep(Math.abs(x),0.32,0.46));
    col.lerp(cream,Math.max(bib,belly));
    if(Math.abs(x)>0.23)for(const [sz,sy,r] of spots){
      const distance=Math.hypot((z-sz)*0.85,y-sy);
      col.lerp(cream,1-smoothstep(distance,r*0.70,r*1.12));
    }
    return col;
  };
  const body:ColoredPart[]=[sculpt(field,bodyPaint,[-0.8,0.65,-1.38],[0.8,2.85,1.38],0.115)];
  body.push(soft('#d99650',[0,1.59,1.09],[0.18,0.25,0.23],[-0.5,0,0]),soft('#ffedcf',[0,1.65,1.23],[0.12,0.16,0.09]));
  const headField=union(ellipsoid(0,2.50,-1.04,0.45,0.43,0.49),
    union(ellipsoid(0,2.35,-1.42,0.32,0.27,0.38),ellipsoid(0,2.36,-1.20,0.39,0.32,0.40),0.13),0.12);
  const headPaint:Paint=(x,y,z)=>{
    const col=fur.clone().lerp(honey,smoothstep(y,2.25,2.9)*0.25);
    const muzzle=1-smoothstep(z,-1.50,-1.33);
    const blaze=(1-smoothstep(Math.abs(x),0.12,0.23))*(1-smoothstep(z,-1.08,-0.78))*smoothstep(y,2.42,2.68);
    return col.lerp(cream,Math.max(muzzle,blaze*0.98));
  };
  const head:ColoredPart[]=[sculpt(headField,headPaint,[-0.58,1.99,-1.91],[0.58,3.02,-0.43],0.080)];
  head.push(soft('#252726',[0,2.42,-1.78],[0.15,0.105,0.095]),soft('#77746b',[-0.042,2.46,-1.846],[0.048,0.018,0.009]));
  for(const side of [-1,1]){
    const origin:V3=[0,2.50,-1.04];
    head.push(faceDetail(headField,origin,[side*0.83,0.08,-0.56],0.105,0.125,0.032,'#252321',0.006));
    head.push(faceDetail(headField,origin,[side*0.80,0.20,-0.58],0.032,0.032,0.012,'#fff5dd',0.034));
    head.push(soft('#b16b36',[side*0.49,2.73,-0.79],[0.32,0.15,0.12],[0,side*0.16,side*0.43]));
    head.push(soft('#edc3a1',[side*0.51,2.75,-0.885],[0.23,0.10,0.046],[0,side*0.16,side*0.43]));
    const ivory='#eed9b8';
    head.push(...antler([[side*0.23,2.83,-0.95],[side*0.40,3.02,-0.89],[side*0.59,3.26,-0.81],[side*0.68,3.62,-0.76]],0.10,0.048,ivory));
    head.push(...antler([[side*0.40,3.05,-0.88],[side*0.30,3.25,-1.06],[side*0.28,3.46,-1.12]],0.07,0.038,ivory));
    head.push(...antler([[side*0.56,3.23,-0.82],[side*0.78,3.35,-0.90],[side*0.86,3.49,-0.94]],0.063,0.035,ivory));
  }
  const legs:Leg[]=[];
  for(const x of [-0.35,0.35])for(const z of [-0.62,0.65]){
    const back=z>0;
    const upper=ellipsoid(x,0.90,z,back?0.25:0.21,0.57,back?0.30:0.23);
    const lower=ellipsoid(x,0.42,z+(back?0.06:-0.01),0.135,0.42,0.14);
    const legField=union(upper,lower,0.14);
    const parts=[sculpt(legField,(_x,y)=>fur.clone().lerp(shade,(1-smoothstep(y,0.14,0.8))*0.42),[x-0.36,0.04,z-0.41],[x+0.36,1.55,z+0.41],0.105),
      {geometry:rbox(0.27,0.17,0.31,0.055),color:'#282a29',position:[x,0.085,z-0.035] as V3}];
    if(articulate)legs.push({parts,pivot:[x,1.30,z],phase:x*z>0?0:Math.PI});else body.push(...parts);
  }
  return {body,head,pivot:[0,2.31,-0.83],legs};
}
