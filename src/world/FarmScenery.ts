import * as THREE from 'three';
import { CONFIG } from '../game/config';
import { buildColoredGeometry, type ColoredPart } from './geometry';
import { createRng } from './random';

/** Two overlapping rings of soft grassy hills, baked into one mesh. */
export function farmHills(): THREE.Mesh {
  const rng = createRng(42);
  const colors = ['#7da53d','#93b746','#a7bc47','#9ab64d','#c4bd55','#b0b947'];
  const parts: ColoredPart[] = [];
  for (let ring=0;ring<2;ring++) {
    const count=ring===0?22:18;
    for(let i=0;i<count;i++){
      const angle=2*Math.PI*(i+0.38*ring)/count+(rng()-0.5)*0.10;
      const distance=(ring===0?196:229)+rng()*8;
      const height=(ring===0?13:22)+rng()*12;
      parts.push({geometry:new THREE.SphereGeometry(1,32,16),color:colors[(i+ring*3)%colors.length],
        position:[Math.cos(angle)*distance,-1,Math.sin(angle)*distance],
        scale:[43+rng()*18,height,33+rng()*16],rotation:[0,rng()*Math.PI,0]});
    }
  }
  const mesh=new THREE.Mesh(buildColoredGeometry(parts,true),new THREE.MeshLambertMaterial({vertexColors:true,fog:false}));
  mesh.frustumCulled=false;
  return mesh;
}

/** A natural golden sun with a feathered atmospheric halo, baked into one texture. */
function sunTexture(): THREE.DataTexture {
  const size=128, pixels=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const r=Math.hypot((x+0.5)/size*2-1,(y+0.5)/size*2-1);
    const core=1-THREE.MathUtils.smoothstep(r,0.345,0.37);
    const halo=0.34*Math.exp(-Math.max(0,r-0.35)*5.4)*(1-THREE.MathUtils.smoothstep(r,0.78,1));
    const alpha=core+(1-core)*halo;
    const i=(y*size+x)*4;
    pixels[i]=255;
    pixels[i+1]=Math.round(204+38*core);
    pixels[i+2]=Math.round(120+54*core);
    pixels[i+3]=Math.round(255*alpha);
  }
  const t=new THREE.DataTexture(pixels,size,size,THREE.RGBAFormat);
  t.colorSpace=THREE.SRGBColorSpace;
  t.minFilter=t.magFilter=THREE.LinearFilter;
  t.needsUpdate=true;
  return t;
}

const sunLocal=new THREE.Vector3();
const SUN_DISTANCE=185;
/** Keep the sky ornament in view on portrait and landscape cameras, not the HUD. */
export function updateFarmSun(group: THREE.Group, camera: THREE.PerspectiveCamera): void {
  const sun=group.getObjectByName('farm-sun');
  if(!sun)return;
  const halfHeight=SUN_DISTANCE*Math.tan(THREE.MathUtils.degToRad(camera.fov*0.5))/camera.zoom;
  sunLocal.set(halfHeight*camera.aspect*0.53,halfHeight*0.64,-SUN_DISTANCE);
  sunLocal.applyQuaternion(camera.quaternion).add(camera.position).sub(group.position);
  sun.position.copy(sunLocal);
  const size=halfHeight*0.25;
  sun.scale.set(size,size,1);
}

/** Bright, gentle cloud forms and a small warm sun; no extra dynamic lights. */
export function farmSkyDecor(detailed=true): THREE.Group {
  const group=new THREE.Group();
  if(detailed){
  const rng=createRng(71);
  const parts:ColoredPart[]=[];
  for(let i=0;i<10;i++){
    const angle=2*Math.PI*i/10+0.2, radius=CONFIG.camera.far*0.69;
    const x=Math.cos(angle)*radius,z=Math.sin(angle)*radius,y=45+rng()*24;
    for(let j=0;j<7;j++){
      const dx=(j-3)*3.4;
      parts.push({geometry:new THREE.SphereGeometry(1,16,10),color:'#fffdfa',
        position:[x+dx,y+Math.sin(j*0.9)*2,z+Math.cos(j*1.8)*1.6],
        scale:[5.3+rng()*2,3.1+rng()*2.2,4.2+rng()*1.5]});
    }
  }
  const g=buildColoredGeometry(parts,true),n=g.getAttribute('normal'),c=g.getAttribute('color');
  for(let i=0;i<c.count;i++){
    const t=0.80+0.20*Math.max(0,n.getY(i)*0.75-n.getX(i)*0.25);
    c.setXYZ(i,c.getX(i)*t,c.getY(i)*t,c.getZ(i)*t);
  }
  group.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,fog:false})));
  }
  const sun=new THREE.Sprite(new THREE.SpriteMaterial({map:sunTexture(),color:'#ffffff',transparent:true,
    depthWrite:false,depthTest:true,fog:false,toneMapped:false}));
  sun.name='farm-sun';
  sun.position.set(25,36,-185);
  sun.scale.set(25,25,1);
  group.add(sun);
  return group;
}
