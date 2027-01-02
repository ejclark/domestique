#!/usr/bin/env node
/**
 * Somebody lifts and talks to the coach as to a trainer, in a room with other talk and the coach's own voice from the speakers (ADR 0100).
 * No page and no pictures: the coach's rules on a clock wound by hand, so hundreds of workouts take seconds. The lines are made up, in
 * test/fixtures/room-talk.json; a file of lines nobody building this has read gives the honest number.
 *
 *   node tools/rehearse/room.mts [--lines <file>] [--root <checkout>] [--by name|bare] [--runs 60] [--json] [--show took,fooled,own,kept,asked]
 *   --by name: every line begins with "coach", for a version that needs it, or one where it is an option; --by phone: no name and nobody weighing who it is for
 *
 * Each workout is told by a script that knows the truth: what was said to whom, what was done. Whatever a line sets off is seen by
 * comparing the workout before and after it. Four rooms: quiet, a call, people talking, a TV or a class; the speakers are on in half of them.
 */
import { readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const ROOMS = { quiet: [], call: ['call', 'ai-call'], people: ['family'], tv: ['tv', 'video'] };
const ITEMS = [{ ex: 'db-bench', sets: 3, low: 8, high: 12, reps: 10, weight: 30 }, { ex: 'row', sets: 3, low: 8, high: 12, reps: 10, weight: 35 }, { ex: 'curl', sets: 2, low: 8, high: 12, reps: 10, weight: 20 }];
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

/** The same numbers for the same seed. */
function dice(seed) {
  let a = (seed * 2654435761) >>> 0;
  const rnd = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { rnd, from: (lo, hi) => lo + rnd() * (hi - lo), one: (list) => list[Math.floor(rnd() * list.length)], chance: (p) => rnd() < p };
}

/** What Claude would make of a line, at its best: this stand-in never gets one wrong, so what is lost is lost before it. */
const UNDERSTOOD = {
  done: () => ({ act: 'done' }), done_n: (n, sets) => ({ act: 'done', sets: [{ n: sets + 1, reps: n, left: null }] }), more: () => ({ act: 'more' }), resume: () => ({ act: 'resume' }),
  heavy: () => ({ weight: 'lighter' }), light: () => ({ weight: 'heavier' }), left_n: (n, sets) => ({ sets: [{ n: sets, reps: null, left: n }] }),
};
/** What a line can move, as it stands. */
const state = (g) => ({ phase: `${g.session.phase}${g.session.i}`, log: JSON.stringify(g.session.log.map((r) => [r.ex, r.reps, r.weight, r.rir, r.kind])), plan: JSON.stringify(g.session.steps.map((s) => [s.ex, s.weight, s.reps])), paused: g.session.stillFrom !== null, hush: g.b.hush, calls: g.calls.length, rest: g.session.restEnd ?? 0, stands: Boolean(g.b.rest?.still) });
/** What changed between two of them, worst first. */
function moved(a, b) {
  if (a.phase !== b.phase) return b.phase.startsWith('set') ? 'a set began' : a.phase.startsWith('set') ? 'a set ended' : 'the workout moved on';
  if (a.log !== b.log) return 'the record changed';
  if (a.plan !== b.plan) return 'the plan changed';
  if (a.paused !== b.paused) return 'paused or went on';
  if (a.hush !== b.hush) return 'hushed';
  if (b.calls > a.calls) return 'sent to Claude';
  if (b.rest > a.rest + 12000 || (b.stands && !a.stands)) return 'more rest'; // an amount, or "wait": it stands until they say so (ADR 0136)
  return null;
}
const SERIOUS = ['a set began', 'a set ended', 'the workout moved on', 'the record changed', 'the plan changed', 'paused or went on', 'hushed'];

/** One line of theirs to the coach, and what came of it. */
type Line = { intent: string, line: string, firstLine: string, tries: number, asked: number, sec: number|null, acts?: string[], ok?: boolean; wrong?: string };
/** A line that wasn't for the coach and still moved something. line: the coach's own; early: so long before the last rep was down, s. */
type Slip = { at: number; text: string; did: string; talk?: string; act?: string; early?: number; line?: string };
type Workout = { room: string; seed: number; said: Line[]; fooled: Slip[]; own: Slip[]; asked: number; askedMine: number; sent: number; kept: number; talk: number; begun: object[]; cut: number; sets?: number; sentWhat?: string[]; askedBy?: string[]; askedAt?: string[] };
/** One workout. @returns what was said, what came of it, and what was saved beside what was done */
export async function workout({ lines, gym, seed, room, by, speakers }): Promise<Workout> {
  const d = dice(seed);
  let telling = null; // what the lifter is saying: a line of theirs that goes to Claude is understood there, every time
  const g = gym({ workout: { name: 'S', items: ITEMS }, named: by === 'name', room: by !== 'phone', key: 'k', replyMs: 1500, reply: (body) => ({ text: JSON.stringify({ say: 'About even with the last one.', sets: [], weight: 'same', act: 'none', ...(telling && JSON.stringify(body).includes(JSON.stringify(telling.line).slice(1, -1)) && UNDERSTOOD[telling.intent]?.(telling.n, g.session.log.length)) }) }) });
  const out: Workout = { room, seed, said: [], fooled: [], own: [], asked: 0, askedMine: 0, sent: 0, kept: 0, talk: 0, begun: [], cut: 0 };
  const t0 = g.now();
  const sec = () => (g.now() - t0) / 1000;
  const heardLog = () => JSON.stringify(g.log.workouts?.at(-1)?.lines ?? g.log.workouts);

  /* the other talk: one conversation after another, with a break now and then */
  const talks = lines.talks.filter((x) => ROOMS[room].includes(x.kind));
  const other = [];
  if (talks.length) {
    let at = d.from(3, 40);
    let last = null;
    while (at < 2400) {
      let talk = d.one(talks);
      if (talk === last && talks.length > 1) talk = talks[(talks.indexOf(talk) + 1) % talks.length];
      last = talk;
      for (const l of talk.lines) { at += l.gap + l.text.split(' ').length * 0.33; other.push({ at, text: l.text, id: talk.id }); }
      at += d.chance(0.6) ? d.from(5, 25) : d.from(60, 200);
    }
  }

  /* the coach's own voice, back through the microphone: whole, in pieces, a little wrong */
  let echoed = 0;
  const echoes = [];
  const garble = (w) => w.filter(() => !d.chance(0.06)).map((x) => (/^\d+$/.test(x) && Number(x) < 13 && d.chance(0.5) ? WORDS[Number(x)] : x));
  const listenForCoach = () => {
    for (; echoed < g.spoken.length; echoed += 1) {
      const s = g.spoken[echoed];
      if (!speakers) continue;
      const w = s.text.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter(Boolean);
      const perWord = 0.37;
      const cutAt = d.chance(0.45) ? 1 + Math.floor(d.rnd() * (w.length - 1)) : w.length; // the recogniser breaks a line where it likes
      const start = (s.at - t0) / 1000 + 0.25;
      for (const [a, b] of cutAt < w.length ? [[0, cutAt], [cutAt, w.length]] : [[0, w.length]]) {
        const piece = garble(w.slice(a, b));
        if (piece.length) echoes.push({ from: start + a * perWord + 0.3, at: start + b * perWord + d.from(0.4, 1.1), text: piece.join(' '), line: s });
      }
    }
  };

  let doing = null; // { i, until }: the set under way, and when its last rep will be down
  let mine = 0; // until then the lifter is speaking: other lines wait, one microphone hears one line at a time
  const busyMic = () => sec() < mine;
  let lastAsk = null;
  const checkAsk = () => { const s = g.spoken.at(-1); if (s && s !== lastAsk && /Was that for me|^Set done|^Ready to go\?|^Skip the rest\?|^Drop that lift\?|^Pause\?/.test(s.text)) { lastAsk = s; return true; } return false; };

  /** The room, up to now. */
  const surroundings = async () => {
    listenForCoach();
    for (const x of g.spoken) if (x.cut && x.stopped === undefined) x.stopped = sec(); // nothing after that was ever said
    for (const e of echoes.filter((x) => !x.begun && x.from <= sec())) {
      e.begun = true;
      if (e.line.cut && e.from - 0.3 > e.line.stopped) { e.done = true; continue; }
      if (!busyMic()) g.b.words(e.text.split(' ').slice(0, 2).join(' '));
    }
    for (const e of echoes.filter((x) => x.begun && !x.done && x.at <= sec())) {
      e.done = true;
      if (busyMic()) continue;
      const was = state(g);
      g.b.heard(e.text, 0.85, g.voice.active() || d.chance(0.5));
      const m = moved(was, state(g));
      if (m) out.own.push({ at: sec(), text: e.text, line: e.line.text, did: m });
    }
    while (other.length && other[0].at <= sec()) {
      const l = other.shift();
      if (busyMic()) continue;
      out.talk += 1;
      const was = state(g);
      const spoken = g.spoken.length;
      const over = g.voice.active();
      const w = l.text.split(' ');
      for (let i = 2; i < w.length; i += 3) g.b.words(w.slice(0, i).join(' '));
      if (over && g.spoken.at(-1)?.cut && !g.voice.active()) out.cut += 1;
      g.b.heard(l.text, 0.9, over);
      const kept = l.text.split(' ').length > 3 && heardLog().includes(JSON.stringify(l.text).slice(1, -1));
      if (kept) out.kept += 1;
      const m = moved(was, state(g));
      if (m && SERIOUS.includes(m)) { out.fooled.push({ at: sec(), text: l.text, talk: l.id, did: m, act: g.log.workouts.at(-1)?.lines.findLast((x) => x[1] === 'heard')?.[2].act, ...(m === 'a set ended' && doing && { early: Math.round(doing.until - sec()) }) }); if (process.env.TRACE) console.log(l.text, m, JSON.stringify(g.log.workouts.at(-1).lines.slice(-6))); }
      else if (m === 'sent to Claude' || (kept && g.b.turn)) { out.sent += 1; (out.sentWhat ??= []).push(l.text); }
      else if (g.b.wonder && spoken <= g.spoken.length && g.b.wonder?.text === l.text) { out.asked += 1; (out.askedBy ??= []).push(`${g.b.wonder.cmd?.type ?? 'talk'} ${phase()}`); out.askedAt ??= []; out.askedAt.push(l.text); }
    }
  };
  const wait = async (s) => { for (const end = sec() + s; sec() < end - 0.01;) { await g.wait(0.25); await surroundings(); } };

  /** Say it to the coach; if nothing comes of it, answer its question or say it again, and in the end press the button. */
  const tell = async (intent, line, worked, press?, n = null) => {
    const at = sec();
    const row: Line = { intent, line, firstLine: line, tries: 0, asked: 0, sec: null };
    const text = () => (by === 'name' ? `coach, ${row.tries > 1 ? row.line : line}` : row.line);
    out.said.push(row);
    for (;;) {
      row.tries += 1;
      while (g.voice.active() && d.chance(0.8)) await wait(0.25); // most people let it finish
      const w = text().split(' ');
      mine = sec() + w.length * 0.33 + 1.3;
      telling = { intent, line: row.line, n };
      let over = false;
      for (let i = 0; i < w.length; i += 3) { over ||= g.voice.active(); g.b.words(w.slice(0, i + 3).join(' ')); await wait(Math.min(3, w.length - i) * 0.33); }
      await wait(0.6);
      checkAsk();
      g.b.heard(text(), 0.92, over);
      (row.acts ??= []).push(g.log.workouts?.at(-1)?.lines.findLast((l) => l[1] === 'heard')?.[2].act ?? 'nothing'); // what became of it
      mine = 0;
      for (let k = 0; k < 28 && !worked(); k += 1) {
        await wait(0.25);
        if (checkAsk()) {
          row.asked += 1;
          out.askedMine += 1;
          while (g.voice.active()) await wait(0.25);
          await wait(d.from(0.6, 1.4));
          mine = sec() + 1;
          const reply = d.one(['yes', 'yeah', 'yep', ...(/^Set done/.test(lastAsk.text) ? ['done', n ? `yes ${n}` : 'set done'] : /^Ready/.test(lastAsk.text) ? ['ready'] : [])]);
          g.b.words(reply);
          await wait(0.6);
          g.b.heard(reply, 0.92, false);
          mine = 0;
          await wait(0.5);
        }
      }
      if (worked()) { row.sec = Math.round((sec() - at) * 10) / 10; row.ok = true; return row; }
      if (row.tries >= 3) { row.ok = false; if (process.env.TRACE) console.log('LOST', intent, line, JSON.stringify(g.log.workouts.at(-1).lines.slice(-22))); if (press) press(); return row; }
      row.line = d.one(lines.said[intent.replace(/:.*/, '')]).replace('{n}', n ?? '');
    }
  };

  const say = lines.said;
  const phase = () => g.session.phase;
  await wait(d.from(12, 30));
  if (phase() === 'ready') await tell('ready', d.one(say.ready), () => phase() !== 'ready', () => g.play(g.session.start(g.now())));
  let guard = 0;
  while (!['done', 'finished', 'over'].includes(phase()) && guard < 30 && sec() < 2300) {
    guard += 1;
    if (phase() === 'set') {
      const { i, step } = g.session;
      const reps = d.chance(0.3) ? Math.max(3, step.reps + Math.round(d.from(-4, 3))) : step.reps;
      const lift = d.from(4, 9) + reps * (step.side ? 2 : 1) * d.from(2.6, 3.8);
      const from = sec();
      doing = { i, until: from + lift };
      while (sec() - from < lift && g.session.i === i && phase() === 'set') await wait(0.5);
      if (g.session.i !== i || phase() !== 'set') { out.begun.push({ at: sec(), what: 'the set ended before I had finished', i }); }
      else {
        const told = reps !== step.reps || d.chance(0.2);
        const line = told ? d.one(say.done_n).replace('{n}', reps) : d.one(say.done);
        const row = await tell(told ? 'done_n' : 'done', line, () => phase() !== 'set' || g.session.i !== i, () => g.play(g.session.done(g.now())), reps);
        const r = g.session.log.at(-1);
        if (row.ok && told && r) { await wait(1); if (g.session.log.at(-1)?.reps !== reps) row.wrong = `${g.session.log.at(-1)?.reps} kept, ${reps} done`; }
      }
      continue;
    }
    if (phase() === 'rest') {
      const { i } = g.session;
      await wait(d.from(5, 14));
      const extra = d.rnd();
      const last = () => g.session.log.findLast((r) => r.kind === 'work');
      const was = state(g);
      const spokeAt = g.spoken.length;
      const answered = () => g.spoken.length > spokeAt;
      if (phase() !== 'rest' || g.session.i !== i) continue;
      if (extra < 0.18) { const n = Math.floor(d.from(0, 5)); await tell('left_n', d.one(say.left_n).replace('{n}', n), () => last()?.rir === Math.min(4, n), null, n); }
      else if (extra < 0.3) await tell('heavy', d.one(say.heavy), () => state(g).plan !== was.plan || /as light as it goes|Staying at/.test(g.last()) || !g.session.steps.slice(g.session.i + 1).some((x) => x.ex === last()?.ex));
      else if (extra < 0.36) await tell('light', d.one(say.light), () => state(g).plan !== was.plan || answered());
      else if (extra < 0.46) await tell('more', d.one(say.more), () => (g.session.restEnd ?? 0) > was.rest + 12000 || state(g).stands || phase() !== 'rest');
      else if (extra < 0.58) await tell('next', d.one(say.next), answered);
      else if (extra < 0.72) await tell('chat', d.one(say.chat), () => g.calls.length > was.calls);
      else if (extra < 0.77) { await tell('pause', d.one(say.pause), () => g.session.stillFrom !== null); await wait(d.from(10, 40)); if (g.session.stillFrom !== null) await tell('resume', d.one(say.resume), () => g.session.stillFrom === null, () => g.play(g.session.carryOn(g.now()))); }
      else if (extra < 0.81) await tell('feedback', d.one(say.feedback), (line) => g.log.workouts.at(-1).lines.some(([, type, x]) => type === 'heard' && x.text === line));
      if (phase() !== 'rest' || g.session.i !== i) { if (phase() === 'set') out.begun.push({ at: sec(), what: 'a set began before I was ready', i }); continue; }
      const set = d.from(15, 55);
      const from = sec();
      const goOn = () => tell('resume', d.one(say.resume), () => g.session.stillFrom === null, () => g.play(g.session.carryOn(g.now()))); // stopped by a line that was not theirs: they notice, and say go on
      while (sec() - from < set && phase() === 'rest') await wait(0.5);
      if (phase() === 'rest' && g.session.stillFrom !== null) await goOn();
      if (phase() === 'rest' && g.b.rest?.gate) { while (phase() === 'rest' && !g.b.rest?.waiting && sec() < 2300) await (g.session.stillFrom === null ? wait(0.5) : goOn()); if (phase() === 'rest') await tell('ready', d.one(say.ready), () => phase() !== 'rest', () => g.play(g.session.skipRest(g.now(), true))); }
      else while (phase() === 'rest' && g.session.i === i && !g.b.rest?.gate && sec() < 2300) await (g.session.stillFrom === null ? wait(0.5) : goOn());
      continue;
    }
    if (phase() === 'checkin') { await wait(20); if (phase() === 'checkin') g.play(g.session.finish(g.now())); break; }
    await wait(1);
  }
  out.sets = g.session.log.filter((r) => r.kind === 'work').length;
  return out;
}

/** The scores, each on its own: no one number stands for them all. */
export function score(runs) {
  const said = runs.flatMap((r) => r.said);
  const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null);
  const by = (f) => { const rows = said.filter(f); return { n: rows.length, first: pct(rows.filter((r) => r.ok && r.tries === 1 && !r.asked).length, rows.length), afterAsking: pct(rows.filter((r) => r.ok && r.tries === 1).length, rows.length), inTheEnd: pct(rows.filter((r) => r.ok).length, rows.length) }; };
  const secs = said.filter((r) => r.ok).map((r) => r.sec).sort((a, b) => a - b);
  const count = (key) => { const o: Loose = {}; for (const r of runs) for (const x of r[key]) o[x.did] = (o[x.did] ?? 0) + 1; return o; };
  const sum = (key) => runs.reduce((n, r) => n + r[key], 0);
  return {
    workouts: runs.length, otherLines: sum('talk'),
    hearsHim: { all: by(() => true), moves: by((r) => /^(done|ready)/.test(r.intent)), numbers: by((r) => /_n$/.test(r.intent) && r.intent !== 'done_n'), rest: by((r) => !/^(done|ready)|_n$/.test(r.intent)), middleSec: secs[Math.floor(secs.length / 2)] ?? null, slowSec: secs[Math.floor(secs.length * 0.9)] ?? null },
    byIntent: Object.fromEntries([...new Set(said.map((r) => r.intent))].sort().map((k) => [k, by((r) => r.intent === k)])),
    fooledByOthers: { times: runs.flatMap((r) => r.fooled).length, workouts: runs.filter((r) => r.fooled.length).length, what: count('fooled'), setCutShort: runs.flatMap((r) => r.fooled).filter((x) => x.early > 2).length },
    ownVoice: { times: runs.flatMap((r) => r.own).length, what: count('own') },
    wrongCount: said.filter((r) => r.wrong).length,
    asks: { mine: sum('askedMine'), needless: sum('asked'), about: runs.flatMap((r) => r.askedBy ?? []).reduce((o, k) => ({ ...o, [k]: (o[k] ?? 0) + 1 }), {}) },
    othersKept: sum('kept'), othersSent: sum('sent'),
  };
}

export async function rehearseRoom({ lines, root = ROOT, by = 'bare', runs = 60, from = 1 }) {
  const { gym } = await import(pathToFileURL(join(root, 'test/strength/buddy-gym.ts')).href);
  const out = [];
  for (const room of Object.keys(ROOMS)) for (let n = 0; n < runs / 4; n += 1) out.push(await workout({ lines, gym, seed: from + n, room, by, speakers: n % 2 === 0 }));
  return out;
}

if (!isMainThread && workerData?.lines) parentPort.postMessage(await rehearseRoom(workerData));
else if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2);
  const opt = (f, v) => (a.includes(f) ? a[a.indexOf(f) + 1] : v);
  const lines = JSON.parse(readFileSync(resolve(opt('--lines', join(ROOT, 'test/fixtures/room-talk.json'))), 'utf8'));
  const o = { lines, root: resolve(opt('--root', ROOT)), by: opt('--by', 'bare'), runs: Number(opt('--runs', 60)), from: Number(opt('--from', 1)) };
  const jobs = Math.min(availableParallelism(), Math.ceil(o.runs / 8)); // the same workouts, shared out over the processors
  const each = Math.ceil(o.runs / 4 / jobs);
  const part = (k) => ({ ...o, from: o.from + k * each, runs: Math.max(0, Math.min(each, o.runs / 4 - k * each)) * 4 });
  const runs = (await Promise.all(Array.from({ length: jobs }, (_, k) => new Promise<Workout[]>((done, fail) => { new Worker(new URL(import.meta.url), { workerData: part(k) }).once('message', done).once('error', fail); })))).flat();
  const result = { ...score(runs), rooms: Object.fromEntries(Object.keys(ROOMS).map((r) => { const s = score(runs.filter((x) => x.room === r)); return [r, { first: s.hearsHim.all.first, afterAsking: s.hearsHim.all.afterAsking, inTheEnd: s.hearsHim.all.inTheEnd, fooled: s.fooledByOthers.times, own: s.ownVoice.times, needlessAsks: s.asks.needless }]; })) };
  console.log(JSON.stringify(result, null, a.includes('--json') ? 0 : 1));
  const show = opt('--show', '').split(',');
  if (show.includes('took')) for (const r of runs) for (const x of r.said) if (!x.ok || x.tries > 1) console.log('NOT TAKEN', r.room, x.intent, x.tries, x.ok, x.acts.join('/'), '|', x.firstLine);
  for (const k of ['fooled', 'own']) if (show.includes(k)) for (const r of runs) for (const x of r[k]) console.log(k.toUpperCase(), r.room, r.seed, Math.round(x.at), x.did, x.early ?? '', '|', x.text, x.line ? `<= ${x.line}` : '');
  if (show.includes('sent')) for (const r of runs) for (const x of r.sentWhat ?? []) console.log('SENT', r.room, '|', x);
  if (show.includes('asked')) for (const r of runs) for (const x of r.askedAt ?? []) console.log('ASKED', r.room, '|', x);
  if (show.includes('kept')) for (const r of runs) for (const x of r.said) if (x.wrong) console.log('WRONG', r.room, x.line, x.wrong);
}
