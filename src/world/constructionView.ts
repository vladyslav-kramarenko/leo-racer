/** A modest extra road chunk in Construction. Vehicles spawn beyond the fog
 * and only come into view while driving in, not when the pool activates them. */
export const CONSTRUCTION_VIEW = {
  chunksAhead: 7,
  cameraFar: 310,
  fogNear: 115,
  fogFar: 285,
  spawnRange: [290,310] as [number,number],
  recycleAhead: 335,
  initialDistances: [95,165,225],
  horizonScale: 1.12,
} as const;
