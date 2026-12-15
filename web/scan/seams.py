"""Fair the three clothing boundaries on the freshly baked character mesh."""
import json, struct
from pathlib import Path
import numpy as np

def tailor(file,profiles=None):
    buf = bytearray(file.read_bytes())
    n, f = struct.unpack_from('<II',buf)
    xyz = np.frombuffer(buf,dtype='<i2',count=n*9,offset=8).reshape(3,n,3)
    uv = np.frombuffer(buf,dtype='<u2',count=n*2,offset=8+18*n).reshape(n,2)
    faces = np.frombuffer(buf,dtype='<u2',offset=8+22*n).reshape(f,3)
    # A boundary edge must belong to both the shirt and the exposed skin.
    # The two UV charts have separate indices at identical positions.
    _, remap = np.unique(xyz[0],axis=0,return_inverse=True)
    cloth = uv[:,0]>=32000
    seam = np.intersect1d(remap[cloth],remap[~cloth])
    def edges(layer):
        out = {}
        group = faces[cloth[faces[:,0]]==layer]
        for tri in group[np.isin(remap[group],seam).sum(axis=1)>=2]:
            for i,j in zip(tri,np.roll(tri,1)):
                a,b = int(remap[i]),int(remap[j])
                if a in seam and b in seam:
                    out[tuple(sorted((a,b)))] = (int(i),int(j))
        return out
    fabric,bare = edges(True),edges(False)
    ring = sorted(fabric.keys() & bare.keys())
    adjacent = {i:[] for i in seam}
    for i,j in ring:
        adjacent[i].append(j)
        adjacent[j].append(i)
    assert all(len(adjacent[k])==2 for k in seam)
    # Smooth only the seam, preserving the circumference in each pose.
    neighbours = np.searchsorted(seam,[adjacent[k] for k in seam])
    copies = [np.flatnonzero(remap==k) for k in seam]
    bind = xyz[0,[ii[0] for ii in copies]].copy()
    extra=bytearray(profiles.read_bytes()) if profiles else None
    for pose in np.frombuffer(extra,dtype='<i2').reshape(-1,n,3) if profiles else xyz:
        p = pose[[ii[0] for ii in copies]].astype(float)
        origin = bind
        for _ in range(4):
            p += .56*(p[neighbours].mean(axis=1)-p)
        for group in [origin[:,1]>21800, (origin[:,1]<=21800)&(origin[:,0]<0), (origin[:,1]<=21800)&(origin[:,0]>=0)]:
            if not group.any():continue
            p[group] += .022*(p[group]-p[group].mean(axis=0))
        for point,indices in zip(p,copies):
            pose[indices] = np.rint(point).astype(np.int16)
    if profiles:
        profiles.write_bytes(extra)
        return
    file.write_bytes(buf)
    Path('src/selvage.json').write_text(json.dumps([fabric[k] for k in ring])+'\n')
    print('Finished',len(ring),'seam edges')
