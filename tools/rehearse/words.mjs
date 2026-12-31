/**
 * What is said in a workout, followed from the last word to the lifter's private account (ADR 0120). Made-up lifter, made-up remarks, the real
 * coach, the real way out and the real server's code in one process. Nothing leaves this computer. The clock is wound by hand, so
 * "s" is how long he would wait, not how long this takes.
 *
 *   node tools/rehearse/words.mjs [--json]
 */
import { gym } from '../../test/strength/buddy-gym.js';
import { BuddyLog } from '../../src/strength/buddy-log.js';
import { WordsOut } from '../../src/words-out.js';
import { K } from '../../src/saved-keys.js';
import { home } from '../home/stand-in.mjs';

const HOME = 'http://home.test';

/** What is said, when, what goes wrong, and whether the account holds it in the end. No case has a word that says "keep this". */
export const CASES = [
  { id: 'a remark in a rest', say: ['the rest is too long'], at: 'rest', kept: true },
  { id: 'a remark in a set', say: ['the picture is upside down'], at: 'set', kept: true },
  { id: 'a thought with a pause in it', say: ['the clock is hard to read', 'from over here on the bench I mean'], at: 'rest', kept: true },
  { id: 'the page loads again as he says it', say: ['the picture is upside down'], at: 'rest', trouble: 'reload', kept: true },
  { id: 'no signal for ten minutes', say: ['the rest is too long'], at: 'rest', trouble: 'no signal', kept: true },
  { id: 'kept, but the answer is lost', say: ['the rest is too long'], at: 'rest', trouble: 'answer lost', kept: true },
  { id: 'five reloads later', say: ['the rest is too long'], at: 'rest', trouble: 'five reloads', kept: true },
  { id: 'signed out', say: ['the rest is too long'], at: 'rest', trouble: 'signed out', kept: false },
  { id: 'switched off', say: ['the rest is too long'], at: 'rest', trouble: 'off', kept: false },
  { id: 'a body in it', say: ['the rest is too long and my back is sore'], at: 'rest', kept: false },
  { id: 'said with the old word, which is only a word now', say: ['note the clock is too small'], at: 'rest', kept: true },
  { id: 'six in one workout', say: ['the rest is too long', 'the clock is too small', 'the voice is too quiet', 'the colors are hard to tell apart', 'the plan is too long today', 'the music stops when you talk'], gap: 20, at: 'rest', kept: true },
];

/** @param {typeof CASES[number]} c */
export async function walk(c) {
  const elsewhere = [], server = home({ invited: 'lifter@example.com' });
  const g = gym({ key: '' }), { storage } = g;
  const card = await (await server.fetch(`${HOME}/signin`, { method: 'POST', body: JSON.stringify({ credential: server.card('lifter@example.com') }) })).json();
  if (c.trouble !== 'signed out') storage.setItem(K.homeSignIn, JSON.stringify(card));
  if (c.trouble === 'off') storage.setItem(K.liftSend, 'off');
  const net = { up: c.trouble !== 'no signal', lose: c.trouble === 'answer lost' ? 1 : 0 }, timers = [];
  let arrived = null;
  const fetchImpl = async (url, o) => {
    if (url !== `${HOME}/note`) elsewhere.push(url);
    if (!net.up) throw new TypeError('Failed to fetch');
    const res = await server.fetch(url, o);
    if (o.body.includes(c.say.at(-1))) {
      arrived ??= g.now();
      if (net.lose-- > 0) throw new TypeError('Failed to fetch');
    }
    return res;
  };
  const page = (log) => new WordsOut({ log, kind: 'lift', storage, now: g.now, build: () => 'made-up', at: { home: HOME }, fetchImpl, setTimer: (f, ms) => timers.push({ at: g.now() + ms, f }) });
  let { log } = g, out = page(log);
  const run = async (sec) => {
    for (let i = 0; i < sec; i += 1) {
      await g.wait(1);
      await out.tick();
      for (const x of timers.splice(0)) if (x.at <= g.now()) await x.f(); else timers.push(x);
    }
  };
  const again = async () => {
    g.log.save = g.log.write = g.buddy.tick = () => {}; // the page that closed writes nothing more
    log = new BuddyLog({ storage, now: g.now });
    log.begin({ name: g.buddy.name, build: 'made-up' });
    out = page(log);
    await out.tick({ all: true });
    log.add('mic', { state: 'listening' });
  };

  await run(8);
  await g.say('ready');
  await run(30);
  if (c.at === 'rest') { await g.say('done'); await run(20); }
  const before = g.spoken.length;
  for (const [i, line] of c.say.entries()) { if (i && c.gap) await run(c.gap); await g.say(line); }
  const spoken = g.now() - 750; // the line lands this long after its last word (buddy-gym.js say)
  if (c.trouble === 'reload') await again();
  await run(c.trouble === 'no signal' ? 600 : 60);
  net.up = true;
  if (c.trouble === 'five reloads') for (let i = 0; i < 5; i += 1) { await again(); await run(5); }
  await run(120);
  const notes = server.db.prepare('SELECT body FROM notes WHERE issue IS NULL ORDER BY at').all().map((r) => JSON.parse(r.body));
  const times = (line) => notes.flatMap((n) => n.text.split('\n')).filter((l) => l.endsWith(`: ${line}`)).length;
  return {
    id: c.id, notes, elsewhere: elsewhere.length, said: g.spoken.slice(before).map((s) => s.text),
    missing: c.say.filter((l) => (times(l) > 0) !== c.kept), twice: c.say.filter((l) => times(l) > 1).length,
    seconds: arrived === null ? null : Math.round((arrived - spoken) / 1000),
    onDevice: [log, new BuddyLog({ storage, now: g.now })].every((l) => c.say.every((x) => l.workouts.some((w) => w.lines.some(([, , d]) => d.text === x)))),
  };
}

if (process.argv[1] === import.meta.filename) {
  const all = [];
  for (const c of CASES) all.push({ ...await walk(c), want: c.kept });
  if (process.argv.includes('--json')) console.log(JSON.stringify(all));
  else for (const r of all) console.log(`${!r.missing.length && !r.twice && r.onDevice ? 'ok ' : 'NO '} ${r.id.padEnd(48)} ${r.want ? 'in the account' : 'on the device only'}${r.seconds === null ? '' : `, after ${r.seconds} s`}${r.missing.length ? `; WRONG: ${r.missing.join('; ')}` : ''}`);
}
