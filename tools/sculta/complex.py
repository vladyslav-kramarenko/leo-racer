"""Sculta-authored original scenic assemblies; game-space anchors match DEV.
All shapes are closed solids; only the baked indexed meshes enter the game.
"""
import math
from author import Model, fmt, xyz, rgb, DARK, METAL, WHITE, GLASS, YELLOW, PAINT

WOOD='#986a48'; SNOW='#fffdf8'; ICE='#b1dbe9'; STEEL='#81909b'; RED='#d34f41'; CREAM='#f2dfbb'; GREEN='#547f52'; STRAW='#e3bf69'; SOIL='#a07a50'

def new(name,exclusion=None,cutout=None,tints=None):
 m=Model(name); m.meta={}
 if exclusion: m.meta['placementExclusion']=exclusion
 if cutout: m.meta['groundCutout']=cutout
 if tints: m.meta['tints']=tints
 return m

def group(m,name,pivot,anim,unlit=None):
 m.select(name,pivot,anim)
 if unlit is not None:m.parts[name]['unlit']=unlit

def loft(m,sections,c):
 # (y, points in game XZ); choose CCW in Sculta XY, same vertex count.
 rings=[]
 for y,points in sections:
  rings.append(f'({y:.5f},['+','.join(fmt(x,-z) for x,z in points)+'])')
 m.add('loft(['+','.join(rings)+'],exact=true)',c)

def rect(x,z,w,d): return [(x-w/2,z+d/2),(x+w/2,z+d/2),(x+w/2,z-d/2),(x-w/2,z-d/2)]
def roof(m,x,y,z,w,d,h,c):
 loft(m,[(y,rect(x,z,w,d)),(y+h,rect(x,z,.12,d-.04))],c)

def tilted(m,x,y,z,w,h,d,c,rx=0,rz=0):
 m.add(f'box({w:.5f},{d:.5f},{h:.5f}) | rot({rx:.5f},{-rz:.5f},0) | move{xyz(x,y,z)}',c)

def low_rod(m,a,b,r,c):
 # Four-sided tiny beams keep the geodesic lattice cheap on phones.
 x,y,z=(b[i]-a[i] for i in range(3));length=math.sqrt(x*x+y*y+z*z)
 tilt=math.degrees(math.acos(y/length));azimuth=math.degrees(math.atan2(-z,x));center=tuple((a[i]+b[i])/2 for i in range(3))
 m.add(f'cyl({r},{length:.5f},segs=4,axis=z) | rot(0,{tilt:.5f},0) | rot(0,0,{azimuth:.5f}) | move{xyz(*center)}',c)

def ring(m,x,y,z,r,minor,c,segs=16,rings=5,scale=(1,1,1),rot=(0,0,0)):
 m.add(f'torus({r},{minor},segs={segs},rings={rings}) | scale{fmt(scale[0],scale[2],scale[1])} | rot{fmt(*rot)} | move{xyz(x,y,z)}',c)

def copy(m,src,at=(0,0,0),scale=1,rx=0,paint=None):
 # Named groups already flattened to one destination group; transform around model origin.
 for line in src.lines[1:]:
  name,body=line.split(' = ',1)
  shape,color=body.rsplit(' | color',1)
  if paint and color==rgb(PAINT): color=rgb(paint)
  n=len(m.lines)
  dest=f'{m.group}__{n:03d}'
  m.lines.append(f'{dest} = {shape} | scale{fmt(scale,scale,scale)} | rot({rx:.5f},0,0) | move{xyz(*at)} | color{color}')
  if name in src.smooth:m.smooth.add(dest)

def pine(m,x,y,z,s=1,snow=False):
 m.cyl(x,y+1*s,z,.14*s,2*s,WOOD,'z',7)
 for i in range(3):
  r=(1.42-i*.34)*s; h=(2.0-i*.22)*s; base=y+(1.1+i*1.24)*s
  m.frustum(x,base+h/2,z,r,.06*s,h,['#3a664f','#487c5d','#65a279'][i],9)
  if snow:m.frustum(x,base+h*.64,z,r*.70,.045*s,h*.72,SNOW,9)

def lodge(m,x,y,z,w,d,h,roofh,snow=False,wall=WOOD):
 m.box(x,y+h/2,z,w,h,d,wall,.13)
 roof(m,x,y+h,z,w+.3,d+.25,roofh,'#755445')
 roof(m,x,y+h+.12,z,w+.7,d+.7,roofh,SNOW if snow else '#3a5144')
 m.box(x,y+1.05,z-d/2-.05,w*.18,2.1,.13,'#513a2b',.035)
 for side in [-1,1]:
  xx=x+side*w*.31
  m.box(xx,y+h*.60,z-d/2-.045,w*.25,h*.45,.09,CREAM,.04)
  m.box(xx,y+h*.60,z-d/2-.10,w*.21,h*.37,.08,GLASS,.03)
  m.box(xx,y+h*.60,z-d/2-.15,.075,h*.39,.08,CREAM)
  m.box(xx,y+h*.60,z-d/2-.15,w*.22,.075,.08,CREAM)
 for yy in [y+.25,y+h-.21]:m.box(x,yy,z-d/2-.10,w+.08,.14,.12,CREAM,.02)
 for side in [-1,1]:
  for zz in [z-d*.24,z+d*.24]:
   xx=x+side*(w/2+.04);m.box(xx,y+h*.60,zz,.10,h*.38,d*.24,CREAM,.03)
   m.box(xx+side*.06,y+h*.60,zz,.07,h*.30,d*.19,GLASS,.025)

def pumpkin(m,x,y,z,r,c='#ec8b32'):
 # Ribbed silhouette without a high-resolution sphere: overlapping closed lobes.
 m.ball(x,y+r*.72,z,r*.88,r*.72,r*.88,c,1)
 for j in range(5):
  a=j*math.tau/5
  m.ball(x+math.cos(a)*r*.42,y+r*.68,z+math.sin(a)*r*.42,r*.58,r*.66,r*.58,c if j%2 else '#e77c2b',0)
 m.frustum(x,y+r*1.45,z,r*.12,r*.08,r*.24,'#688349',6)

def person(color,skis=False):
 m=Model('person');m.box(0,.98,0,.52,.62,.38,color,.11)
 m.ball(0,1.50,-.035,.22,.23,.22,'#f1bc89',1)
 m.ball(0,1.65,.015,.25,.16,.25,'#e9b84c',1)
 m.box(0,1.53,-.245,.36,.12,.05,DARK,.035)
 for s in [-1,1]:
  x=s*.16;m.box(x,.42,0,.16,.54,.19,'#45556c',.025)
  m.box(x,.13,-.08,.22,.16,.42,DARK,.04)
  m.box(x,.027,-.12,.18 if skis else .046,.045,2 if skis else .52,'#dc6a46' if skis else METAL,.01)
  m.tube([(s*.25,1.19,0),(s*.39,.97,-.10),(s*.44,.80,-.25)],.075,color)
  if skis:m.tube([(s*.44,.82,-.25),(s*.53,.035,.31)],.024,DARK)
 return m

def seated(m,x,y,z,shirt,skin='#edbb8b',hat='#dfb74d'):
 m.box(x,y+.27,z,.40,.50,.36,shirt,.07)
 m.ball(x,y+.78,z-.03,.21,.22,.21,skin,1);m.ball(x,y+.91,z,.24,.12,.23,hat,1)
 m.cyl(x,y+.88,z,.25,.055,hat,'z',9)
 for s in [-1,1]:
  m.box(x+s*.12,y,z-.15,.14,.13,.38,'#45576c',.02)
  m.box(x+s*.12,y-.2,z-.27,.14,.37,.14,'#45576c',.02)
  m.box(x+s*.12,y-.38,z-.34,.18,.10,.24,DARK,.02)
  m.tube([(x+s*.20,y+.40,z),(x+s*.27,y+.16,z-.09),(x+s*.22,y+.03,z-.22)],.06,shirt)
  m.ball(x+s*.07,y+.79,z-.225,.026,.026,.021,DARK,0)

def pipeTrench():
 m=new('pipeTrench',cutout={'center':[0,0],'size':[3.8,24]})
 m.box(0,-2.16,0,3.8,.12,24,'#61452f')
 for s in [-1,1]:
  x=s*2.05
  m.box(x,-1.05,0,.30,2.2,24.4,'#ac7b4d')
  for y,c,h in [(-.32,'#d3ad78',.30),(-1.45,'#896343',.25)]:m.box(x,y,0,.32,h,24.4,c)
  for z in [-10,-6,-2,2,6,10]:m.box(s*1.88,-1.02,z,.18,2.15,.22,WOOD,.02)
 for z in [-12.1,12.1]:m.box(0,-1.05,z,4.1,2.2,.2,'#ac7b4d')
 for x,y,zs in [(0,-1.35,[-8.5,-3.5,1.5]),(5.2,.78,[-7,-1])]:
  for z in zs:
   m.cyl(x,y,z,.70,4.8,'#3b8ac2','y',16)
   for dz in [-2.4,2.4]:
    m.cyl(x,y,z+dz,.57,.05,'#153f54','y',16)
    ring(m,x,y,z+dz,.65,.07,'#9eafb6',16,5,rot=(90,0,0))
 for i in range(8):m.ball(4.2,.4,-10+i*2.6,1.35,.8,1.3,['#bc915c','#d0a16c'][i%2],1)
 for z in [-7,-1]:
  for dz in [-1.8,1.8]:m.box(5.2,.12,z+dz,2.1,.14,.25,WOOD)
 # Open trench and excavator are independent meshes, wheels and boom above the working end.
 for x in [3.9,6.1]:
  m.box(x,.38,8.6,.72,.67,3.6,DARK,.22)
  for z in [7.4,8.6,9.8]:m.cyl(x,.38,z,.22,.75,STEEL,'x',10)
 # Excavator upper carriage and each link have their own shared animation group.
 def dig(part):return {'type':'dig','rig':'trench','part':part}
 m.select('house',[5,1.12,8.6],dig('house'))
 m.box(5,1.12,8.6,3,.80,2.5,YELLOW,.17)
 m.box(5.8,2.2,8.6,1.4,1.8,1.7,YELLOW,.14)
 m.box(5.08,2.3,8.6,.05,1.18,1.27,GLASS)
 m.box(5.8,3.17,8.6,1.6,.18,1.9,DARK,.05)
 m.select('boom',[4.2,1.5,8.6],dig('boom'))
 m.tube([(4.2,1.5,8.6),(2,3.8,8.6)],.22,YELLOW)
 m.tube([(4.2,1.6,8.35),(2.5,3.3,8.35)],.09,METAL)
 m.cyl(2,3.8,8.6,.19,.48,DARK,'y',10)
 m.select('stick',[2,3.8,8.6],dig('stick'))
 m.tube([(2,3.8,8.6),(.2,-.4,8.6)],.18,YELLOW)
 m.cyl(.2,-.4,8.6,.14,.49,DARK,'y',10)
 m.select('bucket',[.2,-.4,8.6],dig('bucket'))
 m.box(.2,-.81,8.6,1.27,.15,.94,STEEL,.03);m.box(.67,-.55,8.6,.15,.58,.94,STEEL,.02)
 for z in [8.19,9.01]:m.box(.2,-.56,z,1.17,.54,.13,STEEL,.02)
 for z in [8.25,8.6,8.95]:m.box(-.47,-.79,z,.23,.10,.12,METAL,.02)
 m.select('soil',[.2,-.56,8.6],dig('soil'))
 m.ball(.2,-.56,8.6,.43,.25,.36,'#a77947',0)
 m.select('body')
 for z in [-10,-5,0,5,10]:
  for dz in [-.85,.85]:
   m.box(-3.1,.52,z+dz,.12,1.05,.12,STEEL);m.box(-3.1,.05,z+dz,.55,.1,.4,DARK)
  for i in range(6):m.box(-3.1,.84,z-.83+i*.332,.12,.30,.33,WHITE if i%2 else RED)
 for z in [-13,13]:
  for x in [-1.8,1.8]:m.box(x,.55,z,.12,1.1,.12,STEEL)
  for i in range(10):m.box(-1.7+i*.38,.85,z,.38,.35,.12,WHITE if i%2 else RED)
 return m

def quarry():
 m=new('quarry');m.box(0,.08,15,64,.12,46,'#c3a37a')
 # Terraced strata with split rock shelves instead of isolated identical blocks.
 for tier,c in enumerate(['#ab8866','#c4a27b','#997c61','#cbb490']):
  h=3+tier*3;z=17+tier*6
  for i in range(8):
   x=-28+i*8; top=h+(.27*math.sin(i*2+tier))
   loft(m,[(0,rect(x,z,8.12,7.0)),(top*.35,rect(x+.12,z+.1,7.98,6.85)),(top,rect(x+.35,z+.60,7.55,5.85))],c)
   m.box(x,top*.64,z-3.25,7.65,.22,.15,['#866c56','#e0c5a4'][tier%2])
 for i in range(15):m.ball(15+(i%5)*2.6,1,2+(i//5)*3,1.55+(i%3)*.35,1.1,1.55,'#9b8f7f' if i%2 else '#bdad97',1)
 group(m,'haulTruck',[-5,0,2],{'type':'maneuver','radius':4.5,'angle':math.pi/3,'period':40},False)
 # Original large mining hauler: a single moving baked group, not a road truck.
 t=Model('haulTruck');t.polished=True
 gold='#f1b42d'; shade='#be811c'; rim='#dc9924'; bright='#f9d36b'; rubber='#252a2e'; tread='#3b4145'; glass='#6998ad'; trim='#324750'
 # Separate chassis rails, axle housings and a raised service deck.
 for x in [-2.15,2.15]:t.box(x,2.65,.3,.78,.85,10.9,DARK)
 for z in [-4,3]:t.box(0,1.8,z,6.7,.66,.82,DARK)
 t.box(0,2.85,-4.65,7.75,.52,4.5,DARK,.12)
 t.box(0,3.45,1.4,4.5,.66,7.4,shade)
 for x in [-2.5,2.5]:
  t.box(x,2.1,1.3,.62,.72,2.05,STEEL,.06)
  t.box(x,2.65,4.5,.36,1.2,.16,rubber)
 # Rounded sidewalls, wide rear tires, chunky tread bars, recessed-looking hubs.
 for z in [-4,3]:
  for side in [-1,1]:
   x=side*3.98; r=1.8; w=1.58 if z>0 else 1.34
   t.add(f'revolve([(0,0),({r*.84},0),({r},{w*.17}),({r},{w*.83}),({r*.84},{w}),(0,{w})],segs=10) | rot(0,90,0) | move'+xyz(x-w/2,r,z),rubber,True)
   t.cyl(x+side*(w*.5+.025),r,z,1.02,.08,rim,'x',10)
   t.cyl(x+side*(w*.5+.08),r,z,.62,.08,'#926922','x',10)
   t.cyl(x+side*(w*.5+.14),r,z,.33,.18,STEEL,'x',8)
   for i in range(10):
    a=math.tau*i/10
    t.add(f'box({w*.89},.34,.14) | rot({math.degrees(a):.4f},0,0) | move'+xyz(x,r+1.73*math.cos(a),z+1.73*math.sin(a)),tread)
 # Open, ribbed rock bed; sloping nose, upswept tail and thick rim.
 t.profile([(3.9,-1.9),(4.25,5.9),(4.68,6.6),(4.92,6.48),(4.58,5.7),(4.3,-1.9)],0,7.95,shade)
 side_profile=[(4.22,-1.95),(4.55,5.7),(5.0,6.55),(6.76,6.55),(6.76,-1.15),(7.42,-2.55),(7.42,-3.32),(6.45,-3.32)]
 for side in [-1,1]:
  t.profile(side_profile,side*4.0,.38,gold)
  t.box(side*4.03,6.79,2.65,.53,.22,7.75,bright)
  for z in [-.55,1.4,3.35,5.25]:
   t.profile([(4.62,z-.22),(4.77,z+.21),(6.71,z+.28),(6.71,z-.1)],side*4.24,.30,shade)
  # Visible hoist cylinder/rod under the bed, not an additional animation.
  low_rod(t,(side*2.85,2.9,-.25),(side*3.14,4.12,1.35),.28,DARK)
  low_rod(t,(side*3.14,4.12,1.35),(side*3.35,4.9,2.27),.15,METAL)
 t.profile([(4.24,-1.9),(6.77,-1.6),(7.42,-3.32),(7.65,-3.32),(7.65,-1.1),(4.24,-1.5)],0,8.35,shade)
 t.profile([(4.61,5.76),(6.35,6.55),(6.55,6.55),(6.55,6.22),(4.7,5.45)],0,8.25,gold)
 t.box(0,6.5,6.48,8.45,.23,.42,bright)
 # Large angular rocks, inexpensive faceted geometry.
 for i,(x,y,z) in enumerate([(-2.2,5.6,.1),(0,5.9,.2),(2.3,5.6,.7),(-2.1,5.8,2.4),(.4,6.02,2.45),(2.4,5.7,3),(-.85,5.7,4.5)]):
  t.ball(x,y,z,1.35,1.05+(i%3)*.12,1.43,['#b1a18d','#91877b','#c0b4a0'][i%3],0)
 # Asymmetric cab and separate engine compartment, with framed glazing and visor.
 t.box(-2.15,4.91,-4.95,3.55,3.05,3.75,gold,.20)
 t.box(-2.15,5.55,-6.84,3.14,1.48,.09,trim,.045)
 for x in [-2.92,-1.38]:t.box(x,5.55,-6.9,1.43,1.24,.07,glass)
 for side in [-1,1]:
  x=-2.15+side*1.79
  t.box(x,5.55,-4.97,.09,1.48,2.98,trim)
  t.box(x+side*.05,5.55,-5.19,.06,1.25,1.95,glass)
  t.box(x+side*.05,5.55,-3.94,.06,1.25,.40,glass)
  t.box(x+side*.06,4.13,-4.15,.13,.12,.46,METAL)
 t.box(-2.15,6.48,-4.95,4.02,.28,4.22,bright,.11)
 t.box(-2.15,6.31,-7.02,3.6,.18,.55,shade)
 t.box(-4.19,5.32,-6.25,.12,.12,.66,DARK)
 t.box(-4.33,5.46,-6.12,.27,.62,.39,trim,.04)
 t.box(-2.75,6.79,-4.66,.40,.35,.47,'#e99222',.06)
 t.box(2.04,4.37,-4.92,3.65,2.04,3.78,gold,.17)
 t.box(2.04,4.55,-6.84,3.17,1.4,.12,trim,.08)
 for i in range(4):t.box(2.04,4.1+i*.31,-6.92,2.9,.095,.08,STEEL)
 t.box(2.04,5.48,-4.92,3.6,.22,3.84,bright)
 for i in range(3):t.box(3.89,4.53+i*.31,-4.82,.06,.13,1.65,shade)
 # Thick bumper, paired headlamps, tow points, ladder and safety handrails.
 t.box(0,3.11,-7.03,8.48,.58,.84,STEEL,.10)
 for side in [-1,1]:
  t.box(side*3.35,3.54,-7.1,.87,.54,.26,trim)
  t.box(side*3.35,3.54,-7.26,.64,.34,.08,CREAM)
  t.box(side*2.50,2.88,-7.46,.32,.32,.19,DARK)
  t.box(side*3.43,3.01,5.52,.65,.32,.14,RED)
  t.box(side*3.43,2.58,5.48,.83,.91,.16,rubber)
 for x in [-3.62,-2.22]:
  low_rod(t,(x,.64,-7.38),(x,3.55,-7.03),.11,STEEL)
  low_rod(t,(x,3.48,-7.03),(x,4.35,-7.03),.065,bright)
 for i in range(5):t.box(-2.92,.91+i*.53,-7.36+i*.064,1.48,.12,.26,STEEL)
 for x in [.15,3.75]:low_rod(t,(x,5.57,-6.78),(x,6.28,-6.78),.075,bright)
 low_rod(t,(.15,6.28,-6.78),(3.75,6.28,-6.78),.075,bright)
 copy(m,t,at=(-5,0,2))
 return m

def unfinishedBuilding():
 m=new('unfinishedBuilding');m.box(0,.18,0,10.6,.35,8.6,'#b7b4ab',.08)
 for f in range(3):
  y=.35+3*f
  for x in [-4.6,0,4.6]:
   for z in [-3.6,0,3.6]:m.box(x,y+1.5,z,.43,3,.43,'#c8c6bd',.04)
  m.box(0,y+3,0,10.4,.28,8.4,'#acaea9',.04)
 for x,z,h in [(-4.6,-3.6,2.6),(0,-3.6,1.6),(-4.6,0,2.6),(-4.6,3.6,2.6),(0,3.6,1.2)]:
  m.box(x,9.35+h/2,z,.43,h,.43,'#c8c6bd',.03)
  for dx in [-.12,.12]:m.box(x+dx,9.35+h+.45,z,.04,.9,.04,'#986344')
 for x,z,y,w,h in [(-2.3,3.6,1.65,4.2,2.6),(2.3,3.6,1.65,4.2,2.6),(-2.3,-3.6,1.65,4.2,2.6),(-2.3,3.6,4.05,4.2,1.4),(1.2,-3.6,3.8,1.8,.9)]:
  m.box(x,y,z,w,h,.30,'#b26048',.025)
  for j in range(int(h/.3)):m.box(x,y-h/2+.3*j+.12,z+(-.157 if z<0 else .157),w,.03,.025,'#c1866c')
 for x in [-4.8,-2.4,0,2.4,4.8]:m.box(x,5.5,-4.4,.10,11,.10,STEEL)
 for f in range(1,4):
  y=.35+3*f-.1;m.box(0,y,-4.35,9.8,.09,.7,'#c29359');m.box(0,y+1,-4.7,9.8,.065,.065,STEEL)
  for x in [-3.6,-1.2,1.2,3.6]:m.tube([(x-1.1,y+.1,-4.7),(x+1.1,y+2.45,-4.7)],.034,STEEL)
 m.box(2.4,6.8,-4.82,4.6,5.6,.045,'#568b64')
 for y in [4.4,5.6,6.8,8,9.2]:m.box(2.4,y,-4.85,4.6,.055,.04,'#77a77d')
 m.box(5.7,6.25,-1.5,.50,12.5,.50,'#dba42e',.03)
 for y in range(1,12):m.box(5.7,y,-1.5,.57,.08,.57,'#98752b')
 for x,h in [(-2.5,.7),(-.8,.5)]:
  m.box(x,.08,-6,1.3,.15,1,WOOD);m.box(x,.15+h/2,-6,1.2,h,.9,'#b26048',.04)
 for y in [.13,.38]:m.box(1,y,-6,.7,.25,.45,CREAM,.10)
 group(m,'cage',[0,0,0],{'type':'shuttle','vector':[0,8.6,0],'period':16},False)
 m.box(6.75,.23,-1.5,1.6,.22,1.6,YELLOW,.06)
 for x in [5.99,7.51]:
  for z in [-2.25,-.75]:m.box(x,1.12,z,.10,1.8,.10,YELLOW)
 for y in [.6,1.4]:
  m.box(7.51,y,-1.5,.08,.08,1.5,STEEL);m.box(6.75,y,-2.25,1.5,.08,.08,STEEL)
 m.box(6.75,2.04,-1.5,1.7,.09,1.7,DARK,.05)
 return m

def alpineWaterfall():
 m=new('alpineWaterfall',[12,13]);stone=['#78817d','#949993','#a5aaa1','#65756f']
 for row in range(3):
  for col in range(-2,3):
   m.ball(col*1.65+math.sin(row*2+col)*.22,.85+row*1.45,.6+row*.23,1.45,(2.2-abs(col)*.28)*.72,1.6,stone[(row+col)%4],1)
 m.ball(0,5.05,.4,1.45,.16,1.06,'#64b2bf',1)
 tilted(m,0,2.73,-.99,1.95,4.65,.35,'#76cbd8',-4.58)
 for j in range(3):tilted(m,-.62+j*.6,2.72,-1.20,.27,4.45,.16,['#9de3e6','#c8eeed','#9de3e6'][j],-4.58)
 m.ball(0,.22,-2.35,2.7,.17,2.45,'#3b9fae',1);m.ball(0,.37,-1.45,1.25,.13,.82,'#c4ece7',1)
 for j in range(11):
  a=j*math.tau/11
  if math.sin(a)>.55:continue
  m.ball(math.cos(a)*2.6,.21,-2.35+math.sin(a)*2.3,.72,.45,.56,stone[j%4],1)
 group(m,'waterStreaks',[0,0,0],{'type':'slide','vector':[0,-.65,-.052],'period':.46},True)
 for i in range(5):
  for j in range(4):
   y=1.15+i*.65+j*.055;m.box(-.67+j*.43,y,-1.38-(2.8-y)*.08,.06+(j%2)*.035,.29+(i%2)*.1,.025,'#f4ffff' if j%2 else '#9ddce2')
 return m

def gondola():
 m=new('gondola',[58,42])
 # Asymmetric radial ridges are entirely within the original cone envelope.
 def factor(a):return .91+.06*math.cos(3*a)+.03*math.sin(5*a)
 def mountain_ring(t):
  return [(max(.02,28*(1-t))*factor(a)*math.cos(a),30+max(.02,28*(1-t))*factor(a)*math.sin(a)) for a in [-i*math.tau/24 for i in range(24)]]
 def ground(x,z):return max(0,40*(1-math.hypot(x,z-30)/(28*factor(math.atan2(z-30,x)))))
 for levels,c in [([0,.29,.52,.70],'#52775e'),([.70,.85,.95,1],'#edf3f4')]:
  loft(m,[(t*40,mountain_ring(t)) for t in levels],c)
 for x,z,sz in [(-16,24,2.5),(13,32,2.2),(-10,40,2),(9,38,1.8),(-8,16,1.5)]:
  m.ball(x,ground(x,z)-.28,z,sz,sz*.56,sz*.81,'#8b9890',1)
 for i,(x,z) in enumerate([(-10,12),(9,14),(-14,26),(12,30),(-6,40),(7,45),(-16,35),(16,24)]):
  pine(m,x,ground(x,z)-.20,z,.83 if i<5 else .66,i==4)
 m.ball(-9,14,22,4.2,1.8,3,'#8d928e',1)
 lodge(m,0,0,-14,8,6,6,2.4,wall='#8b6a4e')
 lodge(m,0,33.7,27,6.5,6.5,5,2,wall='#8b6a4e')
 # Wide dark bays face the mountain: the cabin train wraps inside the station.
 for z,y in [(-10.95,3.25),(23.7,36.1)]:m.box(0,y,z,4.4,3.9,.15,DARK,.07)
 def at(t,x):return (x,5.4+31.9*t,-12.5+39*t)
 for x in [-1.4,1.4]:m.tube([at(0,x),at(1,x)],.05,DARK)
 for t in [.36,.7]:
  _,y,z=at(t,0); floor=ground(0,z)
  m.frustum(0,(y+floor)/2-.2,z,.45,.25,y-floor,STEEL,8)
  m.box(0,y-.1,z,4,.40,.50,STEEL,.08)
  for x in [-1.4,1.4]:m.cyl(x,y-.08,z,.16,.52,DARK,'x',10)
 for x,start,d in [(-1.4,0,1),(1.4,1,-1)]:
  group(m,'upCabins' if d==1 else 'downCabins',[0,0,0],{'type':'slide','vector':[0,d*31.9/4,d*39/4],'period':9},False)
  for k in range(4):
   xx,y,z=at(start+d*k/4,x)
   m.box(xx,y-.6,z,.08,1.3,.08,DARK,.01)
   m.box(xx,y-1.9,z,1.48,1.4,1.68,RED,.28)
   m.box(xx,y-1.75,z,1.51,.52,1.42,GLASS,.06)
   for v in [-.843,.843]:m.box(xx,y-1.74,z+v,1.13,.50,.035,GLASS,.04)
   m.box(xx,y-2.49,z,1.28,.14,1.46,DARK,.08)
   m.box(xx,y-1.19,z,1.32,.14,1.47,CREAM,.08)
 return m

def gondolaParking(vehicle_models):
 m=new('gondolaParking',[24,20]);m.box(0,.06,0,16.6,.10,12,'#646d72')
 m.box(0,.055,-6.3,4.2,.10,1.1,'#7b8183')
 m.box(0,.13,6,16.6,.18,.2,'#bcbeb4');m.box(8.3,.13,0,.2,.18,12,'#bcbeb4')
 m.box(-7.9,.825,-4.7,.12,1.65,.12,STEEL);m.box(-7.9,1.65,-4.7,.85,.85,.12,'#245eab',.04)
 for dx,yy,w,h in [(-.13,1.65,.085,.51),(0,1.875,.28,.075),(.14,1.79,.075,.22),(0,1.68,.28,.075)]:m.box(-7.9+dx,yy,-4.775,w,h,.025,WHITE)
 for i in range(6):m.box(-7.5+i*3,.119,3.08,.10,.015,5.45,'#f1eddf')
 for i,c in [(0,'#ce4a3e'),(1,'#e2e1d9'),(3,'#5d8066'),(4,'#d7a548')]:
  copy(m,vehicle_models['pickup' if i==3 else 'car'],(-6+i*3,.115,3.2),.88,paint=c)
 return m

def chalet():
 m=new('chalet',[9,9]);lodge(m,0,0,0,7,6,3,2.4,True)
 m.box(0,.13,-3.6,7.7,.2,2,SNOW,.07)
 for x in [-2.2,2.2]:
  m.box(x,1.8,-3.14,1.68,1.60,.15,'#64483a',.035)
  for dx in [-.84,.84]:m.box(x+dx,1.8,-3.23,.16,1.67,.14,'#a7724d')
 m.box(2,4.7,.8,1,2,.9,'#9b8983',.06)
 for y in [4.1,4.55,5.0,5.45]:m.box(2,y,.335,1,.055,.02,'#b5a39c')
 m.box(2,5.7,.8,1.2,.20,1.1,SNOW,.04)
 group(m,'warmWindows',[0,0,0],{'type':'swing','axis':'y','amplitude':0,'speed':0},True)
 for x in [-2.2,2.2]:m.box(x,1.8,-3.24,1.45,1.35,.06,'#ffd17b',.02)
 group(m,'smoke',[2,5.95,.8],{'type':'slide','vector':[.6,1.7,0],'period':8},False)
 for x,y,z,r in [(2,5.95,.8,.35),(2.3,6.65,.8,.48),(2.5,7.45,.9,.65)]:m.ball(x,y,z,r,r,r,'#edf2f3',1)
 return m

def skiSlope():
 m=new('skiSlope',[44,104]);h=22;d=44
 loft(m,[(0,rect(0,22,40,44)),(11,rect(0,33,32,22)),(21.98,rect(0,43.98,24,.04))],'#dceaf2')
 tilted(m,0,11.1,22,24,.35,math.hypot(44,22),SNOW,-math.degrees(math.atan(.5)))
 # Grooming lines and ski gates far enough from the descent lanes.
 for x in [-10.5,10.5]:m.tube([(x,.32,0),(x,22.32,44)],.043,'#c6e2ec')
 for z in [6,16,26,36]:
  for x in [-7,7]:
   m.cyl(x,z/2+.95,z,.05,1.7,STEEL,'z',6);m.box(x+.4,z/2+1.45,z,.9,.6,.06,RED if z%20==6 else '#389ddd',.015)
 for z in [8,26,42]:
  h=8+z/2;floor=max(0,z/2-2.75)
  m.tube([(-13,floor,z),(-13,h,z)],.20,STEEL);m.box(-13,h,z,3.5,.25,.3,DARK,.06)
 for x in [-14,-12]:m.tube([(x,8,0),(x,30,44)],.045,DARK)
 for z in [0,44]:
  y=z/2
  if z:m.box(-13,y-2.5,z,7,5,7,'#dce8f0')
  lodge(m,-13,y,z,7,7,5.5,2,True,wall='#9b6a51')
  # Lift chairs pass into the stations rather than disappearing in midair.
  m.box(-13,y+3.1,z+(3.53 if z==0 else -3.53),4.6,3.7,.08,GLASS,.03)
 for x,z in [(10,8),(10,25),(10,38),(-18,16)]:pine(m,x,max(0,z/2-2.75*max(0,abs(x)-12)),z,1.1,True)
 for i,c in enumerate(['#e45853','#3b8ddb','#8d5ec3']):
  p=[-4+4*i,20.2,40]; group(m,'skier'+str(i),p,{'type':'slide','vector':[1.5 if i==1 else -1.5,-18,-36],'period':13+2*i},False)
  copy(m,person(c,True),p,rx=-math.degrees(math.atan(.5)))
 for x,zs,facing,dy,dz in [(-14,[0,14,28],1,7,14),(-12,[14,28,42],-1,-7,-14)]:
  group(m,'liftUp' if facing==1 else 'liftDown',[0,0,0],{'type':'slide','vector':[0,dy,dz],'period':9},False)
  for z in zs:
   y=5+z/2
   m.box(x,y,z,1.8,.16,.72,RED,.08);m.box(x,y+.4,z+facing*.3,1.8,.80,.12,RED,.04)
   m.tube([(x-.8,y,z),(x-.8,y+1.4,z),(x+.8,y+1.4,z),(x+.8,y,z)],.045,STEEL)
   m.tube([(x,y+1.4,z),(x,y+3,z)],.062,STEEL)
   m.box(x,y+.43,z,.50,.60,.35,'#3881c6',.08);m.ball(x,y+.98,z,.23,.23,.23,'#f2c193',1);m.ball(x,y+1.1,z,.25,.14,.25,'#ffd448',1)
   for s in [-1,1]:
    m.tube([(x+s*.17,y+.02,z-facing*.2),(x+s*.17,y-.55,z-facing*.5)],.09,DARK)
    m.box(x+s*.17,y-.6,z-facing*.6,.15,.06,1.6,'#f1c84e',.015)
 return m

def iceRink():
 m=new('iceRink',[28,23])
 m.add('cyl(11,.18,segs=32,axis=z) | scale(1,.7,1) | move'+xyz(0,.12,0),ICE)
 ring(m,0,.25,0,11,.28,SNOW,32,6,scale=(1,1,.7))
 # Recessed center lines, no raised obstacles in skater paths.
 m.box(0,.211,0,.085,.015,14.5,'#9bc5dc')
 ring(m,0,.215,0,2.3,.025,'#8dbad4',24,4)
 for x in [-8.3,8.3]:
  xx=x+math.copysign(.7,x)
  m.tube([(x,.25,-1.2),(x,1.6,-1.2),(x,1.6,1.2),(x,.25,1.2)],.065,RED)
  for z in [-1.2,-.6,0,.6,1.2]:m.tube([(xx,.25,z),(xx,1.5,z)],.015,'#eef8ff')
  for y in [.3,.7,1.1,1.5]:m.tube([(xx,y,-1.2),(xx,y,1.2)],.015,'#eef8ff')
  for z in [-1.2,1.2]:m.tube([(x,1.6,z),(xx,1.1,z),(xx,.25,z),(x,.25,z)],.028,RED)
 pine(m,-11,0,5,1,True);pine(m,10,0,6,1,True)
 for i,c,r,p in [(0,'#e65b76',[5,3],18),(1,'#3899a6',[6.5,4.5],24)]:
  group(m,'skater'+str(i),[0,.23,0],{'type':'orbit','radius':r,'period':p},False);copy(m,person(c),(0,.23,0))
 return m

def sledHill():
 m=new('sledHill',[22,42]);slope=5/18
 loft(m,[(0,rect(0,9,16,18)),(2.5,rect(0,13.5,14,9)),(4.98,rect(0,17.964,12,.071))],'#d7e9f2')
 tilted(m,0,2.58,9,12,.28,math.hypot(18,5),SNOW,-math.degrees(math.atan(slope)))
 pine(m,-8,0,10,1,True);pine(m,8,0,14,1,True)
 for x in [-5.2,5.2]:m.tube([(x,.24,0),(x,5.24,18)],.045,'#bfdce7')
 p=[0,16*slope+.18,16];group(m,'sled',p,{'type':'slide','vector':[0,-14*slope,-14],'period':7},False)
 s=Model('sled');s.box(0,.18,0,.9,.18,1.6,RED,.075)
 for x in [-.35,.35]:s.tube([(x,.20,-.82),(x,.04,-.60),(x,.04,.75)],.075,WOOD)
 s.box(0,.55,.2,.50,.55,.35,'#795dcc',.08);s.ball(0,1,.1,.22,.22,.22,'#f2c193',1);s.ball(0,1.13,.13,.24,.14,.24,'#45a8c3',1)
 for x in [-.18,.18]:s.box(x,.34,-.28,.16,.16,.56,'#45576c',.03);s.box(x,.34,-.61,.19,.17,.25,DARK,.02)
 copy(m,s,p,rx=-math.degrees(math.atan(slope)))
 return m

def barn():
 m=new('barn',[25,19]);red='#c54435';cream='#fff0d8';dark='#a3352d'
 m.box(0,2.2,0,6.5,4.4,8,red,.12)
 loft(m,[(4.4,rect(0,0,7.10,8.55)),(6.15,rect(0,0,5.30,8.55)),(7.2,rect(0,0,2.70,8.55))],red)
 for a,b in [((-3.55,4.4),(-2.65,6.15)),((-2.65,6.15),(-1.35,7.2)),((-1.35,7.2),(1.35,7.2)),((1.35,7.2),(2.65,6.15)),((2.65,6.15),(3.55,4.4))]:
  dx=b[0]-a[0];dy=b[1]-a[1];l=math.hypot(dx,dy);x=(a[0]+b[0])/2;y=(a[1]+b[1])/2+.10
  tilted(m,x,y,0,l+.08,.16,8.9,'#43484b',rz=math.degrees(math.atan2(dy,dx)))
  tilted(m,x,y,-4.46,l+.1,.16,.17,cream,rz=math.degrees(math.atan2(dy,dx)))
 lodge(m,5.5,0,1.2,4.9,5.2,3.05,1.3,wall=red)
 m.box(0,7.65,1.7,1,.85,1,cream,.055);roof(m,0,8.05,1.7,1.5,1.4,.62,dark)
 for x in [-3.22,3.22]:m.box(x,2.2,-4.02,.19,4.4,.19,cream)
 for x in [-1.14,1.14]:
  m.box(x,1.6,-4.06,2.2,3.15,.1,cream,.035);m.box(x,1.6,-4.13,1.91,2.87,.10,dark,.025)
  for d in [-1,1]:m.tube([(x-.88,1.6-d*1.34,-4.20),(x+.88,1.6+d*1.34,-4.20)],.07,cream)
 m.box(0,5.68,-4.32,1.35,1.25,.10,cream,.025);m.box(0,5.68,-4.4,1.09,1,.12,GLASS,.025)
 m.box(0,5.68,-4.46,.09,1,.12,cream);m.box(0,5.68,-4.46,1.1,.09,.12,cream)
 for x in [-3,-2.5,-2,-1.5,-1,-.5,0,.5,1,1.5,2,2.5,3]:m.box(x,2.2,4.015,.028,4.3,.028,dark)
 tx=-6.4;tz=2;hy=13.3;hz=.95
 for x in [-1,1]:
  for z in [-1,1]:
   m.tube([(tx+x*1.45,0,tz+z*1.45),(tx+x*.60,12.8,tz+z*.60)],.13,WOOD)
   for k in range(3):
    y=k*4;r=1.45-y*.066;n=r-.26
    m.tube([(tx+x*r,y,tz+z*r),(tx-x*n,y+4,tz+z*n)],.06,'#c18c53')
 for y in [4.1,8.1,12.5]:
  r=1.5-y*.055;m.box(tx,y,tz,r*2+.35,.18,r*2+.35,WOOD,.03)
 m.box(tx,hy,tz,1.55,1.35,1.6,red,.13);m.cyl(tx,hy,tz-.84,.26,.65,WOOD,'y',12)
 group(m,'millRotor',[tx,hy,hz],{'type':'spin','axis':'z','speed':.65},False)
 m.cyl(tx,hy,hz-.22,.42,.34,red,'y',16);m.cyl(tx,hy,hz-.42,.19,.15,cream,'y',12)
 for i in range(4):
  a=i*math.pi/2;ux=math.sin(a);uy=math.cos(a)
  m.tube([(tx+ux*.25,hy+uy*.25,hz),(tx+ux*3.62,hy+uy*3.62,hz)],.082,WOOD)
  x=tx+ux*2.12+math.cos(a)*.26;y=hy+uy*2.12-math.sin(a)*.26
  tilted(m,x,y,hz-.12,.66,2.55,.11,cream,rz=-math.degrees(a))
  tilted(m,tx+ux*3.36+math.cos(a)*.26,hy+uy*3.36-math.sin(a)*.26,hz-.17,.68,.18,.13,red,rz=-math.degrees(a))
 return m

def pumpkinPatch():
 m=new('pumpkinPatch',[26,23]);m.box(0,.085,0,20,.08,16,SOIL,.04)
 for row in range(4):
  z=-5.2+row*3.4;m.box(0,.16,z,17.7,.12,1.5,'#856546',.06)
  for col in range(6):
   x=-8+col*3.2;r=.6+((row*7+col*3)%5)*.055
   pumpkin(m,x,.22,z+math.sin(col*2+row)*.18,r,['#ed8b2e','#e97525','#f2a13c','#dfa943'][(row+col)%4])
   m.tube([(x+.3,.25,z),(x+.7,.26,z+.22),(x+1.45,.24,z-.1)],.04,GREEN)
   m.ball(x+.65,.27,z+.3,.28,.035,.16,'#89984f',0)
 for x in [-4.5,4.5]:m.box(x,1.75,-7.6,.20,3.5,.20,WOOD,.025)
 m.box(0,3.5,-7.6,9.3,.22,.22,WOOD,.025);pumpkin(m,0,3.58,-7.6,.75)
 for i in range(10):
  x=-4+i*.89
  loft(m,[(2.83,rect(x,-7.62,.035,.045)),(3.38,rect(x,-7.62,.60,.045))],CREAM if i%2 else RED)
 # Scarecrow, separate hat/arms; no obstruction to the entry.
 m.box(0,1.35,6.7,.12,2.7,.14,WOOD);m.box(0,2.25,6.7,2.35,.15,.16,WOOD)
 m.box(0,2.02,6.7,.69,.88,.45,'#779a65',.08)
 m.ball(0,2.83,6.7,.27,.30,.27,STRAW,1);m.cyl(0,3.01,6.7,.46,.09,WOOD,'z',12);m.frustum(0,3.16,6.7,.29,.19,.33,STRAW,10)
 for x in [-8,8]:
  m.box(x,.53,-7.2,1.6,.85,1.1,STRAW,.09)
  for dx in [-.4,.4]:m.box(x+dx,.53,-7.2,.10,.89,1.14,'#b79645',.015)
  pumpkin(m,x,.96,-7.2,.45)
 return m

def harvestStand():
 m=new('harvestStand',[12,9]);m.box(0,.7,0,5.4,1,1.7,WOOD,.07);m.box(0,1.27,0,5.7,.15,2,'#d4a368',.04)
 for x in [-2.6,2.6]:
  for z in [-.85,.85]:m.box(x,1.55,z,.13,3.1,.13,WOOD,.025)
 for i in range(10):
  x=-2.7+i*.6;c=CREAM if i%2 else '#b9573d'
  tilted(m,x,3.14,0,.60,.14,2.9,c,rx=-4.58);m.box(x,2.94,-1.45,.60,.40,.12,c,.025)
 for x in [-1.8,0,1.8]:
  m.box(x,1.46,0,1.35,.22,1.1,'#b88750',.035)
  for z in [-.52,.52]:m.box(x,1.57,z,1.35,.32,.08,'#d5a56c',.02)
  if x<0:pumpkin(m,x,1.57,0,.4)
  else:
   for i in range(6):
    fx=x-.38+i%3*.38;fz=-.2+i//3*.4
    m.ball(fx,1.76,fz,.17,.22 if x else .17,.17,'#a7b34f' if x else '#c94f38',1)
    m.cyl(fx,1.99 if x else 1.97,fz,.022,.10,WOOD,'z',5)
 pumpkin(m,-3.9,.03,-.45,.75);pumpkin(m,3.7,.03,-.4,.55,'#f2a13c');m.box(-3.8,.45,.95,1.1,.8,1.2,STRAW,.08)
 return m

def harvestRide():
 m=new('harvestRide',[40,60]);r=9;hs=9;outer=r+1.9;inner=r-1.9
 # Solid closed oval track flush with the original path; all decorations lie inside it.
 for side in [-1,1]:m.box(side*r,.12,0,3.8,.12,18,'#b18452')
 for side in [-1,1]:
  for i in range(20):
   a=i*math.pi/20;b=(i+1)*math.pi/20
   pts=[(outer*math.cos(a),side*(hs+outer*math.sin(a))),(outer*math.cos(b),side*(hs+outer*math.sin(b))),(inner*math.cos(b),side*(hs+inner*math.sin(b))),(inner*math.cos(a),side*(hs+inner*math.sin(a)))];
   if side==1:pts.reverse()
   loft(m,[(.06,pts),(.18,pts)],'#b18452')
 for z in [-8,-4,4,8]:
  m.box(0,.45,z,2.3,.9,1.1,STRAW,.09)
  for x in [-.7,.6]:pumpkin(m,x,.90,z,.43)
 for x in [-4,4]:m.cyl(x,1.8,0,.08,3.6,WOOD,'z',8)
 m.box(0,3.4,0,8,.04,.04,CREAM)
 for i in range(9):
  x=-3.4+i*.85;loft(m,[(2.84,rect(x,0,.035,.045)),(3.4,rect(x,0,.58,.045))],['#df7041','#efc454','#4e9b8a'][i%3])
 def circuit(behind,tow=None):
  anim={'type':'circuit','radius':9,'halfStraight':9,'period':50,'behind':behind}
  if tow is not None:anim['towTo']=tow
  return anim
 # Tractor is open, with visible little driver. Existing vehicle/connector anchors remain exact.
 group(m,'tractor',[0,.2,0],circuit(0),False)
 t=Model('rideTractor');t.box(0,.87,-.12,1.52,.55,2.7,'#4c8950',.10)
 t.hull([(1,1.27,-1.9,-.15,.1),(1.65,1.06,-1.78,-.16,.10)],'#579d53')
 t.box(0,1.36,.65,1.4,.12,1.5,'#498848',.035)
 for z,rad in [(-1.28,.46),(.92,.79)]:
  for s in [-1,1]:
   x=s*(.86 if rad>.5 else .72);t.cyl(x,rad,z,rad,.38,DARK,'x',14);t.cyl(x+s*.21,rad,z,rad*.62,.06,'#e9bf44','x',12)
 for x in [-.62,.62]:
  for z in [.27,1.43]:t.box(x,2.2,z,.08,1.1,.08,'#325d39')
 t.box(0,2.78,.85,1.52,.14,1.5,'#52934f',.05);seated(t,0,1.68,.85,'#df763c');t.box(0,.65,1.65,.12,.12,.5,'#526053')
 copy(m,t,(0,.2,0))
 for i,c in enumerate(['#e77939','#d6a137','#659875']):
  behind=(i+1)*5.5;group(m,'wagon'+str(i),[0,.2,0],circuit(behind),False)
  w=Model('wagon');w.box(0,.85,0,2.5,.24,4,WOOD,.08);w.box(0,1.03,0,2.4,.14,3.85,STRAW,.05)
  for z in [-1.93,1.93]:w.box(0,1.3,z,2.45,.50,.14,c,.035)
  for x in [-1.18,1.18]:
   for y in [1.16,1.51]:w.box(x,y,0,.12,.14,4,c,.035)
   for z in [-1.85,0,1.85]:w.box(x,1.26,z,.12,.70,.12,WOOD,.025)
   for z in [-1.23,1.23]:
    w.cyl(x,.56,z,.56,.27,DARK,'x',12);w.cyl(x+math.copysign(.15,x),.56,z,.33,.06,'#f4d977','x',10)
  for j,z in enumerate([-1.05,.15,1.35]):
   w.box(0,1.32,z,1.95,.24,.65,STRAW,.04)
   for s in [-1,1]:
    n=i*2+j+(1 if s>0 else 0);seated(w,s*.62,1.45,z,['#e36b41','#429baf','#b35883','#6fa04c'][n%4],['#edba88','#b87954','#f6d1a5'][n%3],['#ecb83f','#bd6243','#477b82'][n%3])
  copy(m,w,(0,.2,0))
  group(m,'hitch'+str(i),[0,.85,0],circuit(behind,5.5),False);m.box(0,.85,0,.13,.13,1,'#526053',.025)
 return m

def cornRows():
 m=new('cornRows',[8,7])
 for row in range(3):
  z=-2.1+row*2.1;m.box(0,.085,z,6.4,.08,.8,'#9b7651',.035)
  for col in range(5):
   x=-2.6+col*1.3;h=2.3+col%3*.15
   m.frustum(x,h/2+.12,z,.065,.035,h,'#ae9650',6)
   for s in [-1,1]:
    tilted(m,x+s*.24,1.34,z,.085,.81,.19,'#8f9e55',rz=-s*39)
    m.ball(x+s*.10,1.6,z,.105,.32,.105,'#e6bc56',0)
    m.ball(x+s*.19,1.5,z,.055,.21,.075,'#95a04c',0)
   m.frustum(x,h+.20,z,.14,.015,.50,STRAW,6)
 return m

def glassTower():
 m=new('glassTower',tints=['#ffffff','#e0f0ff','#e6fff0','#efeaff'])
 m.box(0,3,0,10,6,9,'#d6d0c5',.2)
 m.box(0,1.8,-4.52,9.4,3.2,.10,GLASS,.04)
 for x in [-3.8,-1.9,0,1.9,3.8]:m.box(x,1.8,-4.59,.12,3.2,.10,'#9aa9ac')
 m.box(0,3.6,-4.8,9.6,.3,.9,'#adb0b1',.08)
 m.box(.8,21,.5,6,30,6,'#78acbf',.24)
 for i,y in enumerate([8.5+3*k for k in range(10)]):
  m.box(.8,y,.5,6.28,.16,6.28,'#f2f0e9',.045)
  for x in [-2.24,3.84]:m.box(x,y+.55,.5,.09,.92,5.78,'#97c4cd',.02)
  for z in [-2.54,3.54]:m.box(.8,y+.55,z,5.78,.92,.09,'#a0cbd5',.02)
 for x in [-2.20,.8,3.8]:m.box(x,21,-2.56,.19,30,.10,'#e2e7e4')
 m.box(.8,36.9,.5,2.4,1.8,2.4,'#c9cdd2',.15);m.cyl(.8,38.4,.5,.08,1.2,STEEL,'z',6)
 return m

def scienceWorld():
 m=new('scienceWorld');m.frustum(0,.20,0,10.5,10,.4,'#c9caca',24)
 m.frustum(0,3.3,0,3.6,3.2,6.2,'#5488a3',16)
 m.cyl(0,6.1,0,5.6,.60,'#a2aab0','z',24)
 for i in range(8):
  a=i*math.tau/8;x=math.cos(a)*4.6;z=math.sin(a)*4.6
  m.frustum(x,3.3,z,.45,.35,6.2,'#efebe2',8)
  m.box(x,6.32,z,.84,.34,.84,'#acb3b7',.07)
 # True geodesic cladding: one closed subdivided icosahedron, with edges from
 # the same explicit vertices (prevents rods passing inside the sphere).
 phi=(1+math.sqrt(5))/2
 points=[(-1,phi,0),(1,phi,0),(-1,-phi,0),(1,-phi,0),(0,-1,phi),(0,1,phi),(0,-1,-phi),(0,1,-phi),(phi,0,-1),(phi,0,1),(-phi,0,-1),(-phi,0,1)]
 def norm(v):
  l=math.sqrt(sum(a*a for a in v));return tuple(a/l for a in v)
 points=[norm(v) for v in points]
 faces=[(0,11,5),(0,5,1),(0,1,7),(0,7,10),(0,10,11),(1,5,9),(5,11,4),(11,10,2),(10,7,6),(7,1,8),(3,9,4),(3,4,2),(3,2,6),(3,6,8),(3,8,9),(4,9,5),(2,4,11),(6,2,10),(8,6,7),(9,8,1)]
 mids={}
 def midpoint(a,b):
  key=tuple(sorted((a,b)))
  if key not in mids:
   mids[key]=len(points);points.append(norm(tuple(points[a][i]+points[b][i] for i in range(3))))
  return mids[key]
 refined=[]
 for a,b,c in faces:
  ab=midpoint(a,b);bc=midpoint(b,c);ca=midpoint(c,a);refined.extend([(a,ab,ca),(b,bc,ab),(c,ca,bc),(ab,bc,ca)])
 def world(v,r):return (v[0]*r,13.6+v[1]*r,v[2]*r)
 m.add('facets(['+','.join(xyz(*world(v,8)) for v in points)+'],['+','.join('('+','.join(map(str,f))+')' for f in refined)+'])','#d0dbe2')
 edges={tuple(sorted((f[i],f[(i+1)%3]))) for f in refined for i in range(3)}
 for a,b in sorted(edges):low_rod(m,world(points[a],8.045),world(points[b],8.045),.047,'#a4b6c2')
 m.box(0,1.75,-3.59,3.4,2.9,.14,'#415f78',.03)
 for x in [-1.2,0,1.2]:m.box(x,1.75,-3.69,.12,2.9,.1,CREAM)
 return m

def canadaPlace():
 m=new('canadaPlace');m.box(0,.25,0,26,.50,12,'#a1a5a7',.15)
 m.box(0,1.7,0,24,3.4,10,'#e7e5e0',.25);m.box(0,2,-5.02,23.4,1.2,.10,GLASS,.05)
 for x in range(-11,12,2):m.box(x,2,-5.09,.09,1.20,.10,CREAM)
 # Distinctive five asymmetric sail silhouettes, with tapered closed lofts and narrow ridges.
 for i in range(5):
  x=-9+i*4.5;h=6.2 if i%2 else 7.4
  points=lambda s,ox,oz:[(x+ox+dx*s,.4+oz+dz*s) for dx,dz in [(-2.5,2.75),(2.5,2.75),(2.5,-3.2),(-2.5,-3.2)]]
  loft(m,[(3.4,points(1,0,0)),(3.4+h*.43,points(.66,.22,-.06)),(3.4+h*.79,points(.27,.62,-.32)),(3.4+h,points(.015,0,0))],'#f9f9f5' if i%2 else '#fffdf6')
  m.tube([(x,3.4+h,.4),(x-2.4,3.45,-2.65)],.055,'#c9d1d2')
 for x in [-11,11]:m.cyl(x,6.4,-4,.08,6,STEEL,'z',6)
 return m

def harbourCentre():
 m=new('harbourCentre');m.box(0,2,0,9,4,9,'#cfcac0',.20);m.box(0,23,0,6,38,6,'#d8d4cc',.20)
 m.box(0,23,-3.12,1,38,.35,'#d9b04c',.025)
 for z in [-3.05,3.05]:
  for x in [-2,-.9,.9,2]:m.box(x,23,z,.45,36,.10,'#788990',.025)
 for y in [7,14,21,28,35,41]:m.box(0,y,0,6.08,.12,6.08,'#c1bbb1',.02)
 m.frustum(0,43.5,0,2.4,2,3,'#b9b4aa',12)
 m.frustum(0,46.3,0,5.2,6.5,2.6,'#b9b8b3',24)
 m.cyl(0,46.6,0,6.6,1.1,'#79b3cd','z',24)
 for i in range(16):
  a=i*math.tau/16;m.cyl(math.cos(a)*6.55,46.6,math.sin(a)*6.55,.055,1.1,'#dde1df','z',5)
 m.frustum(0,48.1,0,6.5,4.4,1.0,'#cfcac0',24)
 m.frustum(0,51.1,0,.2,.12,5,'#8a959b',8)
 return m

def steamClock():
 m=new('steamClock');bronze='#75563c'
 m.box(0,.3,0,1.3,.60,1.3,bronze,.08);m.box(0,1.8,0,.85,2.4,.85,'#876849',.06)
 for y in [.67,2.9]:m.box(0,y,0,1.02,.16,1.02,'#a58455',.04)
 for x in [-.39,.39]:
  for z in [-.39,.39]:m.box(x,1.8,z,.12,2.4,.12,bronze,.02)
 m.box(0,3.55,0,1.15,1.1,1.15,bronze,.08)
 loft(m,[(4.1,rect(0,0,1.45,1.45)),(5.1,rect(0,0,.10,.10))],'#4f6a4a')
 m.cyl(0,5.3,0,.06,.60,'#c9a24a','z',6)
 for x,z,axis in [(0,-.6,'y'),(0,.6,'y'),(-.6,0,'x'),(.6,0,'x')]:
  m.cyl(x,3.55,z,.43,.04,'#b89560',axis,18)
  dx=x*.045;dz=z*.045;m.cyl(x+dx/4,3.55,z+dz/4,.365,.023,CREAM,axis,16)
  for j in range(12):
   a=j*math.tau/12;v=math.sin(a)*.30;yy=3.55+math.cos(a)*.30
   m.box(x+dx*1.6+(v if axis=='y' else 0),yy,z+dz*1.6+(v if axis=='x' else 0),.04,.04,.04,DARK)
  m.box(x+dx*1.6,3.66,z+dz*1.6,.045,.27,.045,DARK)
  if axis=='y':m.box(x+.09,3.55,z+dz*1.6,.19,.04,.04,DARK)
  else:m.box(x+dx*1.6,3.55,z+.09,.04,.04,.19,DARK)
 group(m,'steam',[0,5.9,0],{'type':'blink','hz':.25,'duty':.4},False)
 for x,y,z,r in [(.15,5.9,0,.3),(-.1,6.4,.1,.4),(.2,7,-.1,.5)]:m.ball(x,y,z,r,r,r,'#f2f4f6',1)
 return m

def models(vehicle_models):
 return {m.name:m for m in [pipeTrench(),quarry(),unfinishedBuilding(),alpineWaterfall(),gondola(),gondolaParking(vehicle_models),chalet(),skiSlope(),iceRink(),sledHill(),barn(),pumpkinPatch(),harvestStand(),harvestRide(),cornRows(),glassTower(),scienceWorld(),canadaPlace(),harbourCentre(),steamClock()]}
