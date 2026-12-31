#!/usr/bin/env node
/**
 * Every control of a workout, and what the coach does with the words a person would use for it. No browser: the coach's own rules on a
 * made-up clock (test/strength/buddy-gym.js), as on the phone, where every line heard is the lifter's.
 *
 *   node tools/rehearse/by-voice.mjs            the controls whose words do nothing, or something else
 *   ... --all      every control and every line     --md <file>   the same as a table     --json
 *
 * A control in strength.html with no row here is named and fails: a button nobody can say is found the day it is added.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { gym } from '../../test/strength/buddy-gym.js';
import { CONTROLS, NOT_IN_A_WORKOUT } from './by-voice-words.js';

const PAGE = new URL('../../strength.html', import.meta.url);

/** What stands in for the page: every ask of it is written down, and done. */
function wired(g) {
  const did = [];
  const b = g.b;
  b.count = (what, n) => { did.push(`count:${what}${n === undefined ? '' : `:${n}`}`); return what === 'wait' ? 'held' : true; };
  b.pace = (what) => { did.push(`pace:${what}`); return true; };
  b.teach = (what) => { did.push(`teach:${what}`); return what !== 'view:back'; };
  b.swap = () => { did.push('swap'); return 'The other one is up.'; };
  b.leave = () => { did.push('leave'); return true; };
  return did;
}

/** Pull-ups first, for what is only there on one. */
const ON_THE_BAR = { name: 'Day T', items: [{ ex: 'pull-up', sets: 3, low: 3, high: 10, reps: 3, weight: 0 }, { ex: 'row', sets: 2, low: 8, high: 12, reps: 10, weight: 20 }] };

/** A workout brought to a moment. */
export async function at(moment) {
  if (moment.startsWith('bar ')) return bring(gym({ key: null, workout: ON_THE_BAR }), moment.slice(4));
  return bring(gym({ key: null }), moment);
}
async function bring(g, moment) {
  const did = wired(g);
  await g.wait(20);
  if (moment === 'ready') return { g, did };
  await g.say('ready');
  await g.wait(45);
  if (moment === 'set') return { g, did };
  if (moment === 'ending') { await g.say('end workout'); await g.wait(4); return { g, did }; }
  await g.say('done');
  await g.wait(12);
  if (moment === 'still') { await g.say('stop'); await g.wait(5); return { g, did }; }
  if (moment === 'wrap') {
    await g.say('end workout'); await g.wait(4); await g.say('yes'); await g.wait(2);
    const how = { said: [], not: async (on) => { did.push(`not:${on}`); return true; }, rate: (n) => { did.push(`rate:${n}`); return { kept: true }; }, rated: () => false, open: () => null };
    g.b.finished('', how, () => 'Good work.');
    await g.wait(6);
  }
  return { g, did };
}

const stand = ({ g, did }) => { const s = g.session, r = s.log.at(-1); return { phase: s.phase, i: s.i, sets: s.log.length, reps: r?.reps ?? null, weight: r?.weight ?? null, next: (s.phase === 'rest' ? s.next : s.step)?.weight ?? null, lift: (s.phase === 'rest' ? s.next : s.step)?.ex ?? null, steps: s.steps.filter((x, k) => !s.dropped?.has?.(k)).length, restEnd: s.restEnd ?? null, still: s.stillFrom !== null, ending: Boolean(g.b.ending), mode: g.b.mode, note: Boolean(g.b.turn?.note), lower: s.steps.some((x, k) => k >= s.i && x.lower), did: did.length }; };

/** One line said at one moment. */
export async function tryLine(moment, line, want) {
  const w = await at(moment);
  const before = stand(w), from = w.g.now(), n = w.g.log.workouts.at(-1)?.lines.length ?? 0;
  await w.g.say(line);
  await w.g.wait(3);
  const after = stand(w), acts = (w.g.log.workouts.at(-1)?.lines ?? []).slice(n).filter(([, t]) => t === 'heard').map(([, , d]) => d.act);
  const did = w.did.slice(before.did), said = w.g.since(from).join(' / ');
  return { line, ok: Boolean(want({ before, after, did, said, acts })), acts, did, said };
}

export async function all() {
  const rows = [];
  for (const c of CONTROLS) for (const [moment, want] of Object.entries(c.at)) {
    const lines = [];
    for (const line of c.say) lines.push(await tryLine(moment, line, want));
    rows.push({ id: c.id, what: c.what, moment, good: lines.filter((l) => l.ok).length, of: lines.length, lines });
  }
  return rows;
}

/** Buttons of the page nobody has a row for. */
export function unlisted(html = readFileSync(PAGE, 'utf8')) {
  const ids = [...html.matchAll(/<button[^>]*?\bid="([^"]+)"/g)].map((m) => m[1]);
  const known = new Set([...CONTROLS.flatMap((c) => c.id.split(' ')), ...NOT_IN_A_WORKOUT]);
  return ids.filter((id) => !known.has(id));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2), rows = await all(), left = unlisted();
  if (a.includes('--json')) console.log(JSON.stringify({ rows, unlisted: left }));
  else for (const r of rows) {
    if (!a.includes('--all') && r.good === r.of) continue;
    console.log(`${r.good}/${r.of} ${r.moment.padEnd(6)} ${r.id}: ${r.what}`);
    for (const l of r.lines) if (a.includes('--all') || !l.ok) console.log(`    ${l.ok ? 'ok' : 'NO'} "${l.line}" -> ${l.acts.join(',') || '-'} [${l.did.join(',')}] ${l.said.slice(0, 110)}`);
  }
  const md = a.includes('--md') ? a[a.indexOf('--md') + 1] : null;
  if (md) writeFileSync(md, `# Every control of a workout, by voice\n\nMade by tools/rehearse/by-voice.mjs. The words as text, on the phone's rules: a real microphone is another question.\n\n| Moment | Control | Say | Works | Doesn't |\n|---|---|---|---|---|\n${rows.map((r) => `| ${r.moment} | ${r.what} | ${r.good}/${r.of} | ${r.lines.filter((l) => l.ok).map((l) => l.line).join('; ')} | ${r.lines.filter((l) => !l.ok).map((l) => l.line).join('; ')} |`).join('\n')}\n`);
  if (left.length) console.log(`no row for: ${left.join(', ')}`);
  if (left.length) process.exitCode = 1;
}
