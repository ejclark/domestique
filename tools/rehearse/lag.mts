/**
 * How long from the rider's last word to the coach's first, and was the coach ever over them? The real talk code over a
 * pretend phone and a pretend Claude (test/fixtures/wired.mts), swept over delays, so a change to the timing has a before
 * and an after. No call leaves the machine.
 *
 *   node tools/rehearse/lag.mts [--json]
 *
 * Pretend: how late the phone marks a line finished (Chrome doesn't say), and how long a reply takes. A ride's own report
 * has the real ones, on its lines of type `lag`.
 */
import { wired } from '../../test/fixtures/wired.mts';

/** The phone marks a line finished this long after the last word. A guess, so all three. */
const FINAL = [300, 600, 1000];
/** A reply takes this long: around a second, from quick to slow. */
const REPLY = [800, 1100, 1800];
const WORD = 350;
const CLASS = ['everybody up out of the saddle', 'and hold it right there for me', 'three more breaths and recover'];
const REPLY_TEXT = 'You are doing well so hold it there.';

/** What the rider asks, and how. then: what is said after the pause; others: a class talks on; twice: the phone sends the line twice. */
type Asked = { ask: string; pause?: number; then?: string; others?: boolean; twice?: boolean };
/** @returns one try */
async function once({ ask, pause = 0, then = '', others = false, twice = false }: Asked, final: number, ms: number): Promise<Loose> {
  const r = wired({ ms, reply: (q) => (/ease off/.test(q.messages.at(-1).content.split('\nHeard: ').at(-1)) ? REPLY_TEXT : 'SKIP') }); // the class isn't for the coach
  const say = async (text) => {
    const w = text.split(' ');
    for (let i = 1; i <= w.length; i++) {
      r.hears(w.slice(0, i).join(' '), false);
      if (i < w.length) await r.wait(WORD);
    }
  };
  await r.wait(12000);
  const cls = async (n, until = Infinity) => { for (let i = 0; i < n && r.now() < until; i++) { await say(CLASS[i % 3]); await r.wait(300); r.hears(CLASS[i % 3], true); await r.wait(400); } };
  if (others) await cls(5);
  const mine = [];
  const speak = async (text) => { const from = r.now(); await say(text); mine.push([from, r.now()]); return text; };
  await speak(ask);
  let left = ask;
  if (pause) { // short of the phone's own silence the line only grows; past it, it is a line of its own
    if (pause > final) { await r.wait(final); r.hears(ask, true); await r.wait(pause - final); left = ''; } else await r.wait(pause);
    const from = r.now();
    const w = then.split(' ');
    for (let i = 1; i <= w.length; i++) { r.hears([left, ...w.slice(0, i)].join(' ').trim(), false); if (i < w.length) await r.wait(WORD); }
    mine.push([from, r.now()]);
    left = `${left} ${then}`.trim();
  }
  const done = r.now();
  const calls = () => r.asked.length;
  await r.wait(final);
  r.hears(left, true);
  if (twice) { await r.wait(900); r.hears(left, true); }
  if (others) { await r.wait(400); await cls(12, done + 26000); }
  await r.wait(12000);
  const first = r.spoken.find((x) => x.from >= done);
  const whole = r.spoken.find((x) => x.from >= done && !x.cut);
  const over = r.spoken.reduce((n, x) => n + mine.reduce((k, [a, b]) => k + Math.max(0, Math.min(b, x.to) - Math.max(a, x.from)), 0), 0);
  return { lag: first ? first.from - done : null, whole: whole ? whole.to - done : null, over, calls: calls() };
}

export const CASES = {
  'a number the phone knows, quiet room': { ask: "how's my power" },
  'a question for Claude, quiet room': { ask: 'should I ease off a little now' },
  'stops to think for 1.2 s, then goes on': { ask: 'should I ease off a little now', pause: 1200, then: 'before the next hill comes up' },
  'stops to think for 2 s, then goes on': { ask: 'should I ease off a little now', pause: 2000, then: 'before the next hill comes up' },
  'the phone sends the line twice': { ask: 'should I ease off a little now', twice: true },
  'a number, a class talking on': { ask: "how's my power", others: true },
  'for Claude, a class talking on': { ask: 'should I ease off a little now', others: true },
};

const mid = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];

/** Every case over every delay. */
export async function sweep(): Promise<{name: string, mid: number, worst: number, whole: number, over: number, calls: number}[]> {
  return Promise.all(Object.entries(CASES).map(async ([name, c]) => {
    const runs = [];
    for (const f of FINAL) for (const ms of REPLY) runs.push(await once(c, f, ms));
    const lags = runs.map((x) => x.lag ?? Infinity);
    const wholes = runs.map((x) => x.whole ?? Infinity);
    return { name, mid: mid(lags), worst: Math.max(...lags), whole: mid(wholes), over: Math.max(...runs.map((x) => x.over)), calls: Math.max(...runs.map((x) => x.calls)) };
  }));
}

/** The rider always goes on, after 0.4 to 2.4 s: how much of the coach is over them, on average? @returns ms */
export async function overPauses(ask: string): Promise<number> {
  const runs = [];
  for (const f of [0, ...FINAL]) for (const ms of REPLY) for (let pause = 400; pause <= 2400; pause += 200) runs.push(once({ ask, pause, then: 'before the next hill comes up' }, f, ms));
  const all = await Promise.all(runs);
  return Math.round(all.reduce((n, r) => n + r.over, 0) / all.length);
}

if (process.argv[1]?.endsWith('lag.mts')) {
  const rows = await sweep();
  if (!process.argv.includes('--json')) for (const ask of ["how's my power", 'should I ease off a little now']) console.log(`going on after any pause, "${ask}": ${await overPauses(ask)} ms over the rider on average`);
  if (process.argv.includes('--json')) console.log(JSON.stringify(rows));
  else for (const r of rows) console.log(`${r.name.padEnd(42)} mid ${(r.mid / 1000).toFixed(1)} s, worst ${(r.worst / 1000).toFixed(1)} s, said whole by ${(r.whole / 1000).toFixed(1)} s, over the rider ${(r.over / 1000).toFixed(1)} s, calls ${r.calls}`);
}
