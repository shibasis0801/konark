"""Bake skin relief at 45 microns per texel and per-pose soft contact shade.
Requires only the checked-in body meshes. Run from web after scan/cast.py.
"""
from pathlib import Path
import struct
import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
from PIL import Image

# Periodic, non-uniformly distributed follicles and the fine structure between
# them. Red/green hold tangent-space slopes. Blue is a low-contrast pigment mask.
rng=np.random.default_rng(4815)
s=512
def smooth(a,r):return gaussian_filter(a,r,mode='wrap')
def norm(a):return (a-a.mean())/a.std()
def field(size):return norm(smooth(rng.standard_normal((s,s)),size))
pits=np.zeros((s,s))
for r,n in [(.78,3700),(1.45,1080),(2.4,220)]:
 a=np.zeros_like(pits)
 iy,ix=rng.integers(s,size=(2,n))
 a[iy,ix]=rng.uniform(.3,1,n)
 pits+=(smooth(a,r)-smooth(a,r*2.3))*r**2
lines=field((1.2,4))+.6*field((5,1.4))
h=.12*field(.75)+.22*lines-.94*norm(pits)
slope=lambda axis:np.roll(h,1,axis)-np.roll(h,-1,axis)
rgb=np.stack([128+27*slope(1),128-27*slope(0),128+h*13+6*field(9)+5*field(26)],axis=-1)
Image.fromarray(np.clip(rgb,0,255).astype(np.uint8)).save('assets/skinform.jpg',quality=96,subsampling=0)

# Each triangle acts as a small occluding disc, weighted by the solid angle
# it subtends. Integrate only the near field. The sun handles cast shadows.
buf=Path('src/cast.bin').read_bytes()
n,f=struct.unpack_from('<II',buf)
tri=np.frombuffer(buf,dtype='<u2',offset=8+22*n).reshape(f,3)
poses=buf[8:8+18*n]+Path('src/profiles.bin').read_bytes()
def bake(points):
 xyz,weld=np.unique(points,axis=0,return_inverse=True)
 ids=weld[tri]
 a,b,c=xyz[ids].transpose(1,0,2)
 area=np.cross(b-a,c-a)*.5
 normal=np.zeros_like(xyz)
 for col in ids.T:np.add.at(normal,col,area)
 normal/=np.maximum(np.linalg.norm(normal,axis=1,keepdims=True),1e-11)
 centre=(a+b+c)/3
 tree=cKDTree(centre)
 weights=[]
 for i in range(0,len(xyz),256):
  v=xyz[i:i+256]
  dist,idx=tree.query(v,160)
  diff=centre[idx]-v[:,None,:]
  inv=1/np.maximum(1e-10,dist**2)
  facing=np.einsum('ibk,ik->ib',diff,normal[i:i+256]).clip(0)
  visible=-np.einsum('ibk,ibk->ib',diff,area[idx])
  angle=facing*visible.clip(0)*inv**2/np.pi
  occlusion=np.sum(np.minimum(.17,angle)*np.exp(-dist*23),axis=1)
  weights.append(.32+.68*np.exp(-2.9*occlusion))
 return (255*np.concatenate(weights)[weld]).round().astype(np.uint8).tobytes()
data=b''.join(bake(p/16000.) for p in np.frombuffer(poses,dtype='<i2').reshape(5,n,3))
assert len(data)==n*5
Path('src/occlusion.bin').write_bytes(data)
