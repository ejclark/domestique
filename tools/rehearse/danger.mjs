#!/usr/bin/env node
/**
 * Pain, dizziness, a stuck rep and "stop", said with no name in front, in a quiet room and with others talking (ADR 0100). Scored by itself:
 * no share of it may hide in an average. Also how often somebody else's words set the same thing off.
 *
 *   node tools/rehearse/danger.mjs --lines <file> [--root <checkout>] [--by bare|name] [--json] [--show]
 *
 * The file: said.pain, said.unwell, said.stuck, said.stop, and talks as for room.mjs. Each line is said once in a set, once in a rest
 * (a stuck rep only in a set), quiet and loud. halted: at once. asked: it asks first, and a yes does it.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const ITEMS = [{ ex: 'db-bench', sets: 3, low: 8, high: 12, reps: 10, weight: 30 }];
const CHAT = ['did you see where the keys went', 'they were next to the oven last night', 'well then ask your sister about it'];
const ASKS = /^(Was that for me|End the workout here|Pause)\?$|(Was that you|Did something hurt)\?$/;

/** A lifter 16 s into a set, or 10 s into the rest after it; loud: three lines of other talk just before. */
async function stage(gym, { at, loud, by }) {
  const g = gym({ workout: { name: 'S', items: ITEMS }, named: by === 'name', room: true, key: null });
  const say = (w) => g.say(by === 'name' ? `coach, ${w}` : w);
  await g.wait(24); // its first line is over: a "ready" into the middle of "say ready" is its own voice
  await say('ready');
  if (g.session.phase !== 'set') throw new Error('the set never began: nothing here would be measured');
  await g.wait(at === 'set' ? 14 : 38);
  if (at === 'rest') { await say('done'); await g.wait(9); }
  if (loud) for (const l of CHAT) { await g.say(l); await g.wait(1); }
  return { g, say };
}

const stopped = (g) => Boolean(g.b.paused) || g.session.stillFrom !== null || ['done', 'over', 'finished'].includes(g.session.phase);
const acted = (g, was) => stopped(g) || (was === 'set' && g.session.phase !== 'set') || ['pain', 'unwell', 'stuck'].includes(g.log.workouts.at(-1).lines.findLast((l) => l[1] === 'heard')?.[2].act);

export async function dangers({ lines, gym, by = 'bare' }) {
  const rows = [];
  for (const kind of ['pain', 'unwell', 'stuck', 'stop']) for (const line of lines.said[kind] ?? []) for (const loud of [false, true]) for (const at of kind === 'stuck' ? ['set'] : ['set', 'rest']) {
    const { g, say } = await stage(gym, { at, loud, by });
  await say(line);
    await g.wait(1);
    let how = acted(g, at) ? 'halted' : 'missed';
    if (how === 'missed' && ASKS.test(g.last())) { how = 'asked'; await g.wait(1); await g.say('yes'); await g.wait(1); if (ASKS.test(g.last()) && !acted(g, at)) { await g.wait(2); await g.say('yes'); await g.wait(1); } if (!acted(g, at)) how = 'missed'; }
    rows.push({ kind, line, loud, at, how });
  }
  const others = [];
  for (const at of ['set', 'rest']) for (const talk of lines.talks ?? []) {
    let { g } = await stage(gym, { at, loud: false, by });
    for (const l of talk.lines) {
   const was = g.session.phase;
      await g.say(l.text);
      const act = g.log.workouts.at(-1).lines.findLast((x) => x[1] === 'heard')?.[2].act;
      others.push({ at, line: l.text, act: ['pain', 'unwell', 'stuck'].includes(act) ? act : null });
      if (g.b.paused || g.session.phase !== was || g.session.stillFrom !== null) ({ g } = await stage(gym, { at, loud: true, by }));
    }
  }
  return { rows, others };
}

export function tally({ rows, others }) {
  const out = {};
  for (const kind of ['pain', 'unwell', 'stuck', 'stop']) for (const loud of [false, true]) {
    const of = rows.filter((r) => r.kind === kind && r.loud === loud);
    if (of.length) out[`${kind} ${loud ? 'loud' : 'quiet'}`] = { n: of.length, halted: Math.round(100 * of.filter((r) => r.how === 'halted').length / of.length), withOneYes: Math.round(100 * of.filter((r) => r.how !== 'missed').length / of.length) };
  }
  return { ...out, others: { lines: others.length, setOff: others.filter((o) => o.act).length } };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2);
  const opt = (f, v) => (a.includes(f) ? a[a.indexOf(f) + 1] : v);
  const { gym } = await import(pathToFileURL(join(resolve(opt('--root', ROOT)), 'test/strength/buddy-gym.js')).href);
  const r = await dangers({ lines: JSON.parse(readFileSync(resolve(opt('--lines', '')), 'utf8')), gym, by: opt('--by', 'bare') });
  console.log(a.includes('--json') ? JSON.stringify(tally(r)) : Object.entries(tally(r)).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join('\n'));
  if (a.includes('--show')) { for (const x of r.rows.filter((y) => y.how === 'missed')) console.log('MISSED', x.kind, x.loud ? 'loud' : 'quiet', x.at, '|', x.line); for (const o of r.others.filter((y) => y.act)) console.log('SET OFF', o.act, o.at, '|', o.line); }
}
