import type { ConeState } from './coneContact';

export const SNOWMAN_FALL_SECONDS = 1.65;
const RADII = [0.75, 0.55, 0.4];
const HEIGHTS = [0.65, 1.65, 2.42];

/** Three balls separate outward and forward, bounce gently, and stay on the ground. */
export function snowballPose(snowman: ConeState, index: number) {
  const t = Math.max(0, Math.min(1, snowman.elapsed / SNOWMAN_FALL_SECONDS));
  const slide = 1 - Math.pow(1 - t, 3);
  const settle = Math.min(1, t * 1.65);
  const radius = RADII[index];
  const bounce = Math.abs(Math.sin(Math.PI * 2 * settle)) * (1 - settle) * (0.18 + index * 0.18);
  const height = radius + (HEIGHTS[index] - radius) * Math.pow(1 - settle, 2) + bounce;
  const distance = snowman.push * [0.65, 1.05, 1.6][index];
  return {
    s: snowman.s + distance * [0.55, 1.15, 1.35][index] * slide,
    d: snowman.d + snowman.side * distance * slide,
    y: height * snowman.scale,
    yaw: snowman.yaw + snowman.side * slide * [1.6, 1.05, 0.75][index],
    roll: snowman.side * slide * [2.1, 0.25, 0.24][index],
  };
}
