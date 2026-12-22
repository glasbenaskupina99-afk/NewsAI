import numpy as np,cv2
from PIL import Image
from scipy.ndimage import distance_transform_edt as edt,gaussian_filter as gf,map_coordinates
import os; S=os.environ['MAID_WORK']; X0,Y0,W,H=0,400,1040,1920
rs=np.random.RandomState(3)
im=np.array(Image.open(S+'/tsr_in/maid.jpg').convert('RGB'))[Y0:Y0+H,X0:X0+W].astype(np.float32)
a=np.array(Image.open(S+'/mask_b.png'))[Y0:Y0+H,X0:X0+W].astype(np.float32)/255
def bleed(img,mask):
    _,i=edt(~mask,return_indices=True); o=img[i[0],i[1]]; b=np.dstack([gf(o[...,c],2.5) for c in range(3)]); return np.where(mask[...,None],img,b)
core=cv2.erode((a>.93).astype(np.uint8),np.ones((3,3),np.uint8),iterations=2)>0
front=bleed(im,core)
yy,xx=np.mgrid[0:H,0:W].astype(np.float32); X=xx+X0; Y=yy+Y0
def poly(pts,soft=2.5):
    m=np.zeros((H,W),np.uint8); cv2.fillPoly(m,[np.int32([[x-X0,y-Y0] for x,y in pts])],255); return gf(m.astype(np.float32)/255,soft)[...,None]
def line(pts,wd,soft=1.2):
    m=np.zeros((H,W),np.uint8); cv2.polylines(m,[np.int32([[x-X0,y-Y0] for x,y in pts])],False,255,wd,cv2.LINE_AA); return gf(m.astype(np.float32)/255,soft)[...,None]
def noise(sx,sy,seed):
    n=np.random.RandomState(seed).randn(H,W); n=gf(n,(sy,sx)); return n/n.std()
# ---- materials
zb=np.load(S+'/z-1.npy'); valid=zb>-9000; zbf=np.where(valid,zb,0); 
nb=cv2.GaussianBlur(zbf,(0,0),4); gx=cv2.Sobel(nb,cv2.CV_32F,1,0)/8; gy=cv2.Sobel(nb,cv2.CV_32F,0,1)/8
nz=1/np.sqrt(1+gx**2+gy**2); shade=np.clip(.62+.5*nz+.10*np.clip(gy,-1.5,1.5),.45,1.15)[...,None]   # soft light from above
hp=(zbf-cv2.GaussianBlur(zbf,(0,0),9)); fold=np.clip(1-hp*.05,.7,1.45)[...,None]
cloth=(np.array([25,24,26],np.float32)+noise(6,60,1)[...,None]*2.2+noise(1,1,2)[...,None]*1.6)*fold*shade*1.1
white=(np.array([206,200,198],np.float32)+noise(5,16,4)[...,None]*13+noise(1,1,5)[...,None]*2)*shade
skin0=np.median(im[1085-Y0:1125-Y0,620:700].reshape(-1,3),0); print('skin',skin0)
skin=(skin0+noise(14,14,6)[...,None]*3+noise(1.2,1.2,7)[...,None]*2.2)*np.clip(shade*1.02,.5,1.1)
# hair colour ramp by height measured from the photo
hy=[(455,(455,520)),(520,(395,420)),(600,(355,400)),(680,(330,400)),(740,(315,400)),(850,(255,268)),(960,(240,250))]
ramp=np.array([np.median(im[y-Y0-8:y-Y0+8,x0:x1].reshape(-1,3),0) for y,(x0,x1) in hy]); print('hair',ramp.round())
ramp[0]=(58,43,32); ramp[1]=(70,52,38)
base=np.stack([np.interp(Y,[h[0] for h in hy],gf(ramp[:,c],.8)) for c in range(3)],-1)
# strands follow lines from the crown down to the tips
t=np.clip((Y-430)/600,0,1); cx=np.interp(Y,[400,520,740,900,1050],[530,515,450,330,285]); hw=np.interp(Y,[400,470,560,740,900,1050],[60,115,130,150,75,60]); u=(X-cx)/hw
def strands(f,seed,vs):
    n=np.random.RandomState(seed).randn(256,2048); n=gf(n,(vs,1.0),mode='wrap'); n/=n.std()
    return map_coordinates(n,[(Y*.12)%255,((u+3+.05*np.sin(Y/90+u*4))*f)%2047],order=1,mode='wrap')
st=strands(170,11,5)*.07+strands(70,12,7)*.09+strands(22,13,9)*.10
hair=base*np.clip(1+st,.45,1.7)[...,None]*np.clip(shade*1.05,.5,1.12); hair+=np.clip(st-.12,0,1)[...,None]*np.array([95,70,42])
sheen=np.exp(-((Y-505-30*np.abs(u))/28)**2)*.22; hair*=(1+sheen*(1+st*2))[...,None]
def comp(b,m,c): return b*(1-m)+c*m
back=front.copy()
# legs/shoes: the photo itself continues around; shorts under the skirt for modesty
back=comp(back,poly([(0,1330),(520,1330),(520,1500),(390,1543),(300,1530),(200,1510),(100,1462),(40,1415),(0,1400)],3),cloth*.8)
# torso + sleeve
back=comp(back,poly([(230,770),(660,735),(660,1030),(600,1140),(450,1190),(230,1110)]),cloth)
# skirt
hem=[(0,1352),(60,1358),(120,1360),(200,1366),(280,1386),(345,1402),(400,1428),(450,1452),(505,1484)]
back=comp(back,poly([(250,1060),(470,1130),(520,1300)]+[(x,y) for x,y in hem[::-1]]+[(0,1330)],1.5),cloth)
ruf=poly(hem+[(x,y-40-3*np.sin(x*.35)) for x,y in hem[::-1]],1.); pleat=.86+.16*np.sin(X*.42+2.2*np.sin(X*.09))
back=comp(back,ruf,white*pleat[...,None])
back=comp(back,line([(x,y-41) for x,y in hem],3),white*.62)
# waistband + ribbon tails
back=comp(back,poly([(225,1085),(360,1105),(470,1140),(462,1200),(350,1158),(235,1135)],1.2),white)
back=comp(back,poly([(262,1140),(300,1145),(268,1330),(222,1322)],1.2),white*.95)
back=comp(back,poly([(306,1150),(340,1155),(352,1345),(306,1352)],1.2),white*.95)
# far arm
back=comp(back,poly([(425,872),(545,966),(480,1040),(372,1116),(228,1112),(228,1040),(338,1036),(382,975)],1.5),skin)
back=comp(back,poly([(140,1040),(232,1040),(236,1116),(140,1116)],1.5),white)
lace_src=np.array(Image.fromarray(im[1625-Y0:1700-Y0,165:295].astype(np.uint8)))
L=cv2.warpPerspective(lace_src.astype(np.float32),cv2.getPerspectiveTransform(np.float32([[0,0],[130,0],[130,75],[0,75]]),np.float32([[425-X0,832-Y0],[566-X0,935-Y0],[546-X0,978-Y0],[405-X0,877-Y0]])),(W,H))
back=comp(back,poly([(425,834),(564,936),(546,976),(407,876)],1.),L)
# shoulder ruffles
wav=lambda pts:[(x+3*np.sin(i*1.9),y+4*np.cos(i*2.3)) for i,(x,y) in enumerate(pts)]
r1=np.array([(322,815),(360,802),(400,786),(440,772),(500,758),(560,752),(610,752)],float)
back=comp(back,line(r1,30),white*(.86+.16*np.sin(X*.5))[...,None])
back=comp(back,poly([(612,745),(660,745),(660,1012),(604,1012),(600,950),(622,900),(622,820)]),white*(.86+.16*np.sin(Y*.4))[...,None])
# hair last, over shoulders
hm=poly([(395,400),(680,400),(660,700),(632,752),(560,738),(500,746),(440,764),(385,790),(338,812),(330,900),(334,1036),(300,1050),(200,1050),(200,850),(290,700),(380,500)],3)
edge=np.clip((st+.1)*3,0,1)
back=comp(back,hm,hair)
rim=(1-np.clip((edt(a>.5)-9)/6,0,1))*((Y<575)&(X<625)&(X>395)); back=comp(back,gf(rim.astype(np.float32),1)[...,None]*.9,front)
back=np.where((X>780)[...,None],front,back)
# ---- hidden-front layer: what the arm/hair cover in the photo
hid=front.copy()
hid=comp(hid,poly([(225,760),(420,800),(500,960),(560,1010),(640,1060),(820,1040),(820,1140),(560,1190),(470,1140),(250,1060)],4),np.clip(cloth*1.15,0,60))
hid=comp(hid,poly([(120,1700),(460,1700),(420,1840),(320,2060),(480,2310),(60,2310),(120,2050)],3),front*.0+np.array([17,15,16])+noise(1,1,8)[...,None]*1.5)
hid=comp(hid,poly([(0,1330),(520,1330),(520,1490),(0,1430)],4),cloth*.7)
atlas=np.clip(np.hstack([front,back,hid]),0,255).astype(np.uint8)
Image.fromarray(atlas).save(S+'/atlas.jpg',quality=90,subsampling=0); Image.fromarray(atlas).resize((1560,960),Image.LANCZOS).save(S+'/atlas_s.jpg')
