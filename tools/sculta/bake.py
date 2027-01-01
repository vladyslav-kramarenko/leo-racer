#!/usr/bin/env python3
"""Run strict Sculta 0.6.0 GLB export, flatten each authored logical part into
compact indexed geometry. Only generated geometry is shipped, not the CLI/WASM.
Usage: python3 tools/sculta/bake.py --cli /path/to/sculta.mjs [--work /tmp/...]
"""
import argparse, base64, concurrent.futures, json, pathlib, struct, subprocess, tempfile
from author import catalog
import numpy as np
ROOT=pathlib.Path(__file__).resolve().parents[2]
def srgb(x): return round(255*(12.92*x if x<=.0031308 else 1.055*x**(1/2.4)-.055))
def smooth_curved_normals(pos,normals,angle_dot=.53):
 # Exported Sculta face normals split shared positions. Weld only equivalent
 # positions inside ONE authored primitive, averaging adjacent normals within
 # ~58 degrees, so broad faces and hard seams remain crisp. No extra triangles.
 groups={}
 for i,p in enumerate(pos):
  groups.setdefault(tuple(np.round(p,5)),[]).append(i)
 result=normals.copy()
 for ids in groups.values():
  if len(ids)<2:continue
  unique=np.unique(np.round(normals[ids],5),axis=0)
  if len(unique)<2:continue
  for i in ids:
   eligible=unique[(unique@normals[i])>=angle_dot]
   if len(eligible)>1:
    avg=eligible.sum(axis=0)
    result[i]=avg/max(1e-12,np.linalg.norm(avg))
 return result

def read_glb(file,model):
 b=file.read_bytes(); length=struct.unpack_from('<I',b,12)[0]; doc=json.loads(b[20:20+length]); data=b[28+length:]
 def accessor(i):
  a=doc['accessors'][i]; v=doc['bufferViews'][a['bufferView']]
  shape={'VEC3':3,'SCALAR':1}[a['type']]; fmt={5126:'f',5123:'H',5125:'I',5121:'B'}[a['componentType']]
  offset=v.get('byteOffset',0)+a.get('byteOffset',0); stride=v.get('byteStride',struct.calcsize('<'+fmt)*shape)
  return [struct.unpack_from('<'+fmt*shape,data,offset+j*stride) for j in range(a['count'])]
 groups={}
 def visit(i,parent=None):
  n=doc['nodes'][i]; local=np.eye(4)
  if 'matrix' in n: local=np.array(n['matrix']).reshape(4,4).T
  else:
   x,y,z,w=n.get('rotation',(0,0,0,1))
   rotation=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
   local[:3,:3]=rotation@np.diag(n.get('scale',(1,1,1)))
   local[:3,3]=n.get('translation',(0,0,0))
  world=local if parent is None else parent@local
  if 'mesh' in n:
   info=n.get('extras',{}).get('sculta',{})
   if not info.get('watertight') or info.get('non_manifold_edges')!=0: raise ValueError(f'invalid mesh {n["name"]}: {info}')
   g=n['name'].split('__')[0]
   pos,norm,col,idx=groups.setdefault(g,([],[],[],[])); pivot=model.parts.get(g,{}).get('pivot',(0,0,0))
   for p in doc['meshes'][n['mesh']]['primitives']:
    a=p['attributes']; pp=np.array(accessor(a['POSITION'])); nn=np.array(accessor(a['NORMAL']))
    c=doc['materials'][p['material']]['pbrMetallicRoughness']['baseColorFactor']
    color='#'+''.join(f'{srgb(x):02x}' for x in c[:3]);offset=len(pos)
    pos.extend((pp@world[:3,:3].T+world[:3,3]-pivot).tolist())
    normals=nn@np.linalg.inv(world[:3,:3]);normals/=np.linalg.norm(normals,axis=1)[:,None]
    if n['name'] in model.smooth:normals=smooth_curved_normals(pp@world[:3,:3].T,normals)
    norm.extend(normals.tolist())
    col.extend([color]*len(pp));idx.extend(offset+q[0] for q in accessor(p['indices']))
  for child in n.get('children',[]):visit(child,world)
 for i in doc['scenes'][doc.get('scene',0)]['nodes']:visit(i)
 packed={}; counts={}
 for g,(pos,norm,col,idx) in groups.items():
  assert len(pos)<65536 and len(idx)%3==0
  palette=list(dict.fromkeys(col)); assert len(palette)<256
  # millimetres for objects <32m, quantization grows only for large landmarks.
  scale=max(.001,max(abs(x) for p in pos for x in p)/32760)
  def enc(fmt,vals): return base64.b64encode(struct.pack('<'+fmt*len(vals),*vals)).decode()
  packed[g]={'scale':scale,'p':enc('h',[round(x/scale) for p in pos for x in p]),'n':enc('b',[max(-127,min(127,round(x*127))) for p in norm for x in p]),'c':enc('B',[palette.index(x) for x in col]),'i':enc('H',idx),'palette':palette}
  counts[g]=len(idx)//3
 return {'groups':packed,'parts':model.parts,**({'meta':model.meta} if getattr(model,'meta',None) else {})},counts

def main():
 ap=argparse.ArgumentParser();ap.add_argument('--cli',required=True,type=pathlib.Path);ap.add_argument('--work',type=pathlib.Path);ap.add_argument('--reuse',action='store_true',help='Reuse strict GLBs in the explicit work directory when the recipe is byte-identical');args=ap.parse_args()
 args.cli=args.cli.resolve()
 work=args.work or pathlib.Path(tempfile.mkdtemp(prefix='leo-sculta-'));work.mkdir(parents=True,exist_ok=True)
 def build(item):
  k,model=item; source=work/(k+'.sculta'); glb=work/(k+'.glb'); old=source.read_text() if source.exists() else None; model.write(source)
  cmd=['node',str(args.cli),'eval','--strict','--scene','--out',str(glb),str(source)]
  if not (args.reuse and old==source.read_text() and glb.exists() and (work/(k+'.log')).exists()):
   p=subprocess.run(cmd,capture_output=True,text=True)
   (work/(k+'.log')).write_text(p.stdout+p.stderr)
   if p.returncode: raise RuntimeError(f'{k}: {p.stderr[-2000:]} {p.stdout[-800:]}')
  packed,counts=read_glb(glb,model); return k,packed,counts,glb.stat().st_size
 results={};stats={}
 with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
  for k,packed,counts,size in pool.map(build,catalog().items()):
   results[k]=packed;stats[k]={'triangles':sum(counts.values()),'groups':counts,'glbBytes':size};print(k,stats[k],flush=True)
 dest=ROOT/'src/assets/scultaCatalog.ts'
 folder=dest.parent/'sculta'
 folder.mkdir(exist_ok=True)
 groups={
  'traffic': 'car sportsCar alpineSuv police bcPolice pickup skiPickup van camper canoeVan parkShuttle cityBus dumpTruck mixer snowplow tractor'.split(),
  'animals': 'elk moose bear bighorn wolf fox hare cow sheep'.split(),
  'construction': 'cone concreteBlock pipes gravel sign barrier excavator crane'.split(),
  'vegetation': 'pine alpinePine snowPine roundTree autumnTree blossomTree rock bush snowbank flowers log'.split(),
  'farm': 'hayBale silo roadPumpkin pumpkinPile leafPile fence scarecrow windmill'.split(),
  'city': 'house shop building streetLamp trafficLight viewpoint sailboat'.split(),
  'winter': 'snowFort snowmanBase snowmanTorso snowmanHead'.split(),
  'rail': 'locomotive driverWheel tender oreWagon caboose skyTrain'.split(),
  'air': 'biplane propeller'.split(),
  'worksites': 'pipeTrench quarry unfinishedBuilding'.split(),
  'alpineResort': 'alpineWaterfall gondola gondolaParking'.split(),
  'winterActivities': 'chalet skiSlope iceRink sledHill'.split(),
  'harvest': 'barn pumpkinPatch harvestStand harvestRide cornRows'.split(),
  'landmarks': 'glassTower scienceWorld canadaPlace harbourCentre steamClock'.split(),
 }
 assert sorted(k for ks in groups.values() for k in ks)==sorted(results)
 for k,asset in results.items():
  path=folder/(k+'.ts')
  path.write_text('// Generated by tools/sculta/bake.py; do not edit.\nimport type { PackedAsset } from "../scultaGeometry";\nexport default '+json.dumps(asset,separators=(',',':'))+' satisfies PackedAsset;\n')
 grouped=dest.parent/'scultaGroups';grouped.mkdir(exist_ok=True)
 for group,keys in groups.items():
  imports=[f'import {k} from "../sculta/{k}";' for k in keys]
  (grouped/(group+'.ts')).write_text('// Generated by tools/sculta/bake.py; do not edit.\n'+'\n'.join(imports)+'\nexport default {'+', '.join(keys)+'};\n')
 loaders=',\n'.join(f'  {group}: () => import("./scultaGroups/{group}")' for group in groups)
 memberships={k:group for group,keys in groups.items() for k in keys}
 dest.write_text('// Generated by tools/sculta/bake.py from strict Sculta 0.6.0 GLBs. Do not edit.\nimport type { AssetCatalog } from "./scultaGeometry";\nexport const catalog: AssetCatalog = {};\nconst loaders = {\n'+loaders+'\n};\nexport const assetGroups: Record<string, keyof typeof loaders> = '+json.dumps(memberships,separators=(',',':'))+';\nexport async function loadCatalog(keys: readonly string[]): Promise<void> {\n  const groups = new Set(keys.filter(key => !catalog[key]).map(key => assetGroups[key]).filter(Boolean));\n  await Promise.all([...groups].map(async group => Object.assign(catalog, (await loaders[group]()).default)));\n}\n')
 (ROOT/'tools/sculta/metrics.json').write_text(json.dumps(stats,indent=2)+'\n')
 print('total packed TS bytes',dest.stat().st_size+sum(p.stat().st_size for p in folder.glob('*.ts')))
if __name__=='__main__':main()
