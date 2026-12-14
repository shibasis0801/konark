"""Pack the leaf photographs of the scanned plants into one atlas.

Run from the web project after obtaining the assets listed in README:
  python3 scan/flora.py [review/flora]
Writes assets/flora.webp (colour with the leaf outline in alpha),
assets/floraform.jpg (surface normals) and review/flora/atlas.json, which
scan/flora.mjs reads when it packs the plant meshes.

Eight cells of 1024 px. Five hold a scanned plant's own texture, so its mesh
keeps its coordinates. Three are composed here for the single leaves that
the coast builds from flat cards: tree leaves and fern fronds cut out of the
scans and set apart with wide margins, and long blades drawn for the
leaflets of the coconut palms and the strap leaves of the dune scrub.
"""
import json,sys
from pathlib import Path
import numpy as np
from PIL import Image,ImageFilter

root=Path(sys.argv[1] if len(sys.argv)>1 else 'review/flora')
CELL=1024;COLS,ROWS=4,2
scans=['fern_02','anthurium_botany_01','calathea_orbifolia_01','weed_plant_02','shrub_sorrel_01']
colour=np.zeros((ROWS*CELL,COLS*CELL,4),np.uint8)
form=np.zeros((ROWS*CELL,COLS*CELL,3),np.uint8);form[...]=(128,128,255)

def load(name,part='',size=CELL):
  t=root/name/'textures'
  diff=Image.open(t/f'{name}{part}_diff_1k.jpg').convert('RGB').resize((size,size),Image.LANCZOS)
  alpha=Image.open(t/f'{name}{part}_alpha_1k.png').convert('L').resize((size,size),Image.LANCZOS)
  normal=Image.open(t/f'{name}{part}_nor_gl_1k.jpg').convert('RGB').resize((size,size),Image.LANCZOS)
  return np.asarray(diff),np.asarray(alpha),np.asarray(normal)

def place(cell,diff,alpha,normal):
  y,x=(cell//COLS)*CELL,(cell%COLS)*CELL
  colour[y:y+CELL,x:x+CELL,:3]=diff;colour[y:y+CELL,x:x+CELL,3]=alpha
  form[y:y+CELL,x:x+CELL]=normal

def rect(cell,x0,y0,x1,y1):
  """A pixel box inside a cell as texture coordinates, v upward."""
  X,Y=(cell%COLS)*CELL,(cell//COLS)*CELL
  W,H=COLS*CELL,ROWS*CELL
  return [round((X+x0)/W,5),round(1-(Y+y1)/H,5),round((X+x1)/W,5),round(1-(Y+y0)/H,5)]

def islands(alpha,least=.004):
  """Bounding boxes of the separate leaves in an outline map, largest first."""
  small=np.asarray(Image.fromarray(alpha).resize((256,256),Image.BILINEAR))>110
  label=np.zeros(small.shape,np.int32);boxes=[];n=0
  for sy,sx in zip(*np.nonzero(small)):
    if label[sy,sx]:continue
    n+=1;stack=[(sy,sx)];label[sy,sx]=n;x0=x1=sx;y0=y1=sy;area=0
    while stack:
      y,x=stack.pop();area+=1
      x0=min(x0,x);x1=max(x1,x);y0=min(y0,y);y1=max(y1,y)
      for dy,dx in((1,0),(-1,0),(0,1),(0,-1)):
        v,u=y+dy,x+dx
        if 0<=v<256 and 0<=u<256 and small[v,u] and not label[v,u]:label[v,u]=n;stack.append((v,u))
    if area>least*65536:boxes.append((area,n,x0*4,y0*4,x1*4+4,y1*4+4))
  boxes.sort(reverse=True)
  mask=np.asarray(Image.fromarray(label.astype(np.int32)).resize(alpha.shape[::-1],Image.NEAREST))
  return [(b[2:],mask==b[1]) for b in boxes]

def spread(rgb,alpha,rounds=24):
  """Carry leaf colour out past the outline so that small mip levels stay green."""
  rgb=rgb.astype(np.float32);known=(alpha>100).astype(np.float32)
  for _ in range(rounds):
    blur=np.asarray(Image.fromarray((rgb*known[...,None]).astype(np.uint8)).filter(ImageFilter.BoxBlur(3)),np.float32)
    w=np.asarray(Image.fromarray((known*255).astype(np.uint8)).filter(ImageFilter.BoxBlur(3)),np.float32)/255
    fill=(known<.5)&(w>.02)
    rgb[fill]=(blur/np.maximum(w,1e-3)[...,None])[fill];known[fill]=1
  rgb[known<.5]=rgb[known>.5].mean(0) if (known>.5).any() else 0
  return rgb.clip(0,255).astype(np.uint8)

def cut(cell,source,slots,upright=True,pick=None,inset=.15):
  """Set single leaves from a scan apart in equal slots, stem down."""
  diff,alpha,normal=source
  found=islands(alpha)
  if pick:found=[found[i] for i in pick if i<len(found)]
  cols,rows=slots;sw,sh=CELL//cols,CELL//rows
  cd=np.zeros((CELL,CELL,3),np.uint8);ca=np.zeros((CELL,CELL),np.uint8);cn=np.zeros((CELL,CELL,3),np.uint8);cn[...]=(128,128,255)
  out=[]
  for k,((x0,y0,x1,y1),mask) in enumerate(found[:cols*rows]):
    a=np.where(mask,alpha,0)[y0:y1,x0:x1];d=diff[y0:y1,x0:x1];n=normal[y0:y1,x0:x1]
    d,a,n=Image.fromarray(d),Image.fromarray(a),Image.fromarray(n)
    if not upright:d,a,n=[i.transpose(Image.ROTATE_90) for i in (d,a,n)]
    w,h=d.size;s=min(sw*(1-2*inset)/w,sh*.94/h);w,h=max(1,round(w*s)),max(1,round(h*s))
    d,a,n=[i.resize((w,h),Image.LANCZOS) for i in (d,a,n)]
    px=(k%cols)*sw+(sw-w)//2;py=(k//cols)*sh+(sh-h)//2
    cd[py:py+h,px:px+w]=np.asarray(d);ca[py:py+h,px:px+w]=np.asarray(a);cn[py:py+h,px:px+w]=np.asarray(n)
    out.append(rect(cell,(k%cols)*sw,(k//cols)*sh,(k%cols+1)*sw,(k//cols+1)*sh))
  place(cell,spread(cd,ca),ca,cn)
  return out

def blades(cell,count=4):
  """Long leaves with a keel and fine parallel veins. Two glossy leaflets of
  a coconut frond, one yellowing with a dry tip, and a grey-green strap."""
  sw=CELL//count;rng=np.random.default_rng(41)
  cd=np.zeros((CELL,CELL,3),np.float32);ca=np.zeros((CELL,CELL),np.float32);cn=np.zeros((CELL,CELL,3),np.float32);cn[...]=(.5,.5,1)
  y=(np.arange(CELL)[:,None]+.5)/CELL;t=1-y
  tones=[((.19,.35,.12),(.5,.6,.28),0),((.24,.4,.14),(.55,.62,.3),0),((.42,.45,.16),(.66,.62,.3),1),((.27,.38,.2),(.5,.56,.34),0)]
  out=[]
  for k in range(count):
    x=(np.arange(sw)[None,:]+.5)/sw-.5
    base,rib,dry=tones[k]
    # Widest a fifth of the way up, drawn out to a long point.
    half=.34*np.clip(t/.2,0,1)**.55*np.clip((1-t)/.8,0,1)**(.62 if k<3 else .5)+.012*(t<.06)
    edge=half-np.abs(x);inside=np.clip(edge*sw/1.5,0,1)
    low=np.asarray(Image.fromarray((rng.random((16,4))*255).astype(np.uint8)).resize((sw,CELL),Image.BICUBIC),np.float32)/255
    fine=np.asarray(Image.fromarray((rng.random((256,64))*255).astype(np.uint8)).resize((sw,CELL),Image.BICUBIC),np.float32)/255
    veins=.5+.5*np.cos(np.abs(x)/np.maximum(half,.02)*np.pi*9+3*low)
    shade=.8+.3*low+.1*(fine-.5)-.1*veins+.14*np.clip(1-edge/np.maximum(half,.02),0,1)**3
    c=np.array(base)[None,None,:]*shade[...,None]
    keel=np.exp(-(x*sw/2.2)**2)*np.clip(1.25-t,0,1)
    c=c*(1-keel[...,None])+np.array(rib)[None,None,:]*keel[...,None]
    if dry:
      tip=np.clip((t-.6-.2*low)/.22,0,1)[...,None]
      c=c*(1-tip)+np.array((.55,.42,.22))[None,None,:]*(.75+.5*fine[...,None])*tip
    spots=(fine>.93)*(low>.55)
    c=c*(1-.45*spots[...,None])
    X=k*sw
    cd[:,X:X+sw]=c;ca[:,X:X+sw]=inside
    # A leaflet is folded along its keel. Ribs stand slightly proud.
    nx=np.sign(x)*.3*np.clip(np.abs(x)*sw/3,0,1)+.1*np.sin(np.abs(x)/np.maximum(half,.02)*np.pi*9+3*low)*np.sign(x)
    cn[:,X:X+sw,0]=.5+.5*nx;cn[:,X:X+sw,1]=.5;cn[:,X:X+sw,2]=.5+.5*np.sqrt(np.clip(1-nx*nx,0,1))
    out.append(rect(cell,X,0,X+sw,CELL))
  ca8=(ca*255).astype(np.uint8)
  place(cell,spread((cd.clip(0,1)*255).astype(np.uint8),ca8),ca8,(cn*255).astype(np.uint8))
  return out

cells={}
for i,name in enumerate(scans):
  place(i,*load(name));cells[name]=rect(i,0,0,CELL,CELL)
tree=load('island_tree_02','_leaves')
leaves={
  'leaf':cut(5,tree,(4,2)),
  'blade':blades(6),
  'frond':cut(7,load('fern_02'),(4,1),pick=[0,1,2,3],inset=.08),
}
Path('assets').mkdir(exist_ok=True)
Image.fromarray(colour).save('assets/flora.webp',quality=90,method=6,exact=True)
Image.fromarray(form).resize((COLS*CELL//2,ROWS*CELL//2),Image.LANCZOS).save('assets/floraform.jpg',quality=90,subsampling=0)
(root/'atlas.json').write_text(json.dumps({'cells':cells,'leaves':leaves}))
print('cells',list(cells),'leaves',{k:len(v) for k,v in leaves.items()})
