/** What went wrong in a rehearsed workout, by arithmetic (first-lift.mjs): what was done against what was kept, and time with nothing to do. */

/** Worst first. kept: his record is wrong. lost: sets or the workout gone. began: a set ran without him. deaf: a word did nothing. hand: he had to walk over. wait: nothing to do and nobody says so. gap: a word fell between two sessions of the microphone, which Chrome does by itself. warm: a warm-up's count, which nothing is planned from. */
export const RANK = ['lost', 'kept', 'note', 'stuck', 'began', 'hand', 'deaf', 'wait', 'page', 'gap', 'warm'];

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
      const i = kept.findIndex((y) => !y.seen && same(y.name, x.lift) && `${y.kind === 'warmup' ? 'warm-up' : 'set'} ${y.set}` === x.set);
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
