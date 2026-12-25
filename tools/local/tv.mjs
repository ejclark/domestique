#!/usr/bin/env node
/**
 * Two jobs beside the big screen (docs/picks/README.md): pack a picture, a clip or a page into one file to hand to it, and keep what
 * he said about it, as plain lines, so we can tell whether our critics see what he sees.
 *
 *   node tools/local/tv.mjs pack "<question>" a.html [b.png …] [--now] [--name "few words"] [--id name] [--guess "…"] [--critics "…"] [--seconds 5] [--out folder]
 *   node tools/local/tv.mjs scene clip.mp4 "<few words>" "<question>" [--guess "…"] [--critics "…"] [--out folder]      one for the line, made to fit, with the calls to run
 *   node tools/local/tv.mjs keep [lines.jsonl] [--log file]          lines from tv.unsaved(), from a file or typed in; twice is once
 *   node tools/local/tv.mjs catch <reaction id> "<his words>" [--critics first|missed] [--proof "<their words>"] [--from file --at time]
 *   node tools/local/tv.mjs trend [--json]                           of what he catches, the share our critics caught first
 *
 * One file, nothing to install, and it runs from anywhere: it reads nothing else in the repo. What he says is his: it never
 * writes inside a git checkout.
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const LOG = '/mnt/project-files/domestique/quick-picks/private/reactions.jsonl';
/** What one handing over may hold (the browser tool's own limit is 3.8 MB for a call). */
export const MAX = 3_800_000;

/** One file with the card and everything it names in it. @param {{ask: string, files: string[], opts?: object}} o */
export function pack({ ask, files, opts = {} }, read = readFileSync) {
  if (!ask?.trim()) throw new Error('it needs a question');
  if (!files.length) throw new Error('it needs a picture, a clip or a page');
  if (files.length > 9) throw new Error('up to nine side by side');
  const bad = files.find((f) => !/\.(png|jpe?g|svg|html|mp4|webm)$/i.test(f));
  if (bad) throw new Error(`${bad}: a picture is .png, .jpg or .svg, a clip .mp4 or .webm, a page .html`);
  const names = files.map((f, i) => `${i + 1}-${basename(f).replace(/[^\w.-]/g, '-').replace(/\.jpeg$/i, '.jpg').toLowerCase()}`);
  const { now, id, guess, critics, name, seconds } = opts;
  const card = { ask, ...(name && { name }), ...(names.length > 1 ? { pair: names } : { picture: names[0] }), ...(seconds && { seconds: Number(seconds) }), ...(guess && { guess }), ...(critics && { critics }) };
  const text = JSON.stringify({ ...(id && { id }), ...(now && { now: true }), card, files: Object.fromEntries(files.map((f, i) => [names[i], Buffer.from(read(f)).toString('base64')])) });
  if (text.length > MAX) throw new Error(`${(text.length / 1e6).toFixed(1)} MB is too much for one handing over (${MAX / 1e6} MB): make it smaller, or send it by pick.mjs`);
  return text;
}

/** A question he can answer out loud, hands full. @returns {string|null} what is wrong with it */
export function wrongAsk(ask) {
  const words = ask?.trim().split(/\s+/).filter(Boolean) ?? [];
  if (!words.length) return 'it needs a question';
  if (words.length > 8) return `${words.length} words: he hears it once, so eight at most`;
  return (ask.match(/\?/g) ?? []).length > 1 ? 'one question at a time' : null;
}

/** How big a clip may be before it is squeezed: what is left of one handing over once it is written as text, and the card with it. */
const ROOM = Math.floor((MAX - 20_000) * 0.75);
/** The picture's share of each second, in kilobits, that makes a clip fit with a tenth to spare. */
export const rateFor = (seconds) => Math.floor((ROOM * 8 * 0.9) / seconds / 1000);

/** The clip as it is, or squeezed until it fits. No sound: he is talking. */
function fitting(file, out) {
  const bytes = readFileSync(file);
  if (bytes.length <= ROOM || !/\.(mp4|webm)$/i.test(file)) return file;
  const seconds = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' }));
  const k = rateFor(seconds);
  if (!(k >= 300)) throw new Error(`${Math.round(seconds)} s is too long to look good in one handing over: cut it, or split it in two`);
  const small = join(out, `${basename(file, extname(file))}-fits.mp4`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', file, '-an', '-vf', "scale='min(1920,iw)':-2", '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-b:v', `${k}k`, '-maxrate', `${k}k`, '-bufsize', `${k}k`, '-movflags', '+faststart', small]);
  return small;
}

/** What to run in the tab for one scene, in order. */
export const steps = ({ file, id }) => [
  `1. Put this file in the page's box "Hand files to the big screen" (several at once if they come to 3.8 MB or less): ${file}`,
  '   It waits in line. What is on the screen stays.',
  `2. When he is quiet:  await tv.show('${id}'); tv.hold(true)`,
  "3. When he has spoken:  await tv.said('his exact words')   and only then the next one",
].join('\n');

const isTime = (t) => typeof t === 'string' && !Number.isNaN(Date.parse(t));

/** What is wrong with a line that says it is a reaction, or nothing. @returns {string|null} */
export function wrongLine(l) {
  if (l?.type !== 'reaction') return 'not a reaction';
  if (typeof l.id !== 'string' || !l.id) return 'it has no id';
  if (!isTime(l.at)) return 'it has no time';
  if (!l.words?.trim?.() && !l.tapped) return 'it has no words of his';
  if (!l.on?.id || !isTime(l.on.since)) return 'it does not say what was on the screen';
  for (const k of ['guess', 'critics']) if (l[k] && !(isTime(l[k].at) && Date.parse(l[k].at) <= Date.parse(l.on.since))) return `its ${k} came after he saw it`;
  return null;
}

const lines = (text) => text.split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
const readLog = (log) => (existsSync(log) ? lines(readFileSync(log, 'utf8')) : []);

/** The new ones among these lines, each checked. @returns {{add: object[], had: string[]}} */
export function fresh(had, got) {
  const known = new Set(had.map((l) => l.id));
  for (const l of got) { const bad = wrongLine(l); if (bad) throw new Error(`${l?.id ?? 'a line'}: ${bad}`); }
  return { add: got.filter((l) => !known.has(l.id) && known.add(l.id)), had: got.map((l) => l.id) };
}

/**
 * One thing he caught, tied to his own words, and whether the critics had said it before he saw the screen.
 * "First" needs their words, found where they are said to be, from before he had said anything about that screen: after that they could
 * have heard it from him. Nobody asked them: that is what it says.
 * @returns {object} the line
 */
export function caught({ all, of, words, critics, proof, from, at, read = (f) => readFileSync(f, 'utf8') }) {
  const r = all.find((l) => l.type === 'reaction' && l.id === of);
  if (!r) throw new Error(`no reaction is called ${of}`);
  if (!words?.trim() || !r.words?.includes(words)) throw new Error('that is not in what he said: copy his words exactly');
  if (all.some((l) => l.type === 'catch' && l.of === of && l.words === words)) throw new Error('that one is written down already');
  const looked = r.critics ? { text: JSON.stringify(r.critics), at: r.critics.at, where: 'the screen' } : from ? { text: read(from), at, where: from } : null;
  if (!looked) { if (critics) throw new Error('nothing shows that a critic looked at it: give --from and --at, or leave --critics out'); return { type: 'catch', id: `c-${of}-${all.filter((l) => l.of === of).length + 1}`, of, at: r.at, words, critics: 'not asked' }; }
  const spoke = Math.min(...all.filter((l) => l.type === 'reaction' && l.on.id === r.on.id && l.on.version === r.on.version).map((l) => Date.parse(l.at)));
  if (!isTime(looked.at) || Date.parse(looked.at) > spoke) throw new Error('the critics have to have said it before he first spoke of that screen: --at is when');
  if (!['first', 'missed'].includes(critics)) throw new Error('did the critics say it first? --critics first, or missed');
  if (critics === 'first' && !(proof?.trim() && (looked.text.includes(proof) || looked.text.includes(JSON.stringify(proof).slice(1, -1))))) throw new Error(`"first" needs their own words, as they stand in ${looked.where}: --proof`);
  return { type: 'catch', id: `c-${of}-${all.filter((l) => l.of === of).length + 1}`, of, at: r.at, words, critics, ...(critics === 'first' && { proof }), from: looked.where };
}

const FEW = 10;
/** Of what he catches, the share the critics caught first: all of it, by day, and the latest twenty against the twenty before. */
export function trend(all, last = 20) {
  const c = all.filter((l) => l.type === 'catch').sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const asked = c.filter((l) => l.critics !== 'not asked');
  const share = (list) => { const first = list.filter((l) => l.critics === 'first').length; return { first, of: list.length, share: list.length ? Math.round((first / list.length) * 100) / 100 : null }; };
  const days = [...new Set(asked.map((l) => l.at.slice(0, 10)))].map((day) => ({ day, ...share(asked.filter((l) => l.at.startsWith(day))) }));
  const now = share(asked.slice(-last));
  const then = share(asked.slice(-2 * last, -last));
  const direction = now.of < FEW || then.of < FEW ? 'too few to say' : now.share > then.share ? 'up' : now.share < then.share ? 'down' : 'level';
  return { ...share(asked), notAsked: c.length - asked.length, reactions: all.filter((l) => l.type === 'reaction').length, latest: now, before: then, direction, days };
}

const pct = (s) => (s.share === null ? 'none yet' : `${s.first} of ${s.of} (${Math.round(s.share * 100)}%)`);
export const say = (t) => [
  `The critics caught it first: ${pct(t)}`,
  `Going: ${t.direction}${t.before.of ? `. Latest ${t.latest.of}: ${pct(t.latest)}, the ${t.before.of} before: ${pct(t.before)}` : ''}`,
  `Not counted: ${t.notAsked} he caught where no critic had looked. Reactions kept: ${t.reactions}`,
].join('\n');

/** The nearest checkout above a path, if it is in one. */
function checkout(path) {
  for (let d = resolve(path); ; d = dirname(d)) { if (existsSync(join(d, '.git'))) return d; if (dirname(d) === d) return null; }
}

function main(argv) {
  const [what, ...rest] = argv;
  const flag = (k) => { const i = rest.indexOf(k); return i >= 0 && Boolean(rest.splice(i, 1)); };
  const opt = (k) => { const i = rest.indexOf(k); return i < 0 ? undefined : rest.splice(i, 2)[1]; };
  const log = resolve(opt('--log') ?? LOG);
  const write = (add) => {
    if (checkout(dirname(log))) throw new Error('his words never go inside a git checkout: give --log a place outside it');
    mkdirSync(dirname(log), { recursive: true });
    if (add.length) appendFileSync(log, add.map((l) => `${JSON.stringify(l)}\n`).join(''));
  };
  if (what === 'pack') {
    const opts = { now: flag('--now'), name: opt('--name'), id: opt('--id'), guess: opt('--guess'), critics: opt('--critics'), seconds: opt('--seconds') };
    const out = resolve(opt('--out') ?? '.');
    const [ask, ...files] = rest;
    const text = pack({ ask, files, opts });
    if ((opts.guess || opts.critics) && checkout(out)) throw new Error('a guess about him never goes inside a git checkout: give --out a folder outside it');
    mkdirSync(out, { recursive: true });
    const file = join(out, `${opts.id ?? basename(files[0], extname(files[0])).replace(/[^\w.-]/g, '-')}.tv.json`);
    writeFileSync(file, text);
    return `${file}\n${(text.length / 1e6).toFixed(1)} MB. Hand it to the box "Hand files to the big screen" on the page: it ${opts.now ? 'goes up at once' : 'waits in line'}.`;
  }
  if (what === 'scene') {
    const more = { guess: opt('--guess'), critics: opt('--critics') };
    const out = resolve(opt('--out') ?? '.');
    const [clip, name, ask] = rest;
    if (!clip || !name) throw new Error('scene <clip> "<few words>" "<question>"');
    const bad = wrongAsk(ask);
    if (bad) throw new Error(bad);
    if ((more.guess || more.critics) && checkout(out)) throw new Error('a guess about him never goes inside a git checkout: give --out a folder outside it');
    mkdirSync(out, { recursive: true });
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (!/[a-z]/.test(id)) throw new Error('a name needs a letter: numbers are the rounds');
    const file = join(out, `${id}.tv.json`);
    writeFileSync(file, pack({ ask, files: [fitting(clip, out)], opts: { ...more, id, name } }));
    return steps({ file, id });
  }
  if (what === 'keep') {
    const { add, had } = fresh(readLog(log), lines(readFileSync(rest[0] ?? 0, 'utf8')));
    write(add);
    return `${add.length} written, ${had.length - add.length} already there. Now tell the page: tv.kept(${JSON.stringify(had)})`;
  }
  if (what === 'catch') {
    const o = { critics: opt('--critics'), proof: opt('--proof'), from: opt('--from'), at: opt('--at') };
    const line = caught({ all: readLog(log), of: rest[0], words: rest[1], ...o });
    write([line]);
    return JSON.stringify(line);
  }
  if (what === 'trend') { const t = trend(readLog(log)); return flag('--json') ? JSON.stringify(t, null, 2) : say(t); }
  throw new Error('scene, pack, keep, catch or trend: docs/picks/README.md says how');
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) { // the shared folder is a link to another place
  try { console.log(main(process.argv.slice(2))); } catch (err) { console.error(err.message); process.exit(1); }
}
