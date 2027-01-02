#!/usr/bin/env node
/**
 * One command for the critics (ADR 0083, skill `critic`). Run it when a judged page changed and is about to ship:
 *
 *   node tools/critic/critic.mts                 walk the page; same screens and words as one that was read: nothing to do. Else: the prompts to hand out
 *   node tools/critic/critic.mts record          check the readers' answers and write the receipt (metrics/critic/rows/, a file each)
 *   node tools/critic/critic.mts answer K-3 2 "why it may ship"     one point the critics would stop at; on the lifting page a point raised
 *                                                again after a release takes --ask "<question for the owner>" or --his "<his decision>" (ADR 0113)
 *   node tools/critic/critic.mts missed "<what he found, reworded>" --kind layout [--caught]    a find of the owner's, against the last receipt
 *   node tools/critic/critic.mts score           what the critics catch of his finds, by kind
 *   ... --walked <dir>   judge a walk made elsewhere: nobody starts a browser from a shell, so `node tools/look/ask.mts critic` has GitHub walk (ADR 0103)
 *   ... --page ride.html (the lifting page without it)   --full (a whole reading, not a recheck)   --root <checkout> (judge another checkout)
 *
 * Cost: the walk is free (about 20 s). A whole reading is two fresh helpers, about 260,000 tokens; after a fix, one helper
 * rechecks (about 150,000), three times at most before the next whole reading. The ride page has three readers, about 430,000: the
 * ride, what stands where, and the coach's words by themselves. After a change only the one whose material changed reads again.
 */
import { createHash } from 'node:crypto';
import { appendFileSync, copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { check, filesOf, fingerprint, load, openStops } from './gate.mts';
import { bonesPrompt, glancePrompt, looksPrompt, recheckPrompt, talkPrompt } from './looks.mts';
import { ASKED, HIS, repeats, settled, shippedOf } from './repeat.mts';
import { codeHash, walk } from './walk.mts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const KINDS = ['missing', 'words', 'layout', 'timing', 'flow', 'teaching', 'idea'];
const MOST_RECHECKS = 3;
/** Percent of a page's phrases that differ before the whole of it is read again. */
const BIG = 20;
const MOST_GLANCES = 11;
const LIFT = 'strength.html';
const sha = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16);
const read = (f) => readFileSync(f, 'utf8');
const asks = (page) => load(ROOT).screens[page]?.repeats === 'ask';

/**
 * What a walk showed and said, as one hash each: the words, and the pictures without their codes, and on the ride page the talk of
 * several rides.
 */
export function signature(rows, text, talk = null) {
  const looks = sha(rows.filter((r) => r.who === 'PICTURE').map((r) => r.look).join(' '));
  return { walk: sha(text), looks, ...(talk === null ? {} : { talk: sha(talk.replace(/\n\(The end\. The code is \w+\.\)\s*$/, '')) }) };
}

/** What stood on the screen in a walk: every phrase, live numbers left out (a target, 212–240 W or under 110 W, is not one), and which of them stayed a while. */
function phrases(text, flash, live) {
  const plain = (p) => { const q = p.trim().replace(/\d+:\d\d/g, '#'); if (!live) return q.replace(/ \((below the screen|off to the side)\)$/, '').replace(/\b\d+ min (early|late|behind|over)\b/g, '# min $1'); return /\d–\d|×|\b(under|over|about|to) \d/i.test(q) && !/\b(left|now|avg)\b/i.test(q) ? q : q.replace(/\d[\d.]*|--/g, '#'); };
  const all = new Set();
  const brief = new Set();
  for (const l of text.split('\n')) {
    const on = /^\d+:\d\d  ON SCREEN NOW[^:]*: (.*)/.exec(l);
    if (on) on[1].split(' | ').forEach((p) => all.add(plain(p)));
    if (/^\d+:\d\d  GONE AGAIN/.test(l)) for (const m of l.matchAll(/"(.*?)" after ([\d.]+) s/g)) if (Number(m[2]) < flash) brief.add(plain(m[1]));
  }
  return { all, stayed: [...all].filter((p) => !brief.has(p)) };
}

/** How the lifting page is held against its last walk (alike). */
export const LIFT_LIKE = { flash: 1, live: false };

/**
 * Did two walks of the ride show the same? Its clock and its legs never fall twice on the same half second, so the same page gave another
 * hash every time and "nothing changed" was never free. Compared phrase by phrase, and one that flashed by in one walk and stayed in the other is no change.
 * The lifting page has no legs and no live readings, only a clock: there every other number counts, and only what flashes for less than a second may differ.
 * Where a line stands is the pictures' business: their hash holds every box to the pixel.
 */
export function alike(was, is, { flash = 4, live = true }: { flash?: number; live?: boolean } = {}) {
  const [a, b] = [phrases(was, flash, live), phrases(is, flash, live)];
  return a.stayed.every((p) => b.all.has(p)) && b.stayed.every((p) => a.all.has(p));
}

/** A line that only says "wait": how long it stands is the machine's doing. It stood 1.0 to 1.5 s on one and the same version (Dec 30), and was most of what differed. */
export const WAITING = ['Reading your workouts'];

/**
 * Do several walks of one version, taken together, show what the read one did? No two walks of a page fall quite alike: of 45 pairs on the lifting page, each of
 * one version, a third differed (Dec 30). So a phrase counts as new only when every walk shows it, and as gone only when none does. A change is in every walk:
 * all 1,101 pairs of versions of it that differed walk by walk still did.
 * @param was the walk that was read */
export function alikeIn(was: string, walks: string[], ride: boolean) {
  const { gone, come } = unlike(was, walks, ride);
  return !gone.length && !come.length && (ride || (walks.some((w) => saidAlike(was, w)) && walks.some((w) => stoodAlike(was, w))));
}

/** What no walk explains: phrases of the read walk that none of these shows, and new ones that all of them do; and what only some showed. */
export function unlike(was, walks, ride) {
  const o = ride ? { flash: 4, live: true } : LIFT_LIKE;
  const a = phrases(was, o.flash, o.live), all = walks.map((w) => phrases(w, o.flash, o.live));
  const waits = (p) => WAITING.includes(p) && a.all.has(p); // one that turns up new is a change like any other
  const fresh = (b) => b.stayed.filter((p) => !a.all.has(p));
  return {
    gone: a.stayed.filter((p) => !waits(p) && !all.some((b) => b.all.has(p))),
    come: fresh(all[0]).filter((p) => all.every((b) => b.stayed.includes(p))),
    odd: [...new Set(all.flatMap(fresh))].filter((p) => !all.every((b) => b.stayed.includes(p))),
  };
}

/**
 * The reading these walks of one version may stand on: the newest whose words they show together, and whose pictures, talk and spoken lines one of them shows by itself.
 * @param kept what a reading's walk said
 */
export function standsOn(rows: Loose[], page: string, walks: {sig: Loose, text: string}[], kept: (id: string) => string|null) {
  const twice = new Set(rows.filter((r) => r.kind !== 'same').map((r) => r.id).filter((id, i, all) => all.indexOf(id) !== i)); // an old number that two readings share: whose answers are they?
  return rows.filter((r) => {
    if (r.page !== page || r.kind === 'same' || twice.has(r.id)) return false;
    const was = kept(r.id)?.split('\nROOM ON THE SCREEN')[0], ride = r.talk !== undefined;
    const whole = walks.filter((w) => ['unseen', 'looks', 'talk'].every((k) => w.sig[k] === r[k]));
    return whole.some((w) => w.sig.walk === r.walk) || (Boolean(was) && whole.some((w) => ride || saidAlike(was, w.text)) && alikeIn(was, walks.map((w) => w.text), ride));
  }).at(-1) ?? null;
}

/** What is said and done in a walk, clock times left out: every line, and how often. */
const spokenIn = (text) => {
  const m = new Map();
  for (const l of text.split('\n')) {
    const [, who, what] = /^\d+:\d\d  ([A-Z][A-Z ]+?)(?: \([^)]*\))?: (.*)/.exec(l) ?? [];
    if (who && !/^(ON SCREEN NOW|GONE|PICTURE)/.test(who)) { const k = `${who}: ${what.replace(/\d+:\d\d/g, '#')}`; m.set(k, (m.get(k) ?? 0) + 1); }
  }
  return m;
};

/** Were the same lines spoken, each as often? A page whose talk has no reader of its own owes one to any line that came or went. */
export function saidAlike(was, is) {
  const [a, b] = [spokenIn(was), spokenIn(is)];
  return a.size === b.size && [...a].every(([k, n]) => b.get(k) === n);
}

/** Seconds a line may stand longer or shorter from one walk to the next, on the same page. */
const STAY = 2;
/** Did every line that went again stand about as long? How long there was to read something is what a reader judges, and no hash holds it. */
export function stoodAlike(was, is) {
  const longest = (text) => {
    const m = new Map();
    for (const l of text.split('\n')) if (/^\d+:\d\d  GONE AGAIN/.test(l)) for (const [, what, s] of l.matchAll(/"(.*?)" after ([\d.]+) s/g)) { const k = what.replace(/\d+:\d\d/g, '#'); m.set(k, Math.max(m.get(k) ?? 0, Number(s))); }
    return m;
  };
  const [a, b] = [longest(was), longest(is)];
  return [...a].every(([k, s]) => !b.has(k) || Math.abs(b.get(k) - s) <= STAY);
}

/** What every picture of a walk shows, a short hash each, kept with the receipt so the next reader opens only what changed. */
export const shotsOf = (rows) => rows.filter((r) => r.who === 'PICTURE').map((r) => r.look.slice(0, 8));

/** The pictures that show something the version before never showed. */
export const redrawn = (rows, was) => { const old = new Set(was ?? []); return was ? rows.filter((r) => r.who === 'PICTURE' && !old.has(r.look.slice(0, 8))).map((r) => r.what) : []; };

/**
 * The pictures a reader of a change opens: those that show something else than before, those beside a line that came, and the neighbours of each.
 * Nine releases in a row changed none or one of 37, and every reader opened them all (Dec 29). All of them when it isn't known what the version
 * before showed, when nothing visible explains the change, or when over half would be opened anyway.
 * @param rows the walk @param was shotsOf the version before @param text walk.txt @param come lines new in it
 */
export function touched(rows: Loose[], was: string[]|undefined, text: string, come: string[]) {
  const names = rows.filter((r) => r.who === 'PICTURE').map((r) => r.what), now = shotsOf(rows);
  if (!was) return names;
  const old = new Set(was), hit = new Set<number>(now.flatMap((h, i) => (old.has(h) ? [] : [i])));
  const lines = text.split('\n'), fresh = new Set(come), pic = (l) => names.findIndex((n) => /  PICTURE\b/.test(l) && l.includes(n));
  lines.forEach((l, i) => {
    if (/^\d+:\d\d  GONE AGAIN/.test(l) || !fresh.has(l.replace(/^\d+:\d\d  /, ''))) return; // how long a line stood never falls twice alike, and the reader has it in words
    const after = lines.slice(i).map(pic).find((k) => k >= 0);
    if (after !== undefined) hit.add(after);
  });
  const open = new Set([...hit].flatMap((i) => [i - 1, i, i + 1]).filter((i) => i >= 0 && i < names.length));
  return !open.size || open.size > names.length / 2 ? names : names.filter((_, i) => open.has(i));
}

/** Which readers a change needs, on a page whose talk is read by itself. @param was the receipt it came from @param seen the screens showed the same */
export const needed = (sig: Loose, was: Loose, seen: boolean) => (sig.talk === undefined ? ['recheck'] : [...(seen && sig.looks === was.looks ? [] : ['recheck']), ...(sig.talk === was.talk ? [] : ['talk'])]);

/**
 * Who settles a point raised before: the reader who gets the same material again. A reader of pictures asked about a line of another
 * ride called it gone, because it stood nowhere in what it read (Dec 25). A point whose reader isn't needed still stands, unread.
 * @param who the readers of this round
 */
export const settles = <S extends {by?: string, moment?: string}>(stops: S[], who: string[]) => {
  const by = (s: S) => (s.by === 'talk' || /^TALK\b/.test(s.moment) ? 'talk' : 'recheck');
  return { recheck: stops.filter((s) => by(s) === 'recheck'), talk: stops.filter((s) => by(s) === 'talk'), stand: stops.filter((s) => !who.includes(by(s))) };
};

/** The pictures a glance is asked about: one of each moving strip, spread over the walk. */
export function glances(rows, most = MOST_GLANCES) {
  const all = rows.filter((r) => r.who === 'PICTURE' && !/, [2-9] of \d/.test(r.why)).map((r) => r.what);
  return all.length <= most ? all : Array.from({ length: most }, (_, i) => all[Math.round((i * (all.length - 1)) / (most - 1))]);
}

/** The pictures that show where things stand: one of each strip, and not the ones where only a number has moved. */
export const stills = (rows) => rows.filter((r) => r.who === 'PICTURE' && !/, [2-9] of \d|just after Resume|the second interval|(over|under) the target/.test(r.why)).map((r) => r.what);

/** What the walk of the lifting page doesn't show: a flat figure stands in for the 3D lifter, and a sound is only named. When one of these changed, "nothing changed" is not ours to say. */
const UNSEEN = /lifter3d|\.glb$|\.(mp3|wav|ogg)$/;
export const unseen = (root, files) => sha(files.filter((f) => UNSEEN.test(f)).map((f) => `${f} ${sha(readFileSync(join(root, f)))}`).join('\n')).replace('2b9d121200a35f63', 'b969c4748ae95ead'); // the move to TypeScript (ADR 0153) changed their words and none of their running code

/** The lines of a ride's walk that show a phrase the version before never showed. Line by line the clock makes nearly all of them new. */
export function newOnes(was, is) {
  const had = phrases(was, 4, true).all;
  return is.split('\n').filter((l) => /^\d+:\d\d  ON SCREEN NOW/.test(l) && [...phrases(l, 4, true).all].some((p) => !had.has(p))).map((l) => l.replace(/^\d+:\d\d  /, ''));
}

/** How much of what stood on the screen differs between two walks, in percent of their phrases. Not by lines: the ride's clock and legs make 15% of those new in the same version. */
export function share(was, is) {
  const [a, b] = [phrases(was, 4, true), phrases(is, 4, true)];
  const apart = a.stayed.filter((p) => !b.all.has(p)).length + b.stayed.filter((p) => !a.all.has(p)).length;
  return Math.round((100 * apart) / Math.max(1, a.stayed.length + b.stayed.length));
}

/**
 * How this version gets judged, going by the receipts of its page so far. seen: did that receipt's walk show the same, where the words never fall twice alike?
 * far: how much of the page (percent) differs from the whole reading nearest to it. With that known, size decides when the whole page is read again and not a count:
 * on the ride page every whole reading of a small change named the points of the one before (docs/critics.md). It measures from a whole reading, so small steps add up.
 */
export function modeFor(rows, page, sig, full = false, seen: (...a: any[]) => any = () => false, far = null) {
  const mine = rows.filter((r) => r.page === page);
  const same = mine.filter((r) => r.kind !== 'same' && r.unseen === sig.unseen && r.looks === sig.looks && r.talk === sig.talk && (r.walk === sig.walk || seen(r.id))).at(-1);
  if (same) return { kind: 'same', of: same };
  const judged = mine.filter((r) => r.kind !== 'same');
  const whole = judged.map((r) => r.kind).lastIndexOf('full');
  const due = far ? far(judged.filter((r) => r.kind === 'full')) >= BIG : judged.length - 1 - whole >= MOST_RECHECKS;
  if (full || whole < 0 || due) return { kind: 'full' };
  return { kind: 'recheck', of: judged };
}

/**
 * No two walks fall quite alike, so up to this many are held together against each reading (alikeIn), half a minute each, and it stops at the first that settles it.
 * Measured on walks of one and the same version (Dec 30): lifting settles in one 83 times of 100, in two 98; the ride 31, 63, 81, 91, then 6 of 6 in five.
 */
export const WALKS = { lift: 3, ride: 5 };
/** How run() begins when one more free walk may save a reader; ask.mts then asks for it by itself. */
export const AGAIN = 'Not sure yet:';

/** What a person meets differently from one walk to the next: lines that went (-) and came (+), the clock times left out. */
export function changed(was, is) {
  const lines = (t) => t.split('\n').map((l) => l.replace(/^\d+:\d\d  /, '')).filter(Boolean);
  const [a, b] = [lines(was), lines(is)];
  const count = (l) => l.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map());
  const only = (l, other) => { const left = count(other); return l.filter((x) => { const n = left.get(x) ?? 0; if (n) left.set(x, n - 1); return !n; }); };
  return { gone: only(a, b), come: only(b, a) };
}

/** The version this one came from: of those judged, the one whose walk differs least. Several builders judge side by side, so the last row may be somebody else's. */
export function closest(judged, walkOf, now, apart = (was, is) => { const d = changed(was, is); return d.gone.length + d.come.length; }) {
  const far = (r) => { const t = walkOf(r.id); return t ? apart(t, now) : Infinity; };
  return judged.map((r) => ({ r, d: far(r) })).sort((x, y) => x.d - y.d)[0].r;
}

/** Readers write p02 as often as p02.png. */
const bare = (name) => name.replace(/\.png$/, '');
const HURTS = ['stops', 'slows', 'small'];
/** What has to be answered before it ships: what would stop a person, and whatever the change made worse. */
const BLOCKS = ['stops', 'worse'];

/**
 * Did this reader really look? @param raw the answer file @param codes picture name (as the reader knew it) to the hash of its code
 * */
export function readAnswer(raw: string, codes: Record<string, string>, hash: (picture: string, code: string) => string): {ok: boolean, why: string[], findings: Loose[], before: Loose, worse?: object[]|null} {
  let a;
  try { a = JSON.parse(raw); } catch { return { ok: false, why: ['the answer is not JSON'], findings: [], before: {}, worse: null }; }
  const why = [];
  const given = Object.fromEntries(Object.entries(a.codes ?? {}).map(([n, c]) => [bare(n), c]));
  const wrong = Object.entries(codes).filter(([name, h]) => !given[bare(name)] || hash(name, given[bare(name)]) !== h).map(([n]) => n);
  if (wrong.length) why.push(`never opened, or misread the code in: ${wrong.join(', ')}`);
  const findings = Array.isArray(a.findings) ? a.findings : [];
  const bad = findings.filter((f) => !f.what || !f.moment || !HURTS.includes(f.hurts) || !f.seen);
  if (bad.length) why.push(`${bad.length} finding(s) without moment, what, hurts (${HURTS.join(', ')}) or seen`);
  if (!Array.isArray(a.findings)) why.push('no findings list');
  return { ok: !why.length, why, findings, before: a.before ?? {}, worse: Array.isArray(a.worse) ? a.worse : null };
}

/** Did the glance reader report the picture spoilt on purpose? */
export const sawTheControl = (findings, name) => findings.some((f) => String(f.moment).includes(bare(name)) && /cover|block|grey|gray|box|hid|panel|rectangle|obscur|blank/i.test(`${f.what} ${f.seen}`));

/** Named after what was read, not counted up: two branches can't both take the next number. Read the same version again: -2, -3. @param print the page's fingerprint */
export function idFor(rows: {id: string}[], print: string) {
  const base = `K-${print.slice(0, 8)}`, taken = new Set(rows.map((r) => r.id));
  for (let n = 1; ; n += 1) { const id = n === 1 ? base : `${base}-${n}`; if (!taken.has(id)) return id; }
}

/** One folder per version, so two can be judged side by side. */
const home = (page, print) => join(tmpdir(), 'domestique-critic', `${page.replace('.html', '')}-${print}`);
const add = (root, row) => {
  mkdirSync(join(root, 'metrics/critic/rows'), { recursive: true });
  writeFileSync(join(root, `metrics/critic/rows/${row.id}${row.stop ? `.${row.stop}` : ''}.json`), `${JSON.stringify({ ...row, made: new Date().toISOString() })}\n`);
};

/** A walk made on another machine, if it was of exactly this version. */
export function takeWalk(from: string, dir: string, page: string, now: string) {
  const was = existsSync(join(from, 'walked.json')) ? JSON.parse(read(join(from, 'walked.json'))) : {};
  if (was.page !== page || was.fingerprint !== now) throw new Error(`that walk is of ${was.page ?? 'nothing'} (${was.fingerprint ?? 'no version'}), and this is ${page} (${now}): ask for a walk of this commit`);
  cpSync(from, dir, { recursive: true });
}

/**
 * Walk the page (or take a walk made elsewhere) and hold it against every reading so far.
 * */
export async function hold({ root, ledger, page, full = false, walked, dir = null }: {root: string, ledger: string, page: string, full?: boolean, walked?: string, dir?: string|null}): Promise<{mode: {kind: string, of?: Loose}, seen: Loose[], sig: Loose, sections: string[], dir: string, now: string, spoken: string|null, kept: (id: string) => string|null, showed: Function, text: string}> {
  const s = load(ROOT).screens[page], { rows } = load(ledger);
  const now = fingerprint(root, page, s.also);
  dir ??= home(page, now);
  if (walked) takeWalk(walked, dir, page, now);
  else await walk({ root, out: dir, as: s.walk, size: s.size, onLaptop: Boolean(s.laptop) && existsSync(join(root, 'tools/local/serve.mts')) });
  const seen = read(join(dir, 'walk.jsonl')).trim().split('\n').map((l) => JSON.parse(l));
  const broke = seen.find((r) => r.who === 'PAGE ERROR');
  if (broke) throw Object.assign(new Error(`the page threw during the walk, fix that first: ${broke.what}`), { page: true });
  const spoken = existsSync(join(dir, 'talk.txt')) ? read(join(dir, 'talk.txt')) : null;
  const sig = { ...signature(seen, read(join(dir, 'walk.txt')), spoken), ...(spoken === null && { unseen: unseen(root, filesOf(root, page, s.also)) }) };
  const kept = (id) => (existsSync(join(ledger, `metrics/critic/${id}.txt`)) ? read(join(ledger, `metrics/critic/${id}.txt`)) : null);
  const text = read(join(dir, 'walk.txt'));
  const showed = (id) => { const was = (kept(id) ?? '').split('\nROOM ON THE SCREEN')[0]; return spoken !== null ? alike(was, text) : alike(was, text, LIFT_LIKE) && saidAlike(was, text) && stoodAlike(was, text); };
  const far = (whole) => Math.min(...whole.map((r) => kept(r.id)).filter(Boolean).map((was) => share(was.split('\nROOM ON THE SCREEN')[0], text)));
  const sections = [...new Set(seen.flatMap((r) => r.sections ?? []))].sort();
  return { mode: modeFor(rows, page, sig, full, showed, s.whole === 'by size' ? far : null), seen, sig, text, sections, dir, now, spoken, kept, showed };
}

/**
 * The reading a change is held against. A page judged by size (screens.json) gets one reader for a small change, and that is enough only when the reader is told
 * which pictures the change drew differently: one who wasn't called a planted fault small, and small holds nothing back (Dec 30, ADR 0094). So where that
 * reading kept no picture hashes (`shots`), the whole page is read, and that keeps them for the next.
 */
export function heldTo(judged, { kept, sig, text, heard, ride, bySize }) {
  // the ride's clock and legs make noise of their own, so there phrases decide, and among equals the newest that said and showed the same
  const like = (r) => Number(r.talk === sig.talk) + Number(r.looks === sig.looks);
  const of = ride ? closest(judged.map((r, i) => ({ r, i })).sort((x, y) => like(y.r) - like(x.r) || y.i - x.i).map((x) => x.r), kept, text, (was, is) => share(was.split('\nROOM ON THE SCREEN')[0], is)) : closest(judged, kept, heard);
  return bySize && !of.shots?.length ? { kind: 'full', of: undefined } : { kind: 'recheck', of };
}

/** Walk the page: the same as one that was read, or the prompts. */
async function run({ root, ledger, page, full, at, walked }) {
  const { screens, rows } = { screens: load(ROOT).screens, rows: load(ledger).rows };
  const s = screens[page];
  if (!s?.walk) throw new Error(`${page} has no walk (tools/critic/screens.json)`);
  const print = fingerprint(root, page, s.also);
  const had = rows.filter((r) => r.page === page && r.fingerprint === print).at(-1);
  if (had && !full) {
    const open = openStops(had, rows);
    return `${page} as it stands has a receipt (${had.id}). ${open.length ? `Still to answer:\n${open.map((x) => `  ${x.n}. ${x.moment}: ${x.what}`).join('\n')}` : 'Nothing to do.'}`;
  }
  const { mode, seen, sig, text, sections, dir, now, spoken, kept, showed } = await hold({ root, ledger, page, full, walked });
  const file = join(dir, 'walks.json'), walks = [...(existsSync(file) ? JSON.parse(read(file)) : []), { sig, text }]; // every walk of this version so far: no two fall quite alike
  writeFileSync(file, JSON.stringify(walks));
  const of = standsOn(rows, page, walks, kept);
  if (of) {
    const open = openStops(of, rows);
    return `Every word and picture of the walk is as it was at ${of.id}. Nothing to write down: GitHub's check walks it too, and clears it (tools/critic/same.mts).${open.length ? ` Still to answer there:\n${open.map((x) => `  ${x.n}. ${x.moment}: ${x.what}`).join('\n')}` : ''}`;
  }
  if (mode.kind === 'same') mode.kind = 'full'; // like one whose number two readings share: nobody can say which
  const ship = true; // this version is about to go out: what the owner has settled is no finding, and a breach of it is one
  const pictures = seen.filter((r) => r.who === 'PICTURE');
  const heard = `${read(join(dir, 'walk.txt'))}\nROOM ON THE SCREEN\n${read(join(dir, 'sizes.txt'))}`;
  if (mode.kind === 'recheck') Object.assign(mode, heldTo(mode.of, { kept, sig, text, heard, ride: spoken !== null, bySize: s.whole === 'by size' }));
  const job: Job = { page, at, kind: mode.kind, of: mode.of?.id, fingerprint: now, ...sig, shots: shotsOf(seen), sections, readers: {} };
  const set = (name, prompt, codes, extra = {}) => {
    writeFileSync(join(dir, `${name}.json`), '{}');
    writeFileSync(join(dir, `${name}.md`), prompt);
    job.readers[name] = { codes, asked: (before[name] ?? []).map((x) => String(x.n)), ...extra };
  };
  const codes = Object.fromEntries(pictures.map((r) => [r.what, r.code]));
  const names = pictures.map((r) => r.what);
  const all = s.readers ?? ['looks', 'glance'];
  const who = mode.kind === 'recheck' ? needed(sig, mode.of, showed(mode.of.id)) : all;
  const before = mode.kind === 'recheck' ? settles(mode.of.stops ?? [], who) : settles([], who);
  job.stand = before.stand.map((x) => x.n);
  if (who.includes('recheck')) {
    const d = changed(kept(mode.of.id) ?? '', heard);
    writeFileSync(join(dir, 'changed.txt'), `GONE SINCE THE VERSION BEFORE\n${d.gone.join('\n')}\n\nNEW IN THIS VERSION\n${d.come.join('\n')}\n`);
    const open = touched(seen, mode.of.unseen === sig.unseen ? mode.of.shots : undefined, text, spoken === null ? d.come : newOnes(kept(mode.of.id) ?? '', text));
    set('recheck', recheckPrompt({ as: s.walk, ship, dir, pictures: open, alike: names.length - open.length, redrawn: redrawn(seen, mode.of.shots), out: join(dir, 'recheck.json'), before: before.recheck }), Object.fromEntries(open.map((n) => [n, codes[n]])));
  }
  if (who.includes('looks')) set('looks', looksPrompt({ as: s.walk, ship, dir, pictures: names, out: join(dir, 'looks.json') }), codes);
  if (who.includes('bones')) {
    const still = stills(seen);
    set('bones', bonesPrompt({ ship, dir, pictures: still, out: join(dir, 'bones.json') }), Object.fromEntries(still.map((n) => [n, codes[n]])));
  }
  if (who.includes('glance')) {
    const picked = [...glances(seen), 'control.png'].map((n) => [n, sha(n + now)]).sort((a, b) => (a[1] < b[1] ? -1 : 1));
    mkdirSync(join(dir, 'glance'), { recursive: true });
    const every = { ...codes, 'control.png': seen.find((r) => r.what === 'control.png').code };
    const names2: Loose = {}, codes2: Loose = {};
    picked.forEach(([n], i) => { const as = `p${String(i + 1).padStart(2, '0')}.png`; copyFileSync(join(dir, n), join(dir, 'glance', as)); names2[as] = n; codes2[as] = every[n]; });
    set('glance', glancePrompt({ as: s.walk, dir: join(dir, 'glance'), pictures: Object.keys(names2), out: join(dir, 'glance.json') }), codes2, { names: names2 });
  }
  if (who.includes('talk')) set('talk', talkPrompt({ dir, ship, before: before.talk, out: join(dir, 'talk.json') }), { 'talk.txt': seen.find((r) => r.what === 'talk.txt').code });
  writeFileSync(join(dir, 'heard.txt'), heard);
  writeFileSync(join(dir, 'job.json'), JSON.stringify(job, null, 1));
  const plain = existsSync(join(dir, 'asked.json')) ? JSON.parse(read(join(dir, 'asked.json'))) : []; // what a script can answer comes before anybody is paid to read (ADR 0132)
  const more = WALKS[s.walk] - walks.length;
  return [...(more > 0 && !full ? [`${AGAIN} ${walks.length} walk(s) of this version so far, and up to ${WALKS[s.walk]} are held together: walk it again first, that is free.`] : []), ...(plain.length ? [`Mend these first, a script saw them and the release check stops on them (tools/critic/questions.mts):`, ...plain.map((b) => `  ${b.q}, at ${b.s} s${b.state ? ` (${b.state})` : ''}: ${b.what}`)] : []), `${page} changed on screen or in words. ${['', 'One', 'Two', 'Three'][Object.keys(job.readers).length]} fresh helper(s), each with this and nothing else (no brief, no opinion):`,
    ...Object.keys(job.readers).map((n) => `  Read ${join(dir, `${n}.md`)} and do exactly what it says.`), `Then: node tools/critic/critic.mts record${page === LIFT ? '' : ` --page ${page}`}`].join('\n');
}

/**
 * The newest reading of a page, in a file both of two changes that alter how it looks have to write. So those two do clash, and the second one meets
 * the first before it merges, not after. A change nobody can see writes nothing here and clashes with none.
 */
const newest = (root, page, id) => {
  mkdirSync(join(root, 'metrics/critic/newest'), { recursive: true });
  writeFileSync(join(root, `metrics/critic/newest/${page.replace('.html', '')}.txt`), `${id}\n`);
};

/** What a reader was given: the codes in the pictures, the old points asked about, and for the glance each picture's own name. */
type Asked = { codes: Record<string, string>, asked?: string[], names?: Record<string, string> };
/** A reading under way, as job.json keeps it: of: the reading it is held against, stand: old points nobody reads this time. The walk's own hashes (signature) go along. */
type Job = { page: string, at: string, kind: string, of?: string, fingerprint: string, shots: string[], sections: string[], readers: Record<string, Asked>, stand?: number[] };
/** Check the answers, then write the receipt, everything found, and what has to be answered. */
function record({ root, ledger, page, at }) {
  const dir = home(page, fingerprint(root, page, load(ROOT).screens[page].also));
  if (!existsSync(join(dir, 'job.json'))) throw new Error(`${page} as it stands was never walked, or changed since: start again without "record"`);
  const job: Job = JSON.parse(read(join(dir, 'job.json')));
  const found = [];
  const { rows } = load(ledger);
  const still = (name, n) => {
    const was = rows.find((x) => x.id === job.of)?.stops?.find((x) => String(x.n) === String(n));
    if (was) found.push({ by: was.by ?? name, moment: was.moment, what: was.what, hurts: 'stops', seen: `still there since ${job.of}`, was: was.n });
  };
  for (const n of job.stand ?? []) still('nobody', n);
  for (const [name, r] of Object.entries(job.readers)) {
    const hash = (n, code) => codeHash(r.names?.[n] ?? n, code);
    const a = readAnswer(read(join(dir, `${name}.json`)), r.codes, hash);
    if (!a.ok) throw new Error(`${name} didn't do the job: ${a.why.join('; ')}. Give it to a fresh helper again.`);
    const open = (r.asked ?? []).filter((n) => !/^(still|gone)$/.test(a.before[n]));
    if (open.length) throw new Error(`${name} didn't say of point ${open.join(', ')} whether it is still there. Give it to a fresh helper again.`);
    if (r.names) {
      const control = Object.keys(r.names).find((n) => r.names[n] === 'control.png');
      if (!sawTheControl(a.findings, control)) throw new Error(`glance didn't notice the picture we spoilt on purpose (${control}): it wasn't looking. Give it to a fresh helper again.`);
      const real = (t) => String(t).replace(/\bp\d\d(\.png)?/g, (m) => r.names[`${bare(m)}.png`] ?? m);
      a.findings = a.findings.map((f) => ({ ...f, moment: real(f.moment).replace(/(, )?control\.png(, )?/, (m, x, y) => (x && y ? ', ' : '')) })).filter((f) => f.moment.trim());
    }
    for (const [n, state] of Object.entries(a.before)) if (state === 'still') still(name, n);
    if (name === 'recheck' && !a.worse) throw new Error(`${name} left out "worse": what did the change take away? Give it to a fresh helper again.`);
    found.push(...(a.worse ?? []).map((f) => ({ by: name, ...f, hurts: 'worse' })), ...a.findings.map((f) => ({ by: name, ...f })));
  }
  const id = idFor(rows, job.fingerprint);
  const stops = found.filter((f) => BLOCKS.includes(f.hurts)).map((f, i) => ({ n: i + 1, by: f.by, moment: f.moment, what: f.what, ...(f.was ? { was: f.was } : {}) }));
  const count = Object.fromEntries([...HURTS, 'worse'].map((h) => [h, found.filter((f) => f.hurts === h).length]));
  mkdirSync(join(ledger, 'metrics/critic'), { recursive: true });
  writeFileSync(join(ledger, `metrics/critic/${id}.json`), `${JSON.stringify({ id, page, at: job.at, findings: found }, null, 1)}\n`);
  copyFileSync(join(dir, 'heard.txt'), join(ledger, `metrics/critic/${id}.txt`));
  const { readers, stand, ...kept } = job;
  add(ledger, { id, ...kept, at, readers: Object.keys(readers), found: count, stops });
  newest(ledger, page, id);
  const out = asks(page) ? shippedOf(ledger) : new Set();
  for (const st of stops.filter((x) => x.was)) { // an answer given before holds for the release it was given for, and after that only when the owner was asked
    const of = rows.find((x) => x.id === job.of), old = of?.answers[st.was];
    if (old && !(asks(page) && out.has(`${of.id} ${st.was}`) && !settled(old))) add(ledger, { id, stop: st.n, answer: old, at });
  }
  return [`Receipt ${id}: ${count.stops} would stop a person, ${count.worse} worse than before, ${count.slows} slow them, ${count.small} small. All of it: metrics/critic/${id}.json`,
    ...stops.map((x) => `  ${x.n}. ${x.moment}: ${x.what}`), stops.length ? `Fix each (then run this again), or: node tools/critic/critic.mts answer ${id} <n> "<why it may ship>"` : 'Commit metrics/critic/.'].join('\n');
}

function answer({ ledger, id, n, why, ask, his, at }) {
  const all = load(ledger).rows, row = all.find((r) => r.id === id);
  if (!row?.stops?.some((x) => String(x.n) === String(n))) throw new Error(`${id} has no stop ${n}`);
  if (!why || why.length < 15) throw new Error('say why it may ship, in a sentence someone can disagree with');
  const again = asks(row.page) && !ask && !his && repeats(row.stops.find((x) => String(x.n) === String(n)), why, all.filter((r) => r.page === row.page && r.id !== id), shippedOf(ledger));
  if (again) throw new Error(`This was raised before (${again}), answered in words, and the version went out. Saying it again is how a real fault got waved off (ADR 0113). Fix it and walk again, or put it to the owner as one question: node tools/critic/critic.mts answer ${id} ${n} --ask "<one question he can answer>". His decision, in generic words: --his "<it>"`);
  if (ask) why = `${ASKED} ${why}`;
  if (his) why = `${HIS} ${why}`;
  add(ledger, { id, stop: Number(n), answer: why, at });
  return `${id} ${n} answered. ${openStops(load(ledger).rows.find((r) => r.id === id), load(ledger).rows).length} left.${ask ? ' Put that question in your hand-back.' : ''}`;
}

/** His finds against what the critics had already said: the only score that counts. */
export function tally(cases: Loose[]) {
  return KINDS.map((kind) => { const k = cases.filter((c) => c.kind === kind); return { kind, caught: k.filter((c) => c.caught).length, of: k.length }; }).filter((r) => r.of);
}
const casesOf = (root) => (existsSync(join(root, 'metrics/critic-cases.jsonl')) ? read(join(root, 'metrics/critic-cases.jsonl')).split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);

function missed({ ledger, page, what, kind, caught, at }) {
  if (!what || !KINDS.includes(kind)) throw new Error(`missed "<what>" --kind ${KINDS.join('|')}`);
  const last = load(ledger).rows.filter((r) => r.page === page).at(-1)?.id ?? null;
  appendFileSync(join(ledger, 'metrics/critic-cases.jsonl'), `${JSON.stringify({ at, page, kind, what, caught, receipt: last })}\n`);
  const row = tally(casesOf(ledger)).find((r) => r.kind === kind);
  return `${kind}: ${row.caught} of ${row.of} caught.${row.of - row.caught >= 3 ? ' Three missed: change one look in tools/critic/looks.mts, and score it on these before it goes in (docs/critics.md).' : ''}`;
}

async function main(a) {
  const opt = (f, d?) => (a.includes(f) ? a[a.indexOf(f) + 1] : d);
  const o = { root: resolve(opt('--root', ROOT)), ledger: ROOT, page: opt('--page', LIFT), full: a.includes('--full'), walked: opt('--walked') && resolve(opt('--walked')), at: new Date().toISOString().slice(0, 10) };
  switch (a[0]) {
    case 'record': return record(o);
    case 'answer': return answer({ ...o, id: a[1], n: a[2], why: opt('--ask') ?? opt('--his') ?? a[3], ask: a.includes('--ask'), his: a.includes('--his') });
    case 'missed': return missed({ ...o, what: a[1], kind: opt('--kind'), caught: a.includes('--caught') });
    case 'score': return tally(casesOf(ROOT)).map((r) => `${r.kind.padEnd(9)} ${r.caught} of ${r.of}`).join('\n') || 'no cases yet';
    case 'gate': { const bad = check(o.root); process.exitCode = bad.length ? 1 : 0; return bad.map((b) => `✗ ${b.why}`).join('\n') || 'clear'; }
    default: return run(o);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then((t) => { console.log(t); process.exit(); }, (e) => { console.error(`✗ ${e.message}`); process.exit(1); });
}
