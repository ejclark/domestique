#!/usr/bin/env node
/**
 * How long from a lifter's last sound to what the coach does, line by line, on what real Chrome wrote (tools/mic/run.mts): its looks, at their own
 * seconds, go through the real listener and the real coach on a made-up clock. Record once, then play any change against the same talk.
 *
 *   node tools/rehearse/order-lag.mts <folder with events.jsonl and said.json>... [--json] [--moment rest]
 *
 * Lines less than BREATH apart are one case: a pause inside an order. What a case led to is told in words, so two versions can be held side by side.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gym } from '../../test/strength/buddy-gym.ts';
import { Listener } from '../../src/talk-listen.ts';

/** Quiet longer than this, s, and the next line is another case. */
const BREATH = 1.5;
/** What a case may still lead to after its last word, s. */
const AFTER = 5;
const STEP = 10;
/** Nothing was done: it was only talk, or nobody's. */
const IDLE = ['talk', 'aside', 'noise', 'echo', 'told', 'not for the coach', 'private'];

export type Look = [number, number, number, [number, number, string][]]; // ms, its first result, how many there are, and each: finished?, how sure, the words
export type Case = { said: string, end: number, looks: Look[] };

/** A recording as cases, each from its own zero. @param end ms of the last sound */
export function cases(said: {text: string, from: number, to: number}[], events: Loose[]): Case[] {
  const lines = said.filter((l) => l.text), groups = [];
  for (const l of lines) (groups.at(-1) && l.from - groups.at(-1).at(-1).to < BREATH ? groups.at(-1) : groups[groups.push([]) - 1]).push(l);
  return groups.map((g, k) => {
    const from = g[0].from, till = Math.min(g.at(-1).to + AFTER, groups[k + 1]?.[0].from ?? Infinity), ms = (t) => Math.round((t - from) * 1000);
    return { said: g.map((l) => l.text).join(' ... '), end: ms(g.at(-1).to), looks: events.filter((e) => e.k === 'result' && e.t >= from && e.t < till).map((e): Look => [ms(e.t), e.i, e.n, e.got]) };
  });
}

/** One case, at a moment of a workout. */
export async function play(c: Case, moment: string = 'rest', o: Loose = {}): Promise<{did: string[], ms: number|null, spokeMs: number|null, next: number|null, phase: string}> {
  const g = gym({ key: null, ...o }), b = g.b;
  await g.wait(20);
  if (moment !== 'ready') { await g.say('ready'); await g.wait(45); }
  if (['rest', 'jump', 'ending'].includes(moment)) { await g.say('done'); await g.wait(14); }
  if (moment === 'jump') { await g.say('make it 45'); await g.wait(6); } // a big step up is asked about first
  if (moment === 'still') { await g.say('stop'); await g.wait(6); }
  if (moment === 'ending') { await g.say('end workout'); await g.wait(5); }
  let timers = [], id = 0, rec = null;
  const from = g.now(), t = () => g.now();
  const ear = new Listener({
    Recognition: class { declare onstart?: () => void; declare onend?: () => void; constructor() { rec = this; } start() { this.onstart?.(); } stop() {} abort() { this.onend?.(); } }, tends: true, now: t,
    setTimer: (fn, ms) => { timers.push({ id: ++id, at: t() + ms, fn }); return id; }, clearTimer: (h) => { timers = timers.filter((x) => x.id !== h); },
    onWords: (text) => b.words(text), coachTalking: () => g.voice.active(), onState: () => {},
    onHeard: (text, conf, over, when) => { b.heard(text, conf, over, when); if (b.endsAfter) b.tick(); },
    ends: (text) => b.endsAfter?.(text) ?? null, brief: (text) => b.isDue(text), // brief: as it was before Jan 2, to hold an older checkout against
  } as ConstructorParameters<typeof Listener>[0]);
  const lines = () => g.log.workouts.at(-1).lines.filter(([, kind]) => kind === 'heard').length, n = lines(), talks = g.spoken.length;
  const looks = [...c.looks], did = [];
  let ms = null, seen = n;
  ear.start();
  g.fine(STEP, () => {
    for (let d; (d = timers.filter((x) => x.at <= t()).sort((x, y) => x.at - y.at)[0]);) { timers = timers.filter((x) => x !== d); d.fn(); }
    while (looks.length && from + looks[0][0] <= t()) {
      const [, i, all, got] = looks.shift();
      rec.onresult({ resultIndex: i, results: Array.from({ length: all }, (_, k) => Object.assign([{ transcript: got[k - i]?.[2] ?? '', confidence: got[k - i]?.[1] ?? 0 }], { isFinal: k < i || Boolean(got[k - i]?.[0]) })) });
    }
    for (const [, , d] of g.log.workouts.at(-1).lines.filter(([, kind]) => kind === 'heard').slice(seen)) {
      seen += 1;
      did.push(`${d.act}: ${d.text ?? ''}`);
      if (!IDLE.includes(d.act)) ms = t() - from - c.end;
    }
  });
  await g.wait((c.end + AFTER * 1000) / 1000);
  const s = g.session, spoke = g.spoken.slice(talks).find((x) => x.at >= from + c.looks[0]?.[0]);
  return { did, ms, spokeMs: spoke ? spoke.at - from - c.end : null, next: (s.phase === 'rest' ? s.next : s.step)?.weight ?? null, phase: `${s.phase}${s.stillFrom === null ? '' : ' paused'} ${s.i} ${s.log.length} ${s.log.at(-1)?.reps ?? ''}` };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2), moment = a.includes('--moment') ? a.splice(a.indexOf('--moment'), 2)[1] : 'rest', rows = [];
  for (const dir of a.filter((x) => !x.startsWith('--'))) {
    const events = readFileSync(join(dir, 'events.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    for (const c of cases(JSON.parse(readFileSync(join(dir, 'said.json'), 'utf8')), events)) rows.push({ said: c.said, ...(await play(c, moment)) });
  }
  if (a.includes('--json')) console.log(JSON.stringify(rows));
  else for (const r of rows) console.log(`${r.said} -> ${r.did.join(' | ') || '-'}; ${r.ms ?? '-'} ms, spoken ${r.spokeMs ?? '-'}; ${r.next} lb, ${r.phase}`);
}
