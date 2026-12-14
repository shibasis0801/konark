"""Fit the right hand to the turned bowl in metres. Requires the cast inputs."""
from pathlib import Path
exec(Path('scan/cast.py').read_text().split('def pose(')[0])
v=body(.27)
a=centre(v,'r-hand')
forward=unit(centre(v,'r-finger-3-1')-a)
width=centre(v,'r-finger-2-1')-centre(v,'r-finger-5-1')
normal=unit(np.cross(width,forward))
side=np.cross(forward,normal)
bind=(v-a)@np.stack((forward,normal,side)).T
keep=(v[:,0]<-.262)&(v[:,1]<1.272)&(v[:,1]>.785)&(bind[:,0]>-.218)
q=quads[keep[quads[:,:,0]].all(1)]
keys,rev=np.unique(q.reshape(-1,2),axis=0,return_inverse=True)
tri=rev.reshape((-1,4))[:,[0,1,2,0,2,3]].reshape((-1,3))
d=bind[keys[:,0]]*1.087
u,h,w=d.T
# Roll the fingers around the rounded outside of the vessel. The thumb
# opens separately so the vessel seats in the palm without clipping.
amount=np.clip((u-.108)/.076,0,1)
x=u-.091-.009*amount**2
y=h-.048+.027*amount**2
z=w+.002
thumb=np.clip((w-.038)/.031,0,1)*np.clip((.159-u)/.061,0,1)
z+=thumb*.019
x-=thumb*.014
y+=thumb*.006
# Soft non-penetration: project the contacting pads onto the outside profile.
r=np.hypot(x,z)
d=np.interp(r,[0.,.033,.046,.067,.074,.081,.086,.098],[-.025,-.025,-.023,-.004,.003,.017,.04,.17])-.0015
encroach=np.maximum(0,y-d)
slide=encroach*np.clip((r-.025)/.051,0,1)
x+=x*slide/(r+.0002)
z+=z*slide/(r+.0002)
y-=encroach-.625*slide
# Straighten the forearm toward the player's elbow.
arm=np.minimum(0,u+.016)
y+=.419*arm
z+=.161*arm
theta=.61
out=np.stack([-np.cos(theta)*x+np.sin(theta)*z,y,-np.sin(theta)*x-np.cos(theta)*z],axis=1)
tex=uv[keys[:,1]]
# Subdivide without pinching the skin at the texture seams. Smooth the
# surface in welded space, then interpolate UVs in the separate islands.
def smoothHand(x,uv,facets):
 edges=np.concatenate([facets[:,[0,1]],facets[:,[1,2]],facets[:,[2,0]]])
 pairs,idx=np.unique(np.sort(edges,axis=1),axis=0,return_inverse=True)
 a,b,c=facets.T
 d,e,f=(idx.flatten()+len(x)).reshape(3,-1)
 x=np.vstack([x,x[pairs].mean(axis=1)])
 uv=np.vstack([uv,uv[pairs].mean(axis=1)])
 faces=np.stack([[a,d,f],[b,e,d],[c,f,e],[d,e,f]],axis=0).transpose(0,2,1).reshape(-1,3)
 points,to=np.unique(np.round(x*1e7),axis=0,return_inverse=True)
 adjacent=np.concatenate([to[faces[:,[0,1]]],to[faces[:,[1,2]]],to[faces[:,[2,0]]]])
 total=np.bincount(adjacent[:,0],minlength=len(points)).clip(1)
 nb=np.array([np.bincount(adjacent[:,0],axis[adjacent[:,1]],minlength=len(points)) for axis in points.T]).T
 smooth=points*.52+nb/total[:,None]*.48
 return smooth[to]/1e7,uv,faces
for _ in range(2):
 out,tex,tri=smoothHand(out,tex,tri)
assert len(out)<65535
assert np.linalg.norm(out[tri[:,0]]-out[tri[:,1]],axis=1).max()<.025
with open('src/palm.bin','wb') as stream:
 stream.write(struct.pack('<II',len(out),len(tri)))
 stream.write(np.round(out*32000).astype('<i2').tobytes())
 stream.write(np.round(tex*65535).astype('<u2').tobytes())
 stream.write(tri.astype('<u2').tobytes())
print('Palm',len(out),len(tri),'bounds',out.min(0).round(4),out.max(0).round(4))
