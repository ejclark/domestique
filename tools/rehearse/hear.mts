#!/usr/bin/env node
/**
 * A whole workout written down as the lifter lives it: every screen as it changes and every line the coach says, each with its
 * time, from the start page to the summary. The lifter is made up and does ordinary things wrong (slow, silent, too few reps,
 * walks off, talks to someone else). It judges nothing: it is what a fresh reader is given before a lifting release
 * ("Could you do this from what it shows and says?"), so faults of clarity turn up before the lifter meets them.
 *
 *   CHROME=/path/to/chrome node tools/rehearse/hear.mts --out dir [--root checkout] [--day easy] [--size 1512x860] [--tidy] [--laptop]
 *   --tidy: nothing goes wrong; --follow: they lift to the count, to its end; --laptop: through that checkout's own laptop server (ADR 0075), practice, called by name
 *   dir gets walk.txt (time, who, what), walk.jsonl (the same, ADR 0018) and numbered pictures, named in the walk.
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { e2e, serve } from '../e2e/run.mts';
import { worldSource } from './world.ts';

const opt = (k) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : undefined);
const has = (k) => process.argv.includes(k);
const root = resolve(opt('--root') ?? fileURLToPath(new URL('../..', import.meta.url)));
const out = resolve(opt('--out') ?? 'walk');
const day = opt('--day') ?? 'easy';
const [width, height] = (opt('--size') ?? '1512x860').split('x').map(Number);

/**
 * What goes wrong, by the set just done or under way (warm-ups count). set: sec: how long it takes, say: instead of "done";
 * rest: say: [[seconds in, words]], tap: [[seconds in, button]], away: seconds before they are ready, quiet: never answers how hard it was.
 */
const ROUGH = {
  2: { set: { sec: 200 }, rest: { quiet: true } },
  5: { set: { say: 'got seven' }, rest: { quiet: true, say: [[16, 'that was too heavy']] } },
  6: { set: { sec: 5 }, rest: { say: [[9, '!not now, I am lifting, ask me in half an hour']] } },
  7: { rest: { away: 300 } },
  8: { set: { sec: 18 }, rest: { tap: [[5, 'leave']] } },
  9: { rest: { say: [[8, 'how do I set the bench']] } },
  10: { rest: { quiet: true, say: [[16, 'that was too light']] } },
  11: { set: { mid: "what's next" } },
  12: { rest: { tap: [[4, 'skip']] } },
  4: { set: { sec: 45, mid: 'that one was for my dad' } }, // no word for the coach: nothing happens
  13: { set: { say: "I'm done" } },
  14: { rest: { late: 70 } },
};

/** What he does in one set, and in the rest after it. */
type Turn = { set?: { sec?: number; mid?: string; say?: string }; rest?: { quiet?: boolean; late?: number; away?: number; tap?: [number, string][]; say?: [number, string][] } };
/** How far he is, kept on the page. did: what was done on this screen, and when he said it. */
export type Walking = {
  log: [number, string, string][]; sets: number; saysAt: number; key: string; text: string; since: number; from: number; plan: Record<number, Turn>; had?: string[]; slips?: Record<string, boolean>;
  did: { saidAt?: number; readyAt?: number; [what: string]: number|boolean }; throughAt?: number; answered?: number;
};

/** In the page: turns the clock until a new screen, and does what the lifter does. State lives in window.walking. */
async function onward({ plan: first, follow }) {
  const r = window.rehearsal;
  const $ = (id) => document.getElementById(id);
  const w: Walking = (window.walking ??= { log: [], sets: 0, saysAt: 0, key: '', text: '', since: r.now(), did: {}, from: r.now(), plan: first });
  const { plan } = w;
  const t = () => Math.round((r.now() - w.from) / 100) / 10;
  const note = (who, what) => w.log.push([t(), who, what]);
  const say = (words) => { // a word said while the microphone starts again is lost, as in Chrome: written down, so a deaf coach and a lost word can be told apart
    const aloud = words.startsWith('!') ? words.slice(1) : words;
    const lost = r.ear.lost.length;
    note('LIFTER SAYS', aloud);
    r.ear.say(aloud);
    window.setTimeout(() => { if (r.ear.lost.length > lost) note('LOST IN THE MICROPHONE', r.ear.lost.slice(lost).join(' ')); }, aloud.split(' ').length * 330 + 100);
  };
  const tap = (id) => { note('LIFTER TAPS', $(id).textContent.trim() || id); $(id).click(); };
  const part = () => ['summary', 'live', 'pick'].map($).find((n) => n?.checkVisibility());
  /** What the screen says, without what only counts. */
  const words = () => {
    const out = [];
    const walk = (n) => { for (const c of n.children) { if (!(c instanceof HTMLElement) || !c.checkVisibility()) continue; if ([...c.childNodes].some((x) => x.nodeType === 3 && (x as Text).data.trim())) out.push(c.innerText.replace(/\s+/g, ' ').trim()); else walk(c); } };
    const p = part();
    if (p) walk(p);
    return out.filter((x) => !/^\d+:\d\d$|min left$|^\d+ of \d+ sets/.test(x));
  };
  const end = r.now() + 100 * 60000;
  while (r.now() < end) {
    await r.run(250);
    for (; w.saysAt < r.says.length; w.saysAt++) note('COACH SAYS', r.says[w.saysAt].text);
    const now = [...words(), ...($('still').hidden ? [] : [...$('still').querySelectorAll('h1, p, button')].filter((n) => n.checkVisibility()).map((n) => n.textContent.trim()))].join(' | ');
    const p = part()?.id;
    if (now !== w.text) {
      w.text = now;
      const key = p === 'live' ? `${$('live').dataset.screen}|${$('exercise').textContent}|${$('label').textContent}${$('still').hidden ? '' : $('still-title').textContent}` : p;
      const fresh = key !== w.key;
      if (fresh) { w.key = key; w.since = r.now(); w.did = {}; }
      const [was, is] = [w.had ?? [], now.split(' | ')];
      w.had = is;
      const gone = was.filter((x) => !is.includes(x));
      const come = is.filter((x) => !was.includes(x));
      if (fresh) note('NEW SCREEN', now);
      else if (gone.length + come.length) note('SCREEN CHANGES', `${come.length ? `now shows: ${come.join(' | ')}` : ''}${gone.length ? ` (gone: ${gone.join(' | ')})` : ''}`.trim());
      if (fresh || !w.did.shown) { w.did.shown = true; if (!fresh) continue; await r.run(700); return { over: p === 'summary', key: w.key, at: t() }; }
    }
    if (p !== 'live') { if (p === 'summary' && r.now() - w.since > 20000) return { over: true, end: true, key: 'summary', at: t() }; continue; }
    const s = (r.now() - w.since) / 1000;
    const once = (id, at, fn) => { if (!(s >= at) || w.did[id]) return false; w.did[id] = true; fn(); return true; };
    /** What goes wrong goes wrong once a set, however often the screen comes back. */
    const slip = (id, at, fn) => once(id, at, () => { const k = `${w.sets}${id}`; if (!(w.slips ??= {})[k]) { w.slips[k] = true; fn(); } });
    const talking = speechSynthesis.speaking;
    const screen = $('live').dataset.screen;
    if (screen === 'ready') { // the check before the first workout, answered with made-up weights
      const check = r.says.some((x) => /What do you usually lift/.test(x.text));
      const hurts = r.says.some((x) => /^Anything hurting/.test(x.text));
      if (!talking && hurts && !check) once('hurt', 3, () => say('!no'));
      if (hurts && !check && s < 20) continue;
      if (!talking && check) once('usual', 3, () => say('!bench thirty five and rows forty'));
      if (!talking && (!check || w.did.usual)) once('ready', check ? 45 : 25, () => say('ready'));
      continue;
    }
    if (screen === 'set') {
      const o = plan[w.sets + 1]?.set ?? {};
      const reps = Number(/(\d+)\+? reps/.exec($('target').textContent)?.[1] ?? 10) * (/each side|\b(?:right|left) (?:arm|leg|side|hand)\b|\b(?:first|other) side\b/i.test($('target').textContent) ? 2 : 1);
      if (o.mid && s < 25) slip('mid', 12, () => say(o.mid)); // in the moment after "done" the set before is still on the screen
      const sec = o.sec ?? reps * 3.5 + 5;
      const through = $('live').dataset.count === 'finished'; // follow: they lift to the count, put it down and say so
      if (follow && through) w.throughAt ??= s;
      if (!through) w.throughAt = undefined;
      if (once('done', follow && !o.sec ? (through ? w.throughAt + 5 : sec * 2.5) : sec, () => say(o.say ?? 'done'))) { w.sets += 1; w.did.saidAt = s; continue; }
      if (w.did.done) once('again', w.did.saidAt + 15, () => { note('LIFTER THINKS', 'It did not hear me'); tap('done'); });
      continue;
    }
    const o = plan[w.sets]?.rest ?? {};
    for (const [at, id] of o.tap ?? []) slip(`tap${at}`, at, () => { if ($(id).checkVisibility()) { tap(id); if (id === 'leave') { w.sets -= 1; plan[w.sets + 1] = {}; } } });
    for (const [at, line] of o.say ?? []) slip(`say${at}`, at, () => say(line));
    const asked = r.says.slice(-3).find((x) => /how many|tank/i.test(x.text) && x.end && r.now() - x.end < 9000);
    if (!o.quiet && !talking && (o.late ? s > o.late : asked && r.now() - asked.end > 1500)) { if (w.answered !== w.sets) { w.answered = w.sets; say('two left'); } }
    if (!talking && [$('wait'), $('skip')].some((e) => e.checkVisibility() && (e.id === 'skip' ? /I.m ready/ : /ready/i).test(e.textContent))) { // not heard: said again, as anyone would
      if (!once('ready', o.away ?? 40, () => { w.did.readyAt = s; say('ready'); }) && w.did.ready && s > w.did.readyAt + 25) { w.did.readyAt = s; note('LIFTER THINKS', 'It did not hear me'); say('ready'); }
    }
  }
  return { over: true, end: true, timedOut: true };
}

/** Pretend answers, so a question to Claude shows where one would come. */
const PRETEND = '(Claude answers here, in its own words)';

const scenario = {
  name: 'a workout written down',
  long: true,
  async run(p) {
    let srv;
    let url;
    if (has('--laptop')) {
      const { createLocal } = await import(pathToFileURL(join(root, 'tools/local/serve.mts')).href);
      const port = 20000 + Math.floor(Math.random() * 10000);
      const reply = JSON.stringify({ say: PRETEND, sets: [], weight: 'same', act: 'none' });
      const local = createLocal({ root, port, practice: true, keeper: { save: async () => ({}) }, ask: async () => ({ text: reply, parts: { allMs: 2500 } }) });
      await local.listen();
      srv = { close: () => { local.server.closeAllConnections(); local.server.close(); } };
      url = `http://localhost:${port}/`;
    } else { srv = await serve(root); url = srv.url; }
    rmSync(out, { recursive: true, force: true });
    mkdirSync(out, { recursive: true });
    const pics = [];
    const shoot = async (at, key) => {
      const file = `${String(pics.length + 1).padStart(2, '0')}.png`;
      await p.evaluate('rehearsal.held = true');
      await new Promise((ok) => setTimeout(ok, 150));
      writeFileSync(join(out, file), Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
      await p.evaluate('rehearsal.held = false');
      pics.push([at, 'PICTURE', file, key]);
    };
    try {
      await p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
      await p.send('Page.addScriptToEvaluateOnNewDocument', { source: worldSource({}) });
      await p.go(`${url}strength.html?look=${day}`);
      await p.waitFor(`document.documentElement.dataset.ready === 'strength' && window.rehearsal`, 'the lifting page');
      const plan = has('--tidy') ? {} : ROUGH;
      const next = () => p.evaluate(`(${onward})(${JSON.stringify({ plan, follow: has('--follow') })})`);
      let step = await next();
      await shoot(step.at, step.key);
      await p.evaluate(`walking.log.push([Math.round((rehearsal.now() - walking.from) / 100) / 10, 'LIFTER TAPS', document.getElementById('start').textContent])`);
      await p.tap('#start');
      for (let n = 0; n < 400 && !step.end; n++) {
        step = await next();
        if (step.key && !(step.end && !step.timedOut)) await shoot(step.at, step.key);
      }
      const log = [...await p.evaluate('walking.log'), ...pics].sort((a, b) => a[0] - b[0]);
      const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
      writeFileSync(join(out, 'walk.txt'), `${log.map(([s, who, what]) => `${clock(s)}  ${who}: ${what}`).join('\n')}\n`);
      writeFileSync(join(out, 'walk.jsonl'), `${log.map(([s, who, what, key]) => JSON.stringify({ s, who, what, ...(key && { key }) })).join('\n')}\n`);
      const errors = await p.evaluate('rehearsal.errors');
      if (errors.length) throw new Error(`page error: ${errors[0]}`);
      if (!step.end || step.timedOut) throw new Error('the workout never ended');
      return { lines: log.length, spoken: log.filter((l) => l[1] === 'COACH SAYS').length, pictures: pics.length, minutes: Math.round(log.at(-1)[0] / 60) };
    } finally { srv.close(); }
  },
};

const report = await e2e({ scenarios: [scenario] });
const [r] = report.results ?? [];
console.log(r ? `${r.ok ? 'walked' : 'FAIL'}  ${r.ok ? JSON.stringify(r.detail) : r.why}  ${out}` : `skipped: ${report.skipped}`);
process.exitCode = r?.ok ? 0 : 1;
