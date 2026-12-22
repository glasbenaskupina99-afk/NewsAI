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
B=['pelvis','spine','chest','neck','head','thighN','calfN','footN','thighF','calfF','footF','armN','foreN','handN','hair1','hair2','skirtF','skirtB']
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
# ---- cut faces that bridge the two legs, and the skirt from the thighs
legv=wl>.5
fy=Y[f].min(1); mixed=(near[f].any(1)&~near[f].all(1))&(fy>1500); br=legv[f].any(1)&~legv[f].all(1)
print('cut legs',mixed.sum(),'hem',br.sum()); f=f[~(mixed|br)]
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
from scipy.optimize import minimize
def split(): 
    g=coo_matrix((np.ones(len(f)*2),(np.r_[f[:,0],f[:,1]],np.r_[f[:,1],f[:,2]])),(n,n)); return connected_components(g,False)[1]
cl=split(); sz=np.bincount(cl[f[:,0]],minlength=cl.max()+1); f=f[sz[cl[f[:,0]]]>120]
# flatten the stray lump on the far hip
lump=(X>425)&(Y>1235)&(Y<1400)&(Z<J['pelvis'][2]+40); lw_=smooth(lump.astype(float),4)[:,None]; vs=smooth(v.astype(float),90); v[:]=v*(1-lw_)+vs*lw_
spk=(Y<470)&(X>430)&(X<530)&(Z<J['head'][2]+20); lw_=smooth(spk.astype(float),4)[:,None]; vs=smooth(v.astype(float),60); v[:]=v*(1-lw_)+vs*lw_
# ---- mirror planes (head, skirt) found by fitting the shape onto its own reflection
def refl(p,q):
    a,b,d=q; nn=np.array([np.cos(b)*np.cos(a),np.sin(b),np.cos(b)*np.sin(a)]); return p-2*((p@nn)-d)[:,None]*nn
def fit(sel,a0,cen,tag):
    pts=v[sel]; pts=pts[::max(1,len(pts)//2500)]; T=cKDTree(v[sel]); best=None
    for a in np.radians(a0):
        nn=np.array([np.cos(a),0,np.sin(a)]); r=minimize(lambda q:np.minimum(T.query(refl(pts,(q[0],q[1],q[2]*100)))[0],25).mean(),[a,0,nn@cen/100],method='Nelder-Mead',options=dict(maxfev=220,initial_simplex=None))
        if best is None or r.fun<best.fun: best=r
    q=best.x*[1,1,100]; print(tag,'plane az',np.degrees(q[0]).round(1),'tilt',np.degrees(q[1]).round(1),'err px',best.fun.round(2)); return q
facec=np.array([545,600,J['head'][2]])
qh=fit((Y<720)&(Y>440),[-50,-35,-20],facec,'head'); qs=fit((Y>1200)&(Y<1420)&~legv,[-40,-20,0],np.array([285,1300,J['pelvis'][2]]),'skirt')
# ---- choose where each face takes its colour
FN=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]); c=v[f].mean(1); nzf=-FN[:,2]/(np.linalg.norm(FN,axis=1)+1e-9); nf=len(f)
adj=trimesh.Trimesh(v,f,process=False).face_adjacency
FA=coo_matrix((np.ones(len(adj)*2),(np.r_[adj[:,0],adj[:,1]],np.r_[adj[:,1],adj[:,0]])),(nf,nf)).tocsr(); fd_=np.asarray(FA.sum(1)).ravel()+1e-6
def fs_(x,k):
    for _ in range(k): x=.4*x+.6*(FA@x)/(fd_[:,None] if x.ndim>1 else fd_)
    return x
zf=np.load(S+'/z1.npy')
def seen(p,tol): 
    xi=np.clip((p[:,0]-X0).round().astype(int),0,W-1); yi=np.clip((p[:,1]-Y0).round().astype(int),0,H-1); return (p[:,2]>zf[yi,xi]-tol)&(zf[yi,xi]>-9000)
snz=fs_(nzf,45); vis=fs_(seen(c,14).astype(float),14)>.5
thr=np.where((c[:,1]<1070)&(c[:,0]<345),.26,.10); tile=np.where(snz>thr,np.where(vis,0,2),1)
behind=(tile==2)&(c[:,1]>830)&(c[:,1]<1130)&(c[:,2]<np.interp(c[:,1],[830,1130],[J['chest'][2]-70,J['pelvis'][2]-30])); tile[behind]=1
fc=c[:,1]; head=(cl[f[:,0]]>=0)&(fc<735); 
Nf=FN/(np.linalg.norm(FN,axis=1)[:,None]+1e-9); Nf=fs_(Nf,20)
def mirrored(q,sel,d0,tol,k):
    a,b,d=q; nn=np.array([np.cos(b)*np.cos(a),np.sin(b),np.cos(b)*np.sin(a)]); nn_=nn if nn[0]>0 else -nn; dd=d if nn[0]>0 else -d
    side=c@nn_-dd; mc=refl(c,q); mz=-(Nf-2*(Nf@nn)[:,None]*nn)[:,2]
    good=fs_((sel&(mz>.12)&seen(mc,tol)).astype(float),k)>.5
    return good&(side>(d0 if np.isscalar(d0) else d0)),side
_,sh=mirrored(qh,head,0,40,1); eye=np.array([[622.,575.,0]]); 
pick=head&(np.abs(c[:,0]-621)<5)&(np.abs(c[:,1]-575)<12)&(nzf>0)&seen(c,14); d_eye=np.median(sh[pick])+5; print('eye corner dist',d_eye)
mh,_=mirrored(qh,head,np.interp(fc,[470,545,560,625,660,680,700],[d_eye-26,d_eye-24,d_eye+3,d_eye+3,d_eye+6,d_eye+4,d_eye-14]),45,12); mh&=head
_,ss=mirrored(qs,head,0,1,1); band=(fc>1190)&(fc<1440)&(snz>.22)&(snz<.36)&(c[:,0]>380)&~legv[f].any(1); d_sk=np.median(ss[band]); print('skirt seam',d_sk)
ms,_=mirrored(qs,(fc>1110)&(fc<1560)&~legv[f].any(1),d_sk,70,30); ms&=(fc>1110)&(fc<1560)&~legv[f].any(1)
tile[mh]=3; tile[ms]=4; print('mirror faces',mh.sum(),ms.sum())
# hair must win on the crown/back; duster gets its own planar mapping
dust=c[:,0]>838; hand=(tile==0)&(c[:,0]<940)&(nzf>.55)&dust&(c[:,1]>945)&(c[:,1]<1085)
tile[dust&~hand&True]=5
sidehair=(fc>640)&(fc<1045)&(c[:,0]<345)&(np.abs(Nf[:,0])>.72)&(snz<.45)&(Nf[:,0]>0); sidehair=fs_(sidehair.astype(float),8)>.5; tile[sidehair&(tile<3)]=6; print('side hair',sidehair.sum())
oh=np.eye(7)[tile]
for _ in range(4): oh=.4*oh+.2*(FA@oh)
# every vertex gets soft weights over the colour sources; each face blends its two strongest
VW=np.zeros((n,7)); cntv=np.zeros(n)
for k in range(3): np.add.at(VW,f[:,k],oh); np.add.at(cntv,f[:,k],1)
VW/=np.maximum(cntv,1)[:,None]; VW=smooth(VW,5)
# keep the mirrored/back colour off the clearly visible photo side
fs3=VW[f].sum(1); o2=np.argsort(-fs3,1)[:,:2]; o2.sort(1); pair=o2[:,0]*7+o2[:,1]; print('sources',np.bincount(oh.argmax(1),minlength=7))
key=f+pair[:,None]*n; uq,inv=np.unique(key.ravel(),return_inverse=True); vi=uq%n; pk=uq//n; nfaces=inv.reshape(-1,3)
TA,TB=pk//7,pk%7; wa=VW[vi,TA]; wb=VW[vi,TB]; bl=wb/(wa+wb+1e-9)
dv=v[v[:,0]>838]; dc=dv.mean(0)
def uvof(ti):
    V0=v[vi].astype(float); pu=V0.copy()
    for k,q in ((3,qh),(4,qs)): pu[ti==k]=refl(V0[ti==k],q)
    k=ti==5; s_=np.abs((V0[k][:,2]-dc[2])/np.ptp(dv[:,2])*2); pu[k,0]=950+34*s_; pu[k,1]=np.interp(V0[k][:,1],[dv[:,1].min(),dv[:,1].max()],[925,1065])
    k=ti==6; hx0=np.interp(V0[k][:,1],[640,760,900,1050],[345,300,245,238]); tw=np.abs(((V0[k][:,2]/75.)%2)-1); pu[k,0]=np.minimum(hx0+8+tw*72,324)
    col=np.array([0,1,2,0,0,0,1])[ti]
    return np.stack([(np.clip(pu[:,0]-X0,1,W-2)+col*W)/(3*W),1-np.clip(pu[:,1]-Y0,1,H-2)/H],1)
uv=np.hstack([uvof(TA),uvof(TB),bl[:,None]])
Vx=[v[vi]];Fx=[nfaces];Ux=[uv];Wx=[WT[vi]];Sx=[vi]; cnt=len(vi); scount=n
def addm(vv,ff,uu,ww):
    global cnt,scount
    Vx.append(np.float32(vv));Fx.append(np.int64(ff)+cnt);Ux.append(np.hstack([uu,uu,np.zeros((len(uu),1))]));Wx.append(ww);Sx.append(np.arange(len(vv))+scount);cnt+=len(vv);scount+=len(vv)
def tuv(x,y,t): return [(x-X0+t*W)/(3*W),1-(y-Y0)/H]
# ---- upper thighs continue up inside the skirt (black shorts), so a moving hem never shows a gap
for s,side in (('N',near),('F',~near)):
    K=28; rows=[]; 
    sel=lambda y,h=10:(side&(np.abs(Y-y)<h)&legv)
    b0=v[sel(1590)]; c0=np.array([(b0[:,0].min()+b0[:,0].max())/2,(b0[:,2].min()+b0[:,2].max())/2]); r0=np.ptp(b0[:,[0,2]],axis=0)/2*.94
    ys=[1600,1560,1520,1496,1494,1470,1430,1370,1310,1250]; hip=np.array([J['thigh'+s][0],J['thigh'+s][2]]); vv=[];uu=[]
    b1=v[sel(1540)]; c1=np.array([(b1[:,0].min()+b1[:,0].max())/2,(b1[:,2].min()+b1[:,2].max())/2]); r1=np.ptp(b1[:,[0,2]],axis=0)/2*.94
    for y in ys:
        g=(1590-y)/50.; cc=c0+(c1-c0)*min(g,1.8) if y>1500 else None
        if cc is None: k_=(1500-y)/250; cc=(c0+(c1-c0)*1.8)*(1-k_)+hip*k_
        rr=(r0+(r1-r0)*min(g,1.))*np.interp(y,[1250,1430,1520,1600],[.45,.56,.60,.68])
        for j in range(K):
            th=j/K*2*np.pi; vv.append([cc[0]+rr[0]*np.cos(th),y,cc[1]+rr[1]*np.sin(th)]); uu.append(tuv(120+20*np.cos(th)+ (0 if s=='N' else 250),1575,0) if y>1495 else tuv(408+8*np.cos(th),1250+(y-1370)*.1,1))
    ff=[]
    for a_ in range(len(ys)-1):
        for j in range(K): p,q_=a_*K+j,a_*K+(j+1)%K; ff+=[[p,p+K,q_],[q_,p+K,q_+K]]
    ww=np.zeros((len(vv),len(B))); hh=np.repeat(ys,K); hh=np.clip((1430-hh)/180,0,1)*.6; ww[:,ix['thigh'+s]]=1-hh; ww[:,ix['pelvis']]=hh
    addm(vv,ff,np.array(uu),ww)
# ---- duster fibres: thin tapered blades growing out of the surface
rs=np.random.RandomState(4); df_=np.where(c[:,0]>850)[0]; df_=df_[~((nzf[df_]>.3)&(c[df_,0]<935)&(c[df_,1]>935)&(c[df_,1]<1085))]; pick=rs.choice(df_,3000)
vv=[];ff=[];uu=[];BN=[]
for i,k in enumerate(pick):
    p=c[k]; nr=-Nf[k]; rad=(p-dc)*[1,1,1]; rad=rad/(np.linalg.norm(rad)+1e-6); d=nr*.55+rad*.7+rs.randn(3)*.35; d/=np.linalg.norm(d); ln=rs.uniform(14,34); sd=np.cross(d,rs.randn(3)); sd/=np.linalg.norm(sd); wd=rs.uniform(1.6,3.4)
    mid=p+d*ln*.55; tip=p+d*ln+np.array([0,1,0])*ln*.25
    BN+=[nr*.6+rad*.4+[0,-.3,0]]*5
    b_=len(vv); vv+=[p-sd*wd,p+sd*wd,mid-sd*wd*.8,mid+sd*wd*.8,tip]; ff+=[[b_,b_+1,b_+2],[b_+1,b_+3,b_+2],[b_+2,b_+3,b_+4]]
    ux,uy=rs.uniform(952,982),rs.uniform(925,985); uu+=[tuv(ux,uy+12,0),tuv(ux+3,uy+12,0),tuv(ux,uy+4,0),tuv(ux+3,uy+4,0),tuv(ux+1,uy,0)]
ww=np.zeros((len(vv),len(B))); ww[:,ix['handN']]=1; addm(vv,ff,np.array(uu),ww)
Vx,Fx,Ux,Wx,Sx=map(np.concatenate,(Vx,Fx,Ux,Wx,Sx))
def norm4(w): w=np.clip(w,0,None); o=np.argsort(-w,1)[:,4:]; np.put_along_axis(w,o,0,1); return w/w.sum(1,keepdims=True)
np.savez_compressed(S+'/rigged.npz',v=Vx,f=Fx,uv=Ux,w=norm4(Wx).astype(np.float32),src=Sx,bn=np.array(BN))
json.dump(dict(bones=B,J={k:list(map(float,q)) for k,q in J.items()}),open(S+'/rig.json','w')); print('out',len(Vx),len(Fx))
