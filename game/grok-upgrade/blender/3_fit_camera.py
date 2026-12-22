# compare photo silhouette with mesh silhouette, orthographic front view; fit similarity + small rotations
import trimesh,numpy as np,time
from PIL import Image
from scipy.optimize import minimize
from scipy.ndimage import distance_transform_edt as edt
import os; S=os.environ['MAID_WORK']
m=trimesh.load(S+'/tsg_42.ply',process=False); V=np.asarray(m.vertices); 
import fast_simplification as fs
v,f=fs.simplify(V.astype(np.float32),np.asarray(m.faces).astype(np.int32),0.9)
ox,oy,side=np.load(S+'/tsg_crop.npy'); M=np.array(Image.open(S+'/mask_b.png'))>127
K=0.125; H,W=292,135
mask=np.array(Image.fromarray(M).resize((W,H),Image.BILINEAR))
import cv2
D=edt(~mask)+edt(mask)
def proj(p,V):
    yaw,pit,rol,s,tx,ty,persp=p
    R=trimesh.transformations.euler_matrix(pit,yaw,rol,'sxyz')[:3,:3]
    q=V@R.T; w=1-q[:,2]*persp
    return np.stack([q[:,0]/w*s*1000+tx*1000,-q[:,1]/w*s*1000+ty*1000],1)
def sil(p):
    q=(proj(p,v)*K*8).astype(np.int32); im=np.zeros((H,W),np.uint8)
    cv2.fillPoly  # polygons one by one via drawContours is slow; fill triangles
    for t in q[f]: cv2.fillConvexPoly(im,t,1,lineType=8,shift=3)
    return im>0
def loss(p):
    a=sil(p); return 1-(a&mask).sum()/(a|mask).sum()
s0=side/2/1000
p0=np.array([0,0,0,s0,(ox+side/2)/1000,(oy+side/2)/1000,0.])
print('init',loss(p0)); best=None
for y0 in (-.25,0,.25):
    p=p0.copy(); p[0]=y0
    sx=np.vstack([p]+[p+d for d in np.diag([.15,.08,.05,.04,.03,.03,.1])])
    r=minimize(loss,p,method='Nelder-Mead',options=dict(maxfev=220,initial_simplex=sx)); print(y0,r.fun,r.x.round(3),flush=True)
    if best is None or r.fun<best.fun: best=r
np.save(S+'/cam.npy',best.x)
a=sil(best.x); Image.fromarray(np.dstack([a*255,mask*255,mask*0]).astype(np.uint8)).resize((540,1168),0).save(S+'/al.png')
