import { CONSTRUCTION_VIEW } from '../constructionView';
import { DISTRICT_CYCLE, QUARRY_CHUNK, TRENCH_CHUNK } from '../constructionPlan';
import type { GroundBand, PropKind, PropSpec, WorldPreset } from './types';

const at=(kind:PropKind,offset:number,side:'left'|'right',distance:number,scale=1,facing:PropSpec['facing']='road'):PropSpec =>
  ({kind,weight:1,minDistance:distance,maxDistance:distance,scale:[scale,scale],maxPerChunk:1,facing,side,every:{chunks:DISTRICT_CYCLE,offset}});
const streetBands:GroundBand[] = [
  {side:'both',from:6.5,to:8.35,color:'#89a45e',y:.034},
  {side:'both',from:8.35,to:10.25,color:'#d3d0c3',y:.046},
  {side:'both',from:10.25,to:10.5,color:'#b0ada2',y:.049},
];

export const construction: WorldPreset = {
  id: 'construction',
  name: 'Construction',
  thumbnail: '/worlds/construction.jpg',
  sky: {
    top: '#5fb4ff',
    horizon: '#d9f0ff',
    fogColor: '#cde6f1',
    fogNear: CONSTRUCTION_VIEW.fogNear,
    fogFar: CONSTRUCTION_VIEW.fogFar,
    sunColor: '#fff4dc',
    sunIntensity: 2.2,
    hemiSky: '#cfeaff',
    hemiGround: '#b98b53',
    hemiIntensity: 1.3,
    hills: { colors: ['#87aaa1', '#74977b', '#91b1c5'], height: [19, 54], width: [36, 65] },
  },
  terrain: {
    base: '#93ab69',
    speckles: ['#91a668', '#9cb575', '#849a5e'],
    patches: ['#96af6e', '#a4b67b', '#8ea462'],
    bands: streetBands,
  },
  road: {
    asphalt: '#5a5e66',
    asphaltSpeckle: '#666a73',
    edgeLine: '#ffffff',
    centerLine: '#ffd23f',
    shoulder: '#a7a9a4',
    curve: [
      { amplitude: 11, wavelength: 560, phase: 0 },
      { amplitude: 4, wavelength: 260, phase: 1.3 },
    ],
  },
  props: {
    perChunk: [0, 0],
    shoulderCones: 3,
    shoulderDistance: -1.6,
    // Every machine now has a job within an actual fenced or reserved parcel.
    // Offsets are from the shoulder edge. Large quarry spans three right lots.
    items: [
      at('excavator',0,'left',12,1,'traffic'),
      at('unfinishedBuilding',1,'left',26,.82,'road'),
      at('crane',4,'left',35,2.55),
      at('dumpTruck',4,'left',13,1,'traffic'),
      at('excavator',7,'left',15,1,'traffic'),
      at('pipeTrench',TRENCH_CHUNK,'left',9,1,'traffic'),
      at('pipes',9,'left',15,1,'traffic'),
      at('quarry',QUARRY_CHUNK,'right',18,1,'road'),
      at('dumpTruck',11,'left',14,1,'traffic'),
    ],
  },
  passengerFlypast: { altitude: 44, intervalSec: [42, 72] },
  traffic: { enabled: true, vehicles: ['car', 'pickup', 'dumpTruck', 'mixer', 'van'], distantSpawn:{range:CONSTRUCTION_VIEW.spawnRange,recycleAhead:CONSTRUCTION_VIEW.recycleAhead,initialDistances:CONSTRUCTION_VIEW.initialDistances} },
  audio: {
    engineBaseHz: 52,
    ambience: { noiseLevel: 0.05, noiseCutoff: 700, events: ['clink'], eventInterval: [2.5, 7.5] },
  },
};
