/**
 * What an old version of a page said, showed or offered that the new one doesn't (doors.mjs and the walks gathered it). Pure: two
 * gatherings in, a list out.
 */

/** The same line on another day or at another weight is the same line. */
export const flat = (s) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/\d+([.:,/]\d+)*/g, '0').replace(/[^\p{L}0%'°]+/gu, ' ').trim();

/** A line is held piece by piece, so one changed clause doesn't take the whole line with it. */
const pieces = (line) => line.replace(/^\[|\]$/g, '').split(/(?<=[.?!])\s+| [·|] |\n/).map((x) => x.trim()).filter((x) => /\p{L}{2}/u.test(x));

/** Everything met, once: { key, kind: 'says'|'button'|'link'|'fold'|'switch'|'field'|'picture'|'words', text, where, taps } @param {object} met */
export function things(met) {
  const got = new Map();
  const put = (kind, text, where, taps, door) => {
    const key = `${kind}: ${flat(text)}`;
    if (!flat(text)) return;
    const was = got.get(key);
    if (!was) got.set(key, { key, kind, text, where, taps, door });
    else if ((taps ?? 99) < (was.taps ?? 99)) Object.assign(was, { where, taps, door });
  };
  for (const v of met.doors ?? []) for (const p of v.places) {
    const where = `${v.who}: ${['the first screen', ...p.way].join(' > ')}`;
    const taps = p.way.length;
    const door = p.way.at(-1);
    for (const d of p.press) put(d.kind, d.name.slice(0, 160), where, taps, door);
    for (const l of p.words) if (!l.startsWith('[')) for (const x of pieces(l)) put('words', x, where, taps, door);
    for (const l of p.pictures) for (const x of pieces(l)) put('picture', x, where, taps, door);
    for (const x of p.drawn ?? []) if (/\p{L}{3}/u.test(x)) put('drawn', x, where, taps, door);
    for (const s of p.says) for (const x of pieces(s)) put('says', x, where, taps, door);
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
/**
 * gone: met nowhere in the new one. reworded: something new says nearly the same. farther: still there, more taps away.
 * unopened: it stood behind a door the new one still has and nobody opened there, so nothing is known.
 * @param {string[]} [code] every string in the new version's code (words.mjs): a gone line still in it may only be out of the walk's reach
 * @returns {{gone: object[], reworded: object[], farther: object[], unopened: object[], kept: number}}
 */
export function compare(oldMet, newMet, code = []) {
  const a = things(oldMet), b = things(newMet);
  const words = new Set([...b.values()].map((t) => flat(t.text)));
  const seen = new Set([...b.values()].filter((t) => t.kind !== 'picture').map((t) => flat(t.text))); // a picture's label is only heard by a screen reader: a word that stood on the screen isn't kept by it
  const pressed = [...b.values()].filter((t) => PRESSED.includes(t.kind));
  const pressable = new Set(pressed.map((t) => flat(t.text)));
  const opened = new Set((newMet.doors ?? []).flatMap((v) => v.places.map((p) => flat(p.way.at(-1) ?? ''))));
  const openedNames = [...opened], pressedNames = [...pressable];
  const near = (name, list) => list.has?.(flat(name)) || [...list].some((n) => alike(name, n) >= 0.6);
  const oldWords = new Set([...a.values()].map((t) => flat(t.text)));
  const fresh = [...b.values()].filter((t) => !oldWords.has(flat(t.text)));
  const held = code.map((c) => flat(c.replaceAll('…', ' 0 ')).split(' 0 ').map((x) => x.trim())).map((x) => ({ letters: x.join('').length, re: new RegExp(x.map((y) => y.replace(/[°%]/g, '.')).join('.*')) }));
  const inCode = (text) => { const t = flat(text); return held.some((h) => h.letters >= 0.6 * t.length && h.re.test(t)) || held.some((h) => h.re.source.includes(t)); }; // "… on the …" fits anything, so most of the line has to be there
  const doors = new Map(); // a door of the old one -> 'open', 'shut' or 'gone' in the new one
  const state = (d) => doors.get(d) ?? doors.set(d, near(d, openedNames) ? 'open' : near(d, pressedNames) ? 'shut' : 'gone').get(d);
  const out = { gone: [], reworded: [], farther: [], unopened: [], kept: 0 };
  for (const t of a.values()) {
    const there = b.get(t.key);
    if (there) { out.kept += 1; if (t.taps !== undefined && there.taps > t.taps && PRESSED.includes(t.kind)) out.farther.push({ ...t, now: there.taps, by: there.where }); continue; }
    if (PRESSED.includes(t.kind) ? pressable.has(flat(t.text)) : t.kind !== 'says' && (t.kind === 'picture' ? words : seen).has(flat(t.text))) { out.kept += 1; continue; }
    let best = null, share = 0;
    for (const n of fresh) { if ((n.kind === 'says') !== (t.kind === 'says')) continue; const s = alike(t.text, n.text); if (s > share) { share = s; best = n; } }
    if (share >= 0.6) { out.reworded.push({ ...t, like: best.text }); continue; }
    if (t.door && state(t.door) === 'shut') { out.unopened.push(t); continue; }
    out.gone.push({ ...t, inCode: inCode(t.text) });
  }
  return out;
}

/** What stood on the screen at each moment a walk names ("the set", "the rest"): a thing can live on in the app and still be gone from where it was needed. */
export function moments(met) {
  const got = new Map();
  for (const w of met.walks ?? []) {
    const up = new Map();
    for (const r of w.rows) {
      if (r.who === 'SCREEN') { for (const g of r.gone) up.delete(flat(g.line)); for (const l of r.shows) up.set(flat(l), l); }
      if (r.who !== 'PICTURE') continue;
      const key = `${w.name}: ${r.why.replace(/, \d+ of \d+, a second apart$/, '')}`;
      const at = got.get(key) ?? got.set(key, new Map()).get(key);
      for (const l of up.values()) for (const x of pieces(l.replace(/ \((below the screen|off to the side)\)$/, ''))) at.set(flat(x), x);
    }
  }
  return got;
}

/** Lines of a moment the new version doesn't show at the same moment, but does show somewhere. @returns {{moment: string, text: string}[]} */
export function moved(oldMet, newMet) {
  const a = moments(oldMet), b = moments(newMet);
  const somewhere = new Set([...things(newMet).values()].map((t) => flat(t.text)));
  return [...a].flatMap(([moment, lines]) => (b.has(moment) ? [...lines].filter(([k]) => !b.get(moment).has(k) && somewhere.has(k)).map(([, text]) => ({ moment, text })) : []));
}

/** On a set's or a rest's screen: a clock, a set's number, or the word itself is on it. */
const LIFTING = /^(done by\b|set \d+ of|rest$)/i;
/**
 * The short list to read first: words that stood on the screen in the middle of the workout and don't any more, though the app still has them. Live numbers and
 * single words are left out, a line counts once however many screens it left. The three short steps went this way twice (Dec 25): still in the code, still on the
 * page one at a time, and gone from the rest they were read in.
 * @returns {{text: string, where: string}[]}
 */
export function midway(oldMet, newMet) {
  const lifting = new Set([oldMet, newMet].flatMap((m) => [...moments(m)].filter(([, l]) => [...l.values()].some((x) => LIFTING.test(x))).map(([k]) => k)));
  const by = new Map();
  for (const { moment, text } of moved(oldMet, newMet)) if (lifting.has(moment) && !/\d/.test(text) && text.trim().includes(' ')) by.set(text, [...(by.get(text) ?? []), moment]);
  return [...by].map(([text, at]) => ({ text, where: at.join(', ') }));
}

const KINDS = { button: 'to press', link: 'to press', fold: 'to press', switch: 'to press', field: 'to press', says: 'said out loud', words: 'on the screen', picture: 'told of a picture', drawn: 'written in a drawing' };
/** Meant: somebody wrote a line for it, "what: why" (a list's dash in front is fine). @param {string} text @param {string[]} said */
export const meant = (text, said) => said.map((l) => /^(?:[-*] )?(.+?): (.+)$/.exec(l)).find((m) => m && (alike(text, m[1]) >= 0.6 || flat(text).includes(flat(m[1]))))?.[2];

/** For whoever releases: every loss nobody wrote a line for, the surest first. @param {string[]} [said] lines "what: why" @returns {string} */
export function report(before, after, said = []) {
  const r = compare(before, after, after.code);
  const here = moved(before, after).map((m) => ({ text: m.text, where: m.moment }));
  const open = r.gone.filter((g) => !meant(g.text, said));
  const line = (g) => `  ${g.text.slice(0, 160)}\n      was: ${g.where.slice(0, 140)}`;
  const part = (title, list, most = 60) => (list.length ? `\n${title} (${list.length})\n${list.slice(0, most).map(line).join('\n')}${list.length > most ? `\n  ... and ${list.length - most} more in met.json` : ''}\n` : '');
  const sure = open.filter((g) => !g.inCode);
  const first = midway(before, after).filter((m) => !meant(m.text, said));
  const by = (list, note) => [...new Set(Object.values(KINDS))].map((k) => part(`GONE, ${k}${note}`, list.filter((g) => KINDS[g.kind] === k))).join('');
  return `${sure.length} lost for sure (not in the code any more), ${open.length - sure.length} met on no screen though the code still has them, ${r.gone.length - open.length} said to be meant, ${r.reworded.length} reworded, ${r.kept} still there.
Every line here needs one line in the pull request, "what: why", or it comes back. On trial: this stops nothing.
${part('READ THESE FIRST: on the screen in the middle of a workout before, and not at that moment now', first, 40)}${by(sure, '')}${by(open.filter((g) => g.inCode), ', still in the code')}${part('STILL SOMEWHERE, but not at the moment it stood there', here, 80)}${part('MORE TAPS AWAY', r.farther.map((f) => ({ text: `${f.text} (${f.taps} taps, now ${f.now})`, where: f.where })))}
Not known: ${r.unopened.length} lines behind doors this walk left shut in the new version.${[...(before.trouble ?? []), ...(after.trouble ?? [])].map((t) => ` Trouble: ${t}.`).join('')}
`;
}
