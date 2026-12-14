"""Check output dimensions and compare luminance jumps at tile joins."""
import numpy as np
from PIL import Image
from pathlib import Path

photos=sorted(Path('renders').glob('*.jpg'))
assert len(photos)==16
def joints(a):
    results=[]
    for f in (1,2,3):
        i=a.shape[1]*f//4
        band=a[:,i-16:i+16].astype('i2')
        jumps=np.abs(np.diff(band,axis=1)).mean(axis=0)
        results.append(jumps[15]/(np.median(jumps)+.01))
    return max(results)
for path in photos:
    with Image.open(path) as im:
        assert im.size==(7680,4320),path
        a=np.asarray(im.convert('L'))
        assert a.std()>10 and path.stat().st_size<25*1024**2
        print(path.name, im.size, 'maximum join ratios',round(joints(a),3),round(joints(a.T),3),flush=True)

