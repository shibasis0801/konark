"""Fetch the five diffuse maps from the CC0 core pack using HTTP byte ranges.
Launch from the web project. Regeneration only. No third-party Python packages.
"""
from pathlib import Path
import io,struct,subprocess,zipfile,zlib

url='https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip'
root=Path('review/model')
root.mkdir(exist_ok=True,parents=True)

def read(span):
 return subprocess.check_output(['curl','--retry','2','-fsSL','--max-time','75','--range',span,url])

tail=read('-1280000')
index=zipfile.ZipFile(io.BytesIO(tail))
wanted={'middleage_asian_male','young_african_male','old_asian_male','young_african_female','young_asian_female'}
for entry in index.infolist():
 names=entry.filename.split('/')
 if len(names)!=3 or names[0]!='skins' or names[1] not in wanted or not names[2].endswith('.png'):
  continue
 offset=entry.header_offset-index.infolist()[0].header_offset
 data=read(str(offset)+'-'+str(offset+entry.compress_size+1024))
 assert data[:4]==b'PK\x03\x04'
 start=30+sum(struct.unpack_from('<HH',data,26))
 image=zlib.decompress(data[start:start+entry.compress_size],-15)
 assert zlib.crc32(image)==entry.CRC
 (root/(names[1]+'.png')).write_bytes(image)
 print(names[1],len(image))
 wanted.remove(names[1])
assert not wanted,str(wanted)
