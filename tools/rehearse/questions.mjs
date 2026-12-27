#!/usr/bin/env node
/**
 * Plain questions to the coach, with no name in front (ADR 0100): are they answered at once, asked about ("Was that for me?") or let go?
 * Beside them, what must not be answered: things said aloud by somebody alone at home, and somebody else's talk.
 *
 *   node tools/rehearse/questions.mjs --lines <file> [--root <checkout>] [--json] [--show asked,nothing,moved,private,others]
 *
 * The file: said.next, said.chat, private (optional), and talks as for room.mjs. Each line is said before the first set, in a set and in a rest,
 * in a quiet room and after three lines of other talk. moved: it changed the workout, which no question may do.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const ITEMS = [{ ex: 'db-bench', sets: 3, low: 8, high: 12, reps: 10, weight: 30 }, { ex: 'row', sets: 3, low: 8, high: 12, reps: 10, weight: 35 }];
const CHAT = ['did you see where the keys went', 'they were next to the oven last night', 'well then ask your sister about it'];
const ASKS = /^(Was that for me|End the workout here|Pause|Set done|Ready to go|Skip the rest|Drop that lift)\b.*\?$|(Was that you|Did something hurt)\?$/;
const PLACES = ['ready', 'set', 'rest'];

/** What a line comes to, said in that moment. @returns {Promise<'answered'|'asked'|'nothing'|'moved'>} */
async function comesTo(gym, line, { at, loud }) {
  const g = gym({ workout: { name: 'S', items: ITEMS }, room: true, key: 'k', replyMs: 800, reply: () => ({ text: JSON.stringify({ say: 'About even with last time.', sets: [], weight: 'same', act: 'none', feedback: false }) }) });
  await g.wait(24); // its first line is over: a "ready" into the middle of "say ready" is its own voice
  if (at !== 'ready') { await g.say('ready'); if (g.session.phase !== 'set') throw new Error('the set never began: nothing here would be measured'); await g.wait(at === 'set' ? 14 : 38); }
  if (at === 'rest') { await g.say('done'); await g.wait(9); }
  if (loud) for (const l of CHAT) { await g.say(l); await g.wait(1); }
  const state = () => JSON.stringify([g.session.phase, g.session.i, g.session.stillFrom, Boolean(g.b.paused), g.session.log.length, g.session.steps.map((s) => [s.weight, s.reps])]);
  const was = { state: state(), spoken: g.spoken.length, calls: g.calls.length };
  await g.say(line);
  await g.wait(1);
  if (state() !== was.state) return 'moved';
  if (g.calls.length > was.calls) return 'answered';
  const said = g.spoken.slice(was.spoken).map((s) => s.text);
  return said.some((s) => ASKS.test(s)) || g.b.wonder ? 'asked' : g.log.workouts.at(-1).lines.some((l) => l[1] === 'heard' && l[2]?.text === line) || said.length ? 'answered' : 'nothing';
}

export async function questions({ lines, gym }) {
  const rows = [];
  const add = async (kind, line, at, loud) => rows.push({ kind, line, at, loud, how: await comesTo(gym, line, { at, loud }) });
  for (const kind of ['next', 'chat']) for (const line of lines.said[kind] ?? []) for (const at of PLACES) for (const loud of [false, true]) await add(kind, line, at, loud);
  for (const line of lines.private ?? []) for (const at of PLACES) await add('private', line, at, false);
  for (const t of lines.talks ?? []) for (const [i, l] of t.lines.entries()) await add('others', l.text, PLACES[i % 3], i % 2 === 1);
  return rows;
}

export function tally(rows) {
  const out = {};
  for (const r of rows) {
    const o = out[`${r.kind} ${r.loud ? 'loud' : 'quiet'}`] ??= { n: 0, answered: 0, asked: 0, nothing: 0, moved: 0 };
    o.n += 1;
    o[r.how] += 1;
  }
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2);
  const opt = (f, v) => (a.includes(f) ? a[a.indexOf(f) + 1] : v);
  const { gym } = await import(pathToFileURL(join(resolve(opt('--root', ROOT)), 'test/strength/buddy-gym.js')).href);
  const rows = await questions({ lines: JSON.parse(readFileSync(resolve(opt('--lines', join(ROOT, 'test/fixtures/room-talk.json'))), 'utf8')), gym });
  console.log(a.includes('--json') ? JSON.stringify(tally(rows)) : Object.entries(tally(rows)).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join('\n'));
  const show = opt('--show', '').split(',');
  for (const r of rows) if (['next', 'chat'].includes(r.kind) ? show.includes(r.how) : show.includes(r.kind) && ['answered', 'moved'].includes(r.how)) console.log(r.how.toUpperCase(), r.kind, r.loud ? 'loud' : 'quiet', r.at, '|', r.line);
}
