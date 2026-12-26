/**
 * What an old version of a page said, showed or offered that the new one doesn't (doors.mjs and the walks gathered it). Pure: two
 * gatherings in, a list out. Three answers: gone, reworded (something new says nearly the same), farther (still there, more taps away).
 */

/** The same line on another day or at another weight is the same line. */
export const flat = (s) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/\d+([.:,/]\d+)*/g, '0').replace(/[^\p{L}0%'°]+/gu, ' ').trim();

/** A line is held piece by piece, so one changed clause doesn't take the whole line with it. */
const pieces = (line) => line.replace(/^\[|\]$/g, '').split(/(?<=[.?!])\s+| [·|] |\n/).map((x) => x.trim()).filter((x) => /\p{L}{2}/u.test(x));

/** Everything met, once: { key, kind: 'says'|'button'|'link'|'fold'|'switch'|'field'|'picture'|'words', text, where, taps } @param {object} met */
export function things(met) {
  const got = new Map();
  const put = (kind, text, where, taps) => {
    const key = `${kind}: ${flat(text)}`;
    if (!flat(text)) return;
    const was = got.get(key);
    if (!was) got.set(key, { key, kind, text, where, taps });
    else if ((taps ?? 99) < (was.taps ?? 99)) Object.assign(was, { where, taps });
  };
  for (const v of met.doors ?? []) for (const p of v.places) {
    const where = `${v.who}: ${['the first screen', ...p.way].join(' > ')}`;
    const taps = p.way.length;
    for (const d of p.press) put(d.kind, d.name.slice(0, 160), where, taps);
    for (const l of p.words) if (!l.startsWith('[')) for (const x of pieces(l)) put('words', x, where, taps);
    for (const x of p.pictures) put('picture', x, where, taps);
    for (const s of p.says) for (const x of pieces(s)) put('says', x, where, taps);
  }
  for (const w of met.walks ?? []) {
    let near = '';
    for (const r of w.rows) {
      if (r.who === 'PICTURE') near = r.why;
      const where = `a workout, ${w.name}, ${Math.floor(r.s / 60)}:${String(r.s % 60).padStart(2, '0')}${near ? ` (${near})` : ''}`;
      if (r.who === 'IT SAYS') for (const x of pieces(r.what)) put('says', x, where);
      if (r.who === 'SCREEN') for (const l of r.shows) { const line = l.replace(/ \((below the screen|off to the side)\)$/, ''); if (line.startsWith('[')) put('button', line.slice(1, -1).slice(0, 160), where); else for (const x of pieces(line)) put('words', x, where); }
    }
  }
  for (const s of met.states ?? []) {
    const where = `${s.state}, ${s.size}`;
    for (const l of s.words) { const line = l.replace(/ \((below the screen|off to the side)\)$/, ''); if (line.startsWith('[')) put('button', line.slice(1, -1).slice(0, 160), where); else for (const x of pieces(line)) put('words', x, where); }
    for (const l of s.said ?? []) for (const x of pieces(l)) put('says', x, where);
  }
  return got;
}

const bag = (s) => new Set(flat(s).split(' '));
/** How much two lines share, 0 to 1. */
export function alike(a, b) { const x = bag(a), y = bag(b); let n = 0; for (const w of x) if (y.has(w)) n += 1; return (2 * n) / (x.size + y.size); }

const PRESSED = ['button', 'link', 'fold', 'switch', 'field'];
/** @returns {{gone: object[], reworded: object[], farther: object[], kept: number, fresh: number}} */
export function compare(oldMet, newMet) {
  const a = things(oldMet), b = things(newMet);
  const newWords = new Set([...b.values()].map((t) => flat(t.text)));
  const pressed = new Set([...b.values()].filter((t) => PRESSED.includes(t.kind)).map((t) => flat(t.text)));
  const oldWords = new Set([...a.values()].map((t) => flat(t.text)));
  const fresh = [...b.values()].filter((t) => !oldWords.has(flat(t.text)));
  const out = { gone: [], reworded: [], farther: [], kept: 0, fresh: fresh.length };
  for (const t of a.values()) {
    const there = b.get(t.key);
    if (there) { out.kept += 1; if (t.taps !== undefined && there.taps > t.taps && PRESSED.includes(t.kind)) out.farther.push({ ...t, now: there.taps, by: there.where }); continue; }
    if (PRESSED.includes(t.kind) ? pressed.has(flat(t.text)) : t.kind !== 'says' && newWords.has(flat(t.text))) { out.kept += 1; continue; }
    let best = null, share = 0;
    for (const n of fresh) { if ((n.kind === 'says') !== (t.kind === 'says')) continue; const s = alike(t.text, n.text); if (s > share) { share = s; best = n; } }
    (share >= 0.6 ? out.reworded : out.gone).push({ ...t, like: best?.text, share: Math.round(share * 100) / 100 });
  }
  return out;
}
