"""Offline extraction of relative height samples for the architectural meshes.
The camera and lighting of each plate are unknown. Dimensions come from the
model's profiles, never from the network. Run from web/ after installing the
packages in requirements.txt and downloading the ONNX checkpoint.
"""
import numpy as np, onnxruntime as rt, json, time, sys
from pathlib import Path
from PIL import Image
from scipy.ndimage import gaussian_filter as blur, zoom
opts=rt.SessionOptions()
opts.intra_op_num_threads=3
opts.inter_op_num_threads=1
opts.execution_mode=rt.ExecutionMode.ORT_SEQUENTIAL
model=rt.InferenceSession('scan/model.onnx', sess_options=opts,providers=['CPUExecutionProvider'])
dims={'carved':1204,'spoke04':756,'spoke05':756,'axle':448,'elephants':644,'wall':784,'gallery':784,'procession':658,'shrine':532,'sun':560,'rim':1120,'boss':896,'surya':1078,'door':1274}
meta={}
data=bytearray()
if "--door" in sys.argv:
    meta=json.loads(Path("src/field.json").read_text())
    previous=Path("src/field.bin").read_bytes()
    end=meta.pop("door",[len(previous)])[0]
    data=bytearray(previous[:end])
    dims={"door":dims["door"]}
def normalize(a):
    p,q=np.percentile(a,[1,99])
    return np.clip((a-p)/(q-p+1e-6),-.05,1.05)
def standard(a):
    return (a-np.mean(a))/(np.std(a)+1e-6)
def depth(im,dim):
    rgb=np.asarray(im.resize(dim,Image.Resampling.BICUBIC),np.float32)/255.
    x=((rgb-[.485,.456,.406])/[.229,.224,.225]).transpose(2,0,1)
    y=model.run(None,{'pixel_values':np.ascontiguousarray(x[None],np.float32)})[0][0]
    return normalize(y),rgb[:,:,1]
for key,side in dims.items():
    t=time.monotonic()
    im=Image.open('assets/'+key+'.jpg').convert('RGB')
    w,h=[round(side*i/(14*max(im.size)))*14 for i in im.size]
    # Estimate relief at two resolutions and with opposite horizontal bias.
    a,r=depth(im,(w,h))
    fw,fh=round(w*.79/14)*14,round(h*.79/14)*14
    b,_=depth(im.transpose(Image.Transpose.FLIP_LEFT_RIGHT),(fw,fh))
    z=.59*a+.41*zoom(b[:,::-1],(h/fh,w/fw),order=1)
    # Remove broad perspective gradients before assigning a physical scale.
    broad=blur(z,side/16)
    mid=z-blur(z,side/43)
    fine=z-blur(z,side/130)
    local=blur(r,.68)-blur(r,side/195)
    u=standard(z-broad)*.46+standard(mid)*.27+standard(fine)*.14+standard(local)*.13
    relief=np.clip(.5+.215*blur(u,.58),0,1)
    if key=='surya':
        # Preserve the projection of the standing figure against its recess.
        relief=np.clip(.60*normalize(z)+.40*relief,0,1)
    meta[key]=[len(data),w,h]
    data.extend(np.round(relief*255).astype('u1').tobytes())
    print(key,w,h,round(time.monotonic()-t,2),'s',flush=True)
Path('src/field.bin').write_bytes(data)
Path('src/field.json').write_text(json.dumps(meta))

