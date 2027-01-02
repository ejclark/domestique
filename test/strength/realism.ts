/**
 * Realism rules for the lift animations: what a real body and real gear can't
 * do, checked on what the page draws (the primitives of every frame), so one
 * set of rules covers every lift, the rep loop and the way-in loop (which
 * played backwards is the way out). Eric's words, Dec 24: "the shapes are
 * changing drastically, things are teleporting", elbows "bending in both
 * directions". Knees and elbows are joints.test.ts; the rest is here:
 *
 *   appears   nothing pops in or out, jumps, or changes color between two
 *             neighboring frames (1% of a rep or of a step apart)
 *   order     gear doesn't flip between in front of the body and behind it
 *   rigid     gear keeps its size and shape: it may move, turn, and look
 *             shorter along one axis as its handle points at you
 *   held      gear only moves when a hand (or the hips it sits on) moves it,
 *             and gear nobody holds rests on the floor or the bench
 *   detour    a limb hanging off a still shoulder or hip goes straight from one end of the
 *             rep to the other: a curl's elbow stays at the ribs, it doesn't swing out and back
 *   slide     a foot on the floor stays put until it lifts
 *   ankle     a foot points the way a foot can, never backward
 *   floor     nothing goes through the floor
 *   bench     the bench doesn't move
 *   inside    the lifter stays in the picture
 *
 * faults(move, engine) -> [{ rule, clip, at, what }], [] when all hold.
 * Pure over the engine modules passed in, so the same rules can be run on an
 * older checkout (that is how they were shown to fail: realism.test.ts).
 */
const FLOOR = 182;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const BODY = new Set(['body', 'far']);
const isBody = (p) => (p.k === 'cap' || p.k === 'circle') && BODY.has(p.c) && !p.stroke;
const isMark = (p) => p.k === 'text' || ['cyan', 'lime', 'amber', 'rule', 'ghost', 'bg'].includes(p.c);

/** A primitive's points (a rect: its corners). */
export function points(p) {
  if (p.k === 'cap') return [p.a, p.b];
  if (p.k === 'rect') return [[p.x, p.y], [p.x + p.w, p.y], [p.x + p.w, p.y + p.h], [p.x, p.y + p.h]];
  if (p.k === 'line' || p.k === 'poly') return p.pts;
  return [p.at];
}
/** What a primitive looks like apart from where it is: two of the same look can be the same thing. */
const look = (p) => [p.k, p.c, p.stroke ?? '', p.k === 'rect' ? '' : (p.w ?? ''), p.r ?? '', p.s ?? '', points(p).length].join('|');
const moved = (p, q) => { const a = points(p); const b = points(q); return Math.max(...a.map((x, i) => dist(x, b[i]))); };

/** Pairs each primitive of frame A with the nearest of the same look in frame B: { map: index A -> B (-1: gone), extra: B's new ones }. */
export function match(A, B) {
  const by = new Map();
  B.forEach((p, i) => { const k = look(p); if (!by.has(k)) by.set(k, []); by.get(k).push(i); });
  const pairs = [];
  A.forEach((p, i) => { for (const n of by.get(look(p)) ?? []) pairs.push([moved(p, B[n]), Math.abs(i - n), i, n]); });
  pairs.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  const map = A.map(() => -1);
  const used = new Set();
  for (const [, , i, n] of pairs) if (map[i] < 0 && !used.has(n)) { map[i] = n; used.add(n); }
  return { map, extra: B.map((_, i) => i).filter((i) => !used.has(i)) };
}

const box = (p) => { const q = points(p); const r = (p.r ?? (p.k === 'rect' || p.k === 'poly' ? 0 : p.w ?? 0) / 2); const x = q.map((a) => a[0]); const y = q.map((a) => a[1]); return [Math.min(...x) - r, Math.min(...y) - r, Math.max(...x) + r, Math.max(...y) + r]; };
const overlap = (p, q) => { const a = box(p); const b = box(q); return a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]; };
const name = (p) => `${p.k} ${p.s ? `"${p.s}"` : p.stroke ?? p.c}`;

/** How a piece of gear differs in shape from how it first looked, or null. */
export function warped(p, q) {
  const a = points(p); const b = points(q);
  if (p.k === 'rect') return Math.abs(p.w - q.w) > 0.5 || Math.abs(p.h - q.h) > 0.5 ? 'changed size' : null;
  if (p.k === 'poly' || (p.k === 'line' && a.length > 2)) {
    const side = (l) => l.map((x, i) => dist(x, l[(i + 1) % l.length]));
    const s = side(a); const t = side(b);
    const same = (x, y) => Math.abs(x - y) <= 0.03 * Math.max(x, y) + 0.05;
    if (a.length === 4 && p.k === 'poly') {
      const corner = (l) => Math.max(...l.map((o, i) => { const u = sub(l[(i + 1) % 4], o); const v = sub(l[(i + 3) % 4], o); return Math.abs((u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) || 1)); }));
      if (corner(b) > corner(a) + 0.05) return 'lost its square corners';
      // turned partly toward you, its thickness looks smaller; its face height can't change
      return [0, 1].some((i) => same(s[i], t[i]) && same(s[i + 2], t[i + 2])) ? null : 'changed size both ways';
    }
    return s.every((x, i) => same(x, t[i])) ? null : 'changed shape';
  }
  return null;
}

/** Nearest distance from a point to a primitive's drawn outline. */
function reach(pt, p) {
  const q = points(p);
  if (q.length === 1) return Math.max(dist(pt, q[0]) - (p.r ?? 0), 0);
  let best = Infinity;
  for (let i = 0; i < q.length - (p.k === 'poly' || p.k === 'rect' ? 0 : 1); i++) {
    const a = q[i]; const d = sub(q[(i + 1) % q.length], a); const l = d[0] ** 2 + d[1] ** 2 || 1;
    const t = Math.min(Math.max(((pt[0] - a[0]) * d[0] + (pt[1] - a[1]) * d[1]) / l, 0), 1);
    best = Math.min(best, dist(pt, [a[0] + d[0] * t, a[1] + d[1] * t]));
  }
  return best;
}

/** A foot's angle off its shin, in degrees the way the toes point (90 = flat under a straight leg, 0 = pointed). */
export function ankleOf(s, face) {
  const shin = sub(s.ankle, s.knee); const f = sub(s.toe, s.ankle);
  return (-Math.atan2(shin[0] * f[1] - shin[1] * f[0], shin[0] * f[0] + shin[1] * f[1]) * 180) / Math.PI * face;
}
export const ANKLE = [-15, 148];

/** The clips a lift plays: its rep and, when it has one, its way in. Each frame: { at, prims, j, load }. */
const ease = (x) => 0.5 - Math.cos(Math.PI * x) / 2; // as the page plays them: slow off each end
export function clips(m, { card, getin }, step = 0.01) {
  const out = [];
  const rep = [];
  for (let i = 0; i <= Math.round(1 / step); i++) {
    const t = ease(i * step); const j = card.jointsOf(m, t);
    const key = t < 0.5 ? 'start' : card.farCard(m);
    const h = (m.cards[key].hold ?? m.hold)(j, key, { loop: true });
    rep.push({ at: t, prims: card.scene(m, t, { mode: 'demo' }), j, load: [[...h.near, ...(h.over ?? [])], h.far] });
  }
  out.push({ clip: 'rep', frames: rep });
  const keys = getin.wayIn(m);
  if (keys) {
    const way = [];
    for (let i = 0; i <= Math.round((keys.length - 1) / step); i++) {
      const x = i * step; const at = Math.floor(x + 1e-9) + ease(x - Math.floor(x + 1e-9)); const f = getin.wayFrame(m, at);
      way.push({ at, prims: getin.wayScene(m, at), j: f.j, load: [f.near, f.far] });
    }
    out.push({ clip: 'way in', frames: way });
  }
  return out;
}

/** The most a point may travel between two frames 1% apart: a foot swung back onto a bench, the longest real move here, reaches 3.2. */
export const JUMP = 4;

/** Every rule on every clip of a lift; one fault a rule, thing and clip (the first frame it shows). */
export const faults = (m, engine) => judge(m, clips(m, engine), engine);

/** The rules on given clips (the controls in realism.test.ts plant a fault in one). */
export function judge(m, list, engine) {
  const bands = /band|face-pull/.test(m.id); // a band stretches: its line may change length
  const k = m.scale ?? 1;
  const out = [];
  const seen = new Set();
  const add = (rule, clip, at, what) => { const id = `${rule}|${clip}|${what}`; if (!seen.has(id)) { seen.add(id); out.push({ rule, clip, at: Number(at.toFixed(2)), what }); } };
  for (const { clip, frames } of list) {
    let first = frames[0].prims.map((p) => p); // each thing as it first looked, carried along by its matches
    const planted: Loose = {};
    if (clip === 'rep' && frames[0].j.view !== 'front') {
      const [a, b] = [frames[0].j, frames.at(-1).j];
      const free = (side) => [m.cards.start, m.cards[engine.card.farCard(m)]].some((c) => c.pose.arms[side].free); // raised toward you: judged by eye
      for (const side of ['near', 'far']) for (const [root, mid] of [['shoulder', 'elbow'], ['hip', 'knee']]) {
        if (dist(a[root], b[root]) > 3 || (mid === 'elbow' && free(side))) continue;
        const deg = (j) => { const d = sub(j[side][mid], j[root]); return (Math.atan2(d[1], d[0]) * 180) / Math.PI; };
        const off = (j) => ((deg(j) - deg(a) + 540) % 360) - 180;
        const [lo, hi] = [Math.min(0, off(b)) - 6, Math.max(0, off(b)) + 6];
        const out = frames.find((f) => off(f.j) < lo || off(f.j) > hi);
        if (out) add('detour', clip, out.at, `${side} ${mid} swings out and back`);
      }
    }
    frames.forEach((f, n) => {
      const say = (rule, what) => add(rule, clip, f.at, what);
      const j = f.j;
      if (f.prims.some((p) => isBody(p) && (box(p)[0] < 0 || box(p)[2] > 200 || box(p)[1] < 0))) say('inside', 'part of the lifter leaves the picture');
      if (n) {
        const A = frames[n - 1].prims; const B = f.prims;
        const { map, extra } = match(A, B);
        map.forEach((b, a) => {
          if (b < 0) say('appears', `${name(A[a])} vanishes`);
          else if (moved(A[a], B[b]) > JUMP * k) say('appears', `${name(A[a])} jumps`);
        });
        for (const b of extra) say('appears', `${name(B[b])} appears`);
        for (let a = 0; a < A.length; a++) for (let b = a + 1; b < A.length; b++) {
          if (map[a] < 0 || map[b] < 0 || map[a] < map[b] || isMark(A[a]) || isMark(A[b]) || isBody(A[a]) === isBody(A[b])) continue;
          if (overlap(A[a], A[b])) say('order', `${name(isBody(A[a]) ? A[b] : A[a])} flips past the body`);
        }
        const next = B.map((p) => p);
        map.forEach((b, a) => { if (b >= 0) next[b] = first[a]; });
        first = next;
        B.forEach((p, i) => {
          if (isBody(p) || isMark(p) || (bands && p.k === 'line')) return;
          const w = warped(first[i], p);
          if (w) say('rigid', `${name(p)} ${w}`);
        });
        // gear moves only with a hand or the hips
        f.load.forEach((L, s) => {
          const loose = (p) => !isBody(p) && !isMark(p) && !p.lever; const gear = L.filter(loose); const was = frames[n - 1].load[s].filter(loose);
          if (!gear.length || bands) return;
          const touch = (pt) => Math.min(...gear.map((p) => reach(pt, p)));
          const hand = Math.min(touch(j.near.wrist), touch(j.far.wrist));
          const M = gear.length === was.length ? Math.max(...gear.map((p, i) => (look(p) === look(was[i]) ? moved(p, was[i]) : 0))) : 0;
          const onHips = touch(j.hip) <= 16;
          if (M > 0.05 && hand > 7 && !onHips) say('held', `${s ? 'far' : 'near'} gear moves with no hand on it`);
          const low = Math.max(...gear.flatMap((p) => points(p).map((q) => q[1] + (p.r ?? 0))));
          const rests = low > FLOOR - 5 || (m.supports ?? []).some((b) => Math.abs(low - b.y) < 5);
          if (M <= 0.05 && hand > 7 && !onHips && !rests) say('held', `${s ? 'far' : 'near'} gear hangs in the air`);
          if (low > FLOOR + 2.5) say('floor', `${s ? 'far' : 'near'} gear goes through the floor`);
        });
        const legs = (l) => l.filter((p) => p.k === 'line' && p.c === 'kit' && p.w === 5 * k && points(p).some((q) => q[1] > FLOOR - 6));
        const [x, y] = [legs(A), legs(B)];
        if (x.length === y.length && x.some((p, i) => look(p) === look(y[i]) && moved(p, y[i]) > 0.01)) say('bench', 'the bench moves');
      }
      if (j.view === 'front') return;
      for (const side of ['near', 'far']) {
        const s = j[side]; const low = Math.max(s.toe[1], s.heel[1]);
        const a = ankleOf(s, j.face);
        if (a < ANKLE[0] || a > ANKLE[1]) say('ankle', `${side} foot points the wrong way`);
        if (low > FLOOR + 1) say('floor', `${side} foot goes through the floor`);
        if (Math.max(j.hip[1] + 9, s.knee[1] + 6, s.elbow[1] + 4.5) > FLOOR + 3.5) say('floor', `${side} limb goes through the floor`);
        const down = low >= FLOOR - 6; const at = s.toe[1] > s.heel[1] ? s.toe : s.heel; // the part standing on the floor
        if (!down) planted[side] = null;
        else if (!planted[side]) planted[side] = { toe: s.toe, heel: s.heel };
        else if (Math.min(dist(planted[side].toe, s.toe), dist(planted[side].heel, s.heel)) > 4 && at) say('slide', `${side} foot slides along the floor`);
      }
    });
  }
  return out;
}
