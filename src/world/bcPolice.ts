import * as THREE from 'three';
import { box, rbox, type ColoredPart } from './geometry';
import { bumper, headlights, sideWindows, taillights, toyWheel, TOY } from './toyParts';

const blue = '#1758a5', navy = '#143460', gold = '#ffcb32', white = '#f7f8f6';
type V2 = [number, number];
type V3 = [number, number, number];
type Project = (u: number, v: number) => V3;
const glyphs: Record<string, string[]> = {
  P: ['1110','1001','1110','1000','1000'],
  O: ['0110','1001','1001','1001','0110'],
  L: ['1000','1000','1000','1000','1111'],
  I: ['111','010','010','010','111'],
  C: ['0111','1000','1000','1000','0111'],
  E: ['1111','1000','1110','1000','1111'],
};

function decal(points: V2[], color: string, project: Project): ColoredPart {
  const shape = new THREE.Shape(points.map(([u,v]) => new THREE.Vector2(u,v)));
  const geometry = new THREE.ShapeGeometry(shape);
  const p = geometry.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...project(p.getX(i), p.getY(i)));
  geometry.computeVertexNormals();
  return { geometry, color };
}
function textMark(center: number, bottom: number, size: number, project: Project): ColoredPart[] {
  const text = 'POLICE', units = [...text].reduce((n,c) => n + glyphs[c][0].length + 1, -1);
  let x = center - units * size / 2;
  const parts: ColoredPart[] = [];
  for (const c of text) {
    const glyph = glyphs[c];
    for (let row = 0; row < glyph.length; row++) for (let col = 0; col < glyph[row].length; col++) {
      if (glyph[row][col] !== '1') continue;
      const u = x + col * size, v = bottom + (4-row) * size;
      parts.push(decal([[u,v],[u+size,v],[u+size,v+size],[u,v+size]], navy, project));
    }
    x += (glyph[0].length + 1) * size;
  }
  return parts;
}

/** Fictional BC-inspired patrol SUV, not an official police-agency replica.
 * Livery is baked into the existing two flashing geometry variants. */
export function bcPoliceParts(lit: 'red' | 'blue' | 'off'): ColoredPart[] {
  const parts: ColoredPart[] = [
    {geometry:rbox(1.98,0.94,4.75,0.23,2),color:white,position:[0,0.98,0]},
    {geometry:rbox(1.80,0.70,2.74,0.18,2),color:TOY.GLASS_DARK,position:[0,1.71,0.36]},
    {geometry:rbox(1.87,0.13,2.65,0.06,2),color:white,position:[0,2.09,0.36]},
    {geometry:rbox(1.56,0.52,0.05,0.035),color:'#a9d4ed',position:[0,1.73,-1.05],rotation:[0.24,0,0]},
    {geometry:rbox(1.48,0.48,0.05,0.035),color:'#8fb9d1',position:[0,1.72,1.76]},
    ...sideWindows(0.91,1.71,[-0.45,0.51,1.25],0.47,0.66),
    bumper(2.00,0.49,-2.35), bumper(2.00,0.49,2.35),
    {geometry:rbox(1.12,0.42,0.10,0.055),color:TOY.CHROME,position:[0,1.04,-2.39]},
    {geometry:rbox(0.94,0.31,0.11,0.045),color:TOY.DARK,position:[0,1.04,-2.43]},
    ...[-0.07,0.07].map(y=>({geometry:box(0.83,0.025,0.05),color:'#77808c',position:[0,1.04+y,-2.49] as V3})),
    ...headlights([-0.73,0.73],1.10,-2.38,0.15),
    ...taillights([-0.76,0.76],1.14,2.39,0.21,0.38),
    {geometry:rbox(1.42,0.11,0.39,0.045),color:TOY.BLACK,position:[0,2.21,0.02]},
    {geometry:rbox(0.48,0.20,0.38,0.08,2),color:lit==='blue'?'#248dff':'#2862aa',position:[-0.46,2.34,0.02]},
    {geometry:rbox(0.42,0.20,0.38,0.065),color:'#e8edf0',position:[0,2.34,0.02]},
    {geometry:rbox(0.48,0.20,0.38,0.08,2),color:lit==='red'?'#ff4135':'#a52d2e',position:[0.46,2.34,0.02]},
  ];
  for (const side of [-1,1]) {
    parts.push({geometry:rbox(0.15,0.15,0.25,0.04),color:TOY.DARK,position:[side*1.02,1.57,-0.93]});
    for (const z of [-1.51,1.51]) parts.push(...toyWheel(side*0.92,z,0.44,0.32));
    const project: Project = (u,v) => [side*0.997,v,-side*u];
    // Low blue panel, sweeping golden stripe, and alpine peaks toward the rear.
    parts.push(decal([[-1.95,0.68],[1.95,0.68],[1.95,0.95],[0.7,0.91],[-0.4,0.96],[-1.2,1.08],[-1.95,1.06]],blue,project));
    parts.push(decal([[-1.95,1.06],[-1.2,1.08],[-0.4,0.96],[0.7,0.91],[1.95,0.95],[1.95,1.00],[0.7,0.97],[-0.4,1.03],[-1.2,1.15],[-1.95,1.13]],gold,(u,v)=>[side*1.001,v,-side*u]));
    const rear=-side*1.21;
    parts.push(decal([[rear-0.50,1.09],[rear-0.19,1.35],[rear-0.03,1.20],[rear+0.17,1.36],[rear+0.50,1.08]],blue,(u,v)=>[side*1.004,v,-side*u]));
    parts.push(decal([[rear-0.28,1.27],[rear-0.19,1.35],[rear-0.10,1.27],[rear-0.19,1.30]],white,(u,v)=>[side*1.006,v,-side*u]));
    for (const dx of [-0.09,0.11]) {
      const u = -side * 1.83 + dx;
      parts.push(decal([[u-0.095,1.08],[u,1.33],[u+0.095,1.08]],'#285f52',(u,v)=>[side*1.008,v,-side*u]));
    }
    parts.push(...textMark(side*0.49,1.13,0.041,(u,v)=>[side*1.006,v,-side*u]));
  }
  const rear: Project=(u,v)=>[u,v,2.381];
  parts.push(decal([[-0.66,0.70],[0.66,0.70],[0.66,0.93],[0.25,0.94],[-0.15,0.86],[-0.66,0.92]],blue,rear));
  parts.push(decal([[-0.66,0.92],[-0.15,0.86],[0.25,0.94],[0.66,0.93],[0.66,1.00],[0.25,1.01],[-0.15,0.93],[-0.66,0.99]],gold,(u,v)=>[u,v,2.384]));
  parts.push(decal([[-0.56,0.94],[-0.26,1.07],[-0.10,0.99],[0.04,1.06],[0.32,0.94]],blue,(u,v)=>[u,v,2.388]));
  for (const u of [0.38,0.53]) parts.push(decal([[u-0.075,0.96],[u,1.08],[u+0.075,0.96]],'#285f52',(u,v)=>[u,v,2.389]));
  parts.push(...textMark(0,1.08,0.041,(u,v)=>[u,v,2.387]));
  return parts;
}
