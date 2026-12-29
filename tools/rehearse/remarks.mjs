/**
 * A remark said in a workout, followed from the last word to the feedback list (ADR 0116). Made-up lifter, made-up remarks, the real
 * coach, the real way out and the real server's code over a made-up GitHub. Nothing leaves this computer. The clock is wound by hand, so
 * "s" is how long he would wait, not how long this takes.
 *
 *   node tools/rehearse/remarks.mjs [--src <another checkout>] [--json]    --src: the same walk on another version, for before and after
 */
import { pathToFileURL } from 'node:url';
import { join, resolve } from 'node:path';
import { home, madeUpGitHub } from '../home/stand-in.mjs';

const HERE = resolve(import.meta.dirname, '../..');
const HOME = 'http://home.test';

/** What is said, when, what goes wrong, and how many issues there should be in the end. `kept`: is it still whole on the device? */
export const CASES = [
  { id: 'note in a rest', say: ['note', 'the clock is hard to read from the bench', 'done'], at: 'rest', issues: 1 },
  { id: 'feedback in a rest', say: ['feedback the rest is too long'], at: 'rest', issues: 1 },
  { id: 'feedback in a set', say: ['feedback the picture is upside down'], at: 'set', issues: 1 },
  { id: 'the page loads again as he says it', say: ['feedback the picture is upside down'], at: 'rest', trouble: 'reload', issues: 1 },
  { id: 'the page loads again before "done"', say: ['note', 'the clock is hard to read from the bench'], at: 'rest', trouble: 'reload', issues: 1 },
  { id: 'no signal for ten minutes', say: ['feedback the rest is too long'], at: 'rest', trouble: 'no signal', issues: 1 },
  { id: 'filed, but the answer is lost', say: ['feedback the rest is too long'], at: 'rest', trouble: 'answer lost', issues: 1 },
  { id: 'five reloads later', say: ['feedback the rest is too long'], at: 'rest', trouble: 'five reloads', issues: 1 },
  { id: 'signed out', say: ['feedback the rest is too long'], at: 'rest', trouble: 'signed out', issues: 0 },
  { id: 'switched off', say: ['feedback the rest is too long'], at: 'rest', trouble: 'off', issues: 0 },
  { id: 'a body in it', say: ['feedback the rest is too long and my back is sore'], at: 'rest', issues: 0 },
  { id: 'a name in it', say: ['feedback the button is broken and sarah saw it in denver'], at: 'rest', issues: 1 },
  { id: 'the word in somebody else\'s talk', say: ['did you see the feedback on the merger from the board'], at: 'rest', issues: 0 },
  { id: 'no "note" or "feedback" first', say: ['the picture is upside down'], at: 'set', issues: 0 },
];

/** @param {typeof CASES[number]} c @param {string} [src] the checkout to walk */
export async function walk(c, src = HERE) {
  const from = (p) => import(pathToFileURL(join(src, p)).href);
  const [{ gym }, { BuddyLog }, { Outbox }, { K }, sender] = await Promise.all([from('test/strength/buddy-gym.js'), from('src/strength/buddy-log.js'), from('src/send-note.js'), from('src/saved.js'), from('src/strength/send-remarks.js').catch(() => null)]);
  const github = madeUpGitHub();
  const server = home({ github, invited: 'lifter@example.com' });
  const g = gym({ key: '' });
  const { storage } = g;
  const card = await (await server.fetch(`${HOME}/signin`, { method: 'POST', body: JSON.stringify({ credential: server.card('lifter@example.com') }) })).json();
  if (c.trouble !== 'signed out') storage.setItem(K.homeSignIn, JSON.stringify(card));
  if (sender && c.trouble !== 'off') storage.setItem(K.liftSend, '1');
  const net = { up: c.trouble !== 'no signal', lose: c.trouble === 'answer lost' ? 1 : 0 };
  const timers = [];
  let arrived = null;
  const fetchImpl = async (url, o) => {
    if (!net.up) throw new TypeError('Failed to fetch');
    const res = await server.fetch(url, o);
    if (github.calls.length) arrived ??= g.now();
    if (net.lose-- > 0) throw new TypeError('Failed to fetch');
    return res;
  };
  const page = (log) => sender && new sender.Remarks({ log, storage, now: g.now, outbox: new Outbox({ storage, now: g.now, build: () => 'made-up', at: { home: HOME, notes: true }, fetchImpl, setTimer: (f, ms) => timers.push({ at: g.now() + ms, f }) }) });
  let log = g.log;
  let out = page(log);
  const settled = async () => { for (let i = 0; i < 3; i += 1) { await new Promise((ok) => setTimeout(ok, 1)); while (out?.outbox.busy) await new Promise((ok) => setTimeout(ok, 1)); } };
  const run = async (sec) => {
    for (let i = 0; i < sec; i += 1) {
      await g.wait(1);
      if (out?.tick()) await settled();
      for (const x of timers.splice(0)) if (x.at <= g.now()) { x.f(); await settled(); } else timers.push(x);
    }
  };
  const again = async () => {
    g.log.save = g.buddy.tick = () => {}; // the page that closed writes nothing more
    log = new BuddyLog({ storage, now: g.now });
    log.begin({ name: g.buddy.name, build: 'made-up' });
    out = page(log);
    out?.resume(true);
    await settled();
    log.add('mic', { state: 'listening' });
  };

  await run(8);
  await g.say('ready');
  await run(30);
  if (c.at === 'rest') { await g.say('done'); await run(20); }
  for (const line of c.say) await g.say(line);
  const spoken = g.now() - 750; // the line lands this long after its last word (buddy-gym.js say)
  const heardAt = g.spoken.length;
  if (c.trouble === 'reload') await again();
  if (c.then) for (const line of c.then) { await run(20); await g.say(line); }
  await run(c.trouble === 'no signal' ? 600 : 60);
  net.up = true;
  if (c.trouble === 'five reloads') for (let i = 0; i < 5; i += 1) { await again(); await run(5); }
  await run(c.then ? 330 : 120);
  const words = c.say.find((s) => s.split(' ').length > 2).replace(/^feedback /, '');
  const kept = [log, new BuddyLog({ storage, now: g.now })].every((l) => l.workouts.some((w) => w.feedback.some((f) => f.text.includes(words))));
  return {
    id: c.id, want: c.issues, issues: github.calls.length, seconds: arrived === null ? null : Math.round((arrived - spoken) / 1000), kept,
    said: g.spoken.slice(heardAt - 1).map((s) => s.text).filter((t) => /^(Got it|Noted|Go ahead|Added)/.test(t)), body: github.calls[0]?.body ?? null, bodies: github.calls.map((x) => x.body),
  };
}

if (process.argv[1] === import.meta.filename) {
  const i = process.argv.indexOf('--src');
  const all = [];
  for (const c of CASES) all.push(await walk(c, i > 0 ? resolve(process.argv[i + 1]) : HERE));
  if (process.argv.includes('--json')) console.log(JSON.stringify(all));
  else for (const r of all) console.log(`${r.issues === r.want ? 'ok ' : 'NO '} ${r.id.padEnd(38)} filed ${r.issues} of ${r.want}${r.seconds === null ? '' : `, after ${r.seconds} s`}; ${r.kept ? 'kept' : 'LOST'} on the device`);
}
