"""Draw technique cards from primitives (see frames.mjs and src/strength/card.js).

Each primitive is a cap (round-capped thick segment), line (polyline, may be
dashed), poly, circle, rect or text in a 200-unit-wide view box; drawn 4x
then scaled down for smooth edges. Fill 'none' leaves the inside open.
"""
import json
import math
import sys
from PIL import Image, ImageDraw, ImageFont

SS = 4
SYMBOLS = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'  # has the ✕ badge
FONT = '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'  # near Manrope's width


def hexrgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def dashed(pts, dash):
    """Split a polyline into its drawn dash segments."""
    on, off = dash
    out, carry, drawing = [], 0.0, True
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        seg = math.hypot(x1 - x0, y1 - y0)
        pos = 0.0
        while pos < seg:
            step = min((on if drawing else off) - carry, seg - pos)
            a = pos / seg if seg else 0
            b = (pos + step) / seg if seg else 0
            if drawing:
                out.append([(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a), (x0 + (x1 - x0) * b, y0 + (y1 - y0) * b)])
            pos += step
            carry += step
            if carry >= (on if drawing else off) - 1e-9:
                carry, drawing = 0.0, not drawing
    return out


def render(fr, width, view, pal, fonts):
    k = width * SS / view
    height = round(fr.get('h', view) * width / view)

    def P(p):
        return (p[0] * k, p[1] * k)

    def font(sz, s=''):
        path = SYMBOLS if any(ord(ch) > 0x2000 for ch in s) else FONT
        if (sz, path) not in fonts:
            fonts[(sz, path)] = ImageFont.truetype(path, int(sz * k))
        return fonts[(sz, path)]

    def col(role):
        return hexrgb(pal[role])

    im = Image.new('RGB', (width * SS, height * SS), col('bg'))
    d = ImageDraw.Draw(im)
    for p in fr['prims']:
        kind = p['k']
        if kind in ('cap', 'line'):
            pts = [p['a'], p['b']] if kind == 'cap' else p['pts']
            w = p['w'] * k
            c = col(p['c'])
            if p.get('dash'):
                for a, b in dashed(pts, p['dash']):
                    d.line([P(a), P(b)], fill=c, width=max(1, round(w)))
                continue
            d.line([P(q) for q in pts], fill=c, width=max(1, round(w)), joint='curve')
            for q in (pts[0], pts[-1]):
                x, y = P(q)
                d.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=c)
        elif kind == 'poly':
            xy = [P(q) for q in p['pts']]
            if p.get('under'):  # the edge beneath its fill, as SVG's paint-order draws it
                d.line(xy + [xy[0], xy[1]], fill=col(p['stroke']), width=round(p['sw'] * k), joint='curve')
            if p['c'] != 'none':
                d.polygon(xy, fill=col(p['c']))
            if p.get('stroke') and not p.get('under'):
                d.line(xy + [xy[0]], fill=col(p['stroke']), width=round(p['sw'] * k), joint='curve')
        elif kind == 'circle':
            x, y = P(p['at'])
            r = p['r'] * k
            if p.get('stroke'):
                sw = max(1, round(p['sw'] * k))
                fill = None if p['c'] == 'none' else col(p['c'])
                d.ellipse([x - r - sw / 2, y - r - sw / 2, x + r + sw / 2, y + r + sw / 2], fill=fill, outline=col(p['stroke']), width=sw)
            else:
                d.ellipse([x - r, y - r, x + r, y + r], fill=col(p['c']))
        elif kind == 'rect':
            box = [p['x'] * k, p['y'] * k, (p['x'] + p['w']) * k, (p['y'] + p['h']) * k]
            d.rounded_rectangle(box, radius=p.get('rx', 0) * k, fill=None if p['c'] == 'none' else col(p['c']),
                                outline=col(p['stroke']) if p.get('stroke') else None,
                                width=max(1, round(p.get('sw', 0) * k)))
        elif kind == 'text':
            anchor = {'start': 'ls', 'middle': 'ms', 'end': 'rs'}[p.get('anchor', 'start')]
            x, y = P(p['at'])
            f = font(p['size'], p['s'])
            if p.get('lead'):
                d.text((x, y), p['lead'], fill=col(p['lc']), font=f, anchor='ls')
                x += f.getlength(p['lead'])
            d.text((x, y), p['s'], fill=col(p['c']), font=f, anchor=anchor)
    return im.resize((width, height), Image.LANCZOS)


def main(job_path):
    job = json.load(open(job_path))
    fonts = {}
    for fr in job['frames']:
        render(fr, job['size'], job['view'], job['palette'], fonts).save(fr['file'])
        print(fr['file'])


if __name__ == '__main__':
    main(sys.argv[1])
