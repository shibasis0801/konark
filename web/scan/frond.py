"""Draw coconut fronds for the palm crowns.

Run from the web project:
  python3 scan/frond.py
Writes assets/frond.webp (four fronds, the outline in alpha) and
assets/frondform.jpg (the fold of every leaflet as surface normals).

A frond lies along its row with the stalk on the left. The rows from the
top: a young frond, a mature one, one going yellow and a dead brown one.
Each leaflet is folded along its midrib like a tent, which is what makes a
real crown glitter in the sun: the normals keep that fold.
"""
import math,random
import numpy as np
from PIL import Image,ImageDraw

W,H,S=2048,512,2          # one row, drawn S times larger and reduced
LEAFY=.135                # the bare stalk ends here
rng=random.Random(90417)
kinds=[
  dict(tone=(70,120,40),tip=(104,144,52),stalk=(150,166,88),dry=.03,gone=.02,sag=0.,count=98),
  dict(tone=(48,96,34),tip=(80,118,44),stalk=(136,150,80),dry=.09,gone=.045,sag=0.,count=96),
  dict(tone=(96,116,40),tip=(170,152,58),stalk=(162,152,86),dry=.5,gone=.1,sag=.35,count=92),
  dict(tone=(128,98,60),tip=(152,124,86),stalk=(142,114,74),dry=1.,gone=.24,sag=1.,count=84),
]
BROWN=(134,102,60)

def mix(a,b,t):return tuple(a[i]+(b[i]-a[i])*t for i in range(3))
def shade(c,f):return tuple(int(max(0,min(255,v*f))) for v in c)
def smooth(a,b,x):
  t=max(0.,min(1.,(x-a)/(b-a)));return t*t*(3-2*t)

def reach(s):
  """How far the leaflets reach along the leafy part: short at the stalk,
  longest a third of the way out, then down to the tip."""
  return (.56+.44*smooth(0,.3,s))*(.2+.8*(1-max(0.,(s-.3)/.7)**1.25))

def width(t):
  return min(1.,(t/.09)**.6)*(1-max(0.,(t-.09)/.91)**1.8)

def frond(kind):
  w,h=W*S,H*S;cy=h/2
  colour=Image.new('RGB',(w,h),kind['tone']);alpha=Image.new('L',(w,h),0)
  form=Image.new('RGB',(w,h),(128,128,255))
  dc,da,dn=ImageDraw.Draw(colour),ImageDraw.Draw(alpha),ImageDraw.Draw(form)
  tall=cy-9*S
  def leaflet(x,side,s,order):
    if rng.random()<kind['gone']:return
    sag=kind['sag']
    length=tall*reach(s)*(.84+.2*rng.random())*(1-.3*sag*rng.random())
    angle=math.radians(66-36*s+rng.uniform(-5,5)-sag*rng.uniform(8,30))
    length/=max(.42,math.sin(math.radians(66-36*s)))**.55
    dx,dy=math.cos(angle),-side*math.sin(angle)
    p0=(x,cy-side*1.5*S);p2=(x+dx*length,p0[1]+dy*length)
    bend=rng.uniform(-.05,.11)+.12*sag*rng.uniform(-1,1)
    p1=((p0[0]+p2[0])/2+dy*side*bend*length,(p0[1]+p2[1])/2-dx*side*bend*length)
    n=14;pts=[]
    for i in range(n+1):
      t=i/n;a,b,c=(1-t)**2,2*t*(1-t),t*t
      pts.append((a*p0[0]+b*p1[0]+c*p2[0],a*p0[1]+b*p1[1]+c*p2[1]))
    half=length*.0155*(.86+.3*rng.random())*(1+.25*(1-s))
    live=kind['tone'];light=.84+.3*rng.random()
    if rng.random()<.16:live=mix(live,kind['tip'],.6)
    dry=rng.random()<kind['dry'];where=rng.uniform(.35,.85) if kind['sag']<1 else 0
    edges=[]
    for i in range(n+1):
      a,b=pts[max(0,i-1)],pts[min(n,i+1)];tx,ty=b[0]-a[0],b[1]-a[1];l=math.hypot(tx,ty) or 1
      nx,ny=-ty/l,tx/l;ww=half*width(i/n)
      edges.append(((pts[i][0]+nx*ww,pts[i][1]+ny*ww),(pts[i][0]-nx*ww,pts[i][1]-ny*ww),(nx,ny)))
    fold=math.radians(27)
    for i in range(n):
      t=(i+.5)/n
      base=mix(live,kind['tip'],smooth(.25,1,t)*.75)
      if dry:base=mix(base,BROWN,smooth(where-.12,where+.1,t))
      base=shade(base,light*(.8+.2*smooth(0,.3,t)))
      nx,ny=edges[i][2]
      for k,f in ((0,1.),(1,.9)):
        quad=[pts[i],pts[i+1],edges[i+1][k],edges[i][k]]
        dc.polygon(quad,fill=shade(base,f));da.polygon(quad,fill=255)
        sgn=1 if k==0 else -1
        vx,vy=sgn*nx*math.sin(fold),sgn*ny*math.sin(fold)
        dn.polygon(quad,fill=(int(127.5+127.5*vx),int(127.5-127.5*vy),int(127.5+127.5*math.cos(fold))))
    dc.line(pts[:n-1],fill=shade(mix(live,(196,200,120),.5),light),width=max(1,S//2))
  count=kind['count']
  # Draw from the tip back to the stalk so nearer leaflets lie over farther ones.
  for i in reversed(range(count)):
    for side in (1,-1):
      s=(i+(.5 if side<0 else 0)+.4*rng.random())/count
      leaflet(w*(LEAFY+(.99-LEAFY)*s),side,min(1.,s),i)
  # The stalk and midrib, round in section.
  n=64
  for i in range(n):
    xa,xb=w*i/n,w*(i+1)/n
    ta=S*(11.5*(1-i/n)**1.5+1.3);tb=S*(11.5*(1-(i+1)/n)**1.5+1.3)
    for sgn in (1,-1):
      quad=[(xa,cy),(xb,cy),(xb,cy-sgn*tb),(xa,cy-sgn*ta)]
      dc.polygon(quad,fill=shade(kind['stalk'],1.04 if sgn>0 else .86));da.polygon(quad,fill=255)
      dn.polygon(quad,fill=(128,int(127.5+sgn*127.5*.5),int(127.5+127.5*.866)))
  small=lambda im:im.resize((W,H),Image.LANCZOS)
  return small(colour),small(alpha),small(form)

def box(a,r,axis):
  r=max(1,int(round(r)));pad=[(0,0),(0,0)];pad[axis]=(r+1,r)
  c=np.cumsum(np.pad(a,pad,mode='edge'),axis=axis,dtype=np.float64)
  n=a.shape[axis];hi=np.take(c,np.arange(2*r+1,2*r+1+n),axis=axis);lo=np.take(c,np.arange(0,n),axis=axis)
  return ((hi-lo)/(2*r+1)).astype(np.float32)

def blur(a,r):
  a=a.astype(np.float32)
  for _ in range(3):a=box(box(a,r*.6,0),r*.6,1)
  return a

def spread(rgb,alpha,rounds=24):
  """Carry the leaf colour out past the outline, so that the smaller copies
  of the texture do not pick up a fringe."""
  rgb=rgb.astype(np.float32);known=(alpha>100).astype(np.float32)
  for _ in range(rounds):
    wgt=blur(known,2.5);fill=(known<.5)&(wgt>.03)
    if not fill.any():break
    for c in range(3):rgb[...,c][fill]=(blur(rgb[...,c]*known,2.5)/np.maximum(wgt,1e-3))[fill]
    known[fill]=1
  rgb[known<.5]=rgb[known>.5].mean(0)
  return rgb.clip(0,255).astype(np.uint8)

sheet=np.zeros((H*len(kinds),W,4),np.uint8);forms=np.zeros((H*len(kinds),W,3),np.uint8)
for row,kind in enumerate(kinds):
  c,a,f=frond(kind);a=np.asarray(a)
  sheet[row*H:(row+1)*H,:,:3]=spread(np.asarray(c),a);sheet[row*H:(row+1)*H,:,3]=a
  forms[row*H:(row+1)*H]=np.where(a[...,None]>40,np.asarray(f),np.array((128,128,255),np.uint8))
Image.fromarray(sheet).save('assets/frond.webp',quality=88,method=6,exact=True)
Image.fromarray(forms).resize((W//2,H*len(kinds)//2),Image.LANCZOS).save('assets/frondform.jpg',quality=88)
print('fronds',len(kinds),sheet.shape)
