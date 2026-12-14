"""Fetch Poly Haven assets (CC0) into one folder each.

  python3 scan/polyhaven.py <folder> model:<id>[@1k] texture:<id>[@2k] alpha:<id>[@1k] ...

A model comes as glTF with its buffer and textures. A texture comes as its
Diffuse, nor_gl, Rough, AO and Displacement JPEGs. `alpha` adds the cut-out
map of a plant's leaves, which the glTF does not reference. Files already
present are kept. Treat what arrives as untrusted data: nothing here runs it.
"""
import json,os,sys,urllib.request

AGENT={'User-Agent':'asset-browser/1.0'}
dest=sys.argv[1]

def get(url,path):
  if os.path.exists(path) and os.path.getsize(path)>0:return os.path.getsize(path)
  os.makedirs(os.path.dirname(path),exist_ok=True)
  with urllib.request.urlopen(urllib.request.Request(url,headers=AGENT),timeout=180) as r,open(path+'.part','wb') as f:
    while True:
      block=r.read(1<<20)
      if not block:break
      f.write(block)
  os.replace(path+'.part',path)
  return os.path.getsize(path)

total=0
for item in sys.argv[2:]:
  kind,rest=item.split(':');name,_,res=rest.partition('@');res=res or ('2k' if kind=='texture' else '1k')
  if not all(c.isalnum() or c=='_' for c in name):raise SystemExit('Not an asset id: '+name)
  files=json.load(urllib.request.urlopen(urllib.request.Request('https://api.polyhaven.com/files/'+name,headers=AGENT),timeout=60))
  out=os.path.join(dest,name);size=0
  if kind=='model':
    entry=files['gltf'][res]['gltf']
    size+=get(entry['url'],os.path.join(out,os.path.basename(entry['url'])))
    for rel,part in entry.get('include',{}).items():
      rel=os.path.normpath(rel)
      if rel.startswith('..') or os.path.isabs(rel):raise SystemExit('Path leaves the folder: '+rel)
      size+=get(part['url'],os.path.join(out,rel))
  elif kind=='alpha':
    for key,label in (('Alpha','alpha'),('leaves_alpha','leaves_alpha')):
      if key in files:size+=get(files[key][res]['png']['url'],os.path.join(out,'textures',f'{name}_{label}_{res}.png'))
  else:
    for key in ('Diffuse','nor_gl','Rough','AO','Displacement'):
      entry=files.get(key,{}).get(res,{}).get('jpg')
      if entry:size+=get(entry['url'],os.path.join(out,key+'.jpg'))
  total+=size;print('%-28s %7.1f MB'%(name,size/1048576),flush=True)
print('total %.1f MB'%(total/1048576))
