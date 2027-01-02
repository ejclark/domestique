#!/usr/bin/env node
/**
 * Whole pretend workouts through the lifting coach itself (buddy.ts, session.ts, count.ts on a clock wound by hand) and what each rest cost the lifter.
 * They put the weight down, turn the dials where the weight changed, talk, get into place and lift; each takes their own time and the microphone misses some words.
 * PRETEND: the people, their times and the odds are made up. The same seeds give the same numbers.
 *
 *   node tools/rest/run.mts [runs] [--worlds | --only <word>] [--json] [--root <checkout>]     --worlds: slow hands, a deaf microphone, a talker, no answers from Claude
 *
 * wasted: seconds from being in place AND rested to the first rep. A shorter rest never scores better: until the plan's rest is over nothing is wasted.
 * early: rep one came before they were in place. over: the coach spoke or the count beeped while they were talking. words: said to it a rest, repeats and all.
 */
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const opt = (f) => (process.argv.includes(f) ? process.argv[process.argv.indexOf(f) + 1] : null);
const ROOT = resolve(opt('--root') ?? fileURLToPath(new URL('../../', import.meta.url)));
const at = (f) => import(pathToFileURL(join(ROOT, f)).href);
const { gym, says } = await at('test/strength/buddy-gym.ts'), { RepCount, getInSec, repSec } = await at('src/strength/count.ts');

export const WORKOUT = { name: 'Pretend day', items: [
  { ex: 'db-bench', sets: 4, low: 8, high: 12, reps: 10, weight: 40 }, { ex: 'row', sets: 3, low: 8, high: 12, reps: 10, weight: 35 },
  { ex: 'incline-press', sets: 3, low: 8, high: 12, reps: 10, weight: 30 }, { ex: 'curl', sets: 3, low: 10, high: 15, reps: 12, weight: 25 }, { ex: 'lateral-raise', sets: 3, low: 12, high: 15, reps: 12, weight: 10 },
] };
export const WORLDS = { 'an ordinary evening': {}, 'slow hands: half as long again': { slow: 1.5 }, 'deaf in 3 rests of 10': { deaf: 0.3 }, 'talks in 8 rests of 10': { talks: 0.8 }, 'no answers from Claude': { key: '' } };
const CHAT = ['that one felt pretty good my left side is catching up a little more each week i think', 'we should have a look at the garage door this weekend it still sticks when it gets cold'];
const rng = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** One workout. @returns sums over its rests */
export async function one(seed, { slow = 1, deaf = 0.08, talks = 0.45, key = 'k' }: { slow?: number; deaf?: number; talks?: number; key?: string } = {}): Promise<Loose> {
  const r = rng(seed), between = (a, b) => a + (b - a) * r();
  const g = gym({ workout: WORKOUT, superset: true, warmup: true, key, reply: () => says('Good.'), replyMs: 1500 }), { b, session: s } = g;
  let count = null, seen = 0, line = null, L = null, fin = 0, lifting = false, beep = null;
  Object.assign(s, { getIn: (x) => (s.phase === 'set' && s.leadIn != null && x.ex === s.step?.ex ? s.leadIn : getInSec(x.ex)), countOf: () => count?.sofar(g.now()) ?? null, reached: (less) => count?.reached(g.now(), less) ?? null });
  b.count = (what) => { if (!count) return false; if (what === 'go') return count.go(g.now()); if (['wait', 'more'].includes(what)) { const { state, side } = count.view(g.now()); if (state === 'follow') return 'slower'; if (NEW && what === 'wait' && side === 1) return 'back'; count.later(NEW ? 15 : 10); return 'held'; } return true; };
  b.counting = () => true;
  const NEW = Boolean(b.holdsCount); // an older checkout has no such rule
  const m = { rests: 0, wasted: 0, early: 0, words: 0, over: 0, asked: 0, min: 0, waits: 0, stuck: 0, holds: [0, 0], ins: [0, 0] };
  /** Say a line: the words come in as they are spoken, the whole line a moment after. lost: the microphone never had it, and they say it again. */
  const speak = (text, { chat = false, lost = !chat && r() < (L?.deaf ? 0.5 : 0.04) }: { chat?: boolean; lost?: any } = {}) => { if (line) return false; if (!chat) m.words += 1; line = { text, words: text.split(' '), n: 0, lost, chat, next: g.now(), over: false }; return true; };
  const hears = () => {
    if (!line || g.now() < line.next) return;
    if (line.n < line.words.length) { line.over ||= g.voice.active(); line.n += 2; line.next = g.now() + 750; if (!line.lost) b.words(line.words.slice(0, line.n).join(' ')); return; }
    const { text, over, lost, end } = line;
    if (!end) { line.end = true; line.next = g.now() + (L?.deaf ? 1500 : 500); return; }
    line = null; if (!lost) b.heard(text, 0.95, over);
  };
  const talking = () => Boolean(line?.chat && line.n < line.words.length);
  const plan = (from, next) => { // what this rest is for this lifter
    const gear = from.ex !== next.ex && !s.log.some((x) => x.ex === next.ex) ? between(18, 40) : next.weight !== (s.log.findLast((x) => x.ex === next.ex)?.weight) ? between(12, 30) : from.ex !== next.ex ? between(2, 5) : 0;
    const chat = from.restSec > 30 && r() < talks;
    return { from: g.now(), gear, need: (between(2, 6) + gear + getInSec(next.ex) * between(0.4, 0.95)) * slow, rec: from.restSec, deaf: r() < deaf, chats: chat ? Math.ceil(between(0, r() < 0.25 ? 6 : 2)) : 0, chatAt: between(3, 25), work: 0, said: 0, at: null, wait: false };
  };
  const asks = () => Boolean(b.view().waiting || s.phase === 'ready');
  await g.wait(12); if (s.phase === 'ready') { b.heard('ready', 0.95, false); }
  for (let k = 0; k < 4 * 60 * 150 && b.mode === 'lift'; k += 1) {
    await g.wait(0.25);
    const now = g.now();
    for (; seen < g.events.length; seen += 1) { const ev = g.events[seen];
      if (ev.type === 'set-start' || ev.type === 'go') count = new RepCount(ev.step, { now, lead: s.getIn(ev.step) });
      if (ev.type === 'rest-start') { m.rests += 1; L = plan(ev.step, ev.next); lifting = false; }
      if (ev.type === 'ask-last') { L = null; lifting = false; } }
    if (count && s.phase === 'set' && (NEW ? b.holdsCount(now) : g.voice.active())) count.wait(now);
    hears();
    const c = s.phase === 'set' && count ? count.view(now) : null, tick = c?.state === 'lead' ? c.left : null, spoke = g.spoken.at(-1);
    if (talking() && !L?.overed && ((spoke && now - spoke.at < 250) || (tick && tick !== beep))) { m.over += 1; if (L) L.overed = true; }
    beep = tick;
    const t = L ? (now - L.from) / 1000 : 0;
    if (L && !lifting) {
      if (L.chats && t > L.chatAt && !line) { L.chats -= 1; speak(CHAT[L.chats % 2], { chat: true }); }
      L.work += talking() ? 0.14 : 0.25;
      const inPlace = L.work >= L.need, ready = inPlace && !talking() && !L.chats;
      if (ready && t >= L.rec && L.at === null) L.at = t;
      if (b.view().asks || (b.tank && !L.told && t > 6 && s.pending != null)) { if (!L.told && !line && t > 5) { L.told = true; m.asked += t; m.waits += 1; speak(b.view().asks ? '10' : 'two left'); } }
      if (ready && asks() && !line && now > (L.again ?? 0)) { speak('ready'); L.again = now + between(5000, 8000); L.held = true; }
      const soon = c ? (count.first - now) / 1000 : Infinity;
      if (!inPlace && !L.wait && c && soon < 6 && L.need - L.work > soon) { L.wait = true; speak('wait'); }
      if (s.stillFrom != null && inPlace && !line && now > (L.again ?? 0)) { speak('ready'); L.again = now + between(5000, 8000); }
      if (c?.state === 'follow') { if (!inPlace) m.early += 1; else { const w = Math.max(0, t - (L.at ?? t)); m.wasted += w; m.holds[L.held ? 0 : 1] += 1; m.ins[L.held ? 0 : 1] += w; } lifting = true; fin = now + s.step.reps * repSec(s.step.ex) * (s.step.side ? 2 : 1) * 1000 * between(0.95, 1.1) + 2500 + (inPlace ? 0 : 5000) + (s.step.side ? 4000 : 0); }
    } else if (s.phase === 'set') {
      if (!lifting && c?.state === 'follow') { lifting = true; fin = now + s.step.reps * repSec(s.step.ex) * (s.step.side ? 2 : 1) * 1000 + 3000; }
      if (lifting && now > fin && !line) { speak('done'); fin = now + between(5000, 8000); }
    } else if (s.phase === 'checkin' && !line && now > fin + 4000) { speak('two left'); fin = Infinity; }
    if (s.phase === 'done' || b.mode !== 'lift') break;
  }
  m.min = (g.now() - 1_000_000) / 60000; m.stuck = s.phase === 'done' || b.mode !== 'lift' ? 0 : 1;
  return m;
}
/** Many workouts in one world. */
export async function many(runs, world = {}) {
  const sum: { holds: number[], ins: number[], wasted?: number, early?: number, over?: number, words?: number, asked?: number, waits?: number, min?: number, stuck?: number, rests?: number } = { holds: [0, 0], ins: [0, 0] };
  for (let k = 0; k < runs; k += 1) { const m = await one(1000 + k, world); for (const key of Object.keys(m)) if (Array.isArray(m[key])) m[key].forEach((v, i) => { sum[key][i] += v; }); else sum[key] = (sum[key] ?? 0) + m[key]; }
  const a = (v, by, d = 1) => Number((v / Math.max(1, by)).toFixed(d)), { rests } = sum;
  return { wasted: a(sum.wasted, rests), afterWait: a(sum.ins[0], sum.holds[0]), countedIn: a(sum.ins[1], sum.holds[1]), early: a(100 * sum.early, rests), over: a(100 * sum.over, rests), words: a(sum.words, rests, 2), askedAt: a(sum.asked, sum.waits, 0), minutes: a(sum.min, runs), stuck: sum.stuck, rests };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const runs = Number(process.argv.slice(2).find((x) => /^\d+$/.test(x)) ?? 60), out: Loose = {};
  for (const [name, world] of Object.entries(WORLDS).filter(([w], i) => (opt('--only') ? w.includes(opt('--only')) : process.argv.includes('--worlds') || !i))) out[name] = await many(runs, world);
  if (process.argv.includes('--json')) console.log(JSON.stringify(out)); else console.table(out);
}
