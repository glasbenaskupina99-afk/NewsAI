import sys,time,torch,numpy as np
import os; S=os.environ['MAID_WORK']; sys.path[:0]=[S+'/stubs',S+'/TripoSG']
from triposg.models.autoencoders import TripoSGVAEModel
from skimage import measure
import trimesh
torch.set_num_threads(4)
seed,R=int(sys.argv[1]),int(sys.argv[2])
vae=TripoSGVAEModel.from_pretrained(S+'/tsg_w/vae',torch_dtype=torch.bfloat16).eval()
lat=torch.load(S+f'/lat_{seed}.pt').to(torch.bfloat16)
B=1.005
@torch.no_grad()
def q(p): return vae.decode(lat,sampled_points=torch.from_numpy(p[None]).to(torch.bfloat16)).sample.float().numpy().reshape(-1)
t=time.time(); n=96
g=np.linspace(-B,B,n+1,dtype=np.float32)
P=np.stack(np.meshgrid(g,g,g,indexing='ij'),-1).reshape(-1,3)
v=np.concatenate([q(c) for c in np.array_split(P,20)]).reshape(n+1,n+1,n+1); print('coarse',time.time()-t,(v>0).mean(),flush=True)
from scipy.ndimage import zoom,maximum_filter,minimum_filter
vae=vae.float(); lat=lat.float()
@torch.no_grad()
def q(p): return vae.decode(lat,sampled_points=torch.from_numpy(p[None])).sample.numpy().reshape(-1)
while n<R:
    up=np.zeros((2*n+1,)*3,np.float32); z=zoom(v,(2*n+1)/(n+1),order=1,grid_mode=False)
    band=(maximum_filter(v,3)>0)&(minimum_filter(v,3)<0)
    b=zoom(band.astype(np.uint8),(2*n+1)/(n+1),order=0,grid_mode=False)>0
    n*=2; g=np.linspace(-B,B,n+1,dtype=np.float32); idx=np.argwhere(b); print(n,len(idx),flush=True)
    vals=np.concatenate([q(g[c]) for c in np.array_split(idx,max(1,len(idx)//60000))])
    z[tuple(idx.T)]=vals; v=z; print('t',time.time()-t,flush=True)
vv,f,_,_=measure.marching_cubes(v,0); vv=vv/n*2*B-B
m=trimesh.Trimesh(vv,f[:,::-1]); 
if m.volume<0: m.invert()
cs=m.split(only_watertight=False); print('comps',sorted([len(c.faces) for c in cs])[-6:])
m.export(S+f'/tsgf_{seed}.ply'); print(m.bounds,len(m.faces),time.time()-t)
