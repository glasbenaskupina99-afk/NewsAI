import sys,time,torch,numpy as np
import os; S=os.environ['MAID_WORK']
sys.path[:0]=[S+'/stubs',S+'/TripoSG']
from PIL import Image
from triposg.pipelines.pipeline_triposg import TripoSGPipeline
torch.set_num_threads(4)
im=np.array(Image.open(S+'/tsr_in/maid.jpg').convert('RGB')).astype(np.float32)
a=np.array(Image.open(S+'/mask_b.png')).astype(np.float32)/255
ys,xs=np.where(a>.5); x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1
side=int(max(x1-x0,y1-y0)*1.2); cx,cy=(x0+x1)/2,(y0+y1)/2; ox,oy=int(cx-side/2),int(cy-side/2)
c=np.full((side,side,3),255,np.float32); comp=im*a[...,None]+255*(1-a[...,None])
c[y0-oy:y1-oy,x0-ox:x1-ox]=comp[y0:y1,x0:x1]
np.save(S+'/tsg_crop.npy',np.array([ox,oy,side]))
img=Image.fromarray(c.astype(np.uint8)).resize((1024,1024),Image.LANCZOS); img.save(S+'/tsg_input.png')
dt=torch.bfloat16
pipe=TripoSGPipeline.from_pretrained(S+'/tsg_w',torch_dtype=dt)
t=time.time()
class Stop(Exception): pass
steps=int(sys.argv[1]); seed=int(sys.argv[2])
def cb(p,i,tt,k):
    print('step',i,round(time.time()-t),flush=True)
    if i==steps-1:
        torch.save(k['latents'],S+f'/lat_{seed}.pt'); raise Stop
    return {}
try: pipe(img,num_inference_steps=steps,guidance_scale=7.0,generator=torch.Generator().manual_seed(seed),callback_on_step_end=cb)
except Stop: print('done')
