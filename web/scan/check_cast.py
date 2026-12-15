"""Offline checks for the two packed character meshes. No upstream data needed."""
import struct
import numpy as np
from pathlib import Path
from PIL import Image

for name,poses,scale,limit in [('cast',3,16000,.09),('palm',1,32000,.017)]:
 data=Path('src/'+name+'.bin').read_bytes()
 n,f=struct.unpack_from('<II',data)
 start=8+n*6*poses
 assert n<65535 and len(data)==start+n*4+f*6
 tri=np.frombuffer(data,dtype='<u2',offset=start+n*4).reshape(-1,3)
 assert tri.max()<n
 uv=np.frombuffer(data,dtype='<u2',offset=start,count=2*n).reshape(-1,2)
 if name=='cast':
  layers=uv[:,0]>=32000
  assert (layers[tri]==layers[tri[:,0]][:,None]).all()
  assert (uv[:,1]<=16000).all() and np.unique(layers).size==2
  profiles=np.fromfile('src/profiles.bin',dtype='<i2').reshape(2,n,3)/scale
  shade=np.fromfile('src/occlusion.bin',dtype=np.uint8).reshape(5,n)
  assert shade.min()>0 and np.all(np.ptp(shade,axis=1)>50)
  for index,v in enumerate(profiles,3):
   assert v[:,1].min()==0 and 1.69<v[:,1].max()<1.72
   print(name,index,len(tri),'triangles')
   assert np.linalg.norm(v[tri]-v[np.roll(tri,1,axis=1)],axis=2).max()<limit
 for i in range(poses):
  v=np.frombuffer(data,dtype='<i2',count=3*n,offset=8+6*n*i).reshape(-1,3)/scale
  assert np.isfinite(v).all()
  longest=np.linalg.norm(v[tri]-v[np.roll(tri,1,axis=1)],axis=2).max()
  assert longest<limit,(name,i,longest)
  if name=='cast':
   assert v[:,1].min()==0 and 1.69<v[:,1].max()<1.95
   assert (v[:,0].max()<.46)
  print(name,i,len(tri),'triangles, longest edge',round(longest*1000,1),'mm')
with Image.open('assets/skinform.jpg') as relief:
 assert relief.size==(512,512)
 relief.verify()
with Image.open('assets/faces.jpg') as atlas:
 assert atlas.size==(6144,2048)
 atlas.verify()
