import { box, cyl, ico, rbox, type ColoredPart } from './geometry';
import { bumper, headlights, sideWindows, taillights, toyWheel, vanParts, TOY } from './toyParts';

/** Rounded family SUV, with roof rails, a readable nose and a separate rear window. */
export function alpineSuvParts(color: string): ColoredPart[] {
  const parts: ColoredPart[] = [
    { geometry: rbox(1.94, 0.82, 4.65, 0.25, 2), color, position: [0, 0.93, 0] },
    { geometry: rbox(1.76, 0.71, 2.7, 0.18, 2), color: TOY.GLASS_DARK, position: [0, 1.63, 0.32] },
    { geometry: rbox(1.82, 0.12, 2.65, 0.06, 2), color, position: [0, 2.02, 0.36] },
    { geometry: rbox(1.5, 0.55, 0.05, 0.04), color: '#b0d9ed', position: [0, 1.66, -1.04], rotation: [0.25, 0, 0] },
    { geometry: rbox(1.48, 0.49, 0.05, 0.04), color: '#92b8d0', position: [0, 1.65, 1.68], rotation: [-0.1, 0, 0] },
    ...sideWindows(0.89, 1.65, [-0.43, 0.53, 1.26], 0.48, 0.68),
    { geometry: rbox(1.1, 0.29, 0.06, 0.05), color: TOY.DARK, position: [0, 1.02, -2.34] },
    { geometry: box(0.34, 0.12, 0.06), color: '#e8e7dd', position: [0, 0.72, -2.46] },
    ...headlights([-0.68, 0.68], 1.08, -2.34, 0.13),
    ...taillights([-0.74, 0.74], 1.12, 2.34, 0.25, 0.27),
    bumper(1.95, 0.46, -2.29),
    bumper(1.95, 0.46, 2.29),
  ];
  for (const side of [-1, 1]) {
    parts.push(
      { geometry: rbox(0.15, 0.14, 0.24, 0.04), color: TOY.DARK, position: [side * 1.02, 1.51, -0.9] },
      { geometry: rbox(0.09, 0.07, 2.3, 0.03), color: TOY.DARK, position: [side * 0.63, 2.12, 0.36] },
      { geometry: box(0.04, 0.09, 0.23), color: TOY.CHROME, position: [side * 0.98, 1.16, 0.14] },
      { geometry: box(0.04, 0.09, 0.23), color: TOY.CHROME, position: [side * 0.98, 1.16, 0.99] },
      ...toyWheel(side * 0.91, -1.48, 0.44, 0.32),
      ...toyWheel(side * 0.91, 1.48, 0.44, 0.32),
    );
  }
  return parts;
}

/** A bright canoe, strapped onto a family's touring van. */
export function canoeVanParts(color: string): ColoredPart[] {
  return [
    ...vanParts(color),
    { geometry: rbox(1.38, 0.10, 0.10, 0.03), color: TOY.DARK, position: [0, 2.41, -1.0] },
    { geometry: rbox(1.38, 0.10, 0.10, 0.03), color: TOY.DARK, position: [0, 2.41, 1.0] },
    { geometry: ico(1, 2), color: '#e68c2c', position: [0, 2.68, 0], scale: [0.47, 0.26, 2.26] },
    { geometry: ico(1, 1), color: '#f6b44d', position: [0, 2.84, 0], scale: [0.36, 0.12, 2.12] },
    { geometry: box(0.87, 0.04, 0.10), color: TOY.DARK, position: [0, 2.76, -0.85] },
    { geometry: box(0.87, 0.04, 0.10), color: TOY.DARK, position: [0, 2.76, 0.85] },
  ];
}

/** Park shuttle: white/green livery and a mountain emblem (no real branding). */
export function parkShuttleParts(): ColoredPart[] {
  const parts = vanParts('#f3f2e5');
  parts.push({ geometry: rbox(2.06, 0.31, 4.86, 0.06), color: '#367a54', position: [0, 1.22, 0] });
  for (const side of [-1, 1]) {
    parts.push(
      { geometry: rbox(0.05, 0.7, 0.98, 0.04), color: '#367a54', position: [side * 1.03, 1.68, 1.7] },
      { geometry: cyl(0.25, 0.25, 0.05, 3), color: '#e2ecdf', position: [side * 1.07, 1.67, 1.7], rotation: [0, 0, Math.PI / 2] },
    );
  }
  return parts;
}
