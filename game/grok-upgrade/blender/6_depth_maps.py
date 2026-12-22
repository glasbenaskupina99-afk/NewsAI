import numpy as np,trimesh
from PIL import Image,ImageDraw
from trimesh.ray.ray_pyembree import RayMeshIntersector
import os; S=os.environ['MAID_WORK']
z=np.load(S+'/warped.npz');P=z['P']*[1,-1,1];F=z['F']; m=trimesh.Trimesh(P,F,process=False); r=RayMeshIntersector(m)
print('faces',len(F),'z',P[:,2].min(),P[:,2].max())
X,Y=np.meshgrid(np.arange(0,1040,1.),np.arange(400,2320,1.)); T=[]
for sg in (1,-1):
    o=np.stack([X,-Y,np.full(X.shape,3000.*sg)],-1).reshape(-1,3); f=r.intersects_first(o,np.broadcast_to([0,0,-1.*sg],o.shape)); N=m.face_normals[f]
    sh=np.clip(N@np.array([.35,.4,.8*sg]),0,1)*.9+.1; sh[f<0]=0
    zc=m.triangles_center[f][:,2]; zc[f<0]=-9999
    np.save(S+f'/z{sg}.npy',zc.reshape(X.shape).astype(np.float32))
    t=Image.fromarray((sh.reshape(X.shape)*255).astype(np.uint8)).convert('RGB'); d=ImageDraw.Draw(t)
    for x in range(0,1040,100): d.line((x,0,x,1920),fill=(0,160,160)); d.text((x,0),str(x),fill=(255,255,0),font_size=24)
    for y in range(400,2320,100): d.line((0,y-400,1040,y-400),fill=(0,160,160)); d.text((0,y-400),str(y),fill=(255,255,0),font_size=24)
    T.append(np.array(t))
Image.fromarray(np.hstack(T)).crop((0,0,2080,1920)).resize((1560,1440)).save(S+'/back.png')
