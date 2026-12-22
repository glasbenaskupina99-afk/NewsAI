# atlas: photo (0..1040) | clean, sharp material tiles (1040..3120) - nothing is projected through the body any more
import os,numpy as np,cv2,json
from PIL import Image
from scipy.ndimage import distance_transform_edt as edt,gaussian_filter as gf,gaussian_filter1d as g1
S=os.environ['MAID_WORK']; X0,Y0,W,H=0,400,1040,1920
im=np.array(Image.open(S+'/tsr_in/maid.jpg').convert('RGB'))[Y0:Y0+H,X0:X0+W].astype(np.float32); a=np.array(Image.open(S+'/mask_b.png'))[Y0:Y0+H,X0:X0+W].astype(np.float32)/255
core=cv2.erode((a>.93).astype(np.uint8),np.ones((3,3),np.uint8),iterations=2)>0
_,i=edt(~core,return_indices=True); o=im[i[0],i[1]]; b=np.dstack([gf(o[...,c],2.5) for c in range(3)]); front=np.where(core[...,None],im,b)
A=np.zeros((H,3*W,3),np.float32); A[:,:W]=front
rs=np.random.RandomState(1); R={}
def n2(h,w,sy,sx,seed): n=gf(np.random.RandomState(seed).randn(h,w),(sy,sx),mode='wrap'); return n/n.std()
def put(name,x,y,t): h,w=t.shape[:2]; A[y:y+h,x:x+w]=t; R[name]=[x,y,w,h]
# --- hair 640 x 700 : individual strands, straight, dark root -> golden tips (colours measured on the photo)
h,w=700,640; yy,xx=np.mgrid[0:h,0:w].astype(np.float32)
ys=[0,130,260,340,460,600,700]; cols=np.array([[62,46,34],[74,55,40],[84,62,45],[92,69,50],[126,98,72],[146,115,84],[158,126,93]],float)
base=np.stack([np.interp(yy[:,0],ys,cols[:,c]) for c in range(3)],-1)[:,None]*np.ones((1,w,1))
def lines(w,s,seed): n=g1(np.random.RandomState(seed).randn(w),s,mode='wrap'); return n/n.std()
st=np.zeros((h,w))
for s,amp,wob,sd in((.7,.105,1.5,1),(1.6,.10,3,2),(4.5,.10,6,3),(13,.09,9,4)):
    L=lines(w,s,sd); off=wob*gf(np.random.RandomState(sd+9).randn(h,w),(90,30),mode='wrap')/ .0075 *.01
    xi=(xx+np.clip(off,-14,14))%w; x0=np.floor(xi).astype(int); fr=xi-x0; st+=.72*amp*((1-fr)*L[x0%w]+fr*L[(x0+1)%w])
fade=np.clip(.75+.25*n2(h,w,60,1.2,20),.4,1.2); hair=base*np.clip(1+st*fade,.5,1.75)[...,None]; hair+=np.clip(st-.16,0,1)[...,None]*np.array([60,46,29]); put('hair',1040,0,hair)
# --- black cotton 400x400
h=w=400; tw=.5*np.sin((np.mgrid[0:h,0:w][0]+np.mgrid[0:h,0:w][1])*np.pi/2); put('cloth',1700,0,np.array([24,23,25.])+(tw*1.6+n2(h,w,1,1,30)*1.3+n2(h,w,24,8,31)*1.3)[...,None])
# --- skin 400x400
sk=np.median(im[1085-Y0:1125-Y0,620:700].reshape(-1,3),0); put('skin',2120,0,sk*.90*np.array([1.02,.98,.95])+(n2(h,w,40,40,32)*2.2+n2(h,w,1.3,1.3,33)*1.8)[...,None]*np.array([1,.95,.9]))
# --- white gathered ruffle 400x100 (u along, v 0=seam)
h,w=100,400; yy,xx=np.mgrid[0:h,0:w].astype(np.float32); ph=2*np.pi*xx/w*16+1.1*np.sin(2*np.pi*xx/w*3); g=.5+.5*np.sin(ph); t=np.array([222,217,216.])*(.80+.20*g*(1-.35*yy/h)[...]+.03*np.sin(ph*2))[...,None]; t*=(1-.22*np.exp(-yy/5))[...,None]; t+=n2(h,w,1,1,34)[...,None]*1.2; put('ruffle',2540,0,t)
put('white',2540,110,np.array([214,209,208.])+(n2(200,400,1,1,35)*1.4+n2(200,400,30,30,36)*3)[...,None])
# --- lace taken from the photo stocking top, made seamless by mirroring
def lace(x0,x1,ytl,ytr,hh): 
    src=np.float32([[x0,ytl-Y0],[x1,ytr-Y0],[x1,ytr-Y0+hh],[x0,ytl-Y0+hh]]); w=x1-x0; return cv2.warpPerspective(im,cv2.getPerspectiveTransform(src,np.float32([[0,0],[w,0],[w,hh],[0,hh]])),(w,hh))
ln=lace(172,288,1636,1629,76); lum=ln.mean(-1); prof=gf(lum,(30,14)); ln=np.clip(ln*(np.clip(158/np.maximum(prof,60),.8,1.7))[...,None],0,235); lt=np.hstack([ln,ln[:,::-1]]); lt=np.hstack([lt,lt]); 
# --- legs: v = height measured from the lace top; 480 wide = once round
def leg(dark):
    h,w=1000,464; t=np.zeros((h,w,3)); y=np.arange(h)-400.   # row 400 = lace top
    sl_=np.median(im[1545-Y0:1600-Y0,180:270].reshape(-1,3),0); t[:]=sl_*1.02*(1+n2(h,w,40,40,40)[...,None]*.012+n2(h,w,1.3,1.3,41)[...,None]*.012); th=np.mgrid[0:h,0:w][1]/w*2*np.pi
    t[:230]=np.array([22,21,23]); ls=np.array([19,16,16.]); knee=np.exp(-((y-120)/60)**2)
    blk=ls+(n2(h,w,.8,.8,42)*.9)[...,None]+(knee[:,None,None]*np.array([10,6,5])); m=(y>66)[:,None,None]; t=np.where(m,blk,t)
    l=lt[:,:w]; al=np.clip((np.arange(76)-3)/7.,0,1)[:,None,None]; 
    un=np.where((np.arange(76)>38)[:,None,None],1,1); t[400:476]=l*al+t[400:476]*(1-al); return t
put('legN',1040,720,leg(0)); 
# --- skirt: once round (v 0 waist seam .. 1 hem)
h,w=440,1040; yy,xx=np.mgrid[0:h,0:w].astype(np.float32); u=xx/w*2*np.pi; ple=np.sin(u*17+1.2*np.sin(u*3)); f=(yy/h)
sk_=np.array([24,23,25.])*(1+(.32*ple+.13*np.sin(u*37+2))*np.clip(.25+f,0,1))[...,None]+(n2(h,w,1,1,50)*1.2)[...,None]
hm=(np.arange(h)>h-50); t=A[0:100,2540:2940]; ru=cv2.resize(np.hstack([t,t,t]).astype(np.float32),(w,50),interpolation=cv2.INTER_AREA); sk_[h-50:]=ru; sk_[h-53:h-50]*=.5
put('skirt',1520,720,sk_)
put('shoe',2540,330,np.array([22,20,20.])+(n2(200,300,2,2,60)*1.0)[...,None])
at=np.clip(A,0,255).astype(np.uint8); Image.fromarray(at).save(S+'/atlas.jpg',quality=91,subsampling=0); Image.fromarray(at[:1750,1040:]).resize((1300,1094)).save(S+'/atlas_s.jpg'); json.dump(R,open(S+'/tiles.json','w')); print(R)
