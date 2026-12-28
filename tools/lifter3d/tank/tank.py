"""A fitted tank for any body on our skeleton. The garment is a recipe (CUT, FIT, CLOTH below) measured from the wearer's own joints and girths:
hand it another body at rest, that body's joints and its poses, and it is cut and dropped again. It knows nothing of skin, room or light.
python tank.py <lift> <out.npz> [last step 0..24]   -> cloth points for every step, one set of faces, flat pattern coordinates, distance to the edges"""
import sys,json,numpy as np,scipy.sparse as sp
from scipy.spatial import cKDTree
W=__import__('os').environ.get('WORK','/tmp/tank')
CUT=dict(neck_in=.50,strap=.062,neck_front=.076,neck_back=.050,arm_drop=.088,arm_in=.034,hem=-.005,arm_at=.42)  # strap centre as a share of joint-to-midline; the rest in metres from the shoulder joints and hips
FIT=dict(chest=.95,waist=1.05,hem=1.0,long=1.07)          # cloth girth over body girth where it's widest, narrowest, and at the hem
CLOTH=dict(grip=6,gap=.003,mass=.25,tension=30,compression=30,shear=12,bending=1.5,quality=6)
import os; [CLOTH.__setitem__(k,float(v)) if k in CLOTH else FIT.__setitem__(k,float(v)) for k,v in (q.split('=') for q in os.environ.get('SET','').split())]; CLOTH['quality']=int(CLOTH['quality'])
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def normals(v,f):
    n=np.zeros_like(v); c=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])
    for k in range(3): n+=np.stack([np.bincount(f[:,k],c[:,j],len(v)) for j in range(3)],1)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-15)
def adj(n,f):
    e=np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]; A=sp.coo_matrix((np.ones(2*len(e)),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(n,n)).tocsr(); A.data[:]=1; return sp.diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1))@A
def rim(f):
    e=np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],1); u,c=np.unique(e,axis=0,return_counts=True); return u[c==1]
def clip(P,f,d):
    "keep d>0, cutting each triangle exactly on the line d=0. -> how each new point mixes two old ones, faces"
    s=d>0; k=s[f].sum(1); keep=[tuple(t) for t in f[k==3]]; mix=[]; seen={}; n=len(P)
    def cross(a,b):
        q=(min(a,b),max(a,b))
        if q not in seen: t=d[q[0]]/(d[q[0]]-d[q[1]]); t=min(max(t,.03),.97); seen[q]=n+len(mix); mix.append((q[0],q[1],t))
        return seen[q]
    for t in f[(k==1)|(k==2)]:
        i=0
        while not (s[t[i]]!=s[t[(i+1)%3]] and s[t[i]]!=s[t[(i+2)%3]]): i+=1
        a,b,c=t[i],t[(i+1)%3],t[(i+2)%3]; x,y=cross(a,b),cross(a,c)
        keep+= [(a,x,y)] if s[a] else [(x,b,c),(x,c,y)]
    f=np.array(keep); mix=np.array(mix); i,j=mix[:,0].astype(int),mix[:,1].astype(int); w=mix[:,2]
    M=sp.vstack([sp.identity(n),sp.coo_matrix((np.r_[1-w,w],(np.r_[np.arange(len(w)),np.arange(len(w))],np.r_[i,j])),(len(w),n))]).tocsr()
    use=np.unique(f); re=-np.ones(M.shape[0],int); re[use]=np.arange(len(use)); return M[use],re[f],use
def cutting(V,n,J,aw):
    "how far inside the cloth each point of the body at rest lies, metres; J: joints in metres"
    x,y,z=np.abs(V[:,0]),V[:,1],V[:,2]; s=np.abs(J['upperarm01.L']); top=s[1]; mid=CUT['neck_in']*s[0]+.012; a,b=mid-CUT['strap']/2,mid+CUT['strap']/2
    back=ss(.03,-.05,z-s[2]); drop=CUT['neck_front']*(1-back)+CUT['neck_back']*back; crest=top+.045
    # neck: a deep round scoop, its sides run up into the straps
    h=np.clip((y-(crest-drop-.045))/(drop+.045),0,1.6); neck=x-a*np.sqrt(np.clip(1-(1-np.minimum(h,1))**2.2,0,1)); neck=np.where(y<crest-drop-.045,np.maximum(.02,crest-drop-.045-y),neck)
    # arm: from the strap's outer edge in a curve down to under the arm
    low=top-CUT['arm_drop']; u=np.clip((y-low)/(crest-low),0,1.4); wide=s[0]+.028; arm=(b+CUT['arm_in']*0)+(wide-b)*(1-np.minimum(u,1))**2.4-x; arm=np.where(y<low,np.maximum(.02,low-y),arm)
    hip=J['upperleg01.L'][1]; hem=y-(hip-CUT['hem']*-1 if 0 else hip+CUT['hem']+.0)
    d=np.minimum(np.minimum(np.minimum(neck,arm),hem),(CUT['arm_at']-aw)*.06)
    return d,dict(low=low,crest=crest,hem=hip+CUT['hem'])
def girth(P,f,y):
    "a tape measure at height y: the outline of the slice, hollows spanned"
    from scipy.spatial import ConvexHull
    e=np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],1),axis=0); a,b=P[e[:,0]],P[e[:,1]]; k=(a[:,1]-y)*(b[:,1]-y)<0; t=(y-a[k,1])/(b[k,1]-a[k,1]); q=a[k]+(b[k]-a[k])*t[:,None]; return ConvexHull(q[:,[0,2]]).area
def even(V,f,size=.0075):
    "the same body in small even squares, so the cloth never inherits the skin's own lines"
    import bpy; e=np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]; key=np.sort(e,1); _,inv,c=np.unique(key,axis=0,return_inverse=True,return_counts=True); b=e[c[inv.ravel()]==1]      # open rims (ankles, eyes, mouth) get a lid
    k,lab=sp.csgraph.connected_components(sp.coo_matrix((np.ones(len(b)),(b[:,0],b[:,1])),(len(V),)*2)); lids=np.unique(lab[b[:,0]]); at=np.array([V[b[lab[b[:,0]]==q][:,0]].mean(0) for q in lids]); W_=np.r_[V,at.reshape(-1,3)]; cap=np.c_[b[:,1],b[:,0],len(V)+np.searchsorted(lids,lab[b[:,0]])]
    m=bpy.data.meshes.new('e'); m.from_pydata(W_.tolist(),[],np.r_[f,cap].tolist()); o=bpy.data.objects.new('e',m); bpy.context.collection.objects.link(o); q=o.modifiers.new('r','REMESH'); q.mode='VOXEL'; q.voxel_size=size
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); P=np.empty(len(e.vertices)*3,'f4'); e.vertices.foreach_get('co',P); t=np.empty(len(e.loop_triangles)*3,'i4'); e.loop_triangles.foreach_get('vertices',t); P=P.reshape(-1,3).astype(float); t=t.reshape(-1,3).copy(); bpy.data.objects.remove(o); return P,t
def facing(A,rest,w):
    "turn and move that stands each step of a lift square to the front, from the trunk alone -> (turn, from, to) per step"
    k=w&(rest[:,1]>1.05)&(rest[:,1]<1.42); out=[]
    for P in A: a,b=P[k].mean(0),rest[k].mean(0); H=(P[k]-a).T@(rest[k]-b); u,_,v=np.linalg.svd(H); R=v.T@np.diag([1,1,np.sign(np.linalg.det(v.T@u.T))])@u.T; out.append((R,a,b))
    return out
LEGS=dict(waist=.075,length=.66,hip=1.05,opening=1.20,rise=.955,band=.955)      # waist: metres over the hip joint; length: share of the way from hip joint to knee; the rest cloth over body, round
def make_shorts(V,f,J,aw):
    "plain woven shorts, by the same steps: cut, own surface, threads"
    W0=V; V,f=even(V,f); aw=aw[cKDTree(W0).query(V)[1]]; hip,knee=J['upperleg01.L'],J['lowerleg01.L']; top=hip[1]+LEGS['waist']; low=hip[1]+(knee[1]-hip[1])*LEGS['length']; d=np.minimum(np.minimum(top-V[:,1],V[:,1]-low),(CUT['arm_at']-aw)*.06); M,g,_=clip(V,f,d); P=M@V
    e=np.r_[g[:,[0,1]],g[:,[1,2]]]; k,lab=sp.csgraph.connected_components(sp.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(len(P),)*2)); q=lab==np.bincount(lab).argmax(); re=np.cumsum(q)-1; g=re[g[q[g].all(1)]]; P=P[q]
    A=adj(len(P),g); R=rim(g); ie=np.isin(np.arange(len(P)),R); L=sp.coo_matrix((np.ones(2*len(R)),(np.r_[R[:,0],R[:,1]],np.r_[R[:,1],R[:,0]])),(len(P),)*2).tocsr(); L=sp.diags(1/np.maximum(np.asarray(L.sum(1)).ravel(),1))@L
    def calm(X,k,hold=0.):
        for _ in range(k): X=np.where(ie[:,None],X+.5*(1-hold)*(L@X-X),X+.6*(A@X-X))
        return X
    N=normals(P,g); X=calm(calm(P,8),200,.985); base=cKDTree(P)
    for i_ in range(6): i=base.query(X)[1]; gap=((X-P[i])*N[i]).sum(1); X=X+N[i]*np.maximum(.006-gap,0)[:,None]; X=calm(X,8-i_)
    y=P[:,1]; e=np.sort(np.r_[g[:,[0,1]],g[:,[1,2]],g[:,[2,0]]],1); one=y[e[np.sign(P[e[:,0],0])!=np.sign(P[e[:,1],0])]].min(); T=calm(X,150,.985); sg=np.sign(P[:,0]); c=np.array([[np.median(T[(sg==q)&(y<one)][:,0]) if ((sg==q)&(y<one)).any() else 0. for q in (-1,1)]]).ravel(); legs=ss(one+.05,one-.02,y)
    wide=1+(LEGS['opening']-1)*np.clip((one+.03-y)/(one+.03-low),0,1); cz=np.median(T[:,2]); hipk=np.interp(y,[one,hip[1]+.0,top-.03,top],[LEGS['hip'],LEGS['hip'],1.0,LEGS['band']]); cx=np.where(sg<0,c[0],c[1])
    a=np.c_[T[:,0]*hipk,T[:,1],cz+(T[:,2]-cz)*hipk]; b=np.c_[cx+(T[:,0]-cx)*wide,T[:,1],cz+(T[:,2]-cz)*wide]; T=a*(1-legs)[:,None]+b*legs[:,None]; T[:,1]=top-(top-T[:,1])*LEGS['rise']; print('shorts: waist %.0f cm, legs split at %.2f, hem %.2f'%(100*girth(T,g,top-.01),one,low),'points',len(P)); return X,T,g,dict(low=low,hem=low,crest=top)
def make(V,f,J,aw):
    "the cut piece: start shape on the body at rest, and the shape its threads want to have"
    W0=V; V,f=even(V,f); aw=aw[cKDTree(W0).query(V)[1]]; n=normals(V,f); d,at=cutting(V,n,J,aw)
    M,g,_=clip(V,f,d); P=M@V; A=adj(len(P),g); edge=np.unique(rim(g)); 
    # biggest connected piece only
    e=np.r_[g[:,[0,1]],g[:,[1,2]]]; k,lab=sp.csgraph.connected_components(sp.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(len(P),len(P)))); 
    if k>1: big=np.bincount(lab).argmax(); q=lab==big; re=np.cumsum(q)-1; g=re[g[q[g].all(1)]]; P=P[q]; A=adj(len(P),g); edge=np.unique(rim(g))
    R=rim(g); L=sp.coo_matrix((np.ones(2*len(R)),(np.r_[R[:,0],R[:,1]],np.r_[R[:,1],R[:,0]])),(len(P),)*2).tocsr(); L=sp.diags(1/np.maximum(np.asarray(L.sum(1)).ravel(),1))@L; ie=np.isin(np.arange(len(P)),edge)
    def calm(X,k,hold=0.):
        for _ in range(k): X=np.where(ie[:,None],X+.5*(1-hold)*(L@X-X),X+.6*(A@X-X))
        return X
    N=normals(P,g); C=calm(P,12); base=cKDTree(P); smooth=calm(calm(P,8),70,.97)
    # its own surface: let out until it clears the body, evened, let out again; hollows are bridged, not copied
    X=smooth
    for r in range(6):
        i=base.query(X)[1]; gap=((X-P[i])*N[i]).sum(1); X=X+N[i]*np.maximum(.006-gap,0)[:,None]; X=calm(X,10-r)
    # the threads: even spacing, girth set by height
    T=calm(X,60,.98); cx=np.array([0,0,1.])*np.median(T[:,2]); low,hem=at['low'],at['hem']; ys=np.linspace(hem+.01,low-.01,24); G=np.array([girth(P,g,y) for y in ys]); GT=np.array([girth(T,g,y) for y in ys]); wi=ys[G.argmin()]
    want=np.interp(ys,[hem,wi,low],[FIT['hem'],FIT['waist'],FIT['chest']])*G; k=np.interp(T[:,1],ys,want/GT); k=1+(k-1)*ss(at['crest']-.02,low,T[:,1]); T=T*np.c_[k,np.ones(len(k)),k]+cx*(1-k)[:,None]
    yw=ss(hem+.02,wi+.10,T[:,1]); T[:,1]+= -(FIT['long']-1)*(wi+.10-np.clip(T[:,1],None,wi+.10))      # a little more length than the trunk: it gathers at the waist
    'dbg' in sys.argv and print(np.c_[ys,G,GT,want].round(3)); print('girths cm: chest %.0f waist %.0f hem %.0f; cloth %.0f %.0f %.0f'%(*[100*np.interp(q,ys,G) for q in (low,wi,hem)],*[100*np.interp(q,ys,want) for q in (low,wi,hem)]),'points',len(P),'faces',len(g)); return X,T,g,at
def pattern(T,g,seam_z):
    "the two flat pieces, front and back, as they would lie on the table (metres), and which piece each face is of"
    import bpy; m=bpy.data.meshes.new('flat'); m.from_pydata(T.tolist(),[],g.tolist()); o=bpy.data.objects.new('flat',m); bpy.context.collection.objects.link(o); back=T[g][:,:,2].mean(1)<seam_z(T[g].mean(1))
    ek={}; 
    for i,t in enumerate(g):
        for a,b in ((0,1),(1,2),(2,0)): ek.setdefault((min(t[a],t[b]),max(t[a],t[b])),[]).append(i)
    sm=[bool(len(q)==2 and back[q[0]]!=back[q[1]]) for q in (ek[tuple(sorted(e.vertices))] for e in m.edges)]; m.edges.foreach_set('use_seam',sm); bpy.context.view_layer.objects.active=o; o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.unwrap(method='ANGLE_BASED',fill_holes=False,margin=0); bpy.ops.object.mode_set(mode='OBJECT'); q=np.empty(len(g)*6,'f4'); m.uv_layers.active.data.foreach_get('uv',q); q=q.reshape(-1,3,2).astype(float)
    for s in (0,1):
        k=back==s; U=q[k]; X=T[g[k]]; l=np.linalg.norm(U[:,1]-U[:,0],axis=1).sum(); L=np.linalg.norm(X[:,1]-X[:,0],axis=1).sum(); U=U*L/l
        c=np.polyfit(np.r_[X[...,0].ravel()],U.reshape(-1,2),1)[0]; B=np.c_[X.reshape(-1,3)[:,:2],np.ones(X.size//3)]; S,*_=np.linalg.lstsq(B,U.reshape(-1,2),rcond=None); up=S[1]/np.linalg.norm(S[1]); rt=np.array([up[1],-up[0]]); U=np.stack([U@rt,U@up],-1); q[k]=U-U.reshape(-1,2).mean(0)
    bpy.data.objects.remove(o); return q,back
def drop(X,T,g,body,bf,steps,still=8):
    "real cloth: the body moves through `steps` (list of point sets, metres), the cloth follows. -> cloth at every step"
    import bpy,os,struct; sc=bpy.context.scene; sc.gravity=(0,-9.8,0); N=len(steps); sc.frame_start=1; sc.frame_end=N; pc=f'{W}/hit-{os.getpid()}.pc2'
    with open(pc,'wb') as h: h.write(struct.pack('<12siiffi',b'POINTCACHE2\0',1,len(body),1.,1.,N)); [h.write(np.asarray(s,'<f4').tobytes()) for s in steps]
    def mesh(n,v,q): m=bpy.data.meshes.new(n); m.from_pydata(v.tolist(),[],q.tolist()); o=bpy.data.objects.new(n,m); bpy.context.collection.objects.link(o); return o
    b=mesh('hit',body,bf); mc=b.modifiers.new('move','MESH_CACHE'); mc.cache_format='PC2'; mc.filepath=pc; mc.frame_start=1; b.modifiers.new('hit','COLLISION'); b.collision.thickness_outer=CLOTH['gap']; b.collision.cloth_friction=CLOTH['grip']
    o=mesh('tank',X,g); o.shape_key_add(name='Basis'); k=o.shape_key_add(name='threads'); k.data.foreach_set('co',T.astype('f4').ravel()); k.value=0
    c=o.modifiers.new('cloth','CLOTH'); s=c.settings; s.quality=CLOTH['quality']; s.mass=CLOTH['mass']; s.tension_stiffness=CLOTH['tension']; s.compression_stiffness=CLOTH['compression']; s.shear_stiffness=CLOTH['shear']; s.bending_stiffness=CLOTH['bending']; s.tension_damping=s.compression_damping=12; s.use_dynamic_mesh=True; k.keyframe_insert('value',frame=1); k.value=1; k.keyframe_insert('value',frame=8); s.air_damping=2
    c.collision_settings.distance_min=.0015; c.collision_settings.collision_quality=4; c.collision_settings.use_self_collision=False; c.point_cache.frame_start=1; c.point_cache.frame_end=N; out=[]
    import time; t1=time.time()
    for fr in range(1,N+1):
        if fr%10==0: print(fr,'of',N,round(time.time()-t1),'s',flush=True)
        sc.frame_set(fr); e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()); q=np.empty(len(X)*3,'f4'); e.data.vertices.foreach_get('co',q); out.append(q.reshape(-1,3).copy())
    os.remove(pc); [bpy.data.objects.remove(z) for z in (o,b)]; return out
def inside(C,B,bf,sel=None):
    "how far each cloth point stands off the body, metres; below 0 it cuts in"
    from mathutils.bvhtree import BVHTree; from mathutils import Vector; t=BVHTree.FromPolygons(B.tolist(),bf.tolist()); r=np.empty(len(C)); D=np.empty((len(C),3))
    for i,p in enumerate(C): q,nn,_,_=t.find_nearest(Vector(p)); D[i]=nn; r[i]=(Vector(p)-q).dot(nn)
    return r,D
def ours(lift,fine=0):
    "our lifter's rest and 25 steps, welded and once refined, metres"
    import bodies as B; O=B.O; k=np.unique(B.F); A=np.fromfile(f'{W}/fr-{lift}.f32','f4').reshape(26,-1,3).astype(float); V=A[0]; re=-np.ones(len(V),int); re[k]=np.arange(len(k)); A=A[:,k]; f=re[B.F]
    _,i,inv=np.unique(np.round(A[0],5),axis=0,return_index=True,return_inverse=True); A=A[:,i]; f=inv.ravel()[f]; f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,2]!=f[:,0])]; M,f2=B.split(A.shape[1],f,fine); u=np.unique(f2); r2=-np.ones(M.shape[0],int); r2[u]=np.arange(len(u)); J={b:np.array(h) for b,h in zip(O['bones'],O['heads'])}
    aw=np.fromfile(f'{W}/armw.f32','f4')[k][i]; return [(M@a)[u] for a in A],r2[f2],J,(M@aw)[u]
if __name__=='__main__':
    import bpy,time; bpy.ops.wm.read_factory_settings(use_empty=True); lift,out=sys.argv[1:3]; last=int(sys.argv[3]) if len(sys.argv)>3 else 24; t0=time.time()
    S,f,J,aw=ours(lift); short=os.environ.get('GARMENT')=='shorts'; X,T,g,at=(make_shorts if short else make)(S[0],f,J,aw)
    if 'cut' in sys.argv: np.savez(out,X=X,T=T,g=g,V=S[0],f=f); sys.exit()
    ease=lambda t:t*t*(3-2*t); F=facing([S[1]],S[0],aw<.02)[0]; S=[S[0]]+[(s-F[1])@F[0].T+F[2] for s in S[1:]]; path=[S[0]]*9+[S[0]+(S[1]-S[0])*ease(i/14) for i in range(1,15)]+[S[1]]*3; a=len(path); path+=[S[1+i] for i in range(0,last+1)]+[S[1+last]]*5
    if short: path=[S[0]]*14+[S[0]+(S[1+last]-S[0])*ease(i/8) for i in range(1,9)]+[S[1+last]]*10; a,last=len(path)-1,0
    C=drop(X,T,g,S[0],f[(aw[f]<.5).all(1)] if short else f,path); print('dropped',round(time.time()-t0),'s'); uv,back=pattern(T,g,lambda p:p[:,2]*0+at.get('side',np.median(T[:,2])))
    R=rim(g); hem=np.unique(R); lowrim=X[hem][:,1]<at['hem']+.03; de=cKDTree(X[hem[~lowrim]]).query(X)[0]; dh=cKDTree(X[hem[lowrim]]).query(X)[0]
    r,_=inside(C[-1],path[-1],f); print('stand-off mm: least %.1f, 1%% %.1f, middle %.1f; cutting in %d of %d'%(r.min()*1e3,np.percentile(r,1)*1e3,np.median(r)*1e3,(r<0).sum(),len(r)))
    np.savez_compressed(out,turn=F[0],off=F[1],to=F[2],steps=np.array(C[a:a+last+1]),end=C[-1],X=X,T=T,g=g,uv=uv,back=back,edge=de,hem=dh)
