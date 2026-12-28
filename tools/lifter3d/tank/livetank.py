"""The live tank: no mesh of its own. Every skin point of the trunk gets how far the settled cloth stands off it at rest, how far it is inside the edge, and where it lies on the knit.
So cloth and skin share their points and their bones, and can't cross by themselves. livetank.py out.npz"""
import sys,os,json,numpy as np,bpy,tank as K,bodies as B,scipy.sparse as sp
from scipy.spatial import cKDTree; from mathutils.bvhtree import BVHTree; from mathutils import Vector
W=__import__('os').environ.get('WORK','/tmp/tank'); O=B.O; bpy.ops.wm.read_factory_settings(use_empty=True)
K.CUT.update(json.loads(os.environ.get('CUTS','{"hem":0.028}')))
S,f,J,aw=K.ours('curl'); kept=os.environ.get('CLOTH')
if kept: C,g=(np.load(kept)[q] for q in 'Cg'); at=K.cutting(S[0],K.normals(S[0],f),J,aw)[1]
else: X,T,g,at=K.make(S[0],f,J,aw); C=K.drop(X,T,g,S[0],f,[S[0]]*int(os.environ.get('FRAMES','22')))[-1]
raw=np.fromfile(W+'/fr-curl.f32','f4').reshape(26,-1,3)[0].astype(float); A_=np.fromfile(W+'/armw.f32','f4'); F=B.F; use=np.unique(F); P=raw
# weld, so normals and evening run over the seams of the skin
_,i,inv=np.unique(np.round(P,5),axis=0,return_index=True,return_inverse=True); inv=inv.ravel(); V=P[i]; wf=inv[F]; wf=wf[(wf[:,0]!=wf[:,1])&(wf[:,1]!=wf[:,2])&(wf[:,2]!=wf[:,0])]; ok=np.zeros(len(V),bool); ok[wf]=True; a=A_[i]
n=K.normals(V,wf); M=K.adj(len(V),wf); d,_=K.cutting(V,n,J,a); G_=wf[(d[wf]>0).all(1)]; E_=np.r_[G_[:,[0,1]],G_[:,[1,2]]]; lb=sp.csgraph.connected_components(sp.coo_matrix((np.ones(len(E_)),(E_[:,0],E_[:,1])),(len(V),)*2))[1]; big=lb==np.bincount(lb[G_[:,0]]).argmax(); d=np.where(out:=(d>0)&~big,-.05,d)      # an elbow is no part of a tank
# the edge is cut on skin made four times finer, where its curve is a curve and not the skin's own triangles; the points then only say how far they are from it
af=a.copy()
for _ in range(6): af=np.where(ok,af+.5*(M@af-af),af)
fine,ff=B.split(len(V),wf,2); VF=fine@V; mine=fine@np.where(out,0.,1.)>.5; df,_=K.cutting(VF,K.normals(VF,ff),J,fine@af); df=np.where((df>0)&~mine,-.05,df)
Q,qf,_=K.clip(VF,ff,df); R=(Q@VF)[np.unique(K.rim(qf))]; R=R[(R[:,1]>at['hem']-.01)&(R[:,1]<1.5)]; e=cKDTree(R).query(V)[0]*np.sign(d)      # true distance to the sewn edge
e[~ok]=-1
sn=n.copy()
for _ in range(25): sn=sn+.5*(M@sn-sn)
sn/=np.linalg.norm(sn,axis=1,keepdims=True)+1e-9; t=BVHTree.FromPolygons(C.tolist(),g.tolist()); near=e>-.03; off=np.zeros(len(V))
for k in np.where(near)[0]:
    h=t.ray_cast(Vector(V[k]-sn[k]*.004),Vector(sn[k]),.05); off[k]=h[3]-.004 if h[0] is not None else np.nan
bad=near&~np.isfinite(off); print('no cloth over',bad.sum(),'of',near.sum()); fill=np.where(np.isfinite(off),off,.004); 
for _ in range(60): fill=np.where(bad,M@fill,fill)
snug=K.ss(.004,.03,e); low=.004; fill=low+(np.clip(fill,low,.03)-low)*snug
for _ in range(2): fill=fill+.5*(M@fill-fill)
o=sn*np.maximum(fill,low)[:,None]; c_=V+o; w_=K.ss(.0,.02,e)[:,None]*.6
for _ in range(14): c_=np.where((e>-.02)[:,None],c_+w_*(M@c_-c_),c_); h_=((c_-V)*sn).sum(1); c_=c_+sn*np.maximum(low-h_,0)[:,None]
o=c_-V; print('stands off mm: middle %.1f, most %.1f'%(np.median(fill[e>0])*1e3,fill[e>0].max()*1e3),'points',(e>-.012).sum(),'hem',at['hem'])
np.savez(sys.argv[1],off=o[inv],edge=e[inv],V=P,F=F,C=C,g=g)
q=np.zeros((len(P),4),'i1'); o_,e_=o[inv],e[inv]; q[:,:3]=np.round(np.clip(o_/.00025,-127,127)); q[:,3]=np.clip(np.round(e_/.0005),-124,60); far=e_<-.045; q[far,:3]=0; q[far,3]=-124
import gzip; open(sys.argv[1].replace('.npz','.bin'),'wb').write(gzip.compress(b''.join(q[:,k].tobytes() for k in range(4)),9,mtime=0))
