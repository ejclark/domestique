"""Render the Domestique mark (a zone-colored gauge around a pulse line) to the
PNG app icons. Run from the repo root: python3 tools/make-icons.py (needs Pillow).
The same mark is drawn as inline SVG on the start screen (index.html)."""
import math
from PIL import Image, ImageDraw
colors=['#7c8db5','#3b82f6','#3ddc84','#ffb020','#ff6a3d','#ff4d6d','#c084fc']
def make(size, pad):
    S=size*4
    img=Image.new('RGB',(S,S),'#05070b'); d=ImageDraw.Draw(img)
    k=S/(120+2*pad)
    X=lambda v:(v+pad)*k
    r=50; cx=cy=60
    seg=(270-60)/7
    w=int(7*k)
    for i,c in enumerate(colors):
        a0=135+i*(seg+10); a1=a0+seg
        box=[X(cx-r)-w/2,X(cy-r)-w/2,X(cx+r)+w/2,X(cy+r)+w/2]
        d.arc(box,a0,a1,fill=c,width=w)
        for a in (a0,a1):
            t=math.radians(a); px,py=X(cx+r*math.cos(t)),X(cy+r*math.sin(t))
            d.ellipse([px-w/2,py-w/2,px+w/2,py+w/2],fill=c)
    pts=[(24,66),(43,66),(50,52),(58,82),(67,36),(74,66),(96,66)]
    c0=(0x22,0xd3,0xee); c1=(0x3d,0xdc,0x84)
    lw=6.5*k
    for (xa,ya),(xb,yb) in zip(pts,pts[1:]):
        n=40
        for j in range(n):
            t0=j/n; t1=(j+1)/n
            xs=xa+(xb-xa)*t0; ys=ya+(yb-ya)*t0; xe=xa+(xb-xa)*t1; ye=ya+(yb-ya)*t1
            f=((xs+xe)/2-24)/72
            col=tuple(int(c0[q]+(c1[q]-c0[q])*f) for q in range(3))
            d.line([X(xs),X(ys),X(xe),X(ye)],fill=col,width=int(lw))
            d.ellipse([X(xe)-lw/2,X(ye)-lw/2,X(xe)+lw/2,X(ye)+lw/2],fill=col)
    d.ellipse([X(96)-5*k,X(66)-5*k,X(96)+5*k,X(66)+5*k],fill='#3ddc84')
    return img.resize((size,size),Image.LANCZOS)
make(512,14).save('icons/icon-512.png'); make(192,14).save('icons/icon-192.png'); make(512,34).save('icons/maskable-512.png')
