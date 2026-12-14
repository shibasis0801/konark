"""Bring Poly Haven's scanned surfaces in at the size the game draws them.

Run from the web project:
  python3 scan/surfaces.py [review/flora]
The folder holds one directory per surface with its Diffuse.jpg and
nor_gl.jpg, as fetched from polyhaven.com (CC0). Writes assets/<name>.jpg
for the colour and assets/<name>form.jpg for the surface normals.
"""
import sys
from pathlib import Path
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
