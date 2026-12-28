"""Our lifter's skin as numbers.mjs wrote it: which points make its triangles, his bones, and finer skin where the cut needs it."""
import json,os,numpy as np,scipy.sparse as sp
W=os.environ.get('WORK','/tmp/tank'); O=json.load(open(W+'/body.json')); F=np.array(O['index']).reshape(-1,3)
def split(n,f,times,hard=None):
    "finer skin: Loop's rule, as one matrix, so a posed body is refined just like the one at rest"
    M=sp.identity(n,format='csr')
    for _ in range(times):
        e=np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],1); opp=np.r_[f[:,2],f[:,0],f[:,1]]; u,inv,c=np.unique(e,axis=0,return_inverse=True,return_counts=True); inv=inv.ravel(); m=len(u); r=np.arange(m)
        inner=c==2; E=sp.coo_matrix((np.r_[np.where(inner,.375,.5)]*1.,(r,u[:,0])),(m,n))+sp.coo_matrix((np.where(inner,.375,.5),(r,u[:,1])),(m,n)); k=inner[inv]; E=E+sp.coo_matrix((np.full(k.sum(),.125),(inv[k],opp[k])),(m,n))
        A=sp.coo_matrix((np.ones(2*m),(np.r_[u[:,0],u[:,1]],np.r_[u[:,1],u[:,0]])),(n,n)).tocsr(); deg=np.asarray(A.sum(1)).ravel(); edge=np.zeros(n,bool); edge[u[~inner].ravel()]=True; b=np.where(edge,0,np.where(deg==3,3/16,3/(8*np.maximum(deg,1)))); P=sp.diags(1-deg*b)+sp.diags(b)@A
        q=inv.reshape(3,-1).T+n; f=np.r_[np.c_[f[:,0],q[:,0],q[:,2]],np.c_[f[:,1],q[:,1],q[:,0]],np.c_[f[:,2],q[:,2],q[:,1]],q]; M=sp.vstack([P,E]).tocsr()@M; n=n+m
    return M,f
