import { box, buildColoredGeometry, rbox, type ColoredPart } from './geometry';
import { carParts, pickupParts } from './toyParts';

/** Standalone roadside parking, local -Z faces the highway.
 * Scheduled one chunk after the gondola rather than inside its mountain model. */
export const GONDOLA_PARKING = { minX: -8.3, maxX: 8.3, minZ: -6, maxZ: 6, stalls: 5 } as const;
export function gondolaParkingParts(detailed: boolean): ColoredPart[] {
  const parts: ColoredPart[] = [
    {geometry:box(16.6,0.10,12),color:'#676b70',position:[13.5,0.06,-6]},
    {geometry:box(4.2,0.10,1.1),color:'#777a7d',position:[13.5,0.055,-12.3]},
    {geometry:box(16.6,0.18,0.20),color:'#bdbbb0',position:[13.5,0.13,0]},
    {geometry:box(0.20,0.18,12),color:'#bdbbb0',position:[21.8,0.13,-6]},
    {geometry:box(0.12,1.65,0.12),color:'#8a969b',position:[5.6,0.825,-10.7]},
    {geometry:rbox(0.85,0.85,0.12,0.04),color:'#245eab',position:[5.6,1.65,-10.7]},
    // White P on the small visitor-parking sign.
    {geometry:box(0.085,0.51,0.025),color:'#ffffff',position:[5.47,1.65,-10.775]},
    {geometry:box(0.28,0.075,0.025),color:'#ffffff',position:[5.60,1.875,-10.775]},
    {geometry:box(0.075,0.22,0.025),color:'#ffffff',position:[5.74,1.79,-10.775]},
    {geometry:box(0.28,0.075,0.025),color:'#ffffff',position:[5.60,1.68,-10.775]},
  ];
  for(let i=0;i<=5;i++){
    const x=6.0+i*3;
    parts.push({geometry:box(0.10,0.015,5.45),color:'#eeece1',position:[x,0.119,-2.92]});
  }
  const colors=['#ce4a3e','#e2e1d9','#316e9d','#5d8066','#d7a548'];
  for(const i of [0,1,3,4]){
    const x=7.5+i*3;
    const g=buildColoredGeometry(i===3 ? pickupParts(colors[i]) : carParts(colors[i]),detailed);
    // All cars face the aisle; the empty third stall keeps the lot readable.
    g.scale(0.88,0.88,0.88);
    // Front faces the aisle toward the station access lane.
    g.translate(x,0.115,-2.8);
    parts.push({geometry:g,color:'#ffffff',preserveColor:true});
  }
  // Recenter all components, including the already-baked parked cars.
  for (const p of parts) {
    if (p.position) p.position = [p.position[0]-13.5,p.position[1],p.position[2]+6];
    else p.geometry.translate(-13.5,0,6);
  }
  return parts;
}
