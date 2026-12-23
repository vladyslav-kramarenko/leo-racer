import { rbox, type ColoredPart } from './geometry';
import { TOY, toyWheel } from './toyParts';

/** One shared body per beacon phase, facing -Z like the other trucks. */
export function fireEngineParts(left: boolean): ColoredPart[] {
  const parts: ColoredPart[] = [];
  const panel = (color: string, x: number, y: number, z: number, w: number, h: number, d: number) =>
    parts.push({ geometry: rbox(w, h, d, Math.min(0.1, w/4, h/4, d/4), 2), color, position: [x,y,z] });
  const red = '#e52823';
  panel(TOY.DARK, 0,0.71,0, 2.24,0.46,7.1);
  panel(red, 0,1.66,-2.26, 2.46,2.17,2.56);
  panel(TOY.GLASS_DARK, 0,2.14,-2.53, 2.5,0.82,2.12);
  panel(red, 0,2.14,-3.61, 0.09,0.85,0.08);
  panel(TOY.WHITE, 0,2.74,-2.26, 2.5,0.22,2.64);
  panel(TOY.CHROME, 0,0.72,-3.59, 2.54,0.32,0.28);
  panel(TOY.BLACK, 0,1.25,-3.57, 1.14,0.66,0.1);
  for (let i=0;i<4;i++) panel(TOY.CHROME, 0,1.02+i*0.15,-3.64, 1.08,0.06,0.05);
  panel(red, 0,1.59,1.36, 2.46,1.92,4.52);
  panel(TOY.RIM, 0,1.63,3.64, 1.72,1.38,0.08);
  panel(TOY.YELLOW, 0,0.82,3.65, 2.34,0.17,0.1);
  for (const side of [-1,1]) {
    for (const z of [-2.17,1.17,2.55]) parts.push(...toyWheel(side*1.1,z,0.56,0.36));
    panel(TOY.HEADLIGHT, side*0.92,1.25,-3.56, 0.41,0.32,0.14);
    panel(TOY.WHITE, side*1.236,1.54,-2.25, 0.06,0.19,2.48);
    for (const z of [-0.13,1.35,2.82]) {
      panel(TOY.RIM, side*1.235,1.85,z, 0.09,1.15,1.26);
      panel(TOY.DARK, side*1.29,1.49,z, 0.05,0.09,0.52);
    }
    panel(TOY.CHROME, side*0.49,2.77,1.36, 0.14,0.28,4.47);
    const lamp = left === (side < 0) ? '#fff495' : '#ad101d';
    panel(lamp, side*0.78,3.02,-2.78, 0.72,0.35,0.46);
    panel(lamp, side*1,2.65,3.35, 0.39,0.28,0.39);
  }
  for (let i=0;i<10;i++) panel(TOY.WHITE, 0,2.78,-0.66+i*0.45, 0.95,0.1,0.11);
  return parts;
}
