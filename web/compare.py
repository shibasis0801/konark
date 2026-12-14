"""Build the Konark scene benchmark from two matched benchmark.mjs runs.
External art is decoded in memory. Only numerical summaries and links are kept.
"""
import argparse
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
from subprocess import check_output, run

import numpy as np
from PIL import Image

FRAMES = {
    "sea": "https://www.gtavice.net/content/images/gta-vi-trailer-2-2443.jpg?etag=681a7194",
    "market": "https://vignette.wikia.nocookie.net/witcher/images/3/32/Fish_Market.jpg/revision/latest/zoom-crop/width/480/height/480?cb=20160304142255",
    "coast": "https://api-cdn.wemod.com/game_map_pin/1186799/750.webp",
    "landing": "https://xboxwire.thesourcemediaassets.com/sites/2/2026/05/Ine-3622ce258592fd299a05-1900x1080.jpg",
    "night": "https://imgs.callofduty.com/content/dam/atvi/callofduty/cod-touchui/blog/body/mw4/campaign-trailer/MW4-CAMPAIGN-TRAILER-003.webp"
}

def read(data):
    with Image.open(BytesIO(data)) as im:
        a = np.asarray(im.convert('RGB'),dtype=np.float32)
        shape = im.size
    y = a[:,:,0]*.2126 + a[:,:,1]*.7152 + a[:,:,2]*.0722
    while len(y)>200 and y[0].max()<13 and y[-1].max()<13:
        y = y[1:-1]
    # Integrate fractional pixel coverage so tallies refer to the same angular
    # grid across captures. No resampled images are saved or used as assets.
    def average(values, n):
        ends = np.linspace(0, values.shape[-1], n+1)
        sums = np.cumsum(values, axis=-1, dtype=np.float64)
        sums = np.pad(sums, ((0,0),(1,0)))
        index = np.floor(ends).astype(int)
        totals = sums[:,index] + (ends-index)*values[:,index.clip(max=values.shape[-1]-1)]
        return np.diff(totals,axis=1)/np.diff(ends)
    luma = average(average(y,480).T,round(480*y.shape[0]/y.shape[1])).T
    x,y_step = np.diff(luma,axis=1), np.diff(luma,axis=0)
    edges = np.count_nonzero(abs(x)>20) + np.count_nonzero(abs(y_step)>20)
    return dict(size=shape,detail=round(100*edges/(x.size+y_step.size),2), percentiles=np.percentile(y,[5,50,95,99]).round().astype(int).tolist(),
                nearWhite=round(float((y>245).mean()*100),2),
                trim=(shape[1]-len(y))//2,sha256=sha256(data).hexdigest())

def process(folder, label, out):
    stats = json.loads((folder/'report.json').read_text())
    for row in stats:
        name = row['view']
        assert name in [*FRAMES,'court','gate'] and row['quality']=='auto'
        assert len(row['runs'])==3
        png = folder/(name+'.png')
        fields = read(png.read_bytes())
        assert fields['size']==(1920,1080)==(row['width'],row['height'])
        out[name][label] = {**row,**fields}
        run(['cwebp','-quiet','-q','92','-m','3',str(png),'-o','benchmark/'+label+name+'.webp'],check=True)
        print(label, name, fields['percentiles'], fields['nearWhite'], row['ms'],fields['detail'],flush=True)
    assert len(stats)==7

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('before',type=Path)
    parser.add_argument('after',type=Path)
    parser.add_argument('--machine',required=True,help='System, browser and backend used for both runs')
    parser.add_argument('--cached',action='store_true',help='Keep the last measured reference values')
    args=parser.parse_args()
    file=Path('benchmark/measurements.json')
    file.parent.mkdir(exist_ok=True)
    out={name:{} for name in [*FRAMES,'gate','court']}
    for name,url in FRAMES.items():
        if args.cached:
            ref=json.loads(file.read_text())['scenes'][name]['ref']
            assert ref['url']==url
        else:
            data=check_output(['curl','-fsSL','--retry','1','--max-time','20',url])
            ref=dict(url=url,**read(data))
        out[name]['ref']=ref
        print('Reference',name,ref['size'],ref['percentiles'],ref['nearWhite'],ref['detail'],flush=True)
    process(args.before,'before',out)
    process(args.after,'after',out)
    file.write_text(json.dumps(dict(machine=args.machine,scenes=out),indent=2)+'\n')

if __name__=='__main__':
    main()
