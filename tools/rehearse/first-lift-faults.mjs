/** What went wrong in a rehearsed workout, by arithmetic (first-lift.mjs): what was done against what was kept, and time with nothing to do. */

import { shortName } from '../../src/strength/buddy-words.js';

/** Worst first. kept: his record is wrong. lost: sets or the workout gone. began: a set ran without him. deaf: a word did nothing. hand: he had to walk over. wait: nothing to do and nobody says so. gap: a word fell between two sessions of the microphone, which Chrome does by itself. warm: a warm-up's count, which nothing is planned from. */
/** down: weights over them and no word on how to get them down. arm: the side changes and nobody says so, or too soon. twice: a rest run out, and then another countdown. */
export const RANK = ['lost', 'kept', 'down', 'arm', 'note', 'stuck', 'began', 'hand', 'deaf', 'twice', 'wait', 'page', 'gap', 'warm'];

/** The screen may show a lift by its short name; what is saved has the full one. */
const same = (a, b) => a.toLowerCase().replace(/[^a-z]/g, '').startsWith(b.toLowerCase().replace(/[^a-z]/g, '').slice(0, 14));

/** @param {{sets: object[], saved: object[]|null, stuck: boolean, errors: string[]}} r @param {object[]} log */
export function faults(r, log) {
  const out = [];
  const add = (kind, s, what) => out.push({ kind, s, what });
  const startOf = (k) => log.find((l) => l.who === 'LIFTER' && l.what.startsWith(`set ${k} begins`))?.s ?? 0;
  if (r.stuck) add('stuck', log.at(-1)?.s ?? 0, 'the workout never ended');
  if (!r.saved) add('lost', log.at(-1)?.s ?? 0, 'no lift was saved');
  else {
    const kept = r.saved.filter((x) => x.kind !== 'skipped');
    const doneSets = r.sets.filter((x) => log.some((l) => l.who === 'LIFTER' && l.s >= startOf(x.k) && l.what.startsWith('last rep')));
    for (const x of doneSets) {
      const i = kept.findIndex((y) => !y.seen && (same(y.name, x.lift) || same(shortName(y), x.lift)) && `${y.kind === 'warmup' ? 'warm-up' : 'set'} ${y.set}` === x.set);
      if (i < 0) { add('lost', startOf(x.k), `${x.lift}, ${x.set}: ${x.did} done, and nothing kept`); continue; }
      const y = kept[i];
      y.seen = true;
      if (y.reps !== x.did) add(x.set.startsWith('warm') ? 'warm' : 'kept', startOf(x.k), `${x.lift}, ${x.set}: ${x.did} reps done, ${y.reps} kept`);
      if (x.lb && y.weight !== x.lb) add('kept', startOf(x.k), `${x.lift}, ${x.set}: ${x.lb} lb in the hands, ${y.weight} kept`);
      if (x.toldLeft && y.rir !== null && y.rir !== x.left) add('kept', startOf(x.k), `${x.lift}, ${x.set}: ${x.left} left, ${y.rir} kept`);
    }
    for (const y of kept.filter((z) => !z.seen)) add('kept', 0, `${y.name}, ${y.kind} ${y.set}: ${y.reps} reps kept, and nobody did that set`);
    for (const y of kept) delete y.seen;
  }
  for (const l of log) {
    if (l.who !== 'OOPS') continue;
    add(l.tap ? 'hand' : /not ready|no rest/.test(l.what) ? 'began' : /without my workout/.test(l.what) ? 'lost' : 'kept', l.s, l.what);
  }
  for (const l of log) if (l.who === 'SAYS' && l.again) add(l.again === 'gap' ? 'gap' : 'deaf', l.s, `said again: “${l.what}”`);
  for (const f of changeovers(log)) add(f.kind, f.s, f.what);
  const waits = waitsIn(log);
  for (const w of waits) add('wait', w.s, w.what);
  for (const n of lostNotes(r)) add('note', n.s, `“${n.said}” (${n.screen}) isn't in his notes`);
  for (const e of r.errors ?? []) add('page', 0, e.split('\n')[0]);
  return out.sort((a, b) => RANK.indexOf(a.kind) - RANK.indexOf(b.kind) || a.s - b.s);
}

/** Stretches of 20 s or more in which they are done with their part and neither the screen nor the voice says anything new. */
export function waitsIn(log, least = 20) {
  const out = [];
  let from = null;
  for (const l of log) {
    if (l.who === 'LIFTER' && l.what.startsWith('last rep')) from = l.s;
    else if (from !== null && ['COACH', 'SAYS', 'SCREEN'].includes(l.who)) { if (l.s - from >= least) out.push({ s: from, what: `${Math.round(l.s - from)} s after the last rep with nothing said or shown` }); from = null; }
  }
  return out;
}

/** The moments between lifting and resting (hunt.md R10 to R12), read from what was said and shown. @param {object[]} log */
export function changeovers(log) {
  const out = [];
  const says = (from, sec, re) => log.some((l) => l.who === 'COACH' && l.s >= from - 1 && l.s <= from + sec && re.test(l.what));
  const came = (l, re) => l.who === 'SCREEN' && l.came?.map((x) => re.exec(x)).find(Boolean);
  let set = null; // { lift, lb, began }
  let rest = null; // { at, sec }
  for (const l of log) {
    const begins = l.who === 'LIFTER' && /^set \d+ begins: (.*?), (?:warm|set).* at (\S+) lb/i.exec(l.what);
    if (begins) {
      if (rest?.sec && set && set.lift === begins[1] && set.lb === begins[2] && l.s - rest.at >= rest.sec - 1) {
        const first = log.find((x) => x.s >= l.s && x.who === 'LIFTER' && x.what.startsWith('first rep'));
        if (first && first.s - rest.at > rest.sec + 5) out.push({ kind: 'twice', s: l.s, what: `${begins[1]}: “rest ${rest.sec}” ran out, then ${Math.round(first.s - l.s)} s more of counting in` });
      }
      set = { lift: begins[1], lb: begins[2] };
      rest = null;
    }
    if (l.who === 'SCREEN' && l.is === 'rest' && !rest) rest = { at: l.s, sec: 0 };
    const told = rest && l.who === 'COACH' && /\bRest (\d+)\./.exec(l.what);
    if (told) rest.sec = Number(told[1]);
    if (came(l, /that's \d+|weights to your chest/i) && !came(l, /sit up/i) && /press/i.test(set?.lift ?? '') && !(says(l.s, 6, /chest/i) && says(l.s, 6, /sit up/i))) out.push({ kind: 'down', s: l.s, what: `${set.lift}: the last rep is up, and nothing says how to get the weights down` });
    const other = came(l, /now the (.*?)(?:,| ·) start in (\d+)/i);
    if (other && !says(l.s, 4, new RegExp(other[1], 'i'))) out.push({ kind: 'arm', s: l.s, what: `${set?.lift}: over to the ${other[1]}, and nobody says so` });
    if (other && Number(other[2]) < 18) out.push({ kind: 'arm', s: l.s, what: `${set?.lift}: ${other[2]} s to put it down, walk round and kneel` });
  }
  return out;
}

/** Where the seconds of a workout went. lift: first rep to last. rest: as long as the coach asked for. The others are neither. */
export function minutes(log) {
  const t = { lift: 0, rest: 0, questions: 0, setUp: 0, countIn: 0, putDown: 0, end: 0 };
  let at = 0;
  let part = 'questions';
  let asked = 0;
  const to = (s, next) => {
    const sec = s - at;
    if (part === 'rest') { const planned = Math.min(sec, asked); t.rest += planned; t.setUp += sec - planned; } else t[part] += sec;
    at = s;
    part = next;
  };
  for (const l of log) {
    if (l.who === 'COACH') { const m = /\bRest (\d+)\./.exec(l.what); if (m && part === 'rest') asked = Number(m[1]); }
    if (l.who === 'LIFTER' && /^set \d+ begins/.test(l.what)) to(l.s, 'countIn');
    else if (l.who === 'LIFTER' && l.what.startsWith('first rep')) to(l.s, 'lift');
    else if (l.who === 'LIFTER' && l.what.startsWith('last rep')) to(l.s, 'putDown');
    else if (l.who === 'SCREEN' && ['rest', 'checkin', 'summary'].includes(l.is) && part === 'putDown') { to(l.s, l.is === 'rest' ? 'rest' : 'end'); asked = 0; }
  }
  to(log.at(-1)?.s ?? at, 'end');
  return Object.fromEntries(Object.entries(t).map(([k, v]) => [k, Math.round(v)]));
}

const plainWords = (x) => x.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
/** Notes said and not written down whole. */
const lostNotes = (r) => { const all = plainWords([...(r.wrote ?? []).map((f) => f.text), ...(r.heard ?? [])].join(' ')); return (r.notes ?? []).filter((n) => !all.includes(plainWords(n.said))); };

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** The report, worst first, and one line a lifter. */
export function faultsText(results) {
  const all = results.flatMap((r) => r.faults.map((f) => ({ ...f, name: r.name }))).sort((a, b) => RANK.indexOf(a.kind) - RANK.indexOf(b.kind));
  const lines = results.map((r) => (r.failed ? `${r.name}: FAILED ${r.failed}` : `${r.name}: ${r.minutes} min (${r.time ? Object.entries(r.time).map(([k, v]) => `${k} ${(v / 60).toFixed(1)}`).join(', ') : ''}), ${r.sets.length} sets, ${r.saved?.length ?? 0} kept, ${r.taps} walks to the laptop, ended at ${r.end}. ${r.faults.length ? RANK.map((k) => [k, r.faults.filter((f) => f.kind === k).length]).filter(([, n]) => n).map(([k, n]) => `${k} ${n}`).join(', ') : 'clean'}`));
  const alike = new Map();
  for (const f of all) { const k = `${f.kind}|${f.name}|${/^(said again|it did not take)/.test(f.what) ? f.what.replace(/: I walked.*/, '') : f.s + f.what}`; if (alike.has(k)) alike.get(k).times += 1; else alike.set(k, { ...f, times: 1 }); }
  return `${lines.join('\n')}\n\n${[...alike.values()].map((f) => `${f.kind.toUpperCase().padEnd(6)} ${f.name.padEnd(10)} ${clock(f.s).padStart(5)}  ${f.what}${f.times > 1 ? ` (${f.times} times)` : ''}`).join('\n')}\n`;
}
