import type { WorldPreset } from './types';

export const construction: WorldPreset = {
  id: 'construction',
  name: 'Construction',
  thumbnail: '/worlds/construction.jpg',
  sky: {
    top: '#5fb4ff',
    horizon: '#d9f0ff',
    fogColor: '#d6ecfb',
    fogNear: 100,
    fogFar: 230,
    sunColor: '#fff4dc',
    sunIntensity: 2.2,
    hemiSky: '#cfeaff',
    hemiGround: '#a6a78a',
    hemiIntensity: 1.3,
    hills: { colors: ['#9ccf6a', '#86bf5a', '#b4d97c'], height: [14, 36], width: [26, 52] },
  },
  terrain: {
    base: '#91b96a',
    speckles: ['#85ab60', '#9bc277', '#7fa35a'],
    patches: ['#87b466', '#a4c17d', '#a7b881'],
    bands: [
      // Keep the gravel shoulder unchanged; the pavement starts beyond it.
      { side: 'both', from: 6.55, to: 7.05, color: '#8aaa62', y: 0.02 },
      { side: 'both', from: 7.05, to: 7.28, color: '#ded7c9', y: 0.065 },
      { side: 'both', from: 7.28, to: 9.25, color: '#c8c5b8', y: 0.045 },
    ],
  },
  road: {
    asphalt: '#5a5e66',
    asphaltSpeckle: '#666a73',
    edgeLine: '#ffffff',
    centerLine: '#ffd23f',
    shoulder: '#b8a58a',
    curve: [
      { amplitude: 16, wavelength: 560, phase: 0 },
      { amplitude: 7, wavelength: 230, phase: 1.3 },
    ],
  },
  props: {
    perChunk: [1, 3],
    shoulderCones: 4,
    shoulderDistance: -1.6,
    // District geometry owns parcels. Keep only small roadside objects random;
    // large machinery is assigned to vacant, purpose-built work yards.
    items: [
      { kind: 'pipeTrench', weight: 1, minDistance: 7, maxDistance: 7, scale: [1, 1], maxPerChunk: 1,
        facing: 'traffic', side: 'left', every: { chunks: 10, offset: 3 } },
      { kind: 'quarry', weight: 1, minDistance: 23, maxDistance: 23, scale: [0.75, 0.75], maxPerChunk: 1,
        facing: 'road', side: 'right', every: { chunks: 10, offset: 1 } },
      { kind: 'excavator', weight: 1, minDistance: 13, maxDistance: 13, scale: [1, 1], maxPerChunk: 1,
        facing: 'road', side: 'right', every: { chunks: 10, offset: 2 } },
      { kind: 'dumpTruck', weight: 1, minDistance: 13, maxDistance: 13, scale: [1, 1], maxPerChunk: 1,
        facing: 'road', side: 'right', every: { chunks: 10, offset: 6 } },
      { kind: 'barrier', weight: 3, minDistance: 3, maxDistance: 4, scale: [0.9, 1], maxPerChunk: 2, facing: 'road' },
      { kind: 'sign', weight: 3, minDistance: 3, maxDistance: 4, scale: [1, 1], maxPerChunk: 2, facing: 'traffic' },
      { kind: 'concreteBlock', weight: 1, minDistance: 3.5, maxDistance: 4, scale: [0.8, 0.9], maxPerChunk: 1 },
    ],
  },
  traffic: { enabled: true, vehicles: ['car', 'pickup', 'dumpTruck', 'mixer', 'van'] },
  audio: {
    engineBaseHz: 52,
    ambience: { noiseLevel: 0.05, noiseCutoff: 700, events: ['clink'], eventInterval: [2.5, 7.5] },
  },
};
