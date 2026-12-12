import type { WorldPreset } from './types';

/** A Banff-inspired forest road with wildlife overpasses in the Canadian Rockies. */
export const nature: WorldPreset = {
  id: 'nature',
  name: 'Nature',
  thumbnail: '/worlds/nature-forest.jpg',
  alpineScenery: true,
  sky: {
    top: '#3e91d1', horizon: '#e0eef3', fogColor: '#c8dfe8', fogNear: 100, fogFar: 280,
    sunColor: '#fff0d5', sunIntensity: 2.0, hemiSky: '#cfe7ff', hemiGround: '#536e4d', hemiIntensity: 1.35,
    hills: { colors: ['#627476', '#72888b', '#566c70', '#899895'], height: [27, 52], width: [24, 42], snowCap: '#faf9f4', alpineRelief: true },
  },
  terrain: { base: '#688f50', speckles: ['#567741', '#96b16a', '#456740'], patches: ['#b0bd7e', '#4b7545', '#88a05c'] },
  road: {
    asphalt: '#565c62', asphaltSpeckle: '#656d70', edgeLine: '#ffffff', centerLine: '#ffd24a', shoulder: '#b0a28a',
    curve: [{ amplitude: 13, wavelength: 650, phase: 0.2 }, { amplitude: 4, wavelength: 310, phase: 0.7 }],
  },
  props: {
    perChunk: [20, 26], shoulderCones: 0,
    items: [
      { kind: 'alpinePine', weight: 19, minDistance: 7, maxDistance: 45.5, scale: [0.85, 2.0], maxPerChunk: 19 },
      { kind: 'roundTree', weight: 2, minDistance: 9.5, maxDistance: 31.5, scale: [0.75, 1.4], maxPerChunk: 3 },
      { kind: 'rock', weight: 2, minDistance: 5.5, maxDistance: 18.5, scale: [0.7, 1.6], maxPerChunk: 3 },
      { kind: 'bush', weight: 3, minDistance: 4.7, maxDistance: 23.5, scale: [0.7, 1.2], maxPerChunk: 4 },
      { kind: 'flowers', weight: 3, minDistance: 4.3, maxDistance: 7, scale: [0.9, 1.4], maxPerChunk: 4 },
      { kind: 'log', weight: 1, minDistance: 5.5, maxDistance: 10.5, scale: [0.8, 1.2], maxPerChunk: 2 },
      { kind: 'alpineWaterfall', weight: 1, minDistance: 16.5, maxDistance: 19.5, scale: [1.2, 1.2], maxPerChunk: 1, facing: 'road', side: 'right', every: { chunks: 12, offset: 5 } },
      { kind: 'viewpoint', weight: 1, minDistance: 4.3, maxDistance: 4.6, scale: [1.2, 1.2], maxPerChunk: 1, facing: 'traffic', side: 'left', every: { chunks: 8, offset: 4 } },
      { kind: 'elk', weight: 1.1, minDistance: 4.5, maxDistance: 14.5, scale: [1, 1.2], maxPerChunk: 3, facing: 'road' },
      { kind: 'moose', weight: 0.45, minDistance: 6.5, maxDistance: 16.5, scale: [1, 1.1], maxPerChunk: 1, facing: 'road' },
      { kind: 'bear', weight: 0.4, minDistance: 6.5, maxDistance: 17.5, scale: [1, 1.2], maxPerChunk: 2, facing: 'road' },
      { kind: 'bighorn', weight: 0.8, minDistance: 4.5, maxDistance: 13.5, scale: [1, 1.15], maxPerChunk: 2, facing: 'road' },
      { kind: 'wolf', weight: 0.25, minDistance: 6.5, maxDistance: 16.5, scale: [1, 1.1], maxPerChunk: 2, facing: 'road' },
      { kind: 'elk', weight: 1, minDistance: 5, maxDistance: 6, scale: [1, 1], maxPerChunk: 3, facing: 'road', every: { chunks: 4, offset: 0 } },
      { kind: 'wildlifeBridge', weight: 1, minDistance: 0, maxDistance: 0, scale: [1, 1], maxPerChunk: 1,
        facing: 'traffic', roadCentered: true, every: { chunks: 8, offset: 2 } },
    ],
  },
  // An early shower introduces the weather; later showers are uncommon.
  weather: { firstRainSec: 15, clearIntervalSec: [60, 120], rainDurationSec: [10, 14],
    rainbowDurationSec: 16, rainbowChance: 0.5, firstRainbow: true, drops: 240 },
  traffic: { enabled: true, contactShadows: true, polishedMaterials: true, vehicles: ['alpineSuv', 'alpineSuv', 'pickup', 'camper', 'canoeVan', 'parkShuttle', 'car'] },
  audio: { engineBaseHz: 50, ambience: { noiseLevel: 0.035, noiseCutoff: 550, events: ['chirp'], eventInterval: [3, 7] } },
};
