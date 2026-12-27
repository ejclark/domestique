"""The start screen's lifter from the 3D lifter's own pictures: natural front and back, and one soft mask a muscle. python3 bake_day.py <sheet.png> <out dir>"""
import sys, os
import numpy as np
from PIL import Image, ImageFilter
W,H=566,1155
S=np.asarray(Image.open(sys.argv[1]).convert('RGBA')).astype(float)/255;O=sys.argv[2];os.makedirs(O,exist_ok=True)
CUT=15 # empty beside his hands
cell=lambda i:S[(i//7)*H:(i//7+1)*H,(i%7)*W+CUT:(i%7+1)*W-CUT]
L8=lambda a:Image.fromarray((np.clip(a,0,1)*255).astype('uint8'));A=lambda im:np.asarray(im).astype(float)/255
G=lambda a,r:A(L8(a).filter(ImageFilter.GaussianBlur(r)));close=lambda a,n:A(L8(a).filter(ImageFilter.MaxFilter(n)).filter(ImageFilter.MinFilter(n)))
names=['front-chest','front-shoulders','front-biceps','front-core','front-quads','back-back','back-rear-delts','back-shoulders','back-triceps','back-glutes','back-hamstrings','back-calves']
WIDE={'back-back':43,'back-triceps':17,'front-chest':23,'front-core':25};SOFT={'back-back':12,'front-chest':12};tot=0
def keep(im,n,q):
    global tot
    p=f'{O}/{n}.webp';im.save(p,'WEBP',quality=q,method=6,alpha_quality=80);tot+=os.path.getsize(p)
views={'front':cell(0),'back':cell(1)}
for v,b in views.items():
    rgb,al=b[...,:3].copy(),b[...,3];l=(rgb@np.array([.3,.59,.11]))[...,None]
    skin=np.clip((rgb[...,:1]-rgb[...,2:])*8,0,1);dark=np.clip((.42-l)/.25,0,1)
    rgb=rgb*(1-.45*skin*dark)+(l*np.array([1.12,.99,.88]))*(.45*skin*dark)   # his own shadows are brown, not sore
    keep(Image.fromarray((np.dstack([np.clip(rgb,0,1),al])*255).astype('uint8')),v,84)
for i,n in enumerate(names):
    b=views[n.split('-')[0]];d=np.abs(cell(i+2)[...,:3]-b[...,:3]).sum(-1)*b[...,3];d=np.clip((d-.03)/.34,0,1)
    a=np.clip(close(G(d,3),WIDE.get(n,13))*1.35,0,1);a=G(a,SOFT.get(n,8))*b[...,3]   # one soft shape a muscle: his own shading is the detail
    if n=='back-back': # low on his back two round shapes sit side by side: lit as bright as the rest they read as a second seat
        y=np.clip((np.arange(H)-330)/80,0,1);a=a*(1-.7*y*y*(3-2*y))[:,None]
    im=Image.new('RGBA',(W-2*CUT,H),(255,255,255,0));im.putalpha(L8(a));keep(im,n,50)
print('total bytes',tot)
