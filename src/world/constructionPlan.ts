// Fictional suburban development, not a reproduction of an actual neighborhood.
// A repeating district plan keeps related jobs together and street crossings
// on block boundaries. Each entry is [left parcel, right parcel].
export type ConstructionLot = 'townhomes' | 'towerPark' | 'towerWater' | 'midriseWater' | 'pondPark' | 'midrise' | 'townBuild' | 'towerBuild' | 'towerYard' | 'foundation' | 'trench' | 'quarry' | 'service' | 'green';
export type ConstructionBlock = readonly [ConstructionLot, ConstructionLot] | 'junction';
export const CONSTRUCTION_BLOCKS = [
  ['townBuild','townhomes'], ['townBuild','towerPark'], 'junction',
  ['towerBuild','midrise'], ['towerYard','midriseWater'], ['towerYard','townhomes'], 'junction',
  ['foundation','townhomes'], ['trench','midrise'], ['foundation','townhomes'], 'junction',
  ['service','green'], ['service','quarry'], ['green','quarry'], ['service','quarry'], ['green','pondPark'], 'junction',
  ['townhomes','midrise'], ['townhomes','towerWater'], ['townhomes','townhomes'],
] as const satisfies readonly ConstructionBlock[];
export const DISTRICT_CYCLE = CONSTRUCTION_BLOCKS.length;
export const QUARRY_CHUNK = 13;
export const TRENCH_CHUNK = 8;
export function districtIndex(index:number):number { return ((index%DISTRICT_CYCLE)+DISTRICT_CYCLE)%DISTRICT_CYCLE; }
export function districtBlock(index:number):ConstructionBlock { return CONSTRUCTION_BLOCKS[districtIndex(index)]; }
export function districtKind(index:number):'junction'|'block' { return districtBlock(index)==='junction'?'junction':'block'; }
// All parcels now own their scenery. Only explicitly scheduled construction
// props are placed; random machines must not appear on a playground or pavement.
export function districtReserved(_index:number):boolean { return true; }
// Keep the child's interactive cones on the active work side, never at crossings.
export function districtShoulderSide(index:number):-1|1|null {
  const block=districtBlock(index);
  if(block==='junction')return null;
  if(['townBuild','towerBuild','towerYard','foundation','trench'].includes(block[0]))return -1;
  if(block[1]==='quarry')return 1;
  return null;
}
// Shared physical width of the transverse road and its opening in the
// main road, verge, sidewalk and curb meshes.
export const JUNCTION_HALF_WIDTH=4.8;
export function districtCrossingHalfWidth(index:number):number|undefined {
  return districtKind(index)==='junction'?JUNCTION_HALF_WIDTH:undefined;
}
