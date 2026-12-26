#!/usr/bin/env node
/**
 * Send a picture and a question to the owner's TV through the repo: the slow road, for when nobody can reach the page itself
 * (docs/picks/README.md, "Put something up"). It waits in line there, and the screen stays as it is; --now puts it up.
 *
 *   node tools/local/pick.mjs "<question>" a.png [b.png …] [--seconds 5] [--open /strength.html] [--now] [--dry]
 *   node tools/local/pick.mjs --round cards.json [--dry]      several cards, their pictures named from that file's folder
 *   node tools/local/pick.mjs --map [map.json] [--quiet]      the map fills the screen, redrawn from that file; quiet: only redraw it
 *
 * It writes one new folder under docs/picks/, and the map's own data, straight onto the branch the laptop follows, and can write nothing else. No
 * checkout is touched, so it is safe beside other work.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const BRANCH = 'claude/local-coach-plug-dyimj4';
const ROOT = fileURLToPath(new URL('../../', import.meta.url));

/** What is wrong with a card, or nothing. @param {object} c @returns {string|null} */
export function wrong(c) {
  const his = ['guess', 'critics', 'words', 'said', 'before'].find((k) => k in (c ?? {}));
  if (his) return `${his} never goes through a public repo: hand it to the page itself (docs/picks/README.md)`;
  if (c?.map === true) return Object.keys(c).some((k) => k !== 'map' && k !== 'now') ? 'the map comes alone' : null;
  if (typeof c?.ask !== 'string' || !c.ask.trim()) return 'a card needs a question';
  const kinds = ['pair', 'both', 'picture', 'open'].filter((k) => k in c);
  if (kinds.length > 1) return `one thing a card: this has ${kinds.join(' and ')}`;
  if (c.pair && !(Array.isArray(c.pair) && c.pair.length >= 2 && c.pair.length <= 9)) return 'a pair is two pictures, or up to nine side by side';
  if (c.open !== undefined && !/^\/(?!\/)/.test(c.open)) return 'open takes a page of the app, starting with /';
  if (c.seconds !== undefined && !(c.seconds > 0 && c.picture)) return 'seconds go with one picture';
  if (pictures(c).some((p) => !/\.(png|svg|html|mp4)$/.test(p))) return 'a picture is .png or .svg, and a moving one an .mp4 or a whole .html page';
  return null;
}

/** What is wrong with the map's data, or nothing: a map that can't be drawn would leave the last one up. @returns {string|null} */
export function wrongMap(m) {
  const words = (a) => Array.isArray(a) && a.length > 0 && a.every((x) => typeof x === 'string' && x);
  if (![m?.asOf, m?.needsYou].every((x) => typeof x === 'string' && x)) return 'the map needs asOf and needsYou';
  if (m.goals || m.night?.you || m.night?.quiet || JSON.stringify(m).includes('"yours"')) return 'his own lane never goes through a public repo: keep it in his browser, localStorage "map-you" (docs/picks/map/index.html)';
  if (!words(m.stops)) return 'the map needs stops';
  if (m.stops.some((x) => /\d|\b(mon|tue|wed|thu|fri|sat|sun)/i.test(x))) return 'stops with a date or a day are his calendar: keep those in his browser, localStorage "map-you", and call them Tonight, Next, Later here';
  const bad = !Array.isArray(m.lanes) || !m.lanes.length ? 'the map needs lanes' : m.lanes.flatMap((l) => l.items ?? [null]).find((i) => !i?.text || !STATES.includes(i.state) || !(Number.isInteger(i.at) && i.at >= 0 && i.at < m.stops.length));
  return typeof bad === 'string' ? bad : bad !== undefined ? `this can't go on the map: ${JSON.stringify(bad)} (state is ${STATES.join(', ')}; at is a stop, from 0)` : null;
}
const STATES = ['live', 'built', 'building', 'next'];

/** @returns {string[]} the pictures a card names */
export const pictures = (c) => [c.pair, c.both, c.picture].flat().filter(Boolean);

/** The cards the words on the command line ask for. @param {string[]} argv @returns {object[]} */
export function cardsFrom(argv, read = (f) => JSON.parse(readFileSync(f, 'utf8'))) {
  const opt = (k) => { const i = argv.indexOf(k); return i < 0 ? undefined : argv.splice(i, 2)[1]; };
  const now = argv.includes('--now');
  argv = argv.filter((a) => !['--dry', '--now', '--quiet'].includes(a)); // waiting in line is the rule now, so --quiet only says it aloud
  const round = opt('--round');
  if (round) return [read(round)].flat().map((c, i) => ({ ...c, ...rebase(c, dirname(resolve(round))), ...(now && i === 0 && { now }) }));
  const seconds = opt('--seconds');
  const open = opt('--open');
  const [ask, ...files] = argv;
  return [{
    ask,
    ...(files.length === 1 && { picture: resolve(files[0]) }), ...(files.length > 1 && { pair: files.map((f) => resolve(f)) }),
    ...(open !== undefined && { open }), ...(seconds !== undefined && { seconds: Number(seconds) }), ...(now && { now }),
  }];
}
const rebase = (c, dir) => Object.fromEntries(['pair', 'both', 'picture'].filter((k) => c[k]).map((k) => [k, Array.isArray(c[k]) ? c[k].map((p) => resolve(dir, p)) : resolve(dir, c[k])]));

/** A clip as a page of its own, since the laptop serves no video: all of it is there before it starts, and it ends on a held frame and a fade, so going round never looks like a jump back. */
export const clipPage = (title, mp4) => `<!doctype html><html lang="en"><meta charset="utf-8"><title>${title.replace(/[<&]/g, '')}</title><style>html,body{margin:0;height:100%;background:#12172a;overflow:hidden}video{display:block;width:100%;height:100%;object-fit:contain;opacity:0;transition:opacity .35s}</style><video muted playsinline preload="auto" src="data:video/mp4;base64,${mp4.toString('base64')}"></video><script>
const v = document.querySelector('video'), wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), once = (e) => new Promise((ok) => v.addEventListener(e, ok, { once: true }));
(async () => {
  if (v.readyState < 4) await once('canplaythrough');
  for (;;) {
    v.style.opacity = 1;
    await wait(500);
    const over = once('ended');
    await v.play();
    await over;
    await wait(1000);
    v.style.opacity = 0;
    await wait(450);
    const back = once('seeked');
    v.currentTime = 0;
    await back;
  }
})();
</script></html>`;

/** The folder's files: pictures under names of their own, so two called a.png don't meet. @returns {{cards: object[], files: Map<string, string>}} name in the folder → file here */
export function pack(cards) {
  const files = new Map();
  const put = (path, i, j) => { const name = `${i + 1}${'abcdefghi'[j]}-${basename(path).replace(/[^\w.-]/g, '-').replace(/\.mp4$/, '.html')}`; files.set(name, path); return name; };
  return { files, cards: cards.map((c, i) => ({ ...c, ...(c.pair && { pair: c.pair.map((p, j) => put(p, i, j)) }), ...(c.both && { both: put(c.both, i, 0) }), ...(c.picture && { picture: put(c.picture, i, 0) }) })) };
}

/** One commit on top of the branch as it is now, made from its tree, the new folder and the map's data. No cards: only the map. @returns {string} the round's number */
function push({ cards, files, map = null }, dry) {
  const tmp = mkdtempSync(join(tmpdir(), 'pick-'));
  const git = (args, input) => execFileSync('git', ['-C', ROOT, ...args], { input, encoding: 'utf8', env: { ...process.env, GIT_INDEX_FILE: join(tmp, 'index') }, stdio: ['pipe', 'pipe', 'pipe'] }).trim();
  try {
    for (let i = 0; ; i += 1) {
      git(['fetch', '-q', 'origin', BRANCH]);
      const tip = git(['rev-parse', 'FETCH_HEAD']);
      const had = git(['ls-tree', '--name-only', tip, 'docs/picks/']).split('\n').map((p) => Number(basename(p))).filter(Boolean);
      const n = Math.max(0, ...had) + 1;
      if (dry) return String(n);
      git(['read-tree', tip]);
      const add = (name, sha) => git(['update-index', '--add', '--cacheinfo', `100644,${sha},docs/picks/${name}`]);
      for (const [name, path] of files) add(`${n}/${name}`, path.endsWith('.mp4') ? git(['hash-object', '-w', '--stdin'], clipPage(basename(path, '.mp4'), readFileSync(path))) : git(['hash-object', '-w', path]));
      if (cards.length) add(`${n}/card.json`, git(['hash-object', '-w', '--stdin'], `${JSON.stringify(cards, null, 2)}\n`));
      if (map) add('map/map.json', git(['hash-object', '-w', '--stdin'], map));
      const commit = git(['commit-tree', git(['write-tree']), '-p', tip, '-m', cards.length ? `Show round ${n} on the big screen` : 'Redraw the map on the big screen', '-m', `${cards.map(title).join('\n')}\n\nPhase: explore`.trim()]);
      try { git(['push', '-q', 'origin', `${commit}:refs/heads/${BRANCH}`]); return String(n); } catch (err) { if (i >= 3) throw err; } // someone pushed in between: again, on top of theirs
    }
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

const title = (c) => (c.map ? 'The map' : c.ask);

/** --map: its data checked, and shown unless quiet. */
function showMap(argv, dry) {
  const file = argv[argv.indexOf('--map') + 1];
  const map = file && !file.startsWith('--') ? readFileSync(file, 'utf8') : null;
  const bad = map && wrongMap(JSON.parse(map));
  const quiet = argv.includes('--quiet');
  if (bad || (quiet && !map)) { console.error(bad || 'quiet needs the map.json to redraw from'); process.exit(1); }
  const n = push({ cards: quiet ? [] : [{ map: true, now: true }], files: new Map(), map }, dry);
  console.log(`${dry ? 'Would' : 'Pushed:'} ${[map && 'redraw the map', !quiet && `show it, round ${n}`].filter(Boolean).join(' and ')}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dry = process.argv.includes('--dry');
  if (process.argv.includes('--map')) { showMap(process.argv, dry); process.exit(); }
  const cards = cardsFrom(process.argv.slice(2));
  const bad = cards.length ? cards.map(wrong).find(Boolean) : 'nothing to show';
  if (bad) { console.error(`${bad}. How: docs/picks/README.md`); process.exit(1); }
  const packed = pack(cards);
  const n = push(packed, dry);
  console.log(`${dry ? 'Would push' : 'Pushed'}${cards.some((c) => c.now) ? ' to show now,' : ' to wait in line,'} round ${n}: ${cards.map(title).join(' | ')} (${packed.files.size} pictures). Address: docs/picks/index.html#${n}`);
}
