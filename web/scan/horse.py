"""Sculpt the two alternating chariot horse poses. Distances are in metres."""
import numpy as np
from math import sin,cos,pi
from skimage.measure import marching_cubes
import fast_simplification as fs
from pathlib import Path
step=.018
origin=np.array([-2.22,0,-.86],np.float32)
ext=np.array([2.24,4.05,.86],np.float32)
shape=np.ceil((ext-origin)/step).astype(int)
data=bytearray()
def sculpt(pose):
    sdf=np.full(shape,1.5,np.float32)
    def ell(x,y,z,rx,ry,rz,a=0,b=.055,cut=False):
        c,s=cos(a),sin(a)
        p=np.array([x,y,z]); bounds=np.array([abs(rx*c)+abs(ry*s),abs(ry*c)+abs(rx*s),rz])+b*2.2+.045
        lo=np.maximum(0,np.floor((p-bounds-origin)/step).astype(int))
        hi=np.minimum(shape,np.ceil((p+bounds-origin)/step).astype(int))
        sub=tuple(slice(i,j) for i,j in zip(lo,hi))
        X,Y,Z=np.ogrid[sub]
        X=(X.astype('f')*step+origin[0]-x)
        Y=(Y.astype('f')*step+origin[1]-y)
        Z=(Z.astype('f')*step+origin[2]-z)
        u=(X*c+Y*s)/rx;v=(Y*c-X*s)/ry
        d=(np.sqrt(u*u+v*v+(Z/rz)**2)-1)*min(rx,ry,rz)
        w=sdf[sub]
        if cut:w=-w
        h=np.maximum(b-np.abs(d-w),0.)/b
        sdf[sub]=(np.minimum(w,d)-h*h*(b*.25))*(-1 if cut else 1)
    # Back, croup, belly, brisket and an arched, tapering neck.
    ell(-.13,1.94,0,1.22,.55,.458,.18)
    ell(-.88,1.81,0,.57,.558,.475,-.15,.14)
    ell(-.22,1.834,0,.854,.564,.47,.19,.115)
    ell(.587,2.194,0,.651,.62,.522,.47,.146)
    ell(.83,2.694,0,.878,.447,.407,1.13,.137)
    ell(.93,3.119,0,.551,.362,.333,.345,.112)
    ell(.438,2.556,0,.615,.243,.32,1.148,.121)
    ell(1.153,3.308,0,.413,.372,.334,-.316,.086)
    ell(1.305,3.058,0,.415,.312,.324,-.756,.074)
    ell(1.497,2.923,0,.446,.241,.254,-.988,.046)
    ell(1.696,2.653,0,.259,.212,.222,-.838,.084)
    ell(1.636,2.552,0,.173,.112,.194,-.53,.034)
    ell(1.762,2.559,0,.223,.024,.272,.274,.016,True)
    # Mane and a tied tail falling to the stone below.
    ell(.676,3.037,0,.529,.129,.107,.838,.051)
    for i in range(16):
        t=i/15
        ell(-1.294-.287*t-.139*sin(pi*t),1.947-1.54*t,.087*sin(4*t),.13+.055*t,.18,.124+.043*t,.18,.031)
    for j in [-1,1]:
        ell(1.021,3.683,j*.222,.23,.079,.065,1.865,.029)
        ell(1.056,3.663,j*.233,.164,.049,.034,1.81,.014,True)
        ell(1.44,3.203,j*.239,.178,.117,.102,-.46,.024)
        ell(1.471,3.147,j*.306,.094,.081,.069,-.31,.021,True)
        ell(1.478,3.143,j*.304,.071,.052,.058,-.31,.014)
        ell(1.78,2.713,j*.154,.089,.053,.064,.61,.018,True)
        ell(1.222,2.941,j*.174,.241,.208,.13,-.255,.063)
        ell(.77,2.761,j*.291,.451,.096,.089,1.073,.037)
        # Rear hip, bent stifle, hock, pastern and hoof.
        dx=j*.094*pose
        ell(-.935,1.633,j*.309,.641,.337,.239,1.22,.106)
        ell(-.77,1.429,j*.315,.441,.257,.182,.97,.079)
        ell(-.922+dx*.33,1.113,j*.312,.42,.167,.147,.827+dx,.063)
        ell(-1.174+dx,.847,j*.306,.179,.143,.14,.56,.062)
        ell(-1.212+dx,.604,j*.3,.318,.084,.098,1.516+dx*2,.045)
        ell(-1.24+dx*1.5,.365,j*.3,.123,.125,.12,.3,.031)
        ell(-1.171+dx*1.53,.244,j*.3,.16,.125,.139,-.1,.024)
        # Shoulder, upper arm and folded foreleg.
        ell(.56,2.048,j*.318,.669,.337,.233,.864,.077)
        ell(.644,1.867,j*.359,.334,.227,.209,-.4,.078)
        up=pose*j>0
        if up:
            ell(1.017,2.036,j*.35,.488,.18,.165,.429,.062)
            ell(1.358,2.196,j*.346,.207,.202,.171,.17,.041)
            ell(1.512,1.965,j*.347,.328,.105,.12,-1.012,.048)
            ell(1.644,1.745,j*.35,.121,.137,.128,-.97,.048)
            ell(1.657,1.599,j*.351,.173,.147,.146,-.553,.031)
        else:
            ell(.942,1.654,j*.349,.444,.184,.158,-.56,.075)
            ell(1.189,1.467,j*.352,.177,.189,.155,-.64,.045)
            ell(1.26,1.208,j*.342,.369,.10,.113,-1.386,.037)
            ell(1.319,.94,j*.349,.122,.129,.122,-1.128,.039)
            ell(1.408,.814,j*.359,.162,.124,.132,-.462,.029)
    verts,faces,_,_=marching_cubes(sdf,level=0,spacing=(step,step,step),allow_degenerate=False)
    verts,faces=fs.simplify(verts,faces,target_count=37000,agg=5)
    verts+=origin
    # Store positions in 0.2 mm units and preserve indexed connectivity.
    data.extend(np.array([len(verts),faces.size],'<u4').tobytes())
    data.extend(np.round(verts*5000).astype('<i2').tobytes())
    a,b,c=verts[faces].transpose(1,0,2)
    # Outward winding for shadow casting and facing-dependent grain.
    if np.sum(a*np.cross(b,c)) < 0:
        faces=faces[:,::-1]
    data.extend(faces.astype('<u2').tobytes())
    print('pose',pose,len(verts),len(faces))
for pose in [-1,1]:sculpt(pose)
Path('src/horses.bin').write_bytes(data)

