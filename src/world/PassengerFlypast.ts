import * as THREE from 'three';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import { buildColoredGeometry, cyl, type ColoredPart } from './geometry';
import { RoadFlypast } from './RoadFlypast';
import { JetContrail } from './JetContrail';
import type { RoadGenerator } from './RoadGenerator';
import type { FlypastPreset } from './presets/types';

/** A deliberately simple, original twin-engine jet silhouette, nose along -Z.
 * Compressed scale suggests a large aircraft well beyond the neighborhood. */
export function passengerJetGeometry(): THREE.BufferGeometry {
  const hull = (points: number[][]) => new ConvexGeometry(points.map(p=>new THREE.Vector3(...p as [number,number,number])));
  const body = new THREE.LatheGeometry([
    new THREE.Vector2(0,-8.2),new THREE.Vector2(.34,-7.8),new THREE.Vector2(.92,-5.7),new THREE.Vector2(1.03,-4.8),
    new THREE.Vector2(1.03,6.1),new THREE.Vector2(.86,7.2),new THREE.Vector2(.51,8.0),new THREE.Vector2(0,8.35),
  ],12);
  const parts:ColoredPart[]=[{geometry:body,color:'#e5edf2',rotation:[-Math.PI/2,0,0]}];
  for(const side of [-1,1]){
    const wing=(vertices:number[][],top:number,depth:number,color:string)=>{
      const points=vertices.flatMap(([x,z])=>[[side*x,top,z],[side*x,top-depth,z]]);
      parts.push({geometry:hull(points),color});
    };
    wing([[.62,-2.65],[7.9,2.45],[8.35,3.25],[3.0,1.8],[.62,.85]],-.15,.19,'#c5d8e3');
    wing([[.3,5.15],[2.95,6.65],[3.15,7.15],[.3,6.75]],.30,.13,'#c5d8e3');
    parts.push({geometry:cyl(.51,.40,2.15,10),color:'#d1e4ec',position:[side*2.4,-.72,-.8],rotation:[Math.PI/2,0,0]});
    parts.push({geometry:cyl(.35,.35,.11,10),color:'#7d9bab',position:[side*2.4,-.72,-1.9],rotation:[Math.PI/2,0,0]});
  }
  parts.push({geometry:hull([[-.1,.55,4.6],[.1,.55,4.6],[-.1,3.4,6.6],[.1,3.4,6.6],[-.1,3.4,7.3],[.1,3.4,7.3],[-.1,.55,7.75],[.1,.55,7.75]]),color:'#7599ae'});
  return buildColoredGeometry(parts);
}

/** Silent ambient flypast with a bounded, fading contrail. */
export class PassengerFlypast {
  readonly group=new THREE.Group();
  private readonly flight: RoadFlypast;
  private readonly contrail=new JetContrail();
  constructor(road:RoadGenerator,cfg:FlypastPreset,rng:()=>number=Math.random){
    this.flight=new RoadFlypast(road,cfg,{firstDelay:6,duration:18,halfWidth:195,ahead:163,forwardRatio:1},rng);
    this.group.name='construction-passenger-flypast';
    this.flight.group.name='construction-passenger-jet';
    this.group.add(this.flight.group,this.contrail.points);
    this.group.visible=false;
    // Haze is baked into the palette, so the sky silhouette does not vanish
    // into the short ground-fog distance. The scene still occludes it normally.
    this.flight.group.add(new THREE.Mesh(passengerJetGeometry(),new THREE.MeshLambertMaterial({vertexColors:true,fog:false,flatShading:true})));
  }
  isFlying():boolean{return this.flight.isFlying();}
  update(dt:number,progress:number):void{
    this.flight.update(dt,progress);
    this.contrail.update(dt,this.flight.group);
    this.group.visible=this.flight.isFlying()||this.contrail.points.visible;
  }
}
