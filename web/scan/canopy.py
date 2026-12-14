"""Pack the tree views from scan/canopy.mjs into one atlas for the tree line.

Run from the web project:
  python3 scan/canopy.py [review/flora]
Writes assets/canopy.webp (colour, outline in alpha), assets/canopyform.jpg
(surface normals as seen by the card) and src/canopy.json.

The colour is the leaf and bark photographs without light. Depth from the
same view shades the inside of the crown: a leaf that lies behind its
neighbours receives less of the sky.
"""
import json,sys
from pathlib import Path
import numpy as np
from PIL import Image

root=Path(sys.argv[1] if len(sys.argv)>1 else 'review/flora')/'bake'
frames=json.loads((root/'frames.json').read_text())
CELL=768;names=list(frames)
colour=np.zeros((len(names)*CELL,3*CELL,4),np.uint8)
form=np.zeros((len(names)*CELL,3*CELL,3),np.uint8);form[...]=(128,128,255)

def box(a,r,axis):
  r=max(1,int(round(r)));pad=[(0,0),(0,0)];pad[axis]=(r+1,r)
  c=np.cumsum(np.pad(a,pad,mode='edge'),axis=axis,dtype=np.float64)
  n=a.shape[axis];hi=np.take(c,np.arange(2*r+1,2*r+1+n),axis=axis);lo=np.take(c,np.arange(0,n),axis=axis)
  return ((hi-lo)/(2*r+1)).astype(np.float32)

def blur(a,r):
  """Three box passes each way come close to a Gaussian of radius r."""
  a=a.astype(np.float32)
  for _ in range(3):a=box(box(a,r*.6,0),r*.6,1)
  return a

def spread(rgb,alpha,rounds=40):
  rgb=rgb.astype(np.float32);known=(alpha>90).astype(np.float32)
  for _ in range(rounds):
    w=blur(known,2.5)
    fill=(known<.5)&(w>.03)
    if not fill.any():break
    for c in range(3):rgb[...,c][fill]=(blur(rgb[...,c]*known,2.5)/np.maximum(w,1e-3))[fill]
    known[fill]=1
  rgb[known<.5]=rgb[known>.5].mean(0)
  return rgb.clip(0,255).astype(np.uint8)

out={}
for row,name in enumerate(names):
  views=[]
  for j in range(3):
    c=np.asarray(Image.open(root/f'{name}-{j}-colour.png').convert('RGBA'),np.float32)
    n=np.asarray(Image.open(root/f'{name}-{j}-normal.png').convert('RGBA'))
    d=np.asarray(Image.open(root/f'{name}-{j}-depth.png').convert('RGBA'),np.float32)
    a=c[...,3]/255;solid=(a>.5).astype(np.float32);depth=d[...,0]/255
    lo,hi=np.percentile(depth[solid>.5],[2,98]);deep=np.clip((depth-lo)/max(hi-lo,1e-3),0,1)
    # How much farther back than the leaves round it, at two scales.
    occluded=0
    for r,k in((5,2.2),(22,1.5)):
      w=np.maximum(blur(solid,r),1e-3);occluded=occluded+k*np.clip(deep-blur(deep*solid,r)/w,0,1)
    light=(1-.42*np.clip(occluded,0,1))*(1-.3*deep)
    # Less sky reaches the underside of the crown and the heart of it.
    y=np.linspace(1,0,CELL)[:,None];light*=.8+.2*np.clip(y*1.6,0,1)
    rgb=spread(c[...,:3]*light[...,None],c[...,3])
    Y,X=row*CELL,j*CELL
    colour[Y:Y+CELL,X:X+CELL,:3]=rgb;colour[Y:Y+CELL,X:X+CELL,3]=c[...,3].astype(np.uint8)
    form[Y:Y+CELL,X:X+CELL]=np.where(n[...,3:4]>90,n[...,:3],np.array((128,128,255),np.uint8))
    H=len(names)*CELL;W=3*CELL
    views.append([round((X+2)/W,5),round(1-(Y+CELL-2)/H,5),round((X+CELL-2)/W,5),round(1-(Y+2)/H,5)])
  out[name]={'views':views,'wide':round(frames[name]['wide'],3),'tall':round(frames[name]['tall'],3)}
Image.fromarray(colour).save('assets/canopy.webp',quality=90,method=6,exact=True)
# Single leaves are below a pixel at the distance of the tree line. Keep the
# broad turn of each bough and store it at half size.
soft=np.stack([blur(form[...,c],2.2) for c in range(3)],-1).clip(0,255).astype(np.uint8)
Image.fromarray(soft).resize((3*CELL//2,len(names)*CELL//2),Image.LANCZOS).save('assets/canopyform.jpg',quality=86)
Path('src/canopy.json').write_text(json.dumps(out))
print({k:(v['wide'],v['tall']) for k,v in out.items()})
