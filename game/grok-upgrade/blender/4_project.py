import trimesh,numpy as np,sys
from PIL import Image,ImageDraw
from trimesh.ray.ray_pyembree import RayMeshIntersector
import os; S=os.environ['MAID_WORK']
p=np.load(S+'/cam.npy'); yaw,pit,rol,s,tx,ty,persp=p
m=trimesh.load(S+'/tsgf_42.ply',process=False)
R=trimesh.transformations.euler_matrix(pit,yaw,rol,'sxyz')[:3,:3]
q=np.asarray(m.vertices)@R.T; w=1-q[:,2]*persp
P=np.stack([q[:,0]/w*s*1000+tx*1000,q[:,1]/w*s*1000-ty*1000,q[:,2]*s*1000],1)
np.savez(S+'/view.npz',P=P,F=m.faces)
n=trimesh.Trimesh(P,m.faces,process=False); r=RayMeshIntersector(n); VN=n.face_normals
im=np.array(Image.open(S+'/tsr_in/maid.jpg').convert('RGB'))
def view(x0,y0,x1,y1,k,step,out):
    X,Y=np.meshgrid(np.arange(x0,x1,1/k),np.arange(y0,y1,1/k)); o=np.stack([X,-Y,np.full(X.shape,3000.)],-1).reshape(-1,3)
    f=r.intersects_first(o,np.broadcast_to([0,0,-1.],o.shape)); N=VN[f]
    sh=np.clip(N@np.array([.55,.45,.7]),0,1); sh[f<0]=0
    a=Image.fromarray((sh.reshape(X.shape)*255).astype(np.uint8)).convert('RGB')
    b=Image.fromarray(im[y0:y1,x0:x1]).resize(a.size,Image.LANCZOS)
    for t in (a,b):
        d=ImageDraw.Draw(t)
        for x in range((x0//step+1)*step,x1,step): d.line(((x-x0)*k,0,(x-x0)*k,9999),fill=(0,200,200)); d.text(((x-x0)*k+1,1),str(x),fill=(255,255,0),font_size=15)
        for y in range((y0//step+1)*step,y1,step): d.line((0,(y-y0)*k,9999,(y-y0)*k),fill=(0,200,200)); d.text((1,(y-y0)*k),str(y),fill=(255,255,0),font_size=15)
    W=Image.new('RGB',(a.size[0]*2+6,a.size[1])); W.paste(b,(0,0)); W.paste(a,(a.size[0]+6,0)); W.save(out)
view(380,400,680,780,3,20,S+'/l1.png'); view(0,380,1040,1500,.9,50,S+'/l2.png'); view(0,1300,600,2340,.95,50,S+'/l3.png')
