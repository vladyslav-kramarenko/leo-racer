import * as THREE from 'three';
import { CONFIG } from '../game/config';
import type { RoadGenerator } from './RoadGenerator';
import { box, buildColoredGeometry, cone, cyl, ico, prism, type ColoredPart } from './geometry';
import type { TrafficManager } from '../traffic/TrafficManager';

import { CONSTRUCTION_BLOCKS, DISTRICT_CYCLE, districtIndex, districtKind, type ConstructionBlock, type ConstructionLot } from './constructionPlan';
export { districtKind, districtReserved } from './constructionPlan';

const CROSS_SPEED = 8;
const STOP_X = 13;
const ROAD_END = 60;
const CLEAR_TIME = 2 * STOP_X / CROSS_SPEED + .35;
export interface JunctionTraffic {
  active: boolean;
  s: number;
  speed: number;
  halfLength: number;
}

/** Main roadway always has priority, including a stationary/braking player
 * that can accelerate. Cars wait on the side road until the entire crossing
 * interval plus bumper clearance is free. The main route never changes. */
export function junctionGapClear(s: number, bus: { s: number; speed: number }, traffic: readonly JunctionTraffic[]): boolean {
  const ds = s - bus.s;
  // Allow maximum forward acceleration during the crossing, not just current velocity.
  const reach = Math.max(0, bus.speed) * CLEAR_TIME + .5 * CONFIG.driving.acceleration * CLEAR_TIME ** 2;
  if (ds >= -17 && ds <= 17 + reach) return false;
  return !traffic.some(v => {
    if (!v.active) return false;
    const gap = s - v.s;
    const clearance = 12 + v.halfLength;
    return Math.abs(gap) <= clearance || (gap * v.speed > 0 && Math.abs(gap) <= clearance + Math.abs(v.speed) * CLEAR_TIME);
  });
}

const WALLS = ['#dcdcd1','#aabfbb','#a9a5a1','#e4c7a1','#a6b4c4'];
const ROOFS = ['#546369','#6f7276','#554d49','#3e535d'];
const LAWN = '#88a956';
const WALK = '#d3d0c3';
const WINDOW = '#587b8a';

function districtGeometry(block: ConstructionBlock, variant: number): THREE.BufferGeometry {
  const parts: ColoredPart[] = [];
  const b = (x: number,y: number,z: number,w: number,h: number,d: number,color: string,ry=0) =>
    parts.push({geometry:box(w,h,d),color,position:[x,y,z],rotation:[0,ry,0]});
  const tree = (x:number,z:number,size:number,fir:boolean) => {
    b(x,size*.28,z,.10*size,size*.56,.10*size,'#77644e');
    if (fir) for(let n=0;n<3;n++) parts.push({geometry:cone(size*(.38-n*.075),size*.67,7),color:['#3f7654','#4b8459','#598f61'][n],position:[x,size*(.49+n*.24),z]});
    else {
      parts.push({geometry:ico(size*.40,1),color:'#6c9e59',position:[x,size*.83,z],scale:[1,1.15,.92]});
      parts.push({geometry:ico(size*.25,0),color:'#7aab62',position:[x+size*.20,size*.91,z-size*.1]});
    }
  };
  // Front façades face the main road: separate garage/front doors, framed
  // windows, contrasting siding and pitched roofs. Merge into one static mesh.
  const house = (x:number,z:number,side:number,n:number,townhouse:boolean) => {
    const yaw=side*Math.PI/2; // local front -Z points towards the road
    const w=townhouse?9.2:7.5, d=townhouse?8:8.6, h=townhouse?6.5:5.3;
    const color=WALLS[(n+variant)%WALLS.length], roof=ROOFS[(n+variant)%ROOFS.length];
    const local=(lx:number,y:number,lz:number,ww:number,hh:number,dd:number,c:string)=>
      b(x+Math.sin(yaw)*lz+Math.cos(yaw)*lx,y,z+Math.cos(yaw)*lz-Math.sin(yaw)*lx,ww,hh,dd,c,yaw);
    local(0,h/2,0,w,h,d,color);
    local(0,.25,0,w+.22,.5,d+.22,'#b8b4aa');
    // Contrasting entry bay and stone base suggest contemporary suburban infill.
    local(w*.30,h*.5,-d/2-.015,w*.33,h-.48,.045,n%2?'#74878a':'#b8aa96');
    local(-w*.3,.48,-d/2-.022,w*.30,.58,.05,'#a29e91');
    parts.push({geometry:prism(w+.55,1.85,d+.65),color:roof,position:[x,h,z],rotation:[0,yaw,0]});
    local(0,h-.08,0,w+.55,.16,d+.65,'#e9e5d7');
    // Two upper windows per home, ground floor garage with panel seams.
    for (const lx of [-w*.27,w*.27]) {
      for(const y of [h*.76]) {
        local(lx,y,-d/2-.035,1.72,1.45,.075,'#f7f4e7');
        local(lx,y,-d/2-.085,1.49,1.21,.045,WINDOW);
        local(lx,y,-d/2-.116,.07,1.21,.025,'#e1e3dc');
      }
      local(lx,h*.74,d/2+.035,1.45,1.22,.075,'#f2e9d9');
      local(lx,h*.74,d/2+.085,1.23,1.0,.04,WINDOW);
    }
    local(-w*.2,1.45,-d/2-.05,3.0,2.28,.08,'#ece8dc');
    local(-w*.2,1.45,-d/2-.10,2.7,2.05,.06,'#b8bcb8');
    for(let i=0;i<3;i++)local(-w*.2,.93+i*.53,-d/2-.14,2.61,.045,.02,'#929e9e');
    local(w*.30,1.35,-d/2-.055,.98,2.24,.09,'#f0e6d6');
    local(w*.30,1.35,-d/2-.12,.8,2.08,.05,'#526d70');
    local(w*.30,.17,-d/2-.48,1.55,.30,1.05,WALK);
    local(w*.30,2.7,-d/2-.40,1.72,.18,1.1,roof);
    local(-w*.2,.06,-d/2-2.08,3.25,.08,4.1,'#bfc0ba');
    local(w*.30,.07,-d/2-2.12,1.12,.08,4.0,WALK);
    // Side window, horizontal cladding break and chimney.
    local(0,h*.45,0,w+.08,.13,d+.08,'#ece5d7');
    local(0,h*.72,0,w+.08,.12,d+.08,'#ece5d7');
    local(-w/2-.04,h*.63,.5,.08,1.33,1.4,'#e7e4d8');
    local(-w/2-.10,h*.63,.5,.05,1.08,1.17,WINDOW);
    local(w*.25,h+1.4,d*.22,.72,1.8,.74,'#756f66');
  };

  const dirt='#b99b77', fence='#62777a', asphalt='#66696c', concrete='#c2c3b8';
  // All parcel frontage is served by the same road-relative public sidewalk.
  // Local driveways cross it only at a deliberate access gap.
  const drive=(side:number,z:number,width=4,depth=15)=>{
    b(side*(6.45+depth/2),.068,z,depth,.074,width,asphalt);
  };
  const lawn=(side:number,z=0,len=38)=>b(side*29,.012,z,36,.022,len,LAWN);
  const site=(side:number,gate=12,soil=true)=>{
    if(soil)b(side*31,.013,0,36,.024,36,dirt);
    drive(side,gate,4.6,16.8);
    const x=side*12.3;
    // Clearly delimited lots: short site hoarding with open vehicle access;
    // rear and return boundaries don't obscure the machinery.
    for(let z=-16;z<=16;z+=4) {
      if(Math.abs(z-gate)<3.1)continue;
      b(x,.75,z,.15,1.5,.15,fence);
      if(z<16&&Math.abs(z+2-gate)>2.7) {
        b(x,.58,z+2,.12,.89,3.9,'#9da9a3');
        b(x,1.18,z+2,.13,.12,3.9,fence);
      }
    }
    for(const z of [-18,18]) {
      b(side*24,1.04,z,23,.10,.10,fence);
      b(side*24,.50,z,23,.10,.10,fence);
      for(let k=0;k<5;k++)b(side*(13+k*5.4),.7,z,.11,1.4,.11,fence);
    }
    // Orange safety markers around the access, rather than a line all the way
    // down the public road.
    for(const z of [gate-2.8,gate+2.8]) {
      b(side*11.7,.045,z,.47,.09,.47,'#424c4d');
      parts.push({geometry:cone(.21,.68,8),color:'#f09b32',position:[side*11.7,.38,z]});
    }
  };
  const playground=(side:number,z:number)=>{
    const x=side*17.6;
    b(x,.07,z,10.6,.11,14.0,'#cbb887');
    b(x,.14,z,9.8,.035,13.2,'#75aaa5');
    // Slide tower: red roof, yellow chute and a ladder; swing frame and bench.
    const px=x-side*2.0,pz=z-2.1;
    for(const dx of [-.9,.9])for(const dz of [-.75,.75])b(px+dx,1.1,pz+dz,.16,2.2,.16,'#427890');
    b(px,1.55,pz,2.0,.15,1.8,'#e8a63c');
    parts.push({geometry:prism(2.5,.75,2.2),color:'#d8674e',position:[px,2.45,pz]});
    // Sloped chute slopes down towards the lawn, not toward the street.
    parts.push({geometry:box(.92,.14,3.2),color:'#ebbc40',position:[px,1.0,pz+2.13],rotation:[.53,0,0]});
    for(const dx of [-.51,.51])parts.push({geometry:box(.10,.24,3.2),color:'#e6a632',position:[px+dx,1.10,pz+2.13],rotation:[.53,0,0]});
    for(const dx of [-.47,.47])b(px+dx,.86,pz-1.05,.10,1.72,.10,'#507c87');
    for(let i=0;i<5;i++)b(px,.22+i*.31,pz-1.05,1.0,.09,.12,'#e8b445');
    const sx=x+side*2.0,sz=z+3.3;
    for(const dz of [-1.9,1.9])for(const dx of [-.78,.78])parts.push({geometry:box(.12,2.65,.12),color:'#648496',position:[sx+dx*.5,1.30,sz+dz],rotation:[0,0,dx*.35]});
    b(sx,2.56,sz,.14,.14,4.2,'#648496');
    for(const dz of [-.95,.95]) {
      for(const k of [-.33,.33])b(sx,1.50,sz+dz+k,.055,1.92,.055,'#58636a');
      b(sx,.54,sz+dz,.58,.12,.82,'#df6750');
    }
    b(x+side*4.15,.55,z-4.8,.53,.12,2.2,'#825b3e');
    for(const dz of [-5.6,-4])b(x+side*4.15,.27,z+dz,.14,.55,.14,'#51666c');
    // Low courtyard boundary with a wide opening to the entrance path.
    for(const dz of [-7.2,7.2])b(x,.40,z+dz,10.6,.52,.13,'#7c9a73');
  };
  const waterPlaza=(side:number,z:number)=>{
    const x=side*17.6;
    b(x,.051,z,11.8,.07,14.6,WALK);
    const round=(r1:number,r2:number,y:number,h:number,c:string,segments=24)=>
      parts.push({geometry:cyl(r1,r2,h,segments),color:c,position:[x,y,z]});
    round(4.45,4.7,.20,.36,'#a5abab');
    round(4.28,4.28,.395,.08,'#489da9');
    parts.push({geometry:new THREE.TorusGeometry(4.29,.205,6,32),color:'#dedbd0',position:[x,.51,z],rotation:[Math.PI/2,0,0]});
    round(.75,1.25,.63,.48,'#d6d3c8',16);
    round(.75,.68,1.06,.5,'#b3b6ae',16);
    round(1.3,.67,1.29,.24,'#d9d9cc',20);
    round(1.19,1.19,1.435,.045,'#70bbc6',20);
    // Low planted borders, benches and a clear path from the public sidewalk.
    for(const dz of [-6.35,6.35]) {
      b(x,.15,z+dz,9.6,.24,.8,'#aaa89a');
      b(x,.32,z+dz,9.4,.16,.64,'#648d57');
      for(let i=0;i<5;i++)parts.push({geometry:ico(.27,0),color:i%2?'#ddad6e':'#e6b0a3',position:[x-3.5+i*1.75,.52,z+dz]});
    }
    for(const dz of [-4.9,4.9]) {
      b(x+side*4.6,.55,z+dz,.59,.13,2.0,'#8a6b48');
      for(const k of [-.7,.7])b(x+side*4.6,.27,z+dz+k,.16,.55,.16,'#67787a');
    }
  };
  const pondPark=(side:number)=>{
    const x=side*22;
    lawn(side);
    parts.push({geometry:cyl(5.8,5.9,.12,24),color:'#b5b99c',position:[x,.08,0],scale:[1,1,1.37]});
    parts.push({geometry:cyl(5.45,5.45,.04,24),color:'#509aa3',position:[x,.15,0],scale:[1,1,1.36]});
    for(let i=0;i<7;i++){
      const a=i*Math.PI*2/7;
      parts.push({geometry:ico(.52,0),color:'#a2a7a0',position:[x+5.48*Math.cos(a),.25,7.45*Math.sin(a)],scale:[1.3,.6,.8]});
    }
    for(let i=0;i<5;i++){
      const dx=(i-2)*.42;
      b(x+dx,.43,6.7,.08,.78,.08,'#507a57');
      b(x+dx,.86,6.7,.15,.30,.15,'#9c7d55');
    }
    b(side*13.5,.052,0,4.7,.07,18,WALK);
    tree(side*16,-11,4.1,false);tree(side*31,10,5.0,false);
  };
  const apartment=(side:number,z:number,floors:number,courtyard:'play'|'water'|'parking')=>{
    const park=courtyard!=='parking';
    const x=side*(park?33:28),w=park?17.5:18.0,d=park?14.5:14.0,h=floors*2.65+1.0;
    const yaw=side*Math.PI/2;
    const local=(lx:number,y:number,lz:number,ww:number,hh:number,dd:number,c:string)=>
      b(x+Math.sin(yaw)*lz+Math.cos(yaw)*lx,y,z+Math.cos(yaw)*lz-Math.sin(yaw)*lx,ww,hh,dd,c,yaw);
    const wall=WALLS[(variant+floors)%WALLS.length], glass='#5e8799', trim='#e1ddd0', balcony='#c7d6d8';
    local(0,h/2,0,w,h,d,wall);
    local(0,.40,0,w+.38,.8,d+.35,'#a9ada7');
    local(-w*.33,h/2,-d/2-.06,w*.24,h,.12,'#697f84');
    local(w*.31,h/2,-d/2-.07,w*.18,h,.14,'#b5a99a');
    // Long glazing strips per storey with mullions and inset balconies. Real
    // floor count reads from the road without a high-poly window grid.
    for(let i=0;i<floors;i++) {
      const y=2.0+i*2.65;
      for(const lx of [-w*.30,0,w*.30]) {
        local(lx,y,-d/2-.09,w*.19,1.55,.08,glass);
        local(lx,y,-d/2-.145,.09,1.55,.035,trim);
      }
      // One contrasting projecting balcony bay and strip windows at both sides.
      local(w*.08,y-.78,-d/2-.54,w*.29,.17,1.14,trim);
      local(w*.08,y-.40,-d/2-1.04,w*.29,.57,.06,balcony);
      for(const face of [-1,1]) {
        local(face*(w/2+.05),y,0,.10,1.40,d*.65,glass);
        local(face*(w/2+.11),y,0,.05,1.40,.10,trim);
      }
      local(0,y,d/2+.055,w*.62,1.37,.10,glass);
    }
    local(0,h+.10,0,w+.45,.24,d+.48,trim);
    local(w*.18,h+.85,d*.17,w*.31,1.4,d*.38,'#667b81');
    local(0,1.35,-d/2-.11,2.2,2.5,.12,'#375967');
    local(0,2.9,-d/2-1.1,3.6,.20,2.2,'#526971');
    local(0,.10,-d/2-1.3,4.0,.17,2.6,concrete);
    if(park) {
      if(courtyard==='play')playground(side,z+1);else waterPlaza(side,z);
      b(side*24,.055,z-8.6,9,.06,1.7,WALK);
      tree(side*15,z-11,3.8,false);tree(side*23,z+11,4.5,false);
    } else {
      drive(side,z+12,4.3,18);
      b(side*17,.04,z+11,13,.05,5.4,asphalt);
      for(let k=0;k<3;k++)b(side*(13+k*3.9),.073,z+11,.09,.009,4.6,'#f0ede2');
      tree(side*15,z-12,4.4,false);
    }
  };
  const timber=(side:number,z:number,floors:number,halfClosed:boolean)=>{
    const x=side*29,w=18,d=11,fh=2.8;
    b(x,.15,z,d,.30,w,concrete);
    for(let f=0;f<floors;f++) {
      const y=.3+f*fh;
      b(x,y+.06,z,d,.16,w,'#cfa776');
      for(const dx of [-5,0,5])for(const dz of [-8,-4,0,4,8])b(x+dx,y+fh*.5,z+dz,.28,fh,.28,'#c69b65');
      for(const dx of [-5,0,5])b(x+dx,y+fh-.10,z,.25,.20,w,'#b98d5e');
      for(const dz of [-8,-4,0,4,8])b(x,y+fh-.10,z+dz,d,.20,.25,'#c69b65');
      if(halfClosed&&f===0) {
        b(x+side*5.3,y+1.4,z, .15,2.8,w,'#d0b58b');
        b(x-side*5.3,y+1.4,z-4,.15,2.8,7.6,'#b9c0b9');
        b(x-side*5.42,y+1.85,z-4,.08,1.15,2.4,WINDOW);
      }
    }
    const roofY=.3+floors*fh;
    // Exposed triangular roof trusses add a recognizably residential silhouette.
    for(const dz of [-8,-4,0,4,8])for(const dx of [-1,1]) {
      parts.push({geometry:box(5.9,.22,.24),color:'#ba8a59',position:[x+dx*2.65,roofY+1.05,z+dz],rotation:[0,0,dx*-.39]});
    }
    if(halfClosed)b(x+side*2.55,roofY+1.1,z-4,5.7,.19,8.8,'#6d7475',0);
    // Two neatly stacked pallets along the edge of the yard.
    for(const dz of [-12,12])for(let i=0;i<3;i++)b(side*19,.16+i*.21,z+dz,2.9,.18,1.1,'#cda16a');
  };
  const towerFrame=(side:number,z:number)=>{
    const x=side*31,w=17,d=15,fh=2.8,floors=10;
    b(x,.18,z,d+.5,.36,w+.5,concrete);
    // Recessed elevator/stair core and open structural grid; each exposed
    // slab has a clear silhouette. Lower floors start to receive cladding.
    b(x+side*1.4,floors*fh*.5,z,4.6,floors*fh,5.2,'#a4aaa6');
    for(let f=0;f<floors;f++) {
      const y=.36+f*fh;
      b(x,y+.12,z,d,.24,w,f%2?'#c8c8bc':'#b9bcb4');
      for(const dx of [-6.6,6.6])for(const dz of [-7.4,0,7.4])b(x+dx,y+fh*.5,z+dz,.49,fh,.49,'#c9c9bf');
      if(f<3) {
        b(x-side*7.55,y+1.38,z-3.8,.14,2.25,7.6,'#b6b3a4');
        b(x-side*7.66,y+1.50,z-3.8,.09,1.4,5.5,'#648391');
      } else {
        // Edge protection on the open side keeps ten exposed floors legible.
        b(x-side*7.55,y+1.0,z,.07,.10,w,'#d39b43');
        for(const dz of [-8,-2.7,2.7,8])b(x-side*7.55,y+.61,z+dz,.08,.94,.08,'#d39b43');
      }
    }
    const top=.36+floors*fh;
    b(x,top,z,d,.25,w,'#b9bcb4');
    for(const dx of [-6.6,6.6])for(const dz of [-7.4,0,7.4])b(x+dx,top+.65,z+dz,.32,1.3,.32,'#9c9185');
  };
  const lot=(kind:ConstructionLot,side:number)=>{
    if(kind==='quarry') {
      // Original Sculta quarry occupies this whole three-chunk work site.
      // Do not cover its floor or place homes, trees or fences in its envelope.
      return;
    }
    if(kind==='townhomes') {
      lawn(side);
      for(const [i,z] of [-12,0,12].entries()) {
        house(side*(i%2?22:20),z,side,i+(side===1?2:0),i!==1);
        tree(side*13,z+4,3.4+i*.25,false);
        drive(side,z-2,3.1,10.4);
      }
    } else if(kind==='towerPark'||kind==='towerWater'||kind==='midriseWater'||kind==='midrise') {
      lawn(side);apartment(side,0,kind==='towerPark'||kind==='towerWater'?12:5,kind==='towerPark'?'play':kind==='midrise'?'parking':'water');
    } else if(kind==='pondPark') {
      pondPark(side);
    } else if(kind==='townBuild') {
      site(side,12);if(variant!==1)timber(side,0,3,true);
    } else if(kind==='towerBuild') {
      site(side,12);towerFrame(side,0);
    } else if(kind==='towerYard') {
      site(side,-11);
      for(const z of [-12,0,12])for(let n=0;n<3;n++)b(side*36,.20+n*.40,z,5.3,.36,1.5,'#bca991');
      b(side*31,1.2,11,3.4,2.4,7.5,'#667f85');
    } else if(kind==='foundation') {
      site(side,12);
      b(side*29,.13,-2,13.5,.26,18.5,'#b9a689');
      for(const dx of [-6,6])b(side*29+dx,.55,-2,.34,1.1,18.5,concrete);
      for(const dz of [-9,9])b(side*29,.55,-2+dz,12,.34,.36,concrete);
      for(const dz of [-8,-3,3,8])for(const dx of [-5.7,5.7])b(side*29+dx,.72,-2+dz,.09,1.5,.09,'#94724d');
    } else if(kind==='trench') {
      // Open terrain cutout belongs to the existing Sculta trench. No soil
      // overlay here: the hole must remain open and the buried pipe visible.
      b(side*35,.012,0,23,.022,36,dirt);
      for(const z of [-16,16])b(side*23,.8,z,16,.10,.12,fence);
    } else if(kind==='service') {
      site(side,12);
      b(side*33,2.3,-2,13,4.6,20,'#a2aca7');
      b(side*33,4.69,-2,13.4,.24,20.4,'#566a70');
      for(const z of [-7,3]) {
        b(side*26.45,1.55,z,.12,3.1,5.2,'#d3d3c8');
        b(side*26.36,1.55,z,.06,2.8,4.8,'#7b8989');
      }
    } else {
      for(let i=0;i<4;i++)tree(side*(22+i*6),-13+i*8,5.5+i,true);
    }
    // A continuous tree belt behind the lots softens the mountain horizon.
    for(const [i,z] of [-13,0,13].entries()) tree(side*(53+i*4),z,8.5+i*1.2,true);
  };

  if(block!=='junction') {
    lot(block[0],-1);lot(block[1],1);
  } else {
    // Small landscaped corner parks, not standalone houses in the road reserve.
    for(const side of [-1,1])for(const z of [-13,13]) {
      b(side*29,.013,z,36,.025,11.8,LAWN);
      tree(side*17,z,4.2,false);tree(side*38,z,8.8,true);
      tree(side*49,z,9.8,true);
    }
  }

  if(block==='junction') {
    // The intersection overlays the main road markings only in the conflict
    // area. Side road ends behind the neighborhood's distant trees.
    b(0,.078,0,ROAD_END*2,.064,9.6,'#5a5e66');
    for(const side of [-1,1]) {
      b(side*34,.078,5.45,52,.064,1.35,WALK);
      b(side*34,.078,-5.45,52,.064,1.35,WALK);
      for(let x=15;x<58;x+=6)b(side*x,.115,0,2.2,.011,.12,'#e6c450');
      // Stop bars on the right-hand approach lane, beyond the bus shoulder.
      b(side*10,.115,-side*2.35,.28,.012,4.3,'#faf8e8');
      for(let j=0;j<6;j++)b(side*7.75,.117,-3.85+j*1.54,.9,.012,.69,'#f1eee3');
      const x=side*10.35,z=-side*5.25;
      b(x,1.47,z,.12,2.94,.12,'#707e82');
      parts.push({geometry:cyl(.44,.44,.1,8),color:'#f4eee2',position:[x,3.0,z],rotation:[0,0,Math.PI/2]});
      parts.push({geometry:cyl(.38,.38,.12,8),color:'#c94435',position:[x+side*.025,3.0,z],rotation:[0,0,Math.PI/2]});
      // A small street lamp on each corner.
      const lx=side*12.2,lz=side*6.9;
      b(lx,2.4,lz,.17,4.8,.17,'#737e81');b(lx,4.7,lz-side*.7,.14,.18,1.5,'#737e81');
      b(lx,4.64,lz-side*1.42,.38,.14,.53,'#e8d9ad');
    }
  }
  return buildColoredGeometry(parts);
}

// One shared low-poly stream mesh; animated as a gentle fountain, with no
// particle system, transparency pass, simulation or per-frame allocation.
function fountainStreams():THREE.BufferGeometry {
  const parts:ColoredPart[]=[];
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3,points=[];
    for(let j=0;j<=8;j++){
      const t=j/8,r=.18+3.35*t;
      points.push(new THREE.Vector3(Math.cos(a)*r,1.02*(1-t)+2.6*4*t*(1-t)-.19*t,Math.sin(a)*r));
    }
    parts.push({geometry:new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),12,.055,5,false),color:'#a5e1e8'});
  }
  parts.push({geometry:cyl(.065,.115,2.40,8),color:'#b6edf1',position:[0,1.77,0]});
  return buildColoredGeometry(parts);
}

interface DistrictSlot {
  root: THREE.Group;
  scenery: THREE.Mesh;
  car: THREE.Mesh;
  fountain: THREE.Mesh;
  index: number;
  kind: ReturnType<typeof districtKind> | null;
  x: number;
  direction: number;
  stage: 'approach' | 'wait' | 'cross' | 'exit';
  timer: number;
}

/** Fixed slot pool follows ChunkManager, with shared static house meshes and
 * one reused crossing vehicle per junction. No model imports or geometry
 * allocation in the frame loop. */
export class ConstructionDistrict {
  readonly group=new THREE.Group();
  private readonly slots: DistrictSlot[]=[];
  private readonly staticMeshes:THREE.BufferGeometry[]=[];
  private readonly material=new THREE.MeshLambertMaterial({vertexColors:true});
  private readonly streams=fountainStreams();
  private waterTime=0;
  constructor(private readonly road: RoadGenerator, slots:number) {
    for(const [i,block] of CONSTRUCTION_BLOCKS.entries()) this.staticMeshes.push(districtGeometry(block,i));
    for(let i=0;i<slots;i++) {
      const root=new THREE.Group();
      const scenery=new THREE.Mesh(undefined,this.material);
      const car=new THREE.Mesh(undefined,this.material);
      const fountain=new THREE.Mesh(this.streams,this.material);
      car.visible=false;fountain.visible=false;root.visible=false;root.add(scenery,car,fountain);this.group.add(root);
      this.slots.push({root,scenery,car,fountain,index:0,kind:null,x:0,direction:1,stage:'approach',timer:0});
    }
  }
  assign(slot:number,index:number):void {
    const v=this.slots[slot];
    v.index=index;v.kind=districtKind(index);v.root.visible=v.kind!==null;v.car.visible=false;
    const f=this.road.frame((index+.5)*CONFIG.world.chunkLength);
    v.root.position.set(f.x,0,f.z);v.root.rotation.y=-f.heading;
    v.scenery.geometry=this.staticMeshes[districtIndex(index)];
    const block=CONSTRUCTION_BLOCKS[districtIndex(index)];
    const waterSide=block==='junction'?-1:block.findIndex(lot=>lot==='towerWater'||lot==='midriseWater');
    v.fountain.visible=waterSide!==-1;
    if(v.fountain.visible)v.fountain.position.set(waterSide===0?-17.6:17.6,.58,0);
    v.direction=((Math.floor(index/DISTRICT_CYCLE)+Math.floor(districtIndex(index)/4))%2+2)%2===0?1:-1;
    v.x=-v.direction*ROAD_END;v.stage='approach';v.timer=0;
  }
  spawnClear(s:number):boolean {
    return this.slots.every(v=>v.kind!=='junction'||v.stage!=='cross'||Math.abs(s-(v.index+.5)*CONFIG.world.chunkLength)>65);
  }
  update(dt:number,bus:{s:number;speed:number},traffic:TrafficManager):void {
    this.waterTime=(this.waterTime+dt)%1000;
    for(const v of this.slots) {
      if(v.fountain.visible){
        v.fountain.scale.y=1+.07*Math.sin(this.waterTime*3+v.index);
        v.fountain.rotation.y=.13*Math.sin(this.waterTime*.8+v.index);
      }
      if(v.kind!=='junction')continue;
      const s=(v.index+.5)*CONFIG.world.chunkLength;
      // Spawn only within the visible approach. The density setting also
      // governs these vehicles; the main traffic pool remains unchanged.
      if(traffic.getDensity()==='off'||Math.abs(s-bus.s)>140) {
        v.car.visible=false;v.x=-v.direction*ROAD_END;v.stage='approach';v.timer=0;continue;
      }
      if(!v.car.visible) {
        const model=traffic.crossingGeometry(v.direction>0?'car':'pickup',v.index);
        if(!model)continue;
        v.car.geometry=model;v.car.visible=true;
      }
      if(v.stage==='approach') {
        v.x+=v.direction*Math.min(CROSS_SPEED*dt,Math.abs(v.x+v.direction*STOP_X));
        if(Math.abs(v.x+v.direction*STOP_X)<.01) {v.stage='wait';v.timer=.65;}
      } else if(v.stage==='wait') {
        v.timer-=dt;
        if(v.timer<=0&&junctionGapClear(s,bus,traffic.vehicleMotions))v.stage='cross';
      } else if(v.stage==='cross') {
        v.x+=v.direction*CROSS_SPEED*dt;
        if(v.x*v.direction>=STOP_X)v.stage='exit';
      } else {
        v.x+=v.direction*CROSS_SPEED*dt;
        if(v.x*v.direction>=ROAD_END) {
          v.direction*=-1;v.x=-v.direction*ROAD_END;v.stage='approach';v.car.visible=false;
        }
      }
      v.car.position.set(v.x,.115,v.direction*2.35);v.car.rotation.y=-v.direction*Math.PI/2;
    }
  }
}
