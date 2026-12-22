import numpy as np,json,struct
import os; S=os.environ['MAID_WORK']; d=np.load(S+'/rigged.npz'); R=json.load(open(S+'/rig.json')); B=R['bones']; J={k:np.array(v) for k,v in R['J'].items()}
SC=1.74/2010; AZ=np.radians(40); gy=2316.
piv=J['pelvis'].copy()
def T(p):
    p=np.atleast_2d(p).astype(float); q=np.stack([p[:,0]-piv[0],gy-p[:,1],p[:,2]-piv[2]],1)*SC
    c,s=np.cos(AZ),np.sin(AZ); return np.stack([q[:,0]*c-q[:,2]*s,q[:,1],q[:,0]*s+q[:,2]*c],1)
V=T(d['v']).astype(np.float32); F=d['f'][:,::1].astype(np.uint32)
fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); 
vol=(V[F[:,0]]*fn).sum()
if vol<0: F=F[:,::-1].copy(); fn=-fn
# smooth normals shared across uv seams
src=d['src']; N=np.zeros((src.max()+1,3)); 
for k in range(3): np.add.at(N,src[F[:,k]],fn)
N=(N/(np.linalg.norm(N,axis=1)[:,None]+1e-12))[src].astype(np.float32)
bn=d['bn']*[1,-1,1]; c_,s_=np.cos(AZ),np.sin(AZ); bn=np.stack([bn[:,0]*c_-bn[:,2]*s_,bn[:,1],bn[:,0]*s_+bn[:,2]*c_],1); bn/=np.linalg.norm(bn,axis=1)[:,None]; N[-len(bn):]=bn
UV=d['uv'].astype(np.float32).copy(); UV[:,1]=1-UV[:,1]; UV[:,3]=1-UV[:,3]
w=d['w']; o=np.argsort(-w,1)[:,:4]; WW=np.take_along_axis(w,o,1).astype(np.float32); WW/=WW.sum(1,keepdims=True); JJ=o.astype(np.uint8); JJ[WW==0]=0
pos={b:J[b] for b in B if b in J}
pos['hair1']=np.array([345,690,J['head'][2]-120]); pos['hair2']=np.array([285,900,J['head'][2]-170])
pos['skirtF']=np.array([340,1190,J['pelvis'][2]+60]); pos['skirtB']=np.array([230,1170,J['pelvis'][2]-60])
par=dict(pelvis=None,spine='pelvis',chest='spine',neck='chest',head='neck',thighN='pelvis',calfN='thighN',footN='calfN',thighF='pelvis',calfF='thighF',footF='calfF',armN='chest',foreN='armN',handN='foreN',hair1='head',hair2='hair1',skirtF='pelvis',skirtB='pelvis',armF='chest',foreF='armF',handF='foreF')
WP={b:T(pos[b])[0] for b in B}; tips={k:T(J[k])[0].round(5).tolist() for k in ('toeN','toeF','tipN','headtop')}
nodes=[]
for b in B:
    n={'name':b,'translation':[float(x) for x in (WP[b]-(WP[par[b]] if par[b] else 0))]}; ch=[B.index(c) for c in B if par[c]==b]
    if ch: n['children']=ch
    nodes.append(n)
nb=len(B); nodes.append({'name':'Maid','mesh':0,'skin':0}); nodes.append({'name':'root','children':[0,nb],'extras':{'tips':tips}})
IB=np.tile(np.eye(4,dtype=np.float32),(nb,1,1)); 
for i,b in enumerate(B): IB[i,3,:3]=-WP[b]
F=F.astype(np.uint32) if len(V)>65535 else F.astype(np.uint16)
img=open(S+'/atlas.jpg','rb').read()
buf=b'';views=[];acc=[]
def add(a,ct,ty,target=None,mm=False):
    global buf
    raw=a.tobytes(); 
    while len(buf)%4: buf+=b'\0'
    v={'buffer':0,'byteOffset':len(buf),'byteLength':len(raw)}
    if target: v['target']=target
    views.append(v); buf+=raw; A={'bufferView':len(views)-1,'componentType':ct,'count':a.size if ty=='SCALAR' else len(a),'type':ty}
    if mm: A['min']=a.min(0).tolist(); A['max']=a.max(0).tolist()
    acc.append(A); return len(acc)-1
at={'POSITION':add(V,5126,'VEC3',34962,True),'NORMAL':add(N,5126,'VEC3',34962),'TEXCOORD_0':add(UV[:,:2].copy(),5126,'VEC2',34962),'TEXCOORD_1':add(UV[:,2:4].copy(),5126,'VEC2',34962),'_BLEND':add(UV[:,4].copy(),5126,'SCALAR',34962),'JOINTS_0':add(JJ,5121,'VEC4',34962),'WEIGHTS_0':add(WW,5126,'VEC4',34962)}
fi=add(F.ravel(),5125 if F.dtype==np.uint32 else 5123,'SCALAR',34963); ib=add(IB,5126,'MAT4')
while len(buf)%4: buf+=b'\0'
views.append({'buffer':0,'byteOffset':len(buf),'byteLength':len(img)}); buf+=img
while len(buf)%4: buf+=b'\0'
g={'asset':{'version':'2.0'},'scene':0,'scenes':[{'nodes':[nb+1]}],'nodes':nodes,'meshes':[{'primitives':[{'attributes':at,'indices':fi,'material':0}]}],'skins':[{'joints':list(range(nb)),'skeleton':0,'inverseBindMatrices':ib}],
'materials':[{'name':'maid','pbrMetallicRoughness':{'baseColorTexture':{'index':0},'metallicFactor':0,'roughnessFactor':.85},'doubleSided':True}],'textures':[{'source':0,'sampler':0}],'samplers':[{'magFilter':9729,'minFilter':9987,'wrapS':33071,'wrapT':33071}],'images':[{'bufferView':len(views)-1,'mimeType':'image/jpeg'}],'accessors':acc,'bufferViews':views,'buffers':[{'byteLength':len(buf)}]}
j=json.dumps(g).encode(); j+=b' '*(-len(j)%4)
open(S+'/maid.glb','wb').write(struct.pack('<III',0x46546C67,2,28+len(j)+len(buf))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(buf),0x004E4942)+buf)
print('bounds',V.min(0),V.max(0),'glb MB',(28+len(j)+len(buf))/1e6); print({k:v.round(2).tolist() for k,v in WP.items()})
