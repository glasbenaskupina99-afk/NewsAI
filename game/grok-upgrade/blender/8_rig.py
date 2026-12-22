import numpy as np,trimesh,json
import fast_simplification as fs
from trimesh.ray.ray_pyembree import RayMeshIntersector
from scipy.sparse import coo_matrix
import os; S=os.environ['MAID_WORK']; X0,Y0,W,H=0,400,1040,1920
z=np.load(S+'/warped.npz');P=z['P'].astype(np.float32);F=z['F'].astype(np.int32)
v,f=fs.simplify(P,F,0.74); print('decimated',len(v),len(f))
m=trimesh.Trimesh(v*[1,-1,1],f,process=False); r=RayMeshIntersector(m)
# ---- joints: photo pixel + which layer (near=front interval, far=back interval, mid=whole)
def zmid(x,y,which):
    o=np.array([[x,-y,3000.]]); loc,_,_=r.intersects_location(o,[[0,0,-1.]],multiple_hits=True); zs=np.sort(loc[:,2])[::-1]
    zs=zs[np.insert(np.abs(np.diff(zs))>4,0,True)]
    return {'near':(zs[0]+zs[1])/2,'far':(zs[-2]+zs[-1])/2,'mid':(zs[0]+zs[-1])/2}[which]
J={'pelvis':(270,1180,'mid'),'spine':(320,1060,'mid'),'chest':(400,900,'mid'),'neck':(490,765,'mid'),'head':(505,680,'mid'),'headtop':(520,440,'mid'),
 'thighN':(200,1330,'near'),'calfN':(225,1765,'near'),'footN':(245,2170,'near'),'toeN':(390,2265,'near'),
 'thighF':(365,1330,'far'),'calfF':(368,1755,'far'),'footF':(215,2095,'far'),'toeF':(300,2190,'far'),
 'armN':(350,850,'near'),'foreN':(535,1125,'near'),'handN':(800,1075,'near'),'tipN':(905,1020,'near')}
J={k:np.array([x,y,zmid(x,y,w)]) for k,(x,y,w) in J.items()}
# hips: pull the two hip joints to sensible depth inside the pelvis
for k,q in J.items(): print(k,q.round())
fd=(J['toeN']-J['footN'])[[0,2]]; print('foot dir deg',np.degrees(np.arctan2(fd[0],fd[1])))
hd=(J['thighN']-J['thighF']); print('hip axis',hd.round())
def cap(p,a,b):
    d=b-a; t=np.clip(((p-a)@d)/(d@d),0,1); return np.linalg.norm(p-a-t[:,None]*d,axis=1),t
sm=lambda x,a,b: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
B=['pelvis','spine','chest','neck','head','thighN','calfN','footN','thighF','calfF','footF','armN','foreN','handN','hair1','hair2','skirtF','skirtB','armF','foreF','handF']
ix={b:i for i,b in enumerate(B)}; n=len(v); X,Y,Z=v.T; WT=np.zeros((n,len(B)))
hemF=np.interp(X,[0,100,200,300,400,505],[1385,1442,1492,1514,1530,1485])  # front hem
isleg=Y>1330
# leg side by capsule distance
def leg(s): return np.minimum(np.minimum(cap(v,J['thigh'+s],J['calf'+s])[0],cap(v,J['calf'+s],J['foot'+s])[0]),cap(v,J['foot'+s],J['toe'+s])[0])
dN,dF=leg('N'),leg('F'); near=dN<dF
# smooth majority on mesh below the skirt to clean the split
E=m.edges_unique; A=coo_matrix((np.ones(len(E)*2),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),(n,n)).tocsr(); deg=np.asarray(A.sum(1)).ravel()
def smooth(x,k):
    for _ in range(k): x=.5*x+.5*(A@x)/(deg[:,None] if x.ndim>1 else deg)
    return x
fld=np.clip((dF-dN)/35,-1,1)
fl2=smooth(fld,60); near=np.where(Y>1520,fl2>0,near)
# ---- torso chain along the lean axis
up=J['neck']-J['pelvis']; L=np.linalg.norm(up); t=((v-J['pelvis'])@up)/L/L
ts=((J['spine']-J['pelvis'])@up)/L/L; tc=((J['chest']-J['pelvis'])@up)/L/L
w_sp=sm(t,ts-.18,ts+.18); w_ch=sm(t,tc-.18,tc+.12)
tor=np.zeros_like(WT); tor[:,ix['pelvis']]=1-w_sp; tor[:,ix['spine']]=w_sp*(1-w_ch); tor[:,ix['chest']]=w_ch
# ---- head / neck / hair
hu=J['head']-J['neck']; dn,_=cap(v,J['neck'],J['head']); dh,_=cap(v,J['head'],J['headtop'])
hs=sm(-Y,-790,-700)        # up from collar
hd_=sm(-Y,-725,-680)
Wh=np.zeros_like(WT); Wh[:,ix['neck']]=1-hd_; Wh[:,ix['head']]=hd_
WT=tor*(1-hs[:,None])+Wh*hs[:,None]
# long hair hanging behind the back
hx=np.interp(Y,[620,740,800,900,1050],[330,330,300,275,262]); zb=v[:,2]
hair=(sm(-(X-hx),-14,10))*(Y>560)*(Y<1050)*(Y<1052)
a=hair[:,None]; hw=np.zeros_like(WT); k1=sm(Y,640,760); k2=sm(Y,820,980)
hw[:,ix['head']]=1-k1; hw[:,ix['hair1']]=k1*(1-k2); hw[:,ix['hair2']]=k1*k2
WT=WT*(1-a)+hw*a
# ---- skirt and legs
sk=sm(Y,1190,1420)
sway=np.zeros_like(WT); front=sm((X-250)*.55+(Z-np.interp(Y,[1100,1500],[J['pelvis'][2],J['pelvis'][2]]))*.9,-110,110)
sway[:,ix['skirtF']]=front; sway[:,ix['skirtB']]=1-front
low=Y>1180
WT[low]=(WT*(1-sk[:,None])+sway*sk[:,None])[low]
# below the hem -> leg; the visible hem line differs front/back so use normal-aware limit
hemB=np.interp(X,[0,60,120,200,280,345,400,450,505],[1352,1358,1360,1366,1386,1402,1428,1452,1484])
zf=np.load(S+'/z1.npy'); zbk=np.load(S+'/z-1.npy'); xi=np.clip((X-X0).round().astype(int),0,W-1); yi=np.clip((Y-Y0).round().astype(int),0,H-1)
nz=m.vertex_normals[:,2]; hem=np.where(nz>0,hemF,hemB); wl=(smooth(sm(Y,hem+1,hem+9),6)>.5).astype(float); wl[Y>hem+30]=1; wl[Y<hem-25]=0
# leg-surface points hidden under the skirt: close to a leg capsule but far inside the skirt outline
for s in 'NF':
    dth,tt=cap(v,J['thigh'+s],J['calf'+s]); dcf,tc_=cap(v,J['calf'+s],J['foot'+s]); 
    kn=sm(Y,J['calf'+s][1]-70,J['calf'+s][1]+70)
    d=(J['toe'+s]-J['foot'+s]); an=sm((v-J['foot'+s])@np.array([.35,.94,0]),-45,45)
    lw=np.zeros_like(WT); lw[:,ix['thigh'+s]]=1-kn; lw[:,ix['calf'+s]]=kn*(1-an); lw[:,ix['foot'+s]]=kn*an
    side=near if s=='N' else ~near
    WT[side]=(WT*(1-wl[:,None])+lw*wl[:,None])[side]
# ---- near arm + duster
da,ta=cap(v,J['armN'],J['foreN']); df,tf=cap(v,J['foreN'],J['handN']); dh2,_=cap(v,J['handN'],J['tipN'])
rad=np.interp(ta,[0,.35,.62,.75,1],[84,92,84,54,54]); 
arm=1-sm(da/rad,.98,1.16); arm*=sm(ta,.0,.32); arm[(X>470)&(Y>1010)&(df<75)]=1; arm[X>650]=1
arm*=~((Z<J['armN'][2]-105)&(X<640))
arm=np.clip(smooth(arm,6),0,1); arm[X>660]=1
ek=sm((v-J['foreN'])@((J['handN']-J['foreN'])/np.linalg.norm(J['handN']-J['foreN'])),-45,45); hk=sm(X,785,835)
aw=np.zeros_like(WT); aw[:,ix['armN']]=1-ek; aw[:,ix['foreN']]=ek*(1-hk); aw[:,ix['handN']]=ek*hk
WT=WT*(1-arm[:,None])+aw*arm[:,None]
# far arm folded on the back: rides with spine/chest (already torso weights), smooth everything a little
pre=WT.copy(); WS=smooth(WT,4); keep=(Y>1330)[:,None]; WT=np.where(keep,pre,WS)

from scipy.sparse.linalg import spsolve
from scipy.sparse import diags
from scipy.ndimage import gaussian_filter1d as g1, gaussian_filter as gf
from scipy.spatial import cKDTree
from scipy.optimize import minimize
from PIL import Image
import cv2
tiles=json.load(open(S+'/tiles.json')); photo=np.array(Image.open(S+'/tsr_in/maid.jpg').convert('RGB')).astype(int)
FWD=np.array([np.sin(np.radians(40)),0,np.cos(np.radians(40))]); LFT=np.array([np.cos(np.radians(40)),0,-np.sin(np.radians(40))])
legv=wl>.5
def inpoly(x,y,pts): return np.array(cv2_poly(x,y,pts))
def cv2_poly(x,y,pts):
    m=np.zeros((H,W),np.uint8); cv2.fillPoly(m,[np.int32([[a-X0,b-Y0] for a,b in pts])],1); xi=np.clip((x-X0).round().astype(int),0,W-1); yi=np.clip((y-Y0).round().astype(int),0,H-1); return m[yi,xi]>0
def at(img,x,y): return img[np.clip((y-Y0).round().astype(int),0,H-1),np.clip((x-X0).round().astype(int),0,W-1)]
# ======== 1. scanned far arm (fused with the back) is dissolved into a smooth back
ap=[(440,885),(575,965),(520,1060),(395,1135),(135,1135),(130,1025),(320,1022),(385,955)]
arm2=cv2_poly(X,Y,ap)&(Z<at(zbk,X,Y)+120)&~(X>560); arm2|=(X<238)&(Y>1030)&(Y<1125)
arm2=smooth(arm2.astype(float),3)>.35
Lp=diags(deg)-A; fr=np.where(arm2)[0]; fx=np.where(~arm2)[0]; v=v.astype(float)
v[fr]=spsolve(Lp[fr][:,fr].tocsc(),-(Lp[fr][:,fx]@v[fx])); print('dissolved',len(fr))
z_=smooth(arm2.astype(float),8)[:,None]; v=v*(1-z_)+smooth(v,25)*z_; X,Y,Z=v.T
WT[arm2]=0; 
for _ in range(400): WT[fr]=((A@WT)/deg[:,None])[fr]
spk=(Y<470)&(X>430)&(X<530)&(Z<J['head'][2]+20); q_=smooth(spk.astype(float),4)[:,None]; v=v*(1-q_)+smooth(v,60)*q_; X,Y,Z=v.T
# ======== 2. skirt rebuilt as a clean surface of revolution measured from the scan
noarm=(arm<.25)&(X<np.interp(Y,[1100,1190,1200,1300,1500],[492,474,480,490,520]))
rm=trimesh.Trimesh(v*[1,-1,1],f[((~legv)&noarm)[f].all(1)],process=False); ri=RayMeshIntersector(rm)
def ring(ri,cx,cz,y,K,far=True,maxr=400):
    th=np.arange(K)/K*2*np.pi; o=np.tile([cx,-y,cz],(K,1)); d=np.stack([np.cos(th),np.zeros(K),np.sin(th)],1); loc,ir,_=ri.intersects_location(o,d,multiple_hits=True); r=np.full(K,np.nan)
    di=np.linalg.norm(loc-o[ir],axis=1)
    for k in range(K):
        q=di[(ir==k)&(di<maxr)]
        if len(q): r[k]=q.max() if far else q.min()
    return r
def fillc(r):
    k=np.where(~np.isnan(r))[0]; n_=len(r); return np.interp(np.arange(n_),np.r_[k-n_,k,k+n_],np.r_[r[k],r[k],r[k]])
KS=144; th=np.arange(KS)/KS*2*np.pi
def mid(y):
    s=(~legv)&noarm&(np.abs(Y-y)<8); return np.array([(X[s].min()+X[s].max())/2,(Z[s].min()+Z[s].max())/2])
c0,c1=mid(1190),mid(1330); print('skirt axis',c0.round(),c1.round())
cen=lambda y:c0+(c1-c0)*(y-1190)/140.
ys_=np.arange(1090,1540,10.); RR=np.array([ring(ri,*cen(y),y,KS) for y in ys_])
# hem line: front from the photo itself (last white pixel of the ruffle), back from the scan
hx=np.arange(0,520); hf=np.interp(hx,[0,100,200,300,400,505],[1385,1442,1492,1514,1530,1485]); hh=[]
for x,h0 in zip(hx,hf):
    c_=photo[int(h0)-26:int(h0)+16,min(max(x,6),500)]; wm=(c_.min(1)>120)&(c_.max(1)-c_.min(1)<45); hh.append(h0-26+np.where(wm)[0].max() if wm.any() else np.nan)
hh=np.array(hh); k=~np.isnan(hh); hh=np.interp(hx,hx[k],hh[k]); hh=g1(np.median(np.lib.stride_tricks.sliding_window_view(np.pad(hh,7,mode='edge'),15),axis=1),2)
hemBx=lambda x:np.interp(x,[0,60,120,200,280,345,400,450,505],[1352,1358,1360,1366,1386,1402,1428,1452,1484])+16
hem_=np.full(KS,1430.)
for _ in range(12):
    r=np.array([np.interp(min(hem_[k]-12,1500),ys_[~np.isnan(RR[:,k])],RR[:,k][~np.isnan(RR[:,k])]) for k in range(KS)]); cc=np.array([cen(h) for h in hem_]); x=cc[:,0]+r*np.cos(th); m_=sm(np.sin(th),-.45,.25)
    hem_=g1(m_*np.interp(x,hx,hh)+(1-m_)*hemBx(x),4.5,mode='wrap')
top=lambda x:np.interp(x,[200,235,470,500],[1072,1085,1168,1175])
NR=30; G=np.zeros((NR,KS,3)); tt=np.linspace(0,1,NR)
r0=RR[2:9].copy(); xt=cen(1130)[0]+np.nanmedian(r0,0)*np.cos(th); topy=g1(top(np.nan_to_num(xt,nan=300)),2,mode='wrap')
for i_ in range(len(RR)):
    if np.isnan(RR[i_]).all(): RR[i_]=RR[i_-1]
RF=np.array([fillc(r) for r in RR]); 
for k in range(KS):
    ok=ys_<hem_[k]-8; col=RF[:,k]; e=col[ok]; col=np.where(ok,col,e[-1]+(ys_-ys_[ok][-1])*np.clip((e[-1]-e[-7])/60,0,.7)); RF[:,k]=col
RF=np.array(gf(np.pad(RF,((3,3),(0,0)),mode='edge'),(1.2,0)))[3:-3]; fw=sm(np.sin(th),-.2,.35); fw=fw*sm(-np.cos(th),-.75,-.35)
RF=g1(RF,1.0,axis=1,mode='wrap')*fw+(1-fw)*g1(gf(np.pad(RF,((9,9),(0,0)),mode='edge'),(4,0))[9:-9],6,axis=1,mode='wrap')
for i,t in enumerate(tt):
    y=topy+(hem_-topy)*t; r=np.array([np.interp(y[k],ys_,RF[:,k]) for k in range(KS)]); r=r+1.5+3*np.clip((t-.86)/.14,0,1)*(1+np.sin(th*36)); cc=np.array([cen(q) for q in y]); G[i]=np.stack([cc[:,0]+r*np.cos(th),y,cc[:,1]+r*np.sin(th)],1)
one=lambda b:(lambda P_,_:np.eye(len(B))[np.full(len(P_),ix[b])])
parts=[]   # (v,f,w,cls,param u,param v)
seam=int(np.argmin(np.sin(th)*FWD[2]+np.cos(th)*FWD[0]))
def grid(G,cls,uf,vf,wf,seam=0,flip=False,close=True):
    G=np.roll(G,-seam,1); 
    if close: G=np.concatenate([G,G[:,:1]],1)
    a,b,_=G.shape; ff=[]
    for i in range(a-1):
        for j in range(b-1): p,q=i*b+j,i*b+j+1; ff+=[[p,q,p+b],[q,q+b,p+b]]
    ff=np.array(ff); ff=ff[:,::-1] if flip else ff
    P_=G.reshape(-1,3); uu=np.tile(uf,(a,1)) if np.ndim(uf)==1 else uf; vv=np.tile(np.reshape(vf,(-1,1)),(1,b)) if np.ndim(vf)==1 else vf
    parts.append((P_,ff,wf(P_,vv.ravel()),cls,uu.ravel(),vv.ravel()))
def wsk(P_,t):
    w=np.zeros((len(P_),len(B))); s=sm(t,.12,1.); fr_=sm((P_[:,0]-285)*.55+(P_[:,2]-J['pelvis'][2])*.9,-110,110); w[:,ix['pelvis']]=1-s; w[:,ix['skirtF']]=s*fr_; w[:,ix['skirtB']]=s*(1-fr_); return w
grid(G,'skirt',np.linspace(0,1,KS+1),tt,wsk,seam)
Gi=G[::-1][:12].copy(); 
for i in range(12):
    c_=np.array([[*cen(y)] for y in Gi[i][:,1]]); Gi[i][:,[0,2]]=c_+(Gi[i][:,[0,2]]-c_)*(.985 if i==0 else .955)
grid(Gi,'cloth',np.linspace(0,1,KS+1),tt[::-1][:12],wsk,seam)
# waistband: a real band around the waist
bh=np.linspace(-50,5,6); BR=[]
WR=np.array([fillc(ring(ri,*cen(y),y,KS)) for y in np.arange(1020,1200,10.)]); WR=g1(g1(WR,1.5,axis=0,mode='nearest'),2.5,axis=1,mode='wrap')
for b_ in bh:
    y=topy+b_; r=np.array([np.interp(y[k],np.arange(1020,1200,10.),WR[:,k]) for k in range(KS)]); r=np.maximum(r,np.linalg.norm(G[0][:,[0,2]]-np.array([cen(q) for q in G[0][:,1]]),axis=1)*(.93 if b_<-20 else .97) if b_>-10 else r)+4; cc=np.array([cen(q) for q in y]); BR.append(np.stack([cc[:,0]+r*np.cos(th),y,cc[:,1]+r*np.sin(th)],1))
grid(np.array(BR),'white',np.linspace(0,1,KS+1),np.linspace(0,.3,6),lambda P_,_:.6*one('pelvis')(P_,_)+.4*one('spine')(P_,_),seam); band_id=len(parts)-1
# ======== 3. legs rebuilt as clean tubes measured from the scan
KL=48; tl=np.arange(KL)/KL*2*np.pi
for s,side,yb in(('N',near,2138),('F',~near,2056)):
    lm=trimesh.Trimesh(v*[1,-1,1],f[(side&legv)[f].all(1)],process=False); lr=RayMeshIntersector(lm); ly=np.arange(1530,yb+1,12.); C=[];
    for y in ly:
        q=side&legv&(np.abs(Y-y)<9)&(Y<2160 if s=='N' else Y<2075); C.append([(X[q].min()+X[q].max())/2,(Z[q].min()+Z[q].max())/2])
    C=g1(np.array(C),2,axis=0,mode='nearest'); L_=np.array([fillc(ring(lr,*c_,y,KL,maxr=130)) for c_,y in zip(C,ly)])
    med=np.array([np.median(L_[max(0,i-3):i+4],0) for i in range(len(L_))]); L_=np.where(np.abs(L_-med)>9,med,L_); L_=g1(g1(L_,1.1,axis=0,mode='nearest'),1.3,axis=1,mode='wrap')
    uy=np.arange(1270,1530,20.); hip=np.array([J['thigh'+s][0],J['thigh'+s][2]]); k_=((1530-uy)/260)[:,None]; sl=(C[0]-C[4])/48.; Cu=(C[0]+sl*np.minimum(1530-uy,90)[:,None])*(1-k_)+hip*k_; Ru=L_[0]*(1-.38*sm(1530-uy,0,240)[:,None]) 
    yy=np.r_[uy,ly]; C=np.vstack([Cu,C]); L_=np.vstack([Ru,L_]); g_=np.stack([C[:,:1]+L_*np.cos(tl),np.tile(yy[:,None],(1,KL)),C[:,1:]+L_*np.sin(tl)],-1)
    lt_=(lambda x:np.interp(x,[145,303],[1639,1625])) if s=='N' else (lambda x:np.interp(x,[303,445],[1633,1616]))
    def wleg(P_,_,s=s):
        kn=sm(P_[:,1],J['calf'+s][1]-70,J['calf'+s][1]+70); an=sm((P_-J['foot'+s])@np.array([.35,.94,0]),-45,45); w=np.zeros((len(P_),len(B))); hp=.55*sm(-P_[:,1],-1440,-1280); w[:,ix['thigh'+s]]=(1-kn)*(1-hp); w[:,ix['pelvis']]=hp; w[:,ix['calf'+s]]=kn*(1-an); w[:,ix['foot'+s]]=kn*an; return w
    gc=np.concatenate([np.roll(g_,-KL*5//8,1),np.roll(g_,-KL*5//8,1)[:,:1]],1); vr=(gc[...,1]-lt_(gc[...,0])+400)/1000
    grid(g_,'legN',np.linspace(0.002,.998,KL+1),vr,wleg,KL*5//8)
# ======== 4. scan keeps: head, hair, torso, near arm, duster, shoes
yw=top(X)+10; bodyv=(~legv)&(Y<yw)|(X>520)|((~legv)&(X>470)&(Y<1190)); shoe=legv&np.where(near,Y>2118,Y>2036)
f=f[bodyv[f].all(1)|(shoe[f].all(1)&(near[f].all(1)|(~near[f]).all(1)))]
from scipy.sparse.csgraph import connected_components
gg=coo_matrix((np.ones(len(f)*2),(np.r_[f[:,0],f[:,1]],np.r_[f[:,1],f[:,2]])),(n,n)); cl=connected_components(gg,False)[1]; sz=np.bincount(cl[f[:,0]],minlength=cl.max()+1); f=f[sz[cl[f[:,0]]]>150]
# ======== 5. new parts
def onback(x,y): 
    return np.array([x,y,float(gf(np.where(zbk>-9000,zbk,0),3)[int(y-Y0),int(x-X0)])])
def norm(a): return a/(np.linalg.norm(a,axis=-1,keepdims=True)+1e-9)
def ruffle(P_,out,down,width,wave,wf,cls='ruffle',per=26.,amp=7.):
    P_=np.asarray(P_,float); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P_,axis=0),axis=1))]; m=int(d[-1]/4); s=np.linspace(0,d[-1],m); Q=np.stack([np.interp(s,d,P_[:,k]) for k in range(3)],1); O=norm(np.stack([np.interp(s,d,out[:,k]) for k in range(3)],1)); D=norm(np.stack([np.interp(s,d,down[:,k]) for k in range(3)],1)); rows=[]
    for i,t in enumerate(np.linspace(0,1,5)): rows.append(Q+O*(15+4*t+amp*t*np.sin(s/per*2*np.pi)[:,None])+D*(width*t)+np.array([0,1,0])*0)
    grid(np.array(rows),cls,np.abs(((s/300.)%2)-1)*.98+.01,np.linspace(.02,.98,5),wf,0,close=False)
Tt=cKDTree(v[np.unique(f)]); ut=np.unique(f)
wnear=lambda P_,_:WT[ut[Tt.query(P_,k=6)[1]]].mean(1)
# far arm (MakeHuman, CC0) hanging from the puff sleeve
mh=np.load(S+'/mharm.npz'); M=np.stack([LFT,[0,-1,0],FWD],0); sc_=118.; sh=np.array([525,868,J['armN'][2]-140.])
tov=lambda p:(p-mh['l_shoulder'])@M*sc_
def rotto(a,b): 
    a,b=norm(a),norm(b); c_=np.cross(a,b); K_=np.array([[0,-c_[2],c_[1]],[c_[2],0,-c_[0]],[-c_[1],c_[0],0]]); return np.eye(3)+K_+K_@K_/(1+a@b)
mv,el,ha,f3=tov(mh['v']),tov(mh['l_elbow']),tov(mh['l_hand']),tov(mh['l_finger_3_1'])
R1=rotto(el,np.array([0,1.,0])+LFT*.16-FWD*.06); el2=R1@el; R2=rotto(R1@(ha-el),np.array([0,.92,0])+FWD*.42-LFT*.02)@R1; ha2=el2+R2@(ha-el); R3=rotto(R2@(f3-ha),np.array([0,.95,0])+FWD*.25)@R2
wa=mh['w']; pv=wa[:,:1]*(mv@R1.T)+wa[:,1:2]*((mv-el)@R2.T+el2)+wa[:,2:]*((mv-ha)@R3.T+ha2)+sh
J['armF']=sh; J['foreF']=sh+el2; J['handF']=sh+ha2; print('far arm',{k:J[k].round() for k in('armF','foreF','handF')})
sa=((pv-sh)@el2)/(el2@el2); kf=mh['f']; kf=kf[(sa[kf]>.12).all(1)]; Wa=np.zeros((len(pv),len(B))); Wa[:,ix['armF']],Wa[:,ix['foreF']],Wa[:,ix['handF']]=wa.T
nn_=np.cross(pv[kf[:,1]]-pv[kf[:,0]],pv[kf[:,2]]-pv[kf[:,0]]); parts.append((pv,kf[:,::-1],Wa,'skin',np.zeros(len(pv)),np.zeros(len(pv))))
# puff end + lace cuff of the far sleeve
ax=norm(el2); e1=norm(np.cross(ax,FWD)); e2=np.cross(ax,e1); an=np.linspace(0,2*np.pi,61); cu=sh+el2*.40
rg=np.array([np.array([sh+el2*t_+(np.cos(a_)*e1+np.sin(a_)*e2)*r_*(1+.02*np.sin(a_*14)) for a_ in an[:-1]]) for t_,r_ in((-.10,40),(0,74),(.12,86),(.24,86),(.34,76),(.40,58),(.42,50))]); grid(rg,'cloth',np.linspace(0,1,61),np.linspace(0,1,7),lambda P_,_:.5*one('armF')(P_,_)+.5*one('chest')(P_,_))
ro=np.cos(an)[:,None]*e1+np.sin(an)[:,None]*e2; ruffle(cu+ro*50,ro,np.tile(ax,(61,1))+ro*.35,34,0,one('armF'),per=22,amp=4)
# ruffle over the far shoulder, seen from behind
pl=[(318,818),(350,806),(385,794),(420,784),(460,774),(500,766),(540,762),(580,764),(612,772)]; pp=np.array([onback(*q) for q in pl]); ruffle(pp,np.tile([.05,-.25,-1.],(9,1)),np.tile([.02,1.,-.12],(9,1)),34,0,wnear,amp=4.)
# bow and ribbon tails at the back of the waist
kb=seam; Bp=G[1,kb]+np.array([0,2,0]); bk=-FWD; nk=Bp+bk*12
for sg in(1,-1):
    a_=np.linspace(0,2*np.pi,41); lat=(1-np.cos(a_))/2*92*sg; dep=np.sin(a_)*20*(1-np.cos(a_))/2+8; hgt=14+16*np.sin(a_/2)
    pth=nk+np.outer(lat,LFT)+np.outer(dep,bk)+np.outer((1-np.cos(a_))/2*-10,[0,1,0]); rows=np.array([pth+np.outer(q*hgt,[0,1,0])+np.outer((1-q*q)*3.,bk) for q in(-1,-.5,0,.5,1)]); grid(rows,'white',np.linspace(0,1,41),np.linspace(0,1,5),one('pelvis'),close=False)
    kk=(kb+sg*np.array([1,2.5,4,5.5,7]).round().astype(int))%KS
    if sg<0: kk=kk[::-1]
    rows=[]
    for q in range(0,17): 
        row=G[q+1][kk].copy(); ce=np.array([*cen(row[2,1])]); o_=norm(row[:,[0,2]]-ce); row[:,[0,2]]+=o_*(5+3*np.sin(np.arange(5)*1.6+q*.35)[:,None]); rows.append(row)
    grid(np.array(rows),'white',np.linspace(0,1,5),np.linspace(0,.6,17),wsk,close=False)
u_,w_=np.meshgrid(np.linspace(0,2*np.pi,17)[:-1],np.linspace(0,np.pi,9)); kn=nk+bk*8+np.stack([np.cos(u_)*np.sin(w_)*15],-1)*LFT+np.stack([np.sin(u_)*np.sin(w_)*12],-1)*bk+np.stack([np.cos(w_)*17],-1)*np.array([0,1.,0]); grid(kn,'white',np.linspace(0,1,17),np.linspace(0,1,9),one('pelvis'))
# ======== 6. merge everything
n0=n; ns=np.concatenate([v]+[p[0] for p in parts]); cls0=np.array(['scan']*n0+sum([[p[3]]*len(p[0]) for p in parts],[])); PU=np.concatenate([np.zeros(n0)]+[p[4] for p in parts]); PV=np.concatenate([np.zeros(n0)]+[p[5] for p in parts]); WA=np.concatenate([WT]+[p[2] for p in parts])
of=n0; FF=[f]; 
for p in parts: FF.append(p[1]+of); of+=len(p[0])
f=np.concatenate(FF).astype(int); v=ns; n=len(v); X,Y,Z=v.T; scan_arm=np.r_[arm,np.zeros(n-n0)]; tA=np.r_[ta,np.zeros(n-n0)]; scanshoe=np.r_[shoe,np.zeros(n-n0,bool)]
fc_=cls0[f[:,0]]
# orient new parts outward is not needed (double sided); drop degenerate faces
ar=np.linalg.norm(np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]),axis=1); f=f[ar>.05]
E=np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]); E=np.unique(np.sort(E,1),axis=0); A=coo_matrix((np.ones(len(E)*2),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),(n,n)).tocsr(); deg=np.asarray(A.sum(1)).ravel()+1e-9
# view-space depth of the finished model decides what the photo really shows
mm=trimesh.Trimesh(v*[1,-1,1],f,process=False); rr=RayMeshIntersector(mm)
def seen(p,tol):
    o=np.stack([p[:,0],-p[:,1],np.full(len(p),3000.)],1); h=rr.intersects_first(o,np.broadcast_to([0,0,-1.],o.shape)); t=mm.triangles[h]; nn=mm.face_normals[h]; zz=t[:,0,2]-((o[:,:2]-t[:,0,:2])*nn[:,:2]).sum(1)/np.where(np.abs(nn[:,2])<.05,.05*np.sign(nn[:,2]+1e-9),nn[:,2]); return (h>=0)&(p[:,2]>zz-tol)
def refl(p,q):
    a,b,d=q; nn=np.array([np.cos(b)*np.cos(a),np.sin(b),np.cos(b)*np.sin(a)]); return p-2*((p@nn)-d)[:,None]*nn
def fit(sel,a0,cen_,tag):
    P_=v[sel]; pts=P_[::max(1,len(P_)//2500)]; T=cKDTree(P_); best=None
    for a in np.radians(a0):
        nn=np.array([np.cos(a),0,np.sin(a)]); r=minimize(lambda q:np.minimum(T.query(refl(pts,(q[0],q[1],q[2]*100)))[0],25).mean(),[a,0,nn@cen_/100],method='Nelder-Mead',options=dict(maxfev=220))
        if best is None or r.fun<best.fun: best=r
    print(tag,'mirror err px',round(best.fun,2),np.degrees(best.x[0]).round(1)); return best.x*[1,1,100]
facec=np.array([545,600,J['head'][2]]); isc=cls0=='scan'; qh=fit(isc&(Y<720)&(Y>440),[-35],facec,'head'); qs=fit(cls0=='skirt',[-40],np.array([285,1300,J['pelvis'][2]]),'skirt')
# ======== 7. colour source of each face
FN=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]); c=v[f].mean(1); Nf=FN/(np.linalg.norm(FN,axis=1)[:,None]+1e-9); nf=len(f); fcl=cls0[f[:,0]]
# outward direction for the scan is -FN; make it so for every part
for nm in np.unique(fcl):
    k=fcl==nm
    if nm in('skirt','legN'): 
        ce=np.stack([np.full(k.sum(),0.)]*2,1); ce=cen(1300) if nm=='skirt' else None
        if nm=='skirt': o_=c[k][:,[0,2]]-ce; sgn=np.sign((o_*Nf[k][:,[0,2]]).sum()); Nf[k]*=-sgn
        else:
            for ln in(True,False):
                kk=k&((np.arange(nf)<0)|True); 
kleg=np.where(fcl=='legN')[0]
if len(kleg):
    h_=len(kleg)//1; pp_=[p for p in parts if p[3]=='legN']; o_=0; idx0=n0+sum(len(p[0]) for p in parts[:[i for i,p in enumerate(parts) if p[3]=='legN'][0]])
    for p in pp_:
        k=(f[:,0]>=idx0)&(f[:,0]<idx0+len(p[0])); m0=p[0].reshape(-1,KL+1,3).mean(1); ce=np.stack([np.interp(c[k][:,1],m0[:,1],m0[:,q]) for q in(0,2)],1); sgn=np.sign(((c[k][:,[0,2]]-ce)*Nf[k][:,[0,2]]).sum()); Nf[k]*=-sgn; idx0+=len(p[0])
adj=trimesh.Trimesh(v,f,process=False).face_adjacency; FA=coo_matrix((np.ones(len(adj)*2),(np.r_[adj[:,0],adj[:,1]],np.r_[adj[:,1],adj[:,0]])),(nf,nf)).tocsr(); fd_=np.asarray(FA.sum(1)).ravel()+1e-6
def fs_(x,k):
    for _ in range(k): x=.4*x+.6*(FA@x)/(fd_[:,None] if x.ndim>1 else fd_)
    return x
nz0=-Nf[:,2].copy(); snz=fs_(nz0,np.array(30).item()); vis=fs_(seen(c,12).astype(float),8)>.5; Nf=fs_(Nf,16)
K=['photo','mhead','mskirt','dust','hair','cloth','skin','white','legN','skirt','ruffle','shoe']; ki={k:i for i,k in enumerate(K)}
sc=fcl=='scan'; fx_,fy_=c[:,0],c[:,1]; src_=np.zeros(nf,int)
for nm in('skirt','legN','cloth','skin','white','ruffle'): src_[fcl==nm]=ki[nm]
src_[(fcl=='legN')&vis&(snz>.42)&(fy_>1500)]=0; src_[(fcl=='skirt')&vis&(snz>.30)&(fx_>60)]=0; src_[(fcl=='legN')&(fy_<np.interp(fx_,hx,hh)+10)]=ki['legN']
b0_=n0+sum(len(p[0]) for p in parts[:band_id]); isb=(f[:,0]>=b0_)&(f[:,0]<b0_+len(parts[band_id][0])); src_[isb&vis&(np.abs(snz)>.35)&(c[:,2]>cen(1130)[1])&(fx_>238)&(fx_<462)]=0
ama=scan_arm[f].mean(1)>.5; tam=tA[f].mean(1); shoef=scanshoe[f].all(1)
thr=np.where((fy_<745)&(fx_<428)&(fy_>470),.52,np.where((fy_<1070)&(fx_<345),.34,np.where(shoef|ama,.22,.16))); bad=sc&~(vis&(snz>thr))
hairp=cv2_poly(c[:,0],c[:,1],[(380,400),(690,400),(670,700),(640,756),(560,742),(500,750),(440,768),(385,794),(342,816),(336,900),(340,1040),(300,1056),(190,1056),(190,850),(290,700),(370,500)])
front_ok=sc&bad&(snz>.05)&~ama&(fy_<860)&(fy_>540)&(fx_>445)       # chest/neck just under the chin: keep the photo
src_[bad]=ki['cloth']; src_[bad&hairp&(snz<.3)]=ki['hair']; src_[bad&(fy_<740)]=ki['hair']; src_[bad&(snz>.05)&~ama&(fy_<800)&(fx_>380)]=ki['hair']; src_[front_ok]=0
src_[bad&(fx_>606)&(fy_>770)&(fy_<1012)&(fx_<700)]=ki['white']
side=sc&(fy_>640)&(fy_<1045)&(fx_<345)&(Nf[:,0]>.55)&(snz<.5)&hairp; src_[side]=ki['hair']
bandm=sc&bad&~ama&(fy_>top(fx_)-46)&(fy_<1190)&(fx_<480); src_[bandm]=ki['white']
src_[sc&ama&bad]=np.where(tam[sc&ama&bad]>.50,ki['skin'],ki['cloth']); src_[sc&ama&bad&(fy_>1040)&(fx_>470)]=ki['skin']; src_[sc&bad&(fx_>625)&(fy_>1010)&(fx_<=800)]=ki['skin']
src_[shoef&bad]=ki['shoe']
def mirrored(q,sel,d0,tol,k):
    a,b,d=q; nn=np.array([np.cos(b)*np.cos(a),np.sin(b),np.cos(b)*np.sin(a)]); nn_=nn if nn[0]>0 else -nn; dd=d if nn[0]>0 else -d; side=c@nn_-dd; mc=refl(c,q); mz=-(Nf-2*(Nf@nn)[:,None]*nn)[:,2]; good=fs_((sel&(mz>.30)&seen(mc,tol)).astype(float),k)>.5; return good&(side>d0),side
_,sh_=mirrored(qh,sc,0,40,1); pick=sc&(np.abs(fx_-621)<5)&(np.abs(fy_-575)<12)&(nz0>0)&seen(c,14); d_eye=np.median(sh_[pick])+5
mh_,_=mirrored(qh,sc&(fy_<735),np.interp(fy_,[470,545,560,600,625,660,680,700],[d_eye-26,d_eye-24,d_eye-4,d_eye-4,d_eye+3,d_eye+6,d_eye-6,d_eye-22]),45,12); mh_&=sc&(fy_<735); src_[mh_]=ki['mhead']
sk=fcl=='skirt'; _,ss=mirrored(qs,sk,0,1,1); band=sk&(snz>.22)&(snz<.40)&(fx_>380); d_sk=np.median(ss[band]); ms_,_=mirrored(qs,sk,d_sk,90,20); src_[ms_&sk]=ki['mskirt']
dust=sc&((fx_>838)|(bad&(fx_>800))); hand=dust&vis&(nz0>.5)&(fx_<942)&(fy_>945)&(fy_<1088); src_[dust&~hand]=ki['dust']
print({k:int((src_==i).sum()) for k,i in ki.items()})
oh=np.eye(len(K))[src_]
for _ in range(2): oh=.4*oh+.2*(FA@oh)
VW=np.zeros((n,len(K))); cv_=np.zeros(n)
for k in range(3): np.add.at(VW,f[:,k],oh); np.add.at(cv_,f[:,k],1)
VW/=np.maximum(cv_,1)[:,None]
lg_=np.isin(cls0,['legN','skirt']); V6=VW.copy()
for _ in range(14): V6=.5*V6+.5*(A@V6)/deg[:,None]
for _ in range(2): VW=.5*VW+.5*(A@VW)/deg[:,None]
VW[lg_]=V6[lg_]
nk_=len(K); o2=np.argsort(-VW[f].sum(1),1)[:,:2]; o2.sort(1); pair=o2[:,0]*nk_+o2[:,1]; key=f+pair[:,None]*n; uq,inv=np.unique(key.ravel(),return_inverse=True); vi=uq%n; pk=uq//n; nfaces=inv.reshape(-1,3); TA,TB=pk//nk_,pk%nk_; wa_,wb_=VW[vi,TA],VW[vi,TB]; bl=wb_/(wa_+wb_+1e-9)
dv=v[(cls0=='scan')&(X>838)]; dc=dv.mean(0); hcx=np.interp(Y,[400,520,740,900,1050],[525,515,440,360,330]); hcz=np.interp(Y,[400,700,800,1050],[J['head'][2]-30,J['head'][2]-60,J['chest'][2]-40,J['spine'][2]+40])
def tl_(nm,u,w): x,y,a,b=tiles[nm]; return np.stack([x+2+np.clip(u,0,1)*(a-4),y+2+np.clip(w,0,1)*(b-4)],1)
tri=lambda a,T:np.abs(((a/T)%2)-1)
def uvof(ti):
    V0=v[vi]; pu=V0[:,:2].copy(); pu[:,0]=np.clip(pu[:,0]-X0,1,W-2); pu[:,1]=np.clip(pu[:,1]-Y0,1,H-2)
    for k,q in((1,qh),(2,qs)): m_=ti==k; r=refl(V0[m_],q); pu[m_]=np.stack([np.clip(r[:,0]-X0,1,W-2),np.clip(r[:,1]-Y0,1,H-2)],1)
    m_=ti==3; s_=np.abs((V0[m_][:,2]-dc[2])/np.ptp(dv[:,2])*2); pu[m_]=np.stack([950+34*s_-X0,np.interp(V0[m_][:,1],[dv[:,1].min(),dv[:,1].max()],[925,1065])-Y0],1)
    m_=ti==ki['hair']; i_=vi[m_]; an_=np.arctan2(X[i_]-hcx[i_],-(Z[i_]-hcz[i_])); pu[m_]=tl_('hair',.5+an_/(2*np.pi)*.98,(Y[i_]-405)/690)
    own=cls0[vi]
    for nm,T_ in(('cloth',390.),('skin',390.),('white',300.),('shoe',200.)):
        m_=ti==ki[nm]; q=V0[m_]; pu[m_]=tl_(nm,tri(q[:,0]*.75+q[:,2]*.8,T_),tri(q[:,1]+q[:,2]*.1,T_))
    for nm in('legN','skirt','ruffle'): m_=ti==ki[nm]; pu[m_]=tl_(nm,PU[vi[m_]],PV[vi[m_]])
    return np.stack([pu[:,0]/(3*W),1-pu[:,1]/H],1)
uv=np.hstack([uvof(TA),uvof(TB),bl[:,None]])
Vx=[v[vi]];Fx=[nfaces];Ux=[uv];Wx=[WA[vi]]
# duster fibres
rs=np.random.RandomState(4); df_=np.where(sc&(fx_>850)&~(vis&(nz0>.25)&(fx_<945)&(fy_>930)&(fy_<1090)))[0]; pick=rs.choice(df_,5200); vv=[];ff=[];uu=[];BN=[]
for k in pick:
    p=c[k]; nr=-Nf[k]; rad=norm(p-dc); d=norm(nr*.6+rad*.6+rs.randn(3)*.38); ln=rs.uniform(16,38); sd=norm(np.cross(d,rs.randn(3))); wd=rs.uniform(1.5,3.0); mid_=p+d*ln*.55; tip=p+d*ln+np.array([0,1,0])*ln*.22; BN+=[nr*.6+rad*.4+[0,-.4,0]]*5; b_=len(vv); vv+=[p-sd*wd,p+sd*wd,mid_-sd*wd*.8,mid_+sd*wd*.8,tip]; ff+=[[b_,b_+1,b_+2],[b_+1,b_+3,b_+2],[b_+2,b_+3,b_+4]]
    uu+=[t for t in (tl_('white',np.full(5,rs.uniform(.1,.9)),np.full(5,rs.uniform(.1,.9)))/[3*W,H])]
uu=np.array(uu); uu[:,1]=1-uu[:,1]; ww=np.zeros((len(vv),len(B))); ww[:,ix['handN']]=1; Fx.append(np.array(ff)+len(vi)); Vx.append(np.array(vv)); Ux.append(np.hstack([uu,uu,np.zeros((len(uu),1))])); Wx.append(ww)
Vx,Fx,Ux,Wx=map(np.concatenate,(Vx,Fx,Ux,Wx)); Vx=Vx.astype(np.float32)
_,Sx=np.unique(np.round(Vx,2),axis=0,return_inverse=True)
def norm4(w): w=np.clip(w,0,None); o=np.argsort(-w,1)[:,4:]; np.put_along_axis(w,o,0,1); return w/w.sum(1,keepdims=True)
np.savez_compressed(S+'/rigged.npz',v=Vx,f=Fx,uv=Ux,w=norm4(Wx).astype(np.float32),src=Sx.ravel(),bn=np.array(BN))
json.dump(dict(bones=B,J={k:list(map(float,q)) for k,q in J.items()}),open(S+'/rig.json','w')); print('out',len(Vx),len(Fx))
