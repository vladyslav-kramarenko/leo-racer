/**
 * A world preset is pure data. Adding a world means adding a new preset
 * (and optionally new prop kinds to the prop library) — the engine does not change.
 */

export type PropKind =
  // Construction
  | 'cone'
  | 'barrier'
  | 'concreteBlock'
  | 'pipes'
  | 'pipeTrench'
  | 'sign'
  | 'excavator'
  | 'dumpTruck'
  | 'quarry'
  | 'crane'
  | 'gravel'
  | 'unfinishedBuilding'
  // Nature
  | 'pine'
  | 'alpinePine'
  | 'alpineWaterfall'
  | 'roundTree'
  | 'rock'
  | 'bush'
  | 'flowers'
  | 'log'
  | 'viewpoint'
  | 'sailboat'
  | 'gondola'
  | 'gondolaParking'
  | 'elk'
  | 'moose'
  | 'bear'
  | 'bighorn'
  | 'wolf'
  | 'wildlifeBridge'
  // Winter
  | 'snowPine'
  | 'chalet'
  | 'snowman'
  | 'skiSlope'
  | 'iceRink'
  | 'sledHill'
  | 'snowFort'
  | 'snowbank'
  | 'fox'
  | 'hare'
  // Farm
  | 'fence'
  | 'barn'
  | 'silo'
  | 'hayBale'
  | 'cow'
  | 'sheep'
  | 'windmill'
  | 'tractor'
  | 'autumnTree'
  | 'roadPumpkin'
  | 'pumpkinPile'
  | 'pumpkinPatch'
  | 'harvestStand'
  | 'harvestRide'
  | 'scarecrow'
  | 'leafPile'
  | 'cornRows'
  // City
  | 'house'
  | 'building'
  | 'shop'
  | 'trafficLight'
  | 'streetLamp'
  | 'parkedCar'
  | 'glassTower'
  | 'blossomTree'
  // Landmarks (Vancouver-inspired, simplified)
  | 'scienceWorld'
  | 'canadaPlace'
  | 'harbourCentre'
  | 'steamClock';

export type Side = 'left' | 'right' | 'both';

export interface PropSpec {
  kind: PropKind;
  /** Relative probability of being picked. */
  weight: number;
  /** Distance from the road edge, metres (negative = on the shoulder). */
  minDistance: number;
  maxDistance: number;
  scale: [number, number];
  maxPerChunk: number;
  /** 'road' = side-on to the road, 'traffic' = facing the approaching bus, 'away' = back to the road, default random. */
  facing?: 'road' | 'traffic' | 'away' | 'random';
  /** Which side of the road the prop may appear on (default both). */
  side?: Side;
  /** A bridge centered over the road; its model must provide vehicle clearance. */
  roadCentered?: boolean;
  /**
   * Landmarks: instead of a random pick, place exactly one in every `chunks`-th road chunk
   * (chunk index ≡ offset mod chunks), so a big landmark shows up now and then, not everywhere.
   */
  every?: { chunks: number; offset?: number };
}

export interface HillsPreset {
  colors: string[];
  height: [number, number];
  width: [number, number];
  /** Optional snow cap colour for mountains. */
  snowCap?: string;
  /** High-detail snowline, expressed as a relief band index (0–8). */
  detailedSnowline?: number;
  /** Optional less uniform mountain skyline; preserves legacy worlds by default. */
  alpineRelief?: boolean;
}

/** A distant ring of tower silhouettes (city skyline); follows the vehicle like the hills. */
export interface SkylinePreset {
  colors: string[];
  height: [number, number];
  width: [number, number];
  count: number;
  /** Which side of the road the skyline sits on (default both). */
  side?: Side;
}

export interface SkyPreset {
  top: string;
  horizon: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  hills: HillsPreset;
  skyline?: SkylinePreset;
  night?: NightPreset;
}

export interface NightPreset {
  stars: number;
  moonColor: string;
  lampColor: string;
  windowColors: string[];
}

/** A coloured strip that follows the road (water, fields, sidewalk…). Offsets from the road centre. */
export interface GroundBand {
  side: Side;
  from: number;
  to: number;
  color: string;
  /** Height above the terrain (default 0.01). */
  y?: number;
}

export interface TerrainPreset {
  base: string;
  speckles: string[];
  patches: string[];
  bands?: GroundBand[];
}

export interface RoadCurve {
  amplitude: number;
  wavelength: number;
  phase: number;
}

export interface RoadPreset {
  asphalt: string;
  asphaltSpeckle: string;
  /** null = no edge lines (country road). */
  edgeLine: string | null;
  /** null = no centre line. */
  centerLine: string | null;
  shoulder: string;
  curve: RoadCurve[];
}

export interface PropsPreset {
  perChunk: [number, number];
  /** Props placed regularly along the shoulder, per chunk (0 = none). */
  shoulderCones: number;
  /** Which prop is used for the regular shoulder row (default cone). */
  shoulderProp?: PropKind;
  /** Distance of the shoulder row from the road edge (default -1.6, i.e. on the shoulder). */
  shoulderDistance?: number;
  /** Place the shoulder row on both sides instead of alternating sides. */
  shoulderBothSides?: boolean;
  items: PropSpec[];
}

export type TrafficKind =
  | 'car'
  | 'pickup'
  | 'skiPickup'
  | 'snowplow'
  | 'van'
  | 'dumpTruck'
  | 'mixer'
  | 'tractor'
  | 'cityBus'
  | 'camper'
  | 'alpineSuv'
  | 'canoeVan'
  | 'parkShuttle'
  /** Low sports car; zooms past where the world lists it under `overtaking`. */
  | 'sportsCar'
  /** Light bar flashes red/blue (below 3 Hz). */
  | 'police';

export interface TrafficPreset {
  enabled: boolean;
  contactShadows?: boolean;
  /** Smooth painted toy finish for this world's traffic. */
  polishedMaterials?: boolean;
  /** White/blue BC-inspired patrol SUV in Sea to Sky only. */
  bcPolice?: boolean;
  vehicles: TrafficKind[];
  /** Optional fog-hidden activation distance and initial pre-render traffic. */
  distantSpawn?: { range: readonly [number,number]; recycleAhead:number; initialDistances:readonly number[] };
  /** Kinds that come from behind and zoom past the bus here; elsewhere they drive like normal traffic. */
  overtaking?: TrafficKind[];
}

export type AmbientEvent = 'clink' | 'chirp' | 'moo' | 'wave' | 'honk' | 'bell' | 'gull';

export interface AudioPreset {
  engineBaseHz: number;
  ambience: {
    /** Background noise bed (0 = silent). */
    noiseLevel: number;
    noiseCutoff: number;
    /** Slow swell of the noise bed (waves), 0 = steady. */
    noiseSwellHz?: number;
    events: AmbientEvent[];
    eventInterval: [number, number];
  };
}

/** Elevated rail alongside the road (SkyTrain-style) with an occasional train. */
export interface GuidewayPreset {
  side: 'left' | 'right';
  /** Lateral offset from the road centre (must clear the sidewalk props). */
  offset: number;
  /** Height of the beam's underside, metres. */
  height: number;
  width: number;
  thickness: number;
  color: string;
  columnSpacing: number;
  train: {
    cars: number;
    carLength: number;
    /** m/s; trains overtake the bus or come the other way. */
    speed: number;
    intervalSec: [number, number];
    colors: { body: string; stripe: string; window: string };
    windowGlow?: boolean;
  };
}

export interface WeatherPreset {
  firstRainSec: number;
  clearIntervalSec: [number, number];
  rainDurationSec: [number, number];
  rainbowDurationSec: number;
  rainbowChance: number;
  firstRainbow: boolean;
  drops: number;
}

export interface WorldPreset {
  id: string;
  name: string;
  /** Picture for the Parent Menu world picker (served from /public). */
  thumbnail?: string;
  sky: SkyPreset;
  terrain: TerrainPreset;
  road: RoadPreset;
  props: PropsPreset;
  traffic: TrafficPreset;
  guideway?: GuidewayPreset;
  freightRailway?: FreightRailwayPreset;
  /** A fixed pool of gently falling snowflakes around the player. */
  snowfall?: { count: number; speed: number };
  weather?: WeatherPreset;
  /** Scenic alpine layers and glacial lakes, rendered with a bounded mesh pool. */
  alpineScenery?: boolean;
  santaSleigh?: FlypastPreset;
  cropDuster?: FlypastPreset;
  passengerFlypast?: FlypastPreset;
  audio: AudioPreset;
}

/** Occasional aircraft/sleigh crossing above the road. */
export interface FlypastPreset {
  altitude: number;
  intervalSec: [number, number];
}

/** Historical steam freight on ground-level rails to the right of the road. */
export interface FreightRailwayPreset {
  offset: number;
  wagons: number;
  speed: number;
  intervalSec: [number, number];
}
