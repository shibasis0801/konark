"""Bring Poly Haven's scanned surfaces in at the size the game draws them.

Run from the web project:
  python3 scan/surfaces.py [review/flora]
The folder holds one directory per surface with its Diffuse.jpg and
nor_gl.jpg, as fetched from polyhaven.com (CC0). Writes assets/<name>.jpg
for the colour and assets/<name>form.jpg for the surface normals. Sand that
is walked on comes as one map: assets/sandfine.jpg and assets/sanddamp.jpg.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image,ImageOps

root=Path(sys.argv[1] if len(sys.argv)>1 else 'review/flora')
# surface, game name, colour size or None to leave the colour alone, normal size
surfaces=[
  ('palm_tree_bark','palmbark',(1024,2048),(1024,2048)),
  ('thatch_roof_angled','thatch',(2048,2048),(1024,1024)),
  # The colour of the linen is already in the game. This adds its weave.
  ('rough_linen','linen',None,(1024,1024)),
]
for source,name,size,relief in surfaces:
  if size:Image.open(root/source/'Diffuse.jpg').convert('RGB').resize(size,Image.LANCZOS).save(f'assets/{name}.jpg',quality=88)
  form=Image.open(root/source/'nor_gl.jpg').convert('RGB').resize(relief,Image.LANCZOS)
  if not size:
    # The villagers' shader reads the slope from red and green only. Blue
    # carries the height of the threads instead, so the weave also shows in shade.
    high=ImageOps.autocontrast(Image.open(root/source/'Displacement.jpg').convert('L').resize(relief,Image.LANCZOS),cutoff=.5)
    form=Image.merge('RGB',(*form.split()[:2],high))
  form.save(f'assets/{name}form.jpg',quality=88,subsampling=0)
  print(name,size,relief)

# Sand under the feet, at the size it was scanned. Red and green hold the
# slope of the surface. Blue says how much lighter or darker each spot is than
# the scan as a whole, where half means no change, so the beach keeps its own
# colours and gains the scan's grains, lumps and hollows.
grounds=[('sand_01','sandfine'),('damp_beach_sand','sanddamp')]
for source,name in grounds:
  if not (root/source).exists():continue
  form=np.asarray(Image.open(root/source/'nor_gl.jpg').convert('RGB').resize((2048,2048),Image.LANCZOS),dtype=np.float32)
  tone=np.asarray(Image.open(root/source/'Diffuse.jpg').convert('RGB').resize((2048,2048),Image.LANCZOS),dtype=np.float32)/255
  light=np.where(tone<=.04045,tone/12.92,((tone+.055)/1.055)**2.4)@np.array([.2126,.7152,.0722],dtype=np.float32)
  shade=np.clip(light/light.mean()*.5,0,1)*255
  Image.fromarray(np.dstack((form[...,0],form[...,1],shade)).round().astype(np.uint8)).save(f'assets/{name}.jpg',quality=90,subsampling=0)
  print(name,'mean light %.3f'%light.mean())
