"""Pack the scanned rocks, driftwood and market goods into one set of maps.

Run from the web project after obtaining the assets listed in README:
  python3 scan/props.py [review/props]
Writes assets/props.jpg (colour), assets/propsform.jpg (surface normals),
assets/propsarm.jpg (red: shade in the hollows, green: roughness, blue:
metal) and review/props/atlas.json, which scan/props.mjs reads when it packs
the meshes.

One square of 3072 px: cells of 1024 px for the things that are seen
large and cells of 512 px for the rest. A scan keeps its own texture
coordinates inside its cell. Each cell has a margin that repeats the scan's
outermost pixels, so that a small copy of the atlas does not mix neighbours.
"""
import json,sys
from pathlib import Path
import numpy as np
from PIL import Image

root=Path(sys.argv[1] if len(sys.argv)>1 else 'review/props')
SIZE=3072
large=['boulder_01','dead_tree_trunk','namaqualand_stones_01']
small=['rock_07','rock_09','stone_01','dry_branches_medium_01','dead_quiver_branch_01','wicker_basket_02',
       'brass_pot_01','brass_pot_02','brass_vase_03','wooden_bowl_02','carved_wooden_plate',
       'lambis_shell','bananas','food_pomegranate_01','food_lime_01','food_ginger_01','yellow_onion']
# Wood that has lain on a beach is grey and pale. These scans are of wood
# from a damp forest floor, some of it almost black: [how far towards grey,
# how much lighter]. Beside sunlit sand the trunk needs about a quarter of
# the light back to read as driftwood, which is six times what its bark gives.
weathered={'dead_tree_trunk':(.8,6.),'dry_branches_medium_01':(.62,3.9),'dead_quiver_branch_01':(.5,1.7)}
# The game's picture is graded for contrast, and beside its sand a rock of
# ordinary darkness turns to coal. These are lighter by so much.
lifted={'boulder_01':2.,'rock_07':1.6,'rock_09':2.6,'stone_01':1.5,'namaqualand_stones_01':1.25}

# Top row: three large cells. Below it one large cell with eight small ones
# beside it, then two rows of six.
boxes={}
for k,name in enumerate(large):boxes[name]=(k*1024,0,1024) if k<3 else (0,1024,1024)
for k,name in enumerate(small):
  boxes[name]=(1024+(k%4)*512,1024+(k//4)*512,512) if k<8 else (((k-8)%6)*512,2048+((k-8)//6)*512,512)

colour=np.zeros((SIZE,SIZE,3),np.uint8)
form=np.zeros((SIZE,SIZE,3),np.uint8)
arm=np.zeros((SIZE,SIZE,3),np.uint8)
cells={}

def tone(a):
  a=a/255.
  return np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
def coded(a):
  a=np.clip(a,0,1)
  return np.where(a<=.0031308,a*12.92,1.055*a**(1/2.4)-.055)*255

# The palest patches bend over instead of burning out.
def bent(light):
  return np.where(light<.55,light,.55+.45*(1-np.exp(-(light-.55)/.45)))

for name,(X,Y,cell) in boxes.items():
  pad=cell//64;inner=cell-2*pad
  t=root/name/'textures'
  def load(kind,mode='RGB'):
    return np.asarray(Image.open(t/f'{name}_{kind}_1k.jpg').convert(mode).resize((inner,inner),Image.LANCZOS))
  diff=load('diff')
  if name in weathered:
    grey,gain=weathered[name]
    light=tone(diff.astype(np.float32))
    luma=light@np.array([.2126,.7152,.0722],dtype=np.float32)
    # Sun and salt leave a faintly warm grey.
    light=(light*(1-grey)+luma[...,None]*np.array([1.03,1.,.94],dtype=np.float32)*grey)*gain
    diff=coded(bent(light)).round().astype(np.uint8)
  elif name in lifted:
    diff=coded(bent(tone(diff.astype(np.float32))*lifted[name])).round().astype(np.uint8)
  normal=load('nor_gl')
  if (t/f'{name}_arm_1k.jpg').exists():
    shade=load('arm').copy()
  else:
    rough=load('rough','L')
    shade=np.dstack((np.full_like(rough,255),rough,np.zeros_like(rough)))
  # Only the brass is metal. A shell or a basket that claims a little is not.
  if not name.startswith('brass'):shade[...,2]=0
  for sheet,part in ((colour,diff),(form,normal),(arm,shade)):
    sheet[Y:Y+cell,X:X+cell]=np.pad(part,((pad,pad),(pad,pad),(0,0)),mode='edge')
  cells[name]=[round((X+pad)/SIZE,6),round(1-(Y+cell-pad)/SIZE,6),round((X+cell-pad)/SIZE,6),round(1-(Y+pad)/SIZE,6)]
  mean=tone(diff.astype(np.float32)).mean(axis=(0,1))
  print(f'{name:26s} cell {cell:4d}  mean colour {mean[0]:.3f} {mean[1]:.3f} {mean[2]:.3f}  rough {shade[...,1].mean()/255:.2f}  metal {shade[...,2].mean()/255:.2f}')

Image.fromarray(colour).save('assets/props.jpg',quality=90)
Image.fromarray(form).save('assets/propsform.jpg',quality=90,subsampling=0)
Image.fromarray(arm).save('assets/propsarm.jpg',quality=88)
(root/'atlas.json').write_text(json.dumps({'size':SIZE,'cells':cells}))
print('Packed',len(cells),'scans')
