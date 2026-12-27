"""proportion.py: is each part of the arm the right size for the parts it joins?
Run it on every new shape before anyone looks at muscles or skin, and again after each change:

    python proportion.py people                          the ranges, and whether people kept out of them pass
    python proportion.py mesh hanging.npz bent.npz ...   our body: first a hanging arm, then the same arm at several bends

The idea: no single right number. Each part is measured against its neighbour and must fall inside what real, strong people show.
One pattern at every size: the whole first (arm against chest), then its parts (forearm against upper arm), then the parts of a part (back against front, wrist against forearm).
Fix the largest thing that fails, run again, and only then polish what is inside it.

Three kinds of check: ROUND (tape measure, published groups), SIDE (outline seen from the side the elbow bends in, photos), CURL (the same arm at every bend).
A shape file holds P points in meters, rest points, s = place along the arm (0 shoulder, .245 elbow, .47 wrist), on = 1 on arms."""
import json, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); DATA = json.load(open(os.path.join(HERE, 'people.json')))
ARMPIT = .055      # where the back of the armpit sits on our bodies (s), the end of the line the underside hangs below
ROOM = .04      # group averages hide how much single people differ: this much is added at both ends (a judgment, not a source)

# ---------- outlines, from a photo or from a shape
def along(edge, o, d, t):
    """How far the edge lies from the line o + t d, at each t."""
    w = np.array([-d[1], d[0]]); q = np.asarray(edge, float) - o; x, y = q @ d, q @ w; i = np.argsort(x); return np.interp(t, x[i], y[i], left=np.nan, right=np.nan)
def side(fo, fi, uf, ub):
    """Shares of one bent arm from its outline: forearm outer and inner edge (elbow to wrist), upper arm front and back edge (elbow to armpit)."""
    fo, fi, uf, ub = [np.asarray(a, float) for a in (fo, fi, uf, ub)]; mid = (fo[0] + fi[0]) / 2; out = {}
    def run(a, b, lo, hi):
        end = (a[-1] + b[-1]) / 2; L = np.linalg.norm(end - mid); d = (end - mid) / L; t = np.linspace(lo, hi, 41) * L; w = np.abs(along(a, mid, d, t) - along(b, mid, d, t)); return w, t / L
    up, _ = run(uf, ub, .25, .95); f, tf = run(fo, fi, .15, .97); U = np.nanmax(up); i = int(np.nanargmax(f)); out['forearm / upper arm'] = f[i] / U; out['forearm still this full halfway'] = float(np.interp(.5, tf, f)) / f[i]
    d = ub[-1] - ub[0]; d /= np.linalg.norm(d); w = np.array([-d[1], d[0]]); L = np.linalg.norm(ub[-1] - ub[0]); h = (ub - ub[0]) @ w; h = h * np.sign(-np.sign(uf.mean(0) @ w - ub[0] @ w)); x = (ub - ub[0]) @ d; j = np.argsort(x)
    for t, n in ((1 / 3, 'a third of the way up'), (.55, 'at its fullest')): out['underside hangs, ' + n] = float(np.interp(t * L, x[j], h[j])) / U
    return out      # the line it hangs below runs from the elbow's tip to the back of the armpit
def edges(z, k):
    """The same four edges off a shape, looking straight along the elbow's hinge."""
    P, s = z['P'][k].astype(float), z['s'][k]; mid = lambda a: P[np.abs(s - a) < .008].mean(0); u = mid(.18) - mid(.07); v = mid(.42) - mid(.30); u, v = u / np.linalg.norm(u), v / np.linalg.norm(v); n = np.cross(u, v); n /= np.linalg.norm(n); X = np.stack([u, np.cross(n, u)], 1); q = P @ X; bend = float(np.degrees(np.arccos(np.clip(u @ v, -1, 1))))
    def pair(S):
        a, b = [], []
        for x in S:
            m = np.abs(s - x) < .004; c = q[m]; ax = (v if x > .245 else u) @ X; w = np.array([-ax[1], ax[0]]); y = c @ w; a.append(c[y.argmax()]); b.append(c[y.argmin()])
        return np.array(a), np.array(b)
    tip = q[np.abs(s - .245) < .05]; tip = tip[((v - u) @ X @ tip.T).argmin()]; fi, fo = pair(np.arange(.255, .468, .01)); uf, ub = pair(np.arange(.235, ARMPIT, -.01)); fo, ub = np.r_[[tip], fo], np.r_[[tip], ub]; return dict(fo=fo, fi=fi, uf=uf, ub=ub), bend

# ---------- tape measure on a shape
def tape(P, s, at, ax):
    m = np.abs(s - at) < .005; q = P[m]; c = q.mean(0); a = np.cross(ax, [0, 0, 1.]); a /= np.linalg.norm(a); b = np.cross(ax, a); x = np.stack([(q - c) @ a, (q - c) @ b], 1)
    from scipy.spatial import ConvexHull; return ConvexHull(x).area * 100
def rounds(z, k):
    P, s = z['P'][k].astype(float), z['s'][k]; mid = lambda a: P[np.abs(s - a) < .008].mean(0); u = mid(.18) - mid(.07); v = mid(.42) - mid(.30); u, v = u / np.linalg.norm(u), v / np.linalg.norm(v); up = max(tape(P, s, a, u) for a in np.arange(.11, .20, .01)); fo = max(tape(P, s, a, v) for a in np.arange(.29, .38, .01)); wr = min(tape(P, s, a, v) for a in np.arange(.44, .475, .005)); return up, fo, wr
def halves(z, k):
    """Upper arm at its fullest, seen from the side: how much lies behind the middle of the bone, how much in front."""
    E, _ = edges(z, k); P, s = z['P'][k].astype(float), z['s'][k]; return E

def ranges(pose='arm down', keep_out=True):
    """name: (lowest, highest, how many groups or arms). Those marked held_out never set a range; they test it."""
    G = [g for g in DATA['girths'] if not (keep_out and g.get('held_out'))]; R = {}
    def add(name, vals, room=ROOM): R[name] = (min(vals) * (1 - room), max(vals) * (1 + room), len(vals))
    add('round: forearm / upper arm tensed', [g['forearm'] / g['flexed'] for g in G if 'forearm' in g and 'flexed' in g]); add('round: wrist / forearm', [g['wrist'] / g['forearm'] for g in G if 'wrist' in g], .07); add('round: upper arm tensed / hanging', [g['flexed'] / g['relaxed'] for g in G if 'relaxed' in g], .02)
    add('round: upper arm tensed / chest', [g['flexed'] / g['chest'] for g in G if 'chest' in g and 'flexed' in g]); add('depth: back muscle / front muscle, arm at rest', [g['back_muscle'] / g['front_muscle'] for g in G if 'back_muscle' in g])
    S = [side(**{e: a[e] for e in ('fo', 'fi', 'uf', 'ub')}) for n, a in DATA['sides'].items() if n != '_' and a['pose'] == pose and not (keep_out and a.get('held_out'))]
    for name in S[0]: add('side: ' + name, [x[name] for x in S], .07)      # two widths, each read to about 5%
    R['curl: forearm bent / hanging'] = (.97, 1.08, 0); return R      # no source: a gripping forearm does not get thinner, so a loss beyond tape error is a fault of ours
def judge(vals, R, say=print):
    bad = []
    for k_, v in vals.items():
        lo, hi, n = R[k_]; ok = lo <= v <= hi; off = 0 if ok else (v / lo - 1 if v < lo else v / hi - 1); say(f"  {'ok   ' if ok else 'WRONG'} {k_:46s} {v:5.2f}   real {lo:.2f} to {hi:.2f}" + ('' if ok else f'   {abs(off) * 100:.0f}% too ' + ('small' if off < 0 else 'big')));
        if not ok: bad.append((k_, off))
    return bad
def girth_shares(g):
    o = {}
    if 'forearm' in g and 'flexed' in g: o['round: forearm / upper arm tensed'] = g['forearm'] / g['flexed']
    if 'wrist' in g: o['round: wrist / forearm'] = g['wrist'] / g['forearm']
    if 'relaxed' in g and 'flexed' in g: o['round: upper arm tensed / hanging'] = g['flexed'] / g['relaxed']
    if 'chest' in g and 'flexed' in g: o['round: upper arm tensed / chest'] = g['flexed'] / g['chest']
    if 'back_muscle' in g: o['depth: back muscle / front muscle, arm at rest'] = g['back_muscle'] / g['front_muscle']
    return o
def body(files, which=1, say=print):
    """files: the hanging arm first, then bends. which: +1 or -1, the arm to look at."""
    R = ranges(); Z = [np.load(f) for f in files]; k = lambda z: (z['on'] > .5) & (np.sign(z['rest'][:, 0]) == which); a, *b = Z; A = rounds(a, k(a)); B = [rounds(z, k(z)) for z in b]; top = B[int(np.argmax([x[0] for x in B]))]; say(f'hanging: upper arm {A[0]:.1f} cm round, forearm {A[1]:.1f}, wrist {A[2]:.1f}'); [say(f'bent, {os.path.basename(f)}: {x[0]:.1f}, {x[1]:.1f}, {x[2]:.1f}') for f, x in zip(files[1:], B)]
    vals = {'round: forearm / upper arm tensed': A[1] / top[0], 'round: wrist / forearm': A[2] / A[1], 'round: upper arm tensed / hanging': top[0] / A[0], 'curl: forearm bent / hanging': min(x[1] for x in B) / A[1]}; say('the arm, all through the curl'); bad = judge(vals, R, say)
    for f, z in zip(files[1:], b):
        e, bend = edges(z, k(z))
        if 75 < bend < 140: say(f'from the side, bent {bend:.0f} degrees'); bad += judge({'side: ' + n: v for n, v in side(**e).items()}, R, say)
    return bad
if __name__ == '__main__':
    if sys.argv[1] == 'people':
        R = ranges(); print('ranges, arm down'); [print(f'  {k_:48s} {a:.2f} to {b:.2f}   from {n or "reasoning, no source"}') for k_, (a, b, n) in R.items()]
        for g in DATA['girths']:
            if g.get('held_out'): print('kept out of the ranges:', g['who']); judge(girth_shares(g), R)
        for n, a in DATA['sides'].items():
            if n != '_': print(('kept out of the ranges: ' if a.get('held_out') else '(set the range) ') + n); judge({'side: ' + x: v for x, v in side(**{e: a[e] for e in ('fo', 'fi', 'uf', 'ub')}).items()}, ranges(a['pose']))
    else:
        bad = body(sys.argv[2:], int(os.environ.get('SIDE', 1))); print('\nfix first:', ', '.join(f'{n} ({o * 100:+.0f}%)' for n, o in sorted(bad, key=lambda x: -abs(x[1]))) or 'nothing')
