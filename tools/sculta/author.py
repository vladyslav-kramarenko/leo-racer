#!/usr/bin/env python3
"""Original Leo Racer toy models. Sculta 0.6.0 is an offline authoring tool only.
Coordinates in metres: game x right, y up, z rear. Recipes convert to Sculta Z-up.
"""
import math
from pathlib import Path

PAINT='#f020ab'
RED='#fa0001'
BLUE='#0100fa'
DARK='#343940'
RUBBER='#252b32'
METAL='#bcc8ce'
GLASS='#426b80'
TOY_GLASS='#77aaca'
GLASS_TRIM='#354b57'
CHROME='#e0e5e7'
TIRE_EDGE='#3b4149'
LIGHT='#fff1bd'
TAIL='#df493e'
WHITE='#f7f3e9'
YELLOW='#f7b82f'

def fmt(*v): return '('+','.join(f'{x:.5f}' for x in v)+')'
def xyz(x,y,z): return fmt(x,-z,y)
def rgb(c): return fmt(*(int(c[i:i+2],16)/255 for i in (1,3,5)))
class Model:
 def __init__(self,name):
  self.name=name; self.lines=['units("m")']; self.parts={}; self.group='body'; self.smooth=set(); self.polished=False
 def add(self,shape,c,smooth=False):
  n=len(self.lines); name=f'{self.group}__{n:03d}'; self.lines.append(f'{name} = {shape} | color{rgb(c)}')
  if smooth:self.smooth.add(name)
 def box(self,x,y,z,w,h,d,c,bevel=0):
  sh=f'box({w:.5f},{d:.5f},{h:.5f},at={xyz(x,y,z)})'
  if bevel: sh+=f' | bevel(vertical,{min(bevel,w*.24,d*.24):.5f})'
  self.add(sh,c)
 def ball(self,x,y,z,w,h,d,c,detail=1):
  self.add(f'icosphere(1,subdiv={detail}) | scale{fmt(w,d,h)} | move{xyz(x,y,z)}',c,self.polished and detail>=1)
 def cyl(self,x,y,z,r,h,c,axis='z',segs=12):
  self.add(f'cyl({r},{h},segs={segs},axis={axis},at={xyz(x,y,z)})',c,self.polished and segs>=10)
 def frustum(self,x,y,z,r0,r1,h,c,segs=10):
  self.add(f'cone({r0},{r1},{h},segs={segs}) | align(z,center,0) | move{xyz(x,y,z)}',c)
 def tube(self,pts,r,c):
  self.add('tube(['+','.join(xyz(*p) for p in pts)+f'],r={r})',c)
 def hull(self,levels,c,rounded=False):
  # horizontal chamfered sections: (height,width,front z,rear z,corner).
  rings=[]
  for y,w,f,b,k in levels:
   a=w/2; k=min(k,a*.4,(b-f)*.2)
   if rounded:
    pts=[]
    for cx,cz,start in [(a-k,-b+k,-90),(a-k,-f-k,0),(-a+k,-f-k,90),(-a+k,-b+k,180)]:
     for j in range(3):
      angle=math.radians(start+j*45)
      pts.append((cx+k*math.cos(angle),cz+k*math.sin(angle)))
   else:pts=[(-a+k,-b),(a-k,-b),(a,-b+k),(a,-f-k),(a-k,-f),(-a+k,-f),(-a,-f-k),(-a,-b+k)]
   rings.append(f'({y},['+','.join(fmt(*p) for p in pts)+'])')
  self.add('loft(['+','.join(rings)+'],exact=true)',c,self.polished and rounded)
 def profile(self,pts,x,width,c):
  # extrusion of side-view shape, Sculta (x,y,z) -> rotate to make z of extrusion game x.
  self.add('extrude2d(['+','.join(fmt(-z,y) for y,z in pts)+f'],{-width/2},{width/2}) | rot(0,0,90) | rot(0,90,0) | move{xyz(x,0,0)}',c)
 def select(self,g,pivot=None,anim=None):
  self.group=g
  if pivot is not None: self.parts[g]={'pivot':pivot,'anim':anim}
 def write(self,path): path.write_text('\n'.join(self.lines)+'\n')

def tire(m,x,z,r,width,rim=METAL,tread=False):
 # Rounded sidewalls, dark tread and inset contrasting hub; all one baked mesh.
 m.add(f'revolve([(0,0),({r*.85},0),({r},{width*.18}),({r},{width*.82}),({r*.85},{width}),(0,{width})],segs=10) | rot(0,90,0) | move'+xyz(x-width/2,r,z),RUBBER,True)
 side=math.copysign(1,x)
 m.cyl(x+side*width*.48,r,z,r*.64,.055,rim,'x',10)
 m.cyl(x+side*(width*.5+.036),r,z,r*.25,.035,'#74838c','x',8)
 if tread:
  for i in range(10):
   a=math.tau*i/10
   m.add(f'box({width*.91},.13,.10) | rot({math.degrees(a):.4f},0,0) | move'+xyz(x,r+r*.975*math.cos(a),z+r*.975*math.sin(a)),TIRE_EDGE)

def wheels(m,w,l,r=.43,axles=None):
 for z in axles or [-l*.31,l*.31]:
  for side in [-1,1]:
   if m.polished:tire(m,side*(w/2-.12),z,r,.30)
   else:
    x=side*(w/2-.17)
    m.cyl(x,r,z,r,.30,RUBBER,'x',14)
    m.cyl(x+side*.16,r,z,r*.64,.055,METAL,'x',12)
    m.cyl(x+side*.195,r,z,r*.22,.035,'#74838c','x',8)

def lamps(m,w,l,y,front=None,rear=None):
 front=-l/2 if front is None else front
 rear=l/2 if rear is None else rear
 for side in [-1,1]:
  x=side*w*.34
  m.box(x,y,front-.018,w*.19,.22,.075,LIGHT,.04)
  m.box(side*w*.43,y-.012,front-.04,.085,.13,.035,'#ed9d35')
  m.box(side*w*.38,y+.045,rear+.035,.19,.22,.06,TAIL,.025)
 m.box(0,y-.24,front+.025,w*.96,.19,.20,DARK,.07)
 m.box(0,y-.24,rear-.025,w*.96,.19,.20,DARK,.07)
 m.box(0,y-.035,front-.035,w*.30,.18,.055,GLASS_TRIM,.025)
 m.box(0,y-.04,front-.072,w*.26,.031,.025,CHROME)

def mirrors(m,w,y,z):
 for side in [-1,1]:
  m.box(side*w*.52,y-.055,z,.18,.055,.07,DARK)
  m.box(side*w*.57,y,z,.14,.18,.17,GLASS_TRIM,.035)
  m.box(side*w*.57,y,z+.095,.10,.12,.025,CHROME)

def glass(m,w,front,rear,y,h,n=2):
 # Individually framed panes with enough body colour between them at road scale.
 for side in [-1,1]:
  for j in range(n):
   seg=(rear-front)/n;z=front+seg*(j+.5)
   m.box(side*(w/2+.021),y,z,.045,h*.87,seg*.77,TOY_GLASS,.015)
 for z,sign in [(front,-1),(rear,1)]:
  m.box(0,y,z+sign*.015,w*.86,h,.07,GLASS_TRIM,.03)
  m.box(0,y,z+sign*.058,w*.77,h*.81,.035,TOY_GLASS,.018)
 m.box(0,y,front-.085,.045,h*.79,.025,GLASS_TRIM,.005)

def cab(m,w,f,b,base,top,c,n=2):
 # Sloped windshield, coloured sill and rounded roof; not a dark glass cube.
 g=top-base;roof=top-g*.18
 m.hull([(base,w,f,b,.14),(roof,w*.93,f+.15,b-.15,.15)],TOY_GLASS)
 m.hull([(base-.07,w*.96,f+.02,b-.02,.14),(base+.10,w*.99,f,b,.16)],c)
 m.hull([(roof-.025,w*.94,f+.14,b-.13,.15),(top,w*.84,f+.25,b-.24,.14)],c,True)
 for side in [-1,1]:
  for j in range(n+1):
   z=f+.10+(b-f-.20)*j/n
   upper=f+.19+(b-f-.37)*j/n
   m.box(side*w*.471,(base+roof)*.5,z+(upper-z)*.5,.085,roof-base,.095,c)
 # Windshield centre division on tall trucks/cabs.
 if g>.63:
  m.tube([(0,base+.10,f-.006),(0,roof-.035,f+.14)],.025,GLASS_TRIM)

def van(m,w,l,h,color,n=3):
 f=-l/2;b=l/2
 m.hull([(.34,w*.82,f+.18,b-.16,.19),(.55,w*.96,f+.03,b-.03,.24),(.85,w,f,b,.24),(h-.30,w,f+.04,b-.04,.25),(h-.10,w*.96,f+.16,b-.13,.23),(h,w*.80,f+.27,b-.24,.20)],color,True)
 glass(m,w,f+.012,b-.012,h*.73,h*.30,n)
 m.box(0,h*.415,0,w+.035,.12,l*.965,'#e2e1d8',.06)
 wheels(m,w,l,.42 if l<6 else .55)
 lamps(m,w,l,h*.34)
 mirrors(m,w,h*.70,f+.53)
 for side in [-1,1]:
  m.box(side*(w/2+.025),h*.50,f+l*.35,.045,.06,.23,DARK)
 # Rear split-door seam and latch, useful from the player's chase camera.
 m.box(0,h*.43,b+.012,.037,h*.32,.03,GLASS_TRIM)
 m.box(.17,h*.46,b+.035,.18,.06,.038,CHROME)

def truck(m,w,l,c):
 f=-l/2;b=f+1.70
 m.box(0,.82,0,w*.84,.40,l*.96,DARK,.08)
 m.hull([(.86,w*.89,f+.16,b-.08,.18),(1.15,w,f,b,.22),(1.78,w*.99,f+.035,b,.18)],c,True)
 cab(m,w*.96,f+.06,b,1.72,2.83,c,1)
 wheels(m,w,l,.55,[-l*.30,l*.23,l*.38])
 lamps(m,w,l,1.35)
 m.box(0,1.52,f-.012,w*.42,.29,.05,GLASS_TRIM,.035)
 for y in [1.46,1.56]:m.box(0,y,f-.047,w*.35,.025,.025,CHROME,.004)
 mirrors(m,w,2.12,f+.35)
 for side in [-1,1]:
  x=side*w*.43
  m.box(x,.87,b-.14,.38,.13,.65,METAL,.045)
  m.box(x,1.14,b+.47,.35,.36,.81,'#8e9ba1',.06)
  m.box(side*w*.50,1.56,b-.34,.05,.065,.22,GLASS_TRIM)
  # One rear axle mudguard and painted front fender per side.
  m.box(side*w*.43,1.14,l*.31,.46,.13,l*.36,GLASS_TRIM,.04)


def vehicles():
 out={}
 for kind,w,l,h in [('car',1.84,4,1.65),('sportsCar',1.95,4.60,1.16),('alpineSuv',2.10,4.75,2.05),('police',2.01,4.8,2.12),('bcPolice',2.01,4.8,2.12),('pickup',1.95,5,2.05),('skiPickup',2.12,5.1,2.05)]:
  m=Model(kind); m.polished=True; out[kind]=m
  sport=kind=='sportsCar'; pickup=kind in ['pickup','skiPickup']; suv=kind in ['alpineSuv','police','bcPolice']
  paint=WHITE if kind in ['police','bcPolice'] else PAINT
  y=.69 if sport else .86 if pickup or suv else .70
  m.hull([(.32,w*.90,-l*.46,l*.46,.15),(.52,w,-l*.5,l*.5,.24),(y+.22,w*.98,-l*.5+.06,l*.5-.06,.24),(y+.30,w*.87,-l*.43,l*.43,.20)],paint,True)
  f=-l*.25; b=.12 if pickup else l*(.43 if suv else .29)
  cab(m,w*.91,f,b,y+.18,h,paint,1 if pickup or sport else 2)
  if pickup:
   m.box(0,y+.27,l*.26,w*.77,.08,l*.43,DARK,.06)
   for s in [-1,1]: m.box(s*w*.43,y+.46,l*.26,.14,.34,l*.46,paint,.03)
   m.box(0,y+.46,l*.48,w*.91,.34,.13,paint,.03)
  if kind=='skiPickup':
   for k,c in [(-.22,'#eb573d'),(.22,'#4c9fbe')]:
    m.box(k,1.48,1.12,.13,.09,2.28,c,.01)
    m.box(k,1.56,1.06,.16,.13,.24,DARK,.03)
  if sport:
   m.box(0,.98,1.96,w*.92,.09,.35,DARK,.04)
   for s in [-1,1]: m.box(s*.60,.88,1.95,.08,.20,.16,DARK)
  if suv:
   for s in [-1,1]: m.box(s*w*.46,.54,0,.13,.20,l*.73,DARK,.035)
   for s in [-1,1]: m.box(s*.54,h+.055,.10,.09,.11,l*.45,DARK,.02)
  if kind in ['police','bcPolice']:
   for s in [-1,1]:
    m.box(s*w*.498,1.0,0,.045,.30,l*.74,'#2868a5' if kind=='bcPolice' else '#303e54')
    m.box(s*.34,h+.16,0,.58,.19,.30,RED if s<0 else BLUE,.04)
   m.box(0,h+.07,0,1.38,.10,.38,DARK,.03)
  wheels(m,w-.035,l,.34 if sport else .45 if suv or pickup else .38)
  lamps(m,w,l,.68 if sport else .98 if pickup or suv else .78)
  mirrors(m,w,y+.34,f+.11)
  for s in [-1,1]:m.box(s*w*.497,y+.12,f+.48,.045,.065,.22,DARK)
 for kind,w,l,h,n in [('van',2.0,4.8,2.35,3),('camper',2.04,4.80,2.42,2),('canoeVan',2.0,4.85,2.35,3),('parkShuttle',2.08,5.8,2.8,3),('cityBus',2.50,10,3.1,6)]:
  m=Model(kind);m.polished=True;out[kind]=m
  c=WHITE if kind in ['camper','cityBus','parkShuttle'] else PAINT
  van(m,w,l,h,c,n)
  if kind in ['cityBus','parkShuttle','camper']:
   for s in [-1,1]: m.box(s*w*.50,.86,0,.045,.46,l*.97,'#307bc1' if kind!='parkShuttle' else '#287b67',.01)
  if kind=='cityBus':
   for s in [-1,1]: m.tube([(s*.31,h,1.1),(s*.31,h+.8,3.9),(s*.31,h+1.1,5)],.045,DARK)
   m.box(0,h-.30,-l/2-.03,1.40,.19,.035,DARK,.02)
  if kind=='canoeVan':
   m.hull([(h+.10,.65,-1.8,2.0,.28),(h+.30,.87,-2.08,2.14,.35),(h+.43,.70,-1.85,2.0,.28)],'#d38e42')
   m.box(0,h+.44,.04,.44,.025,2.7,'#996138',.1)
  if kind=='camper':
   m.hull([(h,1.58,-1.4,1.2,.22),(h+.42,1.37,-1.0,1.1,.20)],'#e0d9c4')
  if kind=='parkShuttle': m.box(0,h-.29,-l/2-.03,1.45,.20,.04,'#27745a',.03)
 for kind in ['dumpTruck','mixer','snowplow']:
  m=Model(kind);m.polished=True;out[kind]=m; w,l=(2.40,5.3) if kind=='dumpTruck' else (2.42,6.0)
  truck(m,w,l,'#ec9350' if kind=='dumpTruck' else '#e9e5d5' if kind=='mixer' else '#efb72b')
  if kind=='dumpTruck':
   m.select('bed',[0,1.17,2.12],{'type':'swing','axis':'x','amplitude':.20,'speed':.35,'bias':.20})
   m.box(0,1.3,.82,2.44,.20,3.3,'#e9b43d',.08)
   for s in [-1,1]:
    m.box(s*1.15,1.85,.82,.16,1.10,3.3,'#dd9f2a',.06)
    for z in [-.30,.48,1.26,2.04]: m.box(s*1.24,1.84,z,.10,.88,.10,'#f4c34b',.01)
   for z in [-.74,2.42]: m.box(0,1.83,z,2.28,1.0,.15,'#deaa3b',.03)
   for side in [-1,1]:m.box(side*1.15,2.41,.82,.23,.12,3.36,'#f9cc60',.025)
   m.box(0,2.42,2.42,2.31,.12,.19,'#f9cc60',.025)
   m.select('body')
   m.tube([(0,.98,-.12),(0,1.31,.55)],.13,GLASS_TRIM)
   m.tube([(0,1.15,.22),(0,1.35,.72)],.075,CHROME)
   m.box(0,1.27,2.54,1.72,.15,.10,DARK,.025)
  elif kind=='mixer':
   # A rounded, double-tapered mixing drum on a real inclined axle. Keep the
   # shell, stripe and collars on the same independently rotating group.
   angle=76; origin=(0,2.01,-.82)
   axis=[0,math.cos(math.radians(angle)),math.sin(math.radians(angle))]
   m.select('drum',list(origin),{'type':'axialSpin','axis':axis,'speed':.9})
   transform=f' | rot({angle},0,0) | move'+xyz(*origin)
   def drum(profile,c,segs=28):
    m.add('revolve(['+','.join(fmt(*p) for p in profile)+f'],segs={segs})'+transform,c,True)
   # Smooth shoulders, broad belly, tapered loading end and short neck.
   shell=[(.52,0),(.68,.12),(.84,.34),(.98,.63),(1.08,.94),(1.13,1.31),
          (1.13,1.62),(1.08,1.91),(.95,2.25),(.76,2.63),(.57,2.99),(.43,3.15),(.40,3.29)]
   drum([(0,0),*shell,(0,3.29)],'#ee893b')
   def radius(z):
    for (r0,z0),(r1,z1) in zip(shell,shell[1:]):
     if z<=z1:return r0+(r1-r0)*(z-z0)/(z1-z0)
    return shell[-1][0]
   # Two painted diagonal bands with a small surface offset. They visibly
   # orbit and follow the changing radius rather than looking like rigid pipes.
   for phase in [0,math.pi]:
    rings=[]
    for z in [.34,.50,.63,.78,.94,1.12,1.31,1.47,1.62,1.78,1.91,2.08,2.25,2.44,2.63,2.81,2.99]:
     center=phase+(z-.34)*.98
     r=radius(z)
     angles=[center-.26+j*.13 for j in range(5)]
     pts=[((r+.011)*math.cos(a),(r+.011)*math.sin(a)) for a in angles]
     pts += [((r-.035)*math.cos(a),(r-.035)*math.sin(a)) for a in reversed(angles)]
     rings.append(f'({z},['+','.join(fmt(*p) for p in pts)+'])')
    m.add('loft(['+','.join(rings)+'],exact=true)'+transform,WHITE,True)
   # Roller track, front hub and ring around the recessed loading opening.
   drum([(0,1.39),(1.14,1.39),(1.16,1.43),(1.16,1.54),(1.14,1.58),(0,1.58)],'#d47732')
   drum([(0,0),(.40,0),(.41,.075),(0,.075)],'#64747b',20)
   drum([(.31,3.20),(.43,3.20),(.45,3.25),(.45,3.34),(.31,3.34),(.31,3.20)],METAL,20)
   drum([(0,3.27),(.31,3.27),(.31,3.30),(0,3.30)],DARK,20)
   m.select('body')
   # Fixed chassis, roller cradle, water reservoir, rear hopper, open chute and ladder.
   m.box(0,1.18,.50,1.55,.34,2.30,'#6f7980',.09)
   for side in [-1,1]:
    m.box(side*.84,1.39,.58,.24,.50,.37,GLASS_TRIM,.06)
    m.cyl(side*.84,1.68,.58,.19,.30,'#8899a1','y',12)
    m.box(side*.94,.70,2.72,.38,.11,.42,DARK,.04)
   m.cyl(-.83,1.57,-.49,.28,.76,METAL,'z',16)
   m.box(-.83,2.00,-.49,.12,.055,.12,GLASS_TRIM,.02)
   m.box(.82,1.52,-.52,.48,.45,.54,'#717f86',.08)
   m.tube([(.90,1.68,-.40),(.98,1.65,.08),(.98,1.40,.52)],.035,GLASS_TRIM)
   m.hull([(1.66,1.05,2.12,2.70,.08),(2.73,1.18,2.27,2.91,.12)],METAL,True)
   m.hull([(2.66,.64,2.30,2.78,.04),(2.70,1.01,2.22,2.96,.08),(2.80,1.10,2.18,3.03,.08)],GLASS_TRIM,True)
   m.add('box(.44,1.02,.12) | rot(26,0,0) | move'+xyz(0,1.81,3.10),METAL)
   for side in [-1,1]:
    m.add('box(.07,1.02,.22) | rot(26,0,0) | move'+xyz(side*.24,1.88,3.10),'#8a9ba3')
    m.tube([(side*.45,1.26,2.65),(side*.33,1.63,3.11)],.045,GLASS_TRIM)
   for x in [.88,1.13]:m.tube([(x,1.13,2.35),(x,2.80,2.35)],.038,DARK)
   for y in [1.27,1.60,1.93,2.26,2.59]:m.box(1.005,y,2.35,.28,.05,.07,CHROME)
  else:
   m.box(0,1.67,.88,2.18,1.2,3.0,'#d6a226',.12)
   m.box(0,.44,-3.18,2.92,.68,.29,'#f1a92e',.07)
   m.box(0,.15,-3.19,2.92,.12,.34,DARK,.03)
   m.box(0,2.98,-2.0,.55,.16,.27,'#eaa325',.035)
 m=Model('tractor');m.polished=True;out['tractor']=m
 m.box(0,.85,-.12,1.48,.5,2.7,'#345d3b',.10)
 m.hull([(.98,1.28,-1.90,-.15,.14),(1.44,1.28,-1.87,-.15,.17),(1.66,1.06,-1.78,-.16,.17),(1.72,.90,-1.64,-.19,.14)],'#61a755',True)
 m.hull([(1.38,1.40,-.14,1.30,.12),(1.62,1.40,-.14,1.30,.15)],'#4a8a49',True)
 cab(m,1.36,-.08,1.20,1.59,2.76,'#438545',1)
 m.box(0,1.30,-1.92,.79,.34,.075,GLASS_TRIM,.055)
 for y in [1.18,1.29,1.40]:m.box(0,y,-1.97,.63,.035,.035,'#9ba69c',.005)
 for z,r in [(-1.28,.46),(.92,.79)]:
  for side in [-1,1]:
   x=side*(.86 if r>.5 else .72)
   tire(m,x,z,r,.43,'#efc542',r>.5)
   if r>.5:
    # Rounded raised rear fender, dark steps and yellow hub.
    m.profile([(1.24,z-.77),(1.53,z-.54),(1.72,z-.22),(1.72,z+.30),(1.56,z+.59),(1.28,z+.78),(1.27,z+.56),(1.45,z+.35),(1.55,z+.17),(1.55,z-.16),(1.43,z-.40),(1.24,z-.56)],x,.47,'#4b9149')
 m.cyl(.48,1.97,-.73,.055,.80,DARK,'z',8)
 m.box(.48,2.39,-.73,.15,.07,.15,DARK,.02)
 for side in [-1,1]:
  m.box(side*.71,.83,.05,.28,.10,.48,METAL,.035)
  m.box(side*.55,1.40,-1.90,.29,.20,.07,LIGHT,.04)
  m.box(side*.49,1.40,1.29,.20,.18,.06,TAIL,.025)
 mirrors(m,1.36,2.29,-.04)
 m.box(0,.60,1.67,.24,.17,.45,DARK,.045)
 return out

def animals():
 out={}
 # torso radius (x,y,z), belly elevation, head radius, head y/z, palette.
 specs={
 'elk':(.44,.48,.99,1.45,.34,2.12,-1.02,'#ad754c','#e4bf8c'),
 'moose':(.56,.59,1.20,1.78,.42,2.45,-1.18,'#685344','#aa8c68'),
 'bear':(.72,.62,1.12,1.25,.45,1.67,-1.02,'#81563d','#c79c70'),
 'bighorn':(.51,.51,.91,1.13,.35,1.61,-.92,'#aa9277','#e3cfaa'),
 'wolf':(.34,.39,.91,.95,.32,1.28,-.93,'#828d92','#d6d8d2'),
 'fox':(.28,.29,.61,.56,.25,.80,-.56,'#d98236','#fff1cf'),
 'hare':(.27,.30,.39,.38,.20,.66,-.25,'#eef1f3','#fff9ee'),
 'cow':(.53,.48,.98,1.10,.34,1.35,-1.05,'#f2eee2','#e7a4a2'),
 'sheep':(.52,.50,.71,.89,.23,1.10,-.75,'#faf3df','#45423e')}
 for k,(w,h,l,y,hr,hy,hz,c,muzzle) in specs.items():
  m=Model(k);m.polished=True;out[k]=m
  m.ball(0,y,0,w,h,l,c,2 if k in ['elk','bear','moose'] else 1)
  m.ball(0,y-.06,-l*.36,w*.86,h*.88,l*.57,c,1)
  if k=='bear':m.ball(0,y+.10,-l*.49,w*.81,h*.92,l*.50,c,1)
  if k in ['fox','wolf']:m.ball(0,y-.15,-l*.24,w*.75,h*.80,l*.62,muzzle,1)
  if k=='sheep':
   for x in [-.28,.28]:
    for z in [-.38,0,.38]: m.ball(x,y+.15,z,.30,.31,.34,'#eee5d1',1)
  if k=='cow':
   for x,z in [(-.43,.33),(.43,-.36),(.26,.58)]:m.ball(x,y+.16,z,.15,.30,.35,'#343335')
  m.ball(0,y+.05,l*.88,w*.30,h*.34,l*.29,c)
  if k=='cow':m.ball(0,y-h*.78,l*.42,.27,.18,.33,'#dfaaa1',1)
  if k=='fox':
   m.ball(0,y-.03,l*1.21,w*.87,h*.73,l*.69,c,1)
   m.ball(0,y-.02,l*1.72,w*.58,h*.52,l*.30,muzzle,1)
  if k=='wolf':
   m.ball(0,y-.12,l*1.24,w*.52,h*.43,l*.63,c,1)
   m.ball(0,y-.15,l*1.67,w*.34,h*.29,l*.24,'#59626a',1)
  ground=max(.14,y-h*.70);moving=k in ['elk','moose','bear','bighorn','wolf']
  for i,(s,zs) in enumerate([(s,zs) for s in [-1,1] for zs in [-1,1]]):
   x=s*w*.59; z=zs*l*.65
   if moving: m.select('leg'+str(i),[x,ground,z],{'type':'wildlifeStride','phase':0 if s*zs>0 else math.pi})
   r=w*(.29 if k=='bear' else .22)
   m.ball(x,ground*.68,z,r,ground*.41,r*1.25,c)
   m.ball(x,ground*.29,z+.06,r*.75,ground*.34,r*.90,c if k=='bear' else '#66584a')
   if k in ['bear','wolf','fox','hare']:m.ball(x,.10,z-.08,r*1.1,.10,r*1.62,c,1)
   else:
    m.box(x,.075,z-.06,r*1.78,.15,r*2.45,'#383637',.035)
    m.box(x,.085,z-r*.98,r*.10,.13,r*.25,'#66584a',.005)
   m.select('body')
  m.select('head',[0,hy-.12,hz+.15],{'type':'swing','axis':'y','amplitude':.16,'speed':.62})
  neckc=muzzle if k=='wolf' else c
  m.ball(0,(y+hy)*.5,hz*.65,w*.61,max(hr*.8,(hy-y)*.82),hr*.89,neckc)
  m.ball(0,hy,hz,hr,hr*.88,hr*.99,c if k!='sheep' else muzzle,2 if k=='bear' else 1)
  nose_length=1.10 if k in ['moose','elk','wolf','fox','cow'] else .70
  m.ball(0,hy-hr*.22,hz-hr*.75,hr*.74,hr*.49,hr*nose_length,muzzle,1)
  m.ball(0,hy-hr*.13,hz-hr*(.75+nose_length*.92),hr*.31,hr*.18,hr*.16,'#302c2b',1)
  for s in [-1,1]:
   m.ball(s*hr*.71,hy+hr*.18,hz-hr*.50,hr*.19,hr*.20,hr*.12,'#302b29',1)
   m.ball(s*hr*.72,hy+hr*.23,hz-hr*.60,hr*.055,hr*.055,hr*.035,WHITE,0)
   if k in ['fox','wolf']:
    eh=hr*(1.0 if k=='fox' else .82)
    # Pointed ears instead of hare-like oval ears; front inner ear is smaller.
    m.add(f'cone({hr*.43},.015,{eh},segs=5) | scale(1,.53,1) | move'+xyz(s*hr*.70,hy+hr*.57,hz+hr*.22),c)
    m.add(f'cone({hr*.25},.01,{eh*.66},segs=5) | scale(1,.24,1) | move'+xyz(s*hr*.70,hy+hr*.67,hz+hr*.03),'#d9aaa0')
   else:
    eh=hr*(1.8 if k=='hare' else .38)
    m.ball(s*hr*.67,hy+hr*.76+eh*.5,hz+hr*.28,hr*.29,eh,hr*.25,c,1)
    m.ball(s*hr*.67,hy+hr*.76+eh*.45,hz+hr*.09,hr*.16,eh*.71,hr*.10,'#d9aaa0',1)
   if k in ['elk','moose']:
    horn='#d7c39a'; root=(s*hr*.68,hy+hr*.66,hz+.13); joint=(s*(hr+.29),hy+.57,hz+.20); tip=(s*(hr+.65),hy+1.02,hz+.32)
    m.tube([root,joint,tip],.052,horn)
    for j in range(3):
     m.tube([(s*(hr+.26+j*.13),hy+.49+j*.16,hz+.19),(s*(hr+.32+j*.16),hy+.88+j*.20,hz-.12+j*.10)],.028,horn)
    if k=='moose':
     m.ball(s*(hr+.51),hy+.85,hz+.25,.47,.29,.14,horn,1)
     m.ball(s*(hr+.67),hy+1.05,hz+.22,.16,.23,.12,horn,1)
   if k=='bighorn':
    pts=[(s*(hr+.04),hy+.09+.26*math.sin(a),hz+.05+.27*math.cos(a)) for a in [i*math.pi/5 for i in range(9)]]
    m.tube(pts,.085,'#d5bb91')
   if k=='cow': m.frustum(s*hr*.66,hy+.40,hz+.1,.07,.018,.23,'#e0cfac',8)
  if k=='cow':m.parts['head']['anim']={'type':'swing','axis':'x','amplitude':.25,'speed':.6,'bias':-.25}
 return out

def props():
 out={}
 def new(k):
  m=Model(k);out[k]=m;return m
 m=new('cone')
 m.box(0,.035,0,.58,.07,.58,'#eb791f',.06)
 m.frustum(0,.46,0,.25,.055,.78,'#ee822b',12)
 m.frustum(0,.5,0,.153,.126,.10,WHITE,12);m.frustum(0,.69,0,.104,.082,.075,WHITE,12)
 m=new('concreteBlock')
 m.hull([(.04,1.95,-.43,.43,.04),(.19,1.95,-.41,.41,.04),(.40,1.95,-.20,.20,.04),(.83,1.95,-.13,.13,.035)],'#c4c1b9')
 m.box(0,.71,-.16,1.80,.08,.045,'#e7825b',.015)
 m=new('pipes')
 for x,y,r in [(-.52,.47,.44),(.52,.47,.44),(0,1.20,.44)]:
  m.add(f'pipe({r},{r*.80},3.1,segs=14) | rot(90,0,0) | move'+xyz(x,y,0),'#498eb9')
 m=new('gravel')
 for i in range(10):
  a=i*2.399; r=.17+i*.09
  m.ball(math.cos(a)*r,.20+(10-i)*.028,math.sin(a)*r,.40,.25,.35,['#989593','#bab1a2','#807d79'][i%3],0)
 for k in ['pine','alpinePine','snowPine']:
  m=new(k);snow=k=='snowPine'; h=6.3 if k=='alpinePine' else 6.6
  m.cyl(0,h*.22,0,.17,h*.44,'#80553b','z',8)
  if not snow:m.select('crown',[0,1.1,0],{'type':'swing','axis':'z','amplitude':.02,'speed':.9})
  for i in range(6):
   y=h*(.33+i*.105); r=(1.85-i*.235)*(1.05 if k=='pine' else 1)
   m.frustum(0,y,0,r,.04,h*.31,['#2d6350','#34745a','#3f805b','#46865c','#528e61','#5a9868'][i],9)
   if snow:m.frustum(0,y+h*.05,0,r*.73,.02,h*.25,'#ebf4f5',9)
 for k,c in [('roundTree','#72a75b'),('autumnTree','#c87738'),('blossomTree','#e5a5b6')]:
  m=new(k);m.cyl(0,1.35,0,.21,2.7,'#76543b','z',8)
  if k!='autumnTree':m.select('crown',[0,1.9,0],{'type':'swing','axis':'z','amplitude':.025,'speed':1.3})
  for x,z,r,y in [(0,0,1.45,3.3),(-.77,-.15,.89,2.9),(.8,.15,.87,3.02),(.2,.80,.76,3.12),(0,-.8,.85,3.12)]:
   m.ball(x,y,z,r,r*.92,r,c,1)
  m.ball(.1,3.9,-.1,.93,.88,.90,{'roundTree':'#8dbc66','autumnTree':'#e9a449','blossomTree':'#f2c5ce'}[k],1)
 for k,c in [('rock','#8f908a'),('bush','#5f9460'),('snowbank','#e7f1f4')]:
  m=new(k)
  for i,(x,z,r) in enumerate([(-.35,0,.57),(.38,.06,.52),(.05,-.30,.43)]):
   m.ball(x,r*.51,z,r,.57*r,r*.76,c,0 if k=='rock' else 1)
 m=new('flowers')
 for i in range(7):
  x=math.sin(i*2.4)*.44;z=math.cos(i*2.4)*.44;h=.28+(i%3)*.09
  m.cyl(x,h/2,z,.027,h,'#5a974e','z',5)
  m.ball(x,h,z,.11,.075,.11,['#f4ce4a','#e79cae','#f2eadb'][i%3],0)
 m=new('log')
 m.cyl(0,.28,0,.28,2.7,'#77533c','y',12)
 for s in [-1,1]:
  m.cyl(0,.28,s*1.35,.238,.035,'#d0a476','y',12)
  m.cyl(0,.28,s*1.37,.13,.026,'#b78857','y',10)
 m=new('hayBale')
 m.cyl(0,.55,0,.55,1.24,'#d7a94e','x',16)
 for x in [-.33,.33]: m.cyl(x,.55,0,.558,.035,'#b98639','x',16)
 for s in [-1,1]:m.cyl(s*.63,.55,0,.34,.024,'#eac778','x',14)
 m=new('silo')
 m.cyl(0,3.25,0,1.65,6.5,'#b0b6b6','z',16)
 m.ball(0,6.38,0,1.67,1.18,1.67,'#839399',1)
 for y in [1,2.5,4,5.5]:m.cyl(0,y,0,1.68,.10,'#859397','z',16)
 m=new('roadPumpkin')
 m.ball(0,.48,0,.61,.47,.61,'#e48e32',2)
 for i in range(7):
  a=i*math.tau/7;m.ball(math.cos(a)*.24,.48,math.sin(a)*.24,.37,.43,.37,'#ef9a3d',1)
 m.box(0,1.00,0,.13,.18,.13,'#648244',.025)
 m=new('pumpkinPile')
 for i,(x,z) in enumerate([(-.55,-.32),(.55,-.29),(0,.48),(.0,-.16)]):
  y=.38 if i<3 else .82;m.ball(x,y,z,.51,.38,.49,'#e58a31',1);m.box(x,y+.37,z,.10,.17,.10,'#657d43',.022)
 m=new('leafPile')
 for i in range(13):
  a=i*2.4;r=.08+i*.055;m.ball(math.cos(a)*r,.11+(13-i)*.016,math.sin(a)*r,.25,.08,.19,['#bc663a','#dc8c39','#edae4b'][i%3],0)
 m=new('fence')
 for x in [-1.88,1.88]:m.box(x,.65,0,.14,1.30,.16,'#946843',.02)
 for y in [.43,.95]:m.box(0,y,0,3.9,.13,.11,'#b88756',.018)
 m=new('house')
 m.box(0,1.55,0,4.2,3.10,3.7,'#e7d3ae',.10)
 m.hull([(3.1,4.55,-2.05,2.05,.07),(4.65,.12,-2.05,2.05,.025)],'#9b5443')
 m.box(.85,1,-1.88,.77,2,.095,'#79574a',.04)
 for x in [-1.20,1.20]:m.box(x,1.95,-1.89,.91,.86,.085,'#618ba0',.06)
 m=new('shop')
 m.box(0,1.85,0,6.0,3.70,5.14,'#dfd8cb',.10)
 m.box(-.6,3.25,-2.65,3.55,.75,.16,'#477a78',.06)
 m.box(-.6,1.4,-2.58,4.05,1.65,.035,'#547d92',.07)
 m.box(2.2,1.4,-2.58,.7,1.8,.035,'#547d92',.03)
 m.box(0,3.80,0,6.2,.17,5.25,'#476e70',.04)
 m=new('building')
 m.box(0,5.5,0,8.0,11,7.14,'#bdb6a7',.14)
 for floor in range(4):
  for col in range(3):
   for side in [-1,1]:
    m.box(-2.6+col*2.6,1.2+floor*2.6,side*3.57,1.38,1.28,.04,'#658599',.05)
    m.box(side*4.0,1.2+floor*2.6,-2.1+col*2.1,.04,1.28,1.2,'#658599',.008)
 m.box(0,11.0,0,8.3,.20,7.3,'#8d9292',.08)
 m=new('streetLamp')
 m.box(0,.15,0,.36,.30,.36,'#4b5359',.06);m.cyl(0,2.4,0,.09,4.5,'#727d83','z',10)
 m.tube([(0,4.45,0),(0,4.65,-.22),(0,4.65,-1.20)],.065,'#727d83')
 m.box(0,4.50,-1.2,.42,.18,.66,'#343d45',.08)
 m.box(0,4.41,-1.2,.32,.05,.52,LIGHT,.02)
 m=new('sign')
 m.box(0,.04,0,.36,.08,.36,DARK,.045);m.cyl(0,.77,0,.055,1.45,METAL,'z',8)
 m.cyl(0,1.75,0,.78,.09,DARK,'y',3)
 m.cyl(0,1.75,-.055,.66,.06,YELLOW,'y',3)
 m.box(0,1.79,-.09,.12,.37,.035,DARK,.02);m.ball(0,1.51,-.10,.065,.065,.035,DARK,0)
 m=new('barrier')
 for x in [-.85,.85]:
  m.box(x,.04,0,.50,.08,.42,DARK,.04);m.box(x,.48,0,.12,.95,.12,METAL,.018)
 for i in range(6):m.box(-.83+i*.33,.72,0,.33,.31,.10,WHITE if i%2 else '#e46c49',.02)
 m.cyl(-.85,1.0,0,.11,.08,DARK,'z',8)
 m.select('beacon',[-.85,1.04,0],{'type':'blink','hz':1,'duty':.5})
 m.ball(-.85,1.11,0,.115,.08,.115,'#ffc027',1)
 m=new('trafficLight')
 m.box(0,.05,0,.35,.10,.35,DARK,.04);m.cyl(0,1.7,0,.085,3.4,METAL,'z',8);m.box(0,3.95,0,.46,1.30,.34,DARK,.06)
 for name,y,dim,lit,start,end in [('green',3.55,'#214d33','#40e26b',0,.5),('amber',3.95,'#5b4821','#ffca36',.5,.6),('red',4.35,'#542829','#ff4848',.6,1)]:
  m.cyl(0,y,-.18,.13,.06,dim,'y',12)
  m.box(0,y+.16,-.24,.31,.08,.30,DARK,.03)
  m.select(name,[0,y,-.21],{'type':'cycle','period':9,'from':start,'to':end})
  m.cyl(0,y,-.22,.13,.075,lit,'y',12);m.select('body')
 m=new('scarecrow')
 m.cyl(0,1.36,0,.075,2.72,'#976a41','z',8)
 m.box(0,1.95,0,.6,.9,.37,'#7895a4',.1);m.box(0,2.25,0,2.2,.27,.30,'#7895a4',.07)
 m.ball(0,2.72,0,.32,.34,.30,'#d8a15e',1);m.cyl(0,3.0,0,.46,.08,'#b98f50','z',12);m.frustum(0,3.18,0,.29,.19,.31,'#bb934e',12)
 for x in [-.12,.12]:m.ball(x,2.80,-.26,.035,.043,.026,DARK,0)
 for x in [-1.13,1.13]:m.box(x,2.22,0,.21,.22,.24,'#dfb765',.02)
 m=new('snowFort')
 for row in range(3):
  for x in [-1.75,-1.05,-.35,.35,1.05,1.75]:m.box(x,.23+row*.44,0,.68,.42,.55,'#eef4f7' if row%2 else '#e0ebf1',.07)
 for x in [-1.75,-.35,1.05]:m.box(x,1.43,0,.62,.30,.55,'#f6fafb',.06)
 m=new('viewpoint')
 m.box(0,.77,0,.09,1.54,.12,METAL,.025);m.box(0,1.72,0,1.75,.73,.12,'#467e74',.06)
 m.box(0,1.72,-.072,1.55,.53,.035,'#eff0db',.04)
 for x in [-.49,0,.49]:m.ball(x,1.71,-.10,.19,.17,.025,'#57946c',0)
 m=new('sailboat')
 m.hull([(.0,1.10,-2.2,1.9,.22),(.48,1.64,-2.55,2.02,.36),(.72,1.50,-2.43,1.95,.36)],WHITE)
 m.box(0,.77,0,1.20,.08,3.2,'#b48956',.12)
 m.select('rig',[0,.60,0],{'type':'swing','axis':'z','amplitude':.06,'speed':1.2})
 m.cyl(0,2.85,.12,.047,4.4,METAL,'z',8)
 m.add('extrude2d([(0,.90),(-1.80,.93),(-.06,4.65)],-.035,.035) | rot(0,0,90) | rot(0,90,0)',WHITE)
 m.add('extrude2d([(0,.85),(1.35,.87),(.08,3.6)],-.035,.035) | rot(0,0,90) | rot(0,90,0)','#efae52')
 return out

def excavator():
 m=Model('excavator');m.polished=True
 for s in [-1,1]:
  m.profile([(.08,-1.40),(.27,-1.75),(.55,-1.75),(.79,-1.42),(.79,1.42),(.55,1.75),(.27,1.75),(.08,1.40)],s*1.08,.80,RUBBER)
  m.box(s*1.08,.40,0,.82,.37,2.74,'#52595b',.08)
  for z in [-1.16,-.57,0,.57,1.16]:
   m.cyl(s*1.50,.37,z,.23,.10,METAL,'x',12)
   m.cyl(s*1.56,.37,z,.09,.03,'#747d82','x',8)
  for z in [-1.45,-.96,-.48,0,.48,.96,1.45]:m.box(s*1.08,.795,z,.83,.06,.12,'#53585a',.015)
 m.box(0,.92,.06,2.18,.36,2.44,DARK,.09)
 m.cyl(0,1.16,.06,.79,.21,'#777c78','z',14)
 m.ball(-2.6,.20,-3.45,1.15,.50,.90,'#b99568',1)
 def dig(part):return {'type':'dig','rig':'standalone','part':part}
 m.select('house',[0,1.16,.06],dig('house'))
 m.hull([(1.23,2.52,-1.18,1.53,.18),(1.94,2.49,-1.10,1.50,.18),(2.19,2.20,-.93,1.35,.18)],YELLOW,True)
 m.box(-.58,2.48,-.47,1.14,1.31,1.24,YELLOW,.11)
 m.box(-.58,2.60,-1.106,1.00,.71,.05,TOY_GLASS,.035)
 m.box(-1.16,2.60,-.47,.05,.71,.91,TOY_GLASS,.015)
 m.box(-.01,2.60,-.47,.05,.71,.91,TOY_GLASS,.015)
 m.box(-.58,3.16,-.47,1.28,.12,1.39,DARK,.06)
 for y in [1.51,1.67,1.83]:m.box(.055,y,1.52,1.20,.065,.065,DARK,.012)
 for z in [.49,.76,1.03]:m.box(1.235,1.68,z,.06,.35,.105,'#bc8727',.008)
 m.box(-.58,2.29,-1.12,.70,.10,.05,LIGHT,.018)
 m.box(-.58,2.61,-1.15,.055,.69,.04,DARK,.009)
 # Baked pins are retained; the runtime poses the links with one coherent digging cycle.
 root=[.60,1.90,-.9]; elbow=[.60,4.10,-2.82]; wrist=[.60,2.0,-3.18]
 m.select('boom',root,dig('boom'))
 m.tube([(.60,1.9,-.9),(.60,3.47,-2.0),(.60,4.1,-2.82)],.23,YELLOW)
 m.tube([(.40,1.63,-1.1),(.40,3.20,-1.95)],.10,METAL)
 m.cyl(.60,4.10,-2.82,.21,.60,DARK,'x',12)
 m.select('stick',elbow,dig('stick'))
 m.tube([(.60,4.1,-2.82),(.60,2.0,-3.18)],.19,'#edab30')
 m.cyl(.60,2.0,-3.18,.16,.58,DARK,'x',12)
 m.select('bucket',wrist,dig('bucket'))
 # Scoop with separately modeled back, floor, cheeks and teeth (no filled cube).
 m.box(.6,1.75,-3.45,1.03,.16,.74,'#69747a',.04)
 m.box(.6,2.10,-3.09,1.03,.61,.14,'#69747a',.035)
 for s in [-1,1]:m.box(.6+s*.46,2.00,-3.44,.12,.42,.72,'#69747a',.035)
 for x in [.23,.47,.71,.95]:m.box(x,1.72,-3.86,.14,.11,.24,'#9ca5a5',.028)
 m.select('soil',[.6,1.95,-3.48],dig('soil'))
 m.ball(.6,1.95,-3.48,.43,.25,.32,'#a77947',0)
 return m

def catalog():
 from complex import models
 v=vehicles();d={**v,**animals(),**props(),**extended(),**models(v)};d['excavator']=excavator();return d

def extended():
 out={}
 def new(k):
  m=Model(k);out[k]=m;return m
 m=new('crane')
 m.box(0,.4,0,3,.8,3,'#bfbdb5',.12)
 for x in [-.50,.50]:
  for z in [-.50,.50]:
   m.box(x,6.8,z,.15,12,.15,YELLOW,.018)
 for y in [1,3,5,7,9,11,12.6]:
  m.box(0,y,0,1.16,.12,1.16,YELLOW,.025)
 for y in [1.2,3.2,5.2,7.2,9.2,11.2]:
  for z in [-.53,.53]:m.tube([(-.50,y,z),(.50,y+1.6,z)],.045,'#d39725')
 m.select('jib',[0,12.6,0],{'type':'spin','axis':'y','speed':.1})
 m.cyl(0,12.65,0,.72,.20,DARK,'z',12)
 m.box(0,13.18,.64,1.32,1.05,1.43,YELLOW,.12)
 m.box(0,13.30,-.10,1.06,.70,.05,GLASS,.03)
 for x in [-.25,.25]:
  m.box(x,14.17,-2.5,.13,.13,19.0,YELLOW,.022)
  m.box(x,13.75,-2.5,.13,.13,19.0,YELLOW,.022)
  for z in [-10,-8,-6,-4,-2,0,2,4,6]:
   m.tube([(x,13.75,z),(x,14.17,z+1.0)],.04,YELLOW)
 m.box(0,13.7,6.0,1.3,1.05,1.55,'#858e92',.10)
 m.cyl(0,10.55,-10,.04,6.30,DARK,'z',6);m.box(0,7.2,-10,.45,.38,.45,'#ed8043',.06)
 m=new('windmill')
 m.frustum(0,4.5,0,1.4,.75,9,'#f5e8cc',12)
 m.box(0,9.05,0,1.7,1.35,2.0,'#bb503d',.12)
 m.hull([(9.67,2.10,-1.15,1.15,.12),(10.7,.20,-.2,.20,.04)],'#874435')
 m.box(0,.90,-1.43,.85,1.80,.08,'#84613e',.06)
 for y,z in [(3.9,-1.23),(6.6,-1.0)]:m.box(0,y,z,.52,.65,.075,GLASS,.03)
 m.select('rotor',[0,9,-1.55],{'type':'spin','axis':'z','speed':.8})
 m.cyl(0,9,-1.55,.29,.34,METAL,'y',12)
 for i in range(4):
  a=i*90
  m.add(f'box(.55,.10,3.15,at=(.22,0,2.12)) | bevel(vertical,.04) | rot(0,{a},0) | move'+xyz(0,9,-1.64),'#f0e8d1')
  m.add(f'box(.10,.12,4,at=(0,0,2.0)) | rot(0,{a},0) | move'+xyz(0,9,-1.60),'#9a7046')
 # Snowman is made of the same three detachable sections used on impact.
 for k,cy,r in [('snowmanBase',.65,.75),('snowmanTorso',1.65,.55),('snowmanHead',2.42,.40)]:
  m=new(k);m.ball(0,0,0,r,r*.92,r,'#edf3f6',2)
  if k=='snowmanTorso':
   for y in [-.15,.10]:m.ball(0,y,-.53,.064,.064,.04,DARK,0)
   for side in [-1,1]:m.tube([(side*.45,0,0),(side*1.25,.25,0)],.045,'#8c6b45')
   m.cyl(0,.47,0,.43,.13,'#d95143','z',14);m.box(.29,.27,-.39,.21,.43,.09,'#d95143',.025)
  if k=='snowmanHead':
   m.cyl(0,.38,0,.48,.09,DARK,'z',14);m.cyl(0,.63,0,.28,.50,DARK,'z',14)
   m.cyl(0,.40,0,.29,.08,'#e26739','z',14)
   m.add('cone(.10,0,.43,segs=10) | rot(-90,0,0) | move'+xyz(0,0,-.36),'#ed973c')
   for x in [-.13,.13]:m.ball(x,.11,-.35,.055,.055,.04,DARK,0)
 # Historical freight rolling stock, dimensions kept compatible with railway spacing.
 m=new('locomotive')
 m.box(0,1,0,2.7,.42,9,DARK,.12)
 m.cyl(0,2.15,-1.1,1.0,5.6,'#3b4548','y',18)
 m.cyl(0,2.15,-3.96,.95,.16,DARK,'y',18)
 for z in [-2.8,-1.1,.6]:m.cyl(0,2.15,z,1.03,.10,'#c5a359','y',18)
 m.cyl(0,3.28,-3,.30,1.12,DARK,'z',12);m.cyl(0,3.85,-3,.40,.16,'#c5a359','z',12)
 m.ball(0,3.19,-.5,.36,.31,.36,'#c5a359',1)
 m.box(0,2.48,3,2.66,2.50,2.5,'#405e4a',.14)
 m.box(0,3.78,3,2.95,.18,2.9,DARK,.12)
 for s in [-1,1]:m.box(s*1.34,2.94,2.8,.045,.98,1.12,GLASS,.01)
 m.cyl(0,2.91,-4.2,.24,.27,LIGHT,'y',12)
 m.hull([(.26,2.75,-5.06,-4.15,.05),(.94,2.50,-4.32,-4.1,.05)],'#8b979a')
 for s in [-1,1]:m.cyl(s*.90,.4,-3.8,.35,.25,RUBBER,'x',12)
 m=new('driverWheel')
 m.cyl(0,0,0,.78,.30,RUBBER,'x',18);m.cyl(0,0,0,.60,.32,'#8d4941','x',18)
 for i in range(6):
  a=i*60;m.add(f'box(.34,.10,1.12) | rot({a},0,0)', '#d8b86b')
 m.cyl(0,0,0,.19,.38,METAL,'x',12)
 for k,l in [('tender',6),('oreWagon',7),('caboose',7)]:
  m=new(k);m.box(0,.65,0,2.6,.35,l,DARK,.06)
  wheels(m,2.7,l,.50,[-l*.30,l*.30])
  m.box(0,.96,0,2.8,.24,l-.20,'#6c777a',.06)
  if k=='tender':m.box(0,1.8,0,2.8,1.66,5.7,'#385446',.16)
  if k=='oreWagon':
   for x in [-1.40,1.40]:
    m.box(x,1.8,0,.16,1.5,6.8,'#b47a51',.04)
    for z in [-2.5,0,2.5]:m.box(x,1.8,z,.20,1.55,.15,METAL,.025)
   for z in [-3.3,3.3]:m.box(0,1.8,z,2.9,1.5,.18,'#a26744',.04)
  if k in ['tender','oreWagon']:
   for i in range(10):m.ball((i%2-.5)*1.15,2.57 if k=='tender' else 2.38,-2.25+(i//2)*1.10,.62,.43,.63,'#333a3c' if k=='tender' else ['#a49c8d','#877d74','#bcab91'][i%3],0)
  if k=='caboose':
   m.box(0,2,0,2.8,2.3,5.7,'#b75343',.14);m.box(0,3.2,0,3,.20,6,DARK,.08)
   m.box(0,3.64,0,2,.88,1.8,'#b75343',.12);m.box(0,4.15,0,2.2,.15,2,DARK,.08)
   for x in [-1.42,1.42]:
    for z in [-1.8,1.8]:m.box(x,2.4,z,.05,.8,.8,GLASS,.01)
 m=new('skyTrain')
 l=8.4;w=2.5
 m.hull([(.20,2.2,-l*.47,l*.47,.24),(.42,w,-l/2,l/2,.32),(2.60,w,-l/2,l/2,.32),(2.90,2.14,-l*.46,l*.46,.28)],PAINT)
 for s in [-1,1]:
  m.box(s*1.265,2.0,0,.035,.9,l-1,GLASS,.01)
  m.box(s*1.27,1.15,0,.045,.32,l-.6,'#1c6fb6',.01)
  for z in [-l/4,l/4]:m.box(s*1.28,1.45,z,.035,1.80,1.10,'#1c6fb6',.008)
 for z in [-l/2-.02,l/2+.02]:m.box(0,2.0,z,2.0,.85,.05,GLASS,.04)
 m.box(0,.18,0,2.20,.30,l-.8,DARK,.06)
 m=new('biplane')
 m.ball(0,0,-.60,.77,.65,2.40,YELLOW,2)
 m.ball(0,.06,2.05,.49,.43,2.12,YELLOW,1)
 m.cyl(0,0,-3.15,.63,.60,'#b99c62','y',14)
 m.box(0,1.35,-.5,11.5,.18,1.65,YELLOW,.13);m.box(0,-.44,-.25,10.6,.18,1.75,YELLOW,.13)
 m.ball(0,.50,-1.68,.63,.62,.75,GLASS,1)
 m.box(0,1.02,-1.68,1.17,.10,1.42,YELLOW,.08)
 m.box(0,.17,3.4,3.7,.13,1.3,YELLOW,.11)
 m.ball(0,.82,3.67,.10,.83,.75,'#db6848',1)
 for s in [-1,1]:
  m.box(s*5.3,1.35,-.5,.85,.20,1.58,'#d8583f',.09)
  m.box(s*4.98,-.44,-.25,.65,.20,1.68,'#d8583f',.09)
  for z in [-.95,.40]:m.tube([(s*3.8,-.34,z),(s*3.8,1.25,z-.12)],.048,METAL)
  m.tube([(s*.55,-.50,-1.2),(s*.90,-1.08,-1.25)],.05,DARK)
  m.cyl(s*.90,-1.08,-1.25,.37,.28,RUBBER,'x',12)
  m.cyl(s*1.06,-1.08,-1.25,.16,.05,METAL,'x',10)
 m=new('propeller')
 m.box(0,0,0,.17,2.60,.10,DARK,.045)
 for s in [-1,1]:m.box(0,s*1.17,0,.18,.26,.11,WHITE,.035)
 m.ball(0,0,-.13,.24,.24,.25,'#d8583f',1)
 return out
