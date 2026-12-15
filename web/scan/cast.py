"""Bake fixed upper-body poses and binding coordinates for Konark's dressed characters.
Only extremities and faces use the MakeHuman core surface. The rest is woven cloth.
Run from the web project after obtaining the assets listed in README.
"""
import json,struct,numpy as np
from scipy.spatial.transform import Rotation
from pathlib import Path
p=Path('review/model/mpfb/src/mpfb/data')
raw=(p/'3dobjs/base.obj').read_text().splitlines()
v0=np.array([[float(k) for k in l.split()[1:4]] for l in raw if l.startswith('v ')])
uv=np.array([[float(k) for k in l.split()[1:3]] for l in raw if l.startswith('vt ')])
def target(s):
 t=np.loadtxt(p/('targets/macrodetails/'+s+'.target.gz'))
 v=np.zeros_like(v0)
 v[t[:,0].astype(int)]=t[:,1:4]
 return v
def body(old,female=False):
 v=v0.copy()
 for a,r in zip(['african','asian','caucasian'],[.31,.32,.37]):
  if female:v+=r*target(a+'-female-young')
  else:v+=r*(old*target(a+'-male-old')+(1-old)*target(a+'-male-young'))
 if not female:v+=.34*target('universal-male-young-maxmuscle-averageweight')
 v[:,1]-=v[:13380,1].min()
 return v*1.71/np.ptp(v[:13380,1])
rig={k.split(':')[-1]:r for k,r in json.loads((p/'rigs/standard/rig.mixamo.json').read_text())['bones'].items()}
wts={k.split(':')[-1]:r for k,r in json.loads((p/'rigs/standard/weights.mixamo.json').read_text())['weights'].items()}

def centre(v,name):
 i=raw.index('g joint-'+name)
 return np.mean([v[int(j.split('/')[0])-1] for l in raw[i+1:i+7] if l.startswith('f ') for j in l.split()[1:]],axis=0)
def unit(d):
 return d/np.linalg.norm(d)
def turn(u,v):
 a,b=unit(u),unit(v)
 c=np.cross(a,b)
 return Rotation.from_rotvec(unit(c)*np.arccos(np.clip(np.dot(a,b),-1,1))).as_matrix()
# Restrict the bind mesh to the visible parts of dressed actors. Match both
# sides at UV seams as well as at the wrists when a porter lowers a parcel.
quads=np.array([[list(map(int,s.split('/'))) for s in l.split()[1:]] for l in raw[raw.index('g body'):raw.index('g helper-tights')] if l.startswith('f ')])-1
n=13380
def pose(age,job,female=False):
 v=body(age,female)
 out=v.copy()
 out[:,0]*=np.where(v[:,1]<.845,.656,1)
 w=np.zeros(len(v))
 for side,sign in [('Left',1),('Right',-1)]:
  s=side[0].lower()+'-'
  a,b,c,p=[centre(v,s+k) for k in ('shoulder','elbow','hand','finger-3-1')]
  if job=='prayer':
   d=np.array([.22*sign,1.128,.077])
   e=np.array([.035*sign,1.26,.227])
   f=np.array([.015*sign,1.37,.237])
  elif job=='lift':
   d=np.array([.403*sign,1.45,.078])
   e=np.array([.307*sign,1.698,.06])
   f=np.array([.287*sign,1.803,.032])
  else:
   d=np.array([.232*sign,1.115,-.018+.037*sign])
   e=np.array([.245*sign,.892,.058+.079*sign])
   f=np.array([.232*sign,.782,.08+.082*sign])
  d=a+unit(d-a)*np.linalg.norm(b-a)
  e=d+unit(e-d)*np.linalg.norm(c-b)
  if job=='prayer':
   e[0]=.025*sign;f[0]=.023*sign
  upper=turn(b-a,d-a)
  fore=turn(upper@(c-b),e-d)@upper
  hand=turn(fore@(p-c),f-e)@fore
  if job in ['prayer','lift']:
   # Turn the palm towards the partner hand or the side of the bale.
   thumb=centre(v,s+'finger-1-2')
   axis=unit(f-e)
   up=hand@(thumb-c);up=unit(up-np.dot(up,axis)*axis)
   forward=np.array([0.,0.,-1.]);forward=unit(forward-np.dot(forward,axis)*axis)
   angle=np.arctan2(np.dot(np.cross(up,forward),axis),np.dot(up,forward))
   hand=Rotation.from_rotvec(axis*angle).as_matrix()@hand
  for name,data in wts.items():
   if not name.startswith(side):continue
   typ=name[len(side):]
   if typ in ('Arm','ForeArm') or typ.startswith('Hand'):
    mat,o,t=(upper,a,a) if typ=='Arm' else (fore,b,d) if typ=='ForeArm' else (hand,c,e)
    data=np.array(data);idx=data[:,0].astype(int);wt=data[:,1]
    out[idx]+=(((v[idx]-o)@mat.T+t)-v[idx])*wt[:,None]
    w[idx]+=wt
  # Hand weights in MPFB include small contributions from many finger
  # bones. The pose uses a rigid palm, with a smooth wrist transition.
  forearm=(v[:,0]*sign>.31)&(v[:,1]>.72)
  t=np.clip(((v-c)@unit(c-b)+.034)/.068,0.,1.)
  t=t*t*(3.-2.*t)
  frac=np.clip(((v-b)@unit(c-a)+.068)/.136,0.,1.)
  frac=(frac*frac*(3-2*frac))[:,None]
  rigid=((v-b)@fore.T+d)*(1-t[:,None])+((v-c)@hand.T+e)*t[:,None]
  final=rigid*frac+((v-a)@upper.T+a)*(1-frac)
  falloff=np.clip((v[:,0]*sign-.31)/.033,0,1)[:,None]
  out[forearm]=(final*falloff+out*(1-falloff))[forearm]
  if job=='prayer':
   palm=forearm&(out[:,2]>.156)
   out[palm,0]=sign*np.logaddexp(0.,(out[palm,0]*sign-.006)*470.)/470.
  w[forearm]=1
 # relaxed stance, feet approximately shoulder width
 calf=np.clip((.87-v[:,1])/.38,0,1)
 out[:,0]=out[:,0]*(1-calf)+calf*(v[:,0]-np.sign(v[:,0])*np.clip((.83-v[:,1])*.113,0,.091))
 out[:,2]-=.024
 out[:,[0,2]]*=-1
 return out,w
bind=body(.27)
upper=(bind[quads[:,:,0],1].max(1)>.883)
calves=(bind[quads[:,:,0],1].min(1)<.427)
quads=quads[upper|calves]
# Keep the neck, face, hands and lower limbs separate from the dyed tunic.
v,w=pose(.27,'free')
adj=quads[:,:,0]
height=bind[adj,1].mean(1)
dress=(height>.67)&(height<1.44)&((w[adj].mean(1)<.78)|(height>1.285))
is_skin=(height>1.44)|(height<.48)|((w[adj].mean(1)>.77)&(height<1.29))
layer=(dress | ~is_skin).astype(int)
q=np.concatenate((quads,np.broadcast_to(layer[:,None,None],(*quads.shape[:2],1))),axis=2)
keys,reverse=np.unique(q.reshape(-1,3),axis=0,return_inverse=True)
tri=reverse.reshape((-1,4))[:,[0,1,2,0,2,3]].reshape((-1,3))
tri=tri[np.linalg.norm(np.cross(v[keys[tri[:,1],0]]-v[keys[tri[:,0],0]],v[keys[tri[:,2],0]]-v[keys[tri[:,0],0]]),axis=-1)>1.e-11]
actor=[]
for age,job in [(.27,'free'),(.27,'lift'),(.865,'prayer')]:
 posed,weight=pose(age,job)
 positions=posed[keys[:,0]]
 print(job,'vertices',len(positions),'bounds',positions.min(0),positions.max(0),'eyes',centre(posed,'l-eye'), 'brow',posed[0])
 actor.append(positions)
# Cut a conforming short sleeve in cloth. Shift the UV coordinate by one
# texture width for each fabric, so a figure needs just one draw.
tex=uv[keys[:,1]].copy()
tex[:,0]+=2*keys[:,2]
def i16(p):return np.round(np.clip(p*16000,-32767,32767)).astype('<i2').tobytes()
def u16(p):return np.asarray(p,dtype='<u2').tobytes()
with open('src/cast.bin','wb') as out:
 out.write(struct.pack('<II',len(keys),len(tri)))
 for mesh in actor:out.write(i16(mesh))
 out.write(u16(np.round(tex*16000)));out.write(u16(tri))
from seams import tailor
tailor(Path('src/cast.bin'))
# The extra shapes reuse the bind weights, face units, seams and UV charts.
# Keep the first three positions in the original file for the skeleton baker.
shapes=[]
for female,age in [(True,0),(False,.865)]:
 posed,_=pose(age,'free',female)
 print('additional shape',female,'eye',centre(posed,'l-eye'))
 shapes.append(posed[keys[:,0]])
out=Path('src/profiles.bin')
out.write_bytes(b''.join(i16(s) for s in shapes))
tailor(Path('src/cast.bin'),out)
# The game needs just the exposed UV islands. Emit a compact table of
# triangles for the atlas packer, leaving out everything covered by clothes.
tx=tex[tri[keys[tri[:,0],2]==0]]
Path('review/model/islands.bin').write_bytes(u16(np.round(tx*65535)))
