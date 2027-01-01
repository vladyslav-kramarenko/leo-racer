import * as THREE from 'three';
import { CONFIG } from '../game/config';
import type { RoadGenerator } from './RoadGenerator';
import { box, buildColoredGeometry, cone, cyl, ico, prism, type ColoredPart } from './geometry';
import type { TrafficManager } from '../traffic/TrafficManager';

// Fictional Lower Mainland suburb: finished blocks alternate with active work sites.
// Leave the existing quarry (1) and trench (3) slots and their approaches intact.
const cycle = (index: number) => ((index % 8) + 8) % 8;
export function districtKind(index: number): 'entry' | 'homes' | 'junction' | 'backdrop' {
  switch (cycle(index)) {
    case 0: return 'entry';
    case 5: return 'homes';
    case 6: return 'junction';
    case 7: return 'homes';
    default: return 'backdrop';
  }
}

export function districtReserved(index: number): boolean { return districtKind(index) !== 'backdrop'; }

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

function districtGeometry(kind: NonNullable<ReturnType<typeof districtKind>>, variant: number): THREE.BufferGeometry {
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

  if(kind==='backdrop') {
    for(const side of [-1,1]) for(let i=0;i<6;i++) {
      const x=side*(71+(i%2)*13+variant*4),z=-17+i*6.8;
      tree(x,z,10+(i*3+variant)%7,true);
    }
    return buildColoredGeometry(parts);
  }
  for (const side of kind==='entry'?[-1]:[-1,1]) {
    // District ground, footway and back row of mature evergreens; keep clear
    // of the crossing strip and of the original shoulder.
    const sections=kind==='junction'?[-13,13]:[0];
    for(const z of sections) {
      const length=kind==='junction'?13.5:38;
      b(side*28,.014,z,42,.025,length,LAWN);
      b(side*9.5,.07,z,1.9,.12,length,WALK);
      b(side*8.42,.085,z,.23,.15,length,'#b0ada2');
      if(kind==='junction') {
        house(side*21,z,side,(side===1?2:0)+(z>0?1:0),true);
        house(side*34,z,side,3+(z>0?1:0),false);
        tree(side*43,z,9,true);tree(side*48,z+2,7,true);
      } else {
        for (const [i,zz] of [-12,0,12].entries()) {
          house(side*(i%2?22:19),zz,side,i+(side===1?2:0),kind==='homes'&&i!==1);
          tree(side*13,zz+4,3.6+i*.4,false);
          tree(side*(38+i*3),zz,8.5+i,true);
        }
        tree(side*44,-17,9.4,true);tree(side*45,17,8,true);
      }
    }
  }

  if(kind==='junction') {
    // The intersection overlays the main road markings only in the conflict
    // area. Side road ends behind the neighborhood's distant trees.
    b(0,.047,0,ROAD_END*2,.055,9.6,'#5a5e66');
    for(const side of [-1,1]) {
      b(side*34,.045,5.45,52,.065,1.35,WALK);
      b(side*34,.045,-5.45,52,.065,1.35,WALK);
      for(let x=15;x<58;x+=6)b(side*x,.082,0,2.2,.011,.12,'#e6c450');
      // Stop bars on the right-hand approach lane, beyond the bus shoulder.
      b(side*10,.084,-side*2.35,.28,.012,4.3,'#faf8e8');
      for(let j=0;j<6;j++)b(side*7.75,.086,-3.85+j*1.54,.9,.012,.69,'#f1eee3');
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

interface DistrictSlot {
  root: THREE.Group;
  scenery: THREE.Mesh;
  car: THREE.Mesh;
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
  private readonly staticMeshes=new Map<string,THREE.BufferGeometry>();
  private readonly material=new THREE.MeshLambertMaterial({vertexColors:true});
  constructor(private readonly road: RoadGenerator, slots:number) {
    for(const kind of ['entry','homes','junction','backdrop'] as const) for(let v=0;v<2;v++)
      this.staticMeshes.set(kind+v,districtGeometry(kind,v));
    for(let i=0;i<slots;i++) {
      const root=new THREE.Group();
      const scenery=new THREE.Mesh(undefined,this.material);
      const car=new THREE.Mesh(undefined,this.material);
      car.visible=false;root.visible=false;root.add(scenery,car);this.group.add(root);
      this.slots.push({root,scenery,car,index:0,kind:null,x:0,direction:1,stage:'approach',timer:0});
    }
  }
  assign(slot:number,index:number):void {
    const v=this.slots[slot];
    v.index=index;v.kind=districtKind(index);v.root.visible=v.kind!==null;v.car.visible=false;
    const f=this.road.frame((index+.5)*CONFIG.world.chunkLength);
    v.root.position.set(f.x,0,f.z);v.root.rotation.y=-f.heading;
    v.scenery.geometry=this.staticMeshes.get(v.kind+((Math.floor(index/8)%2+2)%2))!;
    v.direction=Math.floor(index/8)%2===0?1:-1;
    v.x=-v.direction*ROAD_END;v.stage='approach';v.timer=0;
  }
  spawnClear(s:number):boolean {
    return this.slots.every(v=>v.kind!=='junction'||v.stage!=='cross'||Math.abs(s-(v.index+.5)*CONFIG.world.chunkLength)>65);
  }
  update(dt:number,bus:{s:number;speed:number},traffic:TrafficManager):void {
    for(const v of this.slots) {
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
      v.car.position.set(v.x,.083,v.direction*2.35);v.car.rotation.y=-v.direction*Math.PI/2;
    }
  }
}
