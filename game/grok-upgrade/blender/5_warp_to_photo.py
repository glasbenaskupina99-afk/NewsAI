import numpy as np,cv2,trimesh,time
from PIL import Image
from scipy.interpolate import RBFInterpolator
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d
import os; S=os.environ['MAID_WORK']
z=np.load(S+'/view.npz'); P=z['P'].copy(); F=z['F']; P[:,1]*=-1
m=trimesh.Trimesh(P,F,process=False)
lab=trimesh.graph.connected_component_labels(m.face_adjacency,node_count=len(F))
F=F[lab==np.bincount(lab).argmax()]; u=np.unique(F); re=-np.ones(len(P),int); re[u]=np.arange(len(u)); P=P[u]; F=re[F]
LM=np.array([ # mesh x,y -> photo x,y
606,635,611,626, 567,636,567,627, 583,582,586,568, 535,590,541,579, 620,590,608,575, 577,672,580,664, 545,672,543,660,
568,728,572,725, 641,630,631,630, 637,560,624,555, 636,510,621,510, 600,700,603,700, 510,702,490,704, 550,726,540,721, 490,667,462,668,
540,452,525,460, 500,472,462,492, 480,505,440,525,
600,1065,600,1077, 700,1058,700,1070, 545,1160,540,1177, 700,1135,700,1148, 780,1035,780,1052,
300,1497,300,1510, 390,1517,390,1532, 200,1478,200,1493,
297,1600,303,1600, 280,1900,280,1900, 440,2285,457,2300, 300,1750,303,1750,
215,1300,225,1300, 395,1455,390,1475, 340,1175,340,1180, 440,1180,440,1190],float).reshape(-1,4)
M=(np.array(Image.open(S+'/mask_b.png'))>127).astype(np.uint8)
def contour(mask,outer=True):
    cs,_=cv2.findContours(mask,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE); out=[]
    for c in cs:
        c=c[:,0].astype(float)
        if len(c)<150: continue
        g=np.stack([gaussian_filter1d(c[:,i],4,mode='wrap') for i in (0,1)],1); t=np.roll(g,-3,0)-np.roll(g,3,0); t/=np.linalg.norm(t,axis=1)[:,None]+1e-9
        out.append(np.hstack([g,np.stack([t[:,1],-t[:,0]],1)]))
    return out
def sil(Q):
    im=np.zeros(M.shape,np.uint8); q=(Q[:,:2]*16).astype(np.int32)
    for t in q[F]: cv2.fillConvexPoly(im,t,1,8,4)
    return cv2.morphologyEx(im,cv2.MORPH_CLOSE,np.ones((3,3),np.uint8))
def rep(tag,Q):
    a=sil(Q)>0; b=M>0; print(tag,'IoU',round((a&b).sum()/(a|b).sum(),4),flush=True); return a
def apply(Q,src,dst,sm):
    r=RBFInterpolator(src,dst-src,smoothing=sm,kernel='thin_plate_spline',neighbors=None if len(src)<900 else 200)
    Q=Q.copy(); Q[:,:2]+=np.concatenate([r(c) for c in np.array_split(Q[:,:2],8)]); return Q
rep('start',P)
corner=np.array([[-200,200],[1300,200],[-200,2500],[1300,2500]],float)
Q=apply(P,np.vstack([LM[:,:2],corner]),np.vstack([LM[:,2:],corner]),50.)
rep('landmarks',Q)
pc=np.vstack(contour(M)); T=cKDTree(np.hstack([pc[:,:2],pc[:,2:]*25]))
for it in range(4):
    a=sil(Q); src=[];dst=[]
    for c in contour(a):
        d,i=T.query(np.hstack([c[:,:2],c[:,2:]*25])); disp=pc[i,:2]-c[:,:2]; ok=(d<60).astype(float)
        sg=9 if it<3 else 5
        num=np.stack([gaussian_filter1d(disp[:,k]*ok,sg,mode='wrap') for k in (0,1)],1)/(gaussian_filter1d(ok,sg,mode='wrap')[:,None]+1e-3)
        s=slice(0,None,10); src.append(c[s,:2]); dst.append(c[s,:2]+num[s])
    src=np.vstack(src+[LM[:,2:],corner]); dst=np.vstack(dst+[LM[:,2:],corner])
    _,k=np.unique(src.round(),axis=0,return_index=True)
    Q=apply(Q,src[k],dst[k],20.); a=rep('it%d'%it,Q)
np.savez(S+'/warped.npz',P=Q,F=F)
Image.fromarray(np.dstack([a*255,(M>0)*255,a*0]).astype(np.uint8)[380:,:]).resize((540,980)).save(S+'/al.png')
