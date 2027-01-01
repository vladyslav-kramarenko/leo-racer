import * as THREE from 'three';
import { createRng } from './random';

/** Distinct atmospheric layers for a fictional Lower Mainland suburb.
 * Continuous radial heightfields replace stacks of independent polygon hills.
 * Colours are shaded into the vertices so the horizon reads consistently in
 * all graphics modes, without extra texture fetches, lights or shadow passes. */
type Ridge = {
  radii: readonly number[];
  profile: readonly number[];
  height: number;
  seed: number;
  valley: number;
  base: string;
  summit: string;
};

const RIDGES: readonly Ridge[] = [
  // Far blue-grey coastal-range skyline. Lower and lighter toward the base.
  {radii:[188,197,207,216,224,232,239,245],profile:[0,.10,.34,.66,.91,1,.78,0],height:54,seed:1.4,valley:.18,base:'#cfdfdf',summit:'#7c9fb6'},
  // Middle ridge, more muted evergreen slopes and irregular foothills.
  {radii:[151,159,169,179,188,196,203,210],profile:[0,.13,.40,.76,1,.88,.45,0],height:33,seed:3.3,valley:.53,base:'#afc7b8',summit:'#789b90'},
  // Near rolling wooded foothills, with a clear valley along the roadway.
  {radii:[108,119,129,140,150,160,170,180],profile:[0,.14,.43,.82,1,.78,.29,0],height:19,seed:5.1,valley:.93,base:'#a5b98c',summit:'#74977b'},
];
const SEGMENTS=216;
const TAU=2*Math.PI;

/** Smooth large hills with coherent finer ridges rather than random faces. */
function skyline(ridge:Ridge,a:number):number {
  const k=ridge.seed;
  const broad=.62+.16*Math.sin(3*a+k)+.12*Math.cos(5*a-k*.73)+.09*Math.sin(9*a+k*1.37);
  const distant=ridge.valley<.2;
  const ridges=.04*Math.sin(17*a-k)+.025*Math.sin(29*a+k*.51)
    +(distant?.078*Math.pow(Math.abs(Math.sin(12*a+k)),3)+.035*Math.sin(37*a-k):0);
  // An open valley in both directions along the main road. The far mountain
  // layer remains visible ahead, but the close tree-covered slopes recede.
  const valley=1-ridge.valley*Math.exp(-Math.pow(Math.cos(a)/.24,2));
  return ridge.height*Math.max(.29,broad+ridges)*valley;
}

export function constructionRidgeHeight(layer:number,angle:number,radius:number):number {
  const ridge=RIDGES[layer];
  const r=ridge.radii;
  if(radius<r[0]||radius>r[r.length-1])return 0;
  let k=0;
  while(k<r.length-2&&radius>r[k+1])k++;
  const t=(radius-r[k])/(r[k+1]-r[k]);
  return skyline(ridge,angle)*THREE.MathUtils.lerp(ridge.profile[k],ridge.profile[k+1],t);
}

export function constructionHorizonGeometry():THREE.BufferGeometry {
  const positions:number[]=[],colors:number[]=[],indices:number[]=[];
  const push=(x:number,y:number,z:number,c:THREE.Color)=>{
    const index=positions.length/3;
    positions.push(x,y,z);colors.push(c.r,c.g,c.b);
    return index;
  };
  for(const [layer,ridge] of RIDGES.entries()){
    const base=new THREE.Color(ridge.base),summit=new THREE.Color(ridge.summit);
    const start=positions.length/3;
    // Smoothly varying colour creates a suggestion of valleys and folds.
    for(const [row,r] of ridge.radii.entries())for(let i=0;i<SEGMENTS;i++){
      const a=i/SEGMENTS*TAU,y=constructionRidgeHeight(layer,a,r);
      const t=ridge.profile[row];
      const fold=Math.sin(a*19+ridge.seed+row*.48)*.48+Math.cos(a*11-ridge.seed+row*.34)*.52;
      const gully=Math.pow(.5+.5*Math.sin(a*31+ridge.seed+row*.42),3);
      const rock=Math.max(0,Math.sin(a*13+ridge.seed-.8))*t*t;
      const flecks=Math.cos(a*43+row*1.65)*Math.sin(a*29-row*1.2);
      const color=base.clone().lerp(summit,Math.min(1,.12+t*.83));
      // More relief on the distant mountains; closer hills read as soft woodland.
      color.multiplyScalar(1+(.105+layer*.007)*fold+.046*flecks*t-.17*gully*t);
      if(layer===0)color.lerp(new THREE.Color('#b5c9d4'),rock*.24);
      push(Math.cos(a)*r,y-.05,Math.sin(a)*r,color);
    }
    for(let row=0;row<ridge.radii.length-1;row++)for(let i=0;i<SEGMENTS;i++){
      const a=start+row*SEGMENTS+i,b=start+row*SEGMENTS+(i+1)%SEGMENTS;
      const c=a+SEGMENTS,d=b+SEGMENTS;
      indices.push(a,b,c,b,d,c);
    }
  }
  // Multi-row evergreen forest. A compact original two-tier crown silhouette
  // at this distance is considerably cheaper than individual detailed trees.
  const random=createRng(20270101);
  const forest=[
    {layer:2,count:144,radius:139,spread:9,height:[4.5,8.2],colors:['#527e67','#6b9679','#5d8972']},
    {layer:2,count:160,radius:153,spread:7,height:[4.0,7.3],colors:['#648d74','#739982','#5f8c77']},
    {layer:2,count:200,radius:164,spread:6,height:[3.0,5.5],colors:['#638972','#709880','#5b846f']},
    {layer:1,count:330,radius:185,spread:9,height:[3.5,6.0],colors:['#819f94','#75988d','#8ca99b']},
    // Small distant trees fill the valley sides and obscure the transition
    // between the flat district and mountain foothills without closing the road.
    {layer:1,count:200,radius:169,spread:6,height:[2.6,4.7],colors:['#8aa99a','#91ad9c','#7d9d91']},
  ] as const;
  const conifer=(x:number,y:number,z:number,h:number,w:number,tone:THREE.Color,yaw:number,compact:boolean)=>{
    const sides=6;
    for(let tier=0;tier<2;tier++){
      const radius=w*(tier?.75:1),bottom=y+h*(tier?.42:.08),top=y+h*(tier?1:.77);
      const first=positions.length/3;
      if(compact){
        // Distinct tips at this distance matter more than detailed crown rings.
        for(let j=0;j<sides;j++){
          const theta=yaw+j/sides*TAU;
          push(x+Math.cos(theta)*radius,bottom,z+Math.sin(theta)*radius,tone.clone().multiplyScalar(.92+.05*Math.cos(theta-.7)));
        }
        const tip=push(x,top,z,tone.clone().multiplyScalar(1.09));
        for(let j=0;j<sides;j++)indices.push(first+j,tip,first+(j+1)%sides);
        continue;
      }
      for(let row=0;row<2;row++)for(let j=0;j<sides;j++){
        const theta=yaw+j/sides*TAU+row*.1;
        const r=radius*(row?.53:1);
        const c=tone.clone().multiplyScalar((row?1.03:.91)+.06*Math.cos(theta-.7));
        push(x+Math.cos(theta)*r,bottom+(top-bottom)*(row?.36:0),z+Math.sin(theta)*r,c);
      }
      const tip=push(x+Math.cos(yaw)*w*.10,top,z+Math.sin(yaw)*w*.10,tone.clone().multiplyScalar(1.1));
      for(let j=0;j<sides;j++){
        const n=(j+1)%sides,a=first+j,b=first+n,c=a+sides,d=b+sides;
        indices.push(a,c,b,b,c,d,c,tip,d);
      }
    }
  };
  for(const row of forest)for(let i=0;i<row.count;i++){
    const a=(i+random()*.8)/row.count*TAU;
    // Leave the foreground valley open for the route and reserve the quarry.
    if(Math.abs(Math.cos(a))<(row.layer===2?.22:row.radius===169?.055:.13))continue;
    const r=row.radius+(random()-.5)*row.spread*2;
    const y=constructionRidgeHeight(row.layer,a,r)-.24;
    const h=THREE.MathUtils.lerp(row.height[0],row.height[1],random());
    const w=h*(.17+random()*.09);
    conifer(Math.cos(a)*r,y,Math.sin(a)*r,h,w,new THREE.Color(row.colors[Math.floor(random()*row.colors.length)]),random()*TAU,row.radius>=164);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

export function constructionHorizon():THREE.Mesh {
  const mesh=new THREE.Mesh(constructionHorizonGeometry(),new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,fog:false}));
  mesh.name='construction-wooded-horizon';
  mesh.frustumCulled=false;
  return mesh;
}
