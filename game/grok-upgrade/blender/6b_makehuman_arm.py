import numpy as np,json,os
S=os.environ['MAID_WORK']; D=S+'/mh/mpfb2/src/mpfb/data'
V=[];g=None;F=[];G={}
for l in open(D+'/3dobjs/base.obj'):
    p=l.split()
    if not p: continue
    if p[0]=='v': V.append([float(x) for x in p[1:4]])
    elif p[0]=='g': g=p[1]
    elif p[0]=='f':
        ids=[int(q.split('/')[0])-1 for q in p[1:]]; G.setdefault(g,[]).append(ids)
V=np.array(V)
T=S+'/mh/makehuman/makehuman/data/targets/macrodetails/'
def tgt(fn,w):
    for l in open(T+fn):
        if l[0]=='#' or not l.strip(): continue
        a=l.split(); V[int(a[0])]+=w*np.array([float(x) for x in a[1:4]])
tgt('caucasian-female-young.target',1); tgt('universal-female-young-averagemuscle-averageweight.target',1); tgt('proportions/female-young-averagemuscle-averageweight-idealproportions.target',.6)
J=lambda n:V[np.unique(np.concatenate([np.array(q) for q in G['joint-'+n]]))].mean(0)
js={k:J(k) for k in ['l-shoulder','l-elbow','l-hand','l-finger-3-1','l-finger-3-4','l-finger-1-4']}; print({k:q.round(2) for k,q in js.items()})
W=json.load(open(D+'/rigs/standard/weights.game_engine.json'))['weights']; w=np.zeros((len(V),3))
for b,L in W.items():
    if not b.endswith('_l'): continue
    k=0 if b.startswith('upperarm') else 1 if b.startswith('lowerarm') else 2 if b.split('_')[0] in('hand','index','middle','ring','pinky','thumb') else None
    if k is None: continue
    for i,x in L: w[i,k]+=x
q=np.array(G['body']); keep=(w.sum(1)>.55)[q].all(1); q=q[keep]; f=np.vstack([q[:,[0,1,2]],q[:,[0,2,3]]]); u=np.unique(f); r=-np.ones(len(V),int); r[u]=np.arange(len(u))
np.savez(S+'/mharm.npz',v=V[u],f=r[f],w=w[u]/w[u].sum(1,keepdims=True),**{k.replace('-','_'):x for k,x in js.items()}); print(len(u),len(f))
