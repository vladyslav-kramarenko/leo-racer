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

/** Bright, gentle cloud forms and a small warm sun; no extra dynamic lights. */
export function farmSkyDecor(): THREE.Group {
  const group=new THREE.Group();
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
  const sun=new THREE.Mesh(new THREE.SphereGeometry(5.6,20,12),new THREE.MeshBasicMaterial({color:'#fff0ae',fog:false,toneMapped:false}));
  sun.position.set(78,90,-180);
  group.add(sun);
  return group;
}
