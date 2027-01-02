/**
 * One moment, every ride view, in the running page (src/kit/read and src/kit/time, ADR 0148): a ride on a workout with a made-up strap and pedals. At each moment (a hair under the target, far off, between two seconds, still legs, a strap off the skin,
 * pedals gone quiet, the phone asleep, its clock gone back) the swipe line is walked and what each view says is compared: the number, the time left, what to do.
 *   node tools/look/ask.mts run tools/e2e/run.mts --only "ride views agree"        node tools/look/ask.mts run tools/e2e/readings-plants.mts puts a view out of step: each has to be seen
 * How the drawings alone answer, over more moments: test/kit/moments.test.ts. Not here: a partner's numbers, a real strap, and a real phone asleep.
 */
import { worldSource } from '../rehearse/world.ts';

const VIEWS = ['overview', 'pwr', 'heart', 'dial', 'lap', 'workout', 'data'];
const KEPT = { 'ride-coach:plan': 'vo2', 'ride-coach:coach': JSON.stringify({ mode: 'power', anchors: { hr: 186, power: 212 } }), 'domestique:views-added': JSON.stringify(['dial', 'lap', 'all']), 'ride-coach:glance-words': 'on' };
/** Before the page's own code: the made-up world, what is kept, and nobody asked before the page is left. */
const FIRST = `if (location.protocol.startsWith('http')) { addEventListener('beforeunload', (e) => e.stopImmediatePropagation()); localStorage.clear(); for (const [k, v] of Object.entries(${JSON.stringify(KEPT)})) localStorage.setItem(k, v); addEventListener('domestique:booted', () => { window.started = true; }); }`;
/** Every view in the line, a second each, and what stands on it: one entry for each text. The workout's own panel is written on every second, seen or not, so each view's time left is held to the panel's of that second. */
const LOOK = `(async () => {
  const step = (d) => document.querySelector('[data-view-step="' + d + '"]'), at = () => document.body.dataset.lens || document.body.dataset.view, out = {};
  const words = () => { const w = [], walk = document.createTreeWalker(document.querySelector('.ride') ?? document.body, NodeFilter.SHOW_TEXT, (n) => (n.parentElement.closest('.ride-clock, #clock, #clock-of, script, style, title, details:not([open]) > :not(summary)') || !n.parentElement.checkVisibility() ? 2 : 1)); let last, box;
    while (walk.nextNode()) { const t = walk.currentNode.data.trim(), b = walk.currentNode.parentElement.closest('text') ?? walk.currentNode.parentElement; if (!t) continue; if (b === box) w[w.length - 1] += ' ' + t; else w.push(t); box = b; } return w; };
  while (!step(-1).disabled) step(-1).click();
  for (let i = 0; i < 12; i += 1) { await rehearsal.run(1000); out[at()] = { words: words(), left: document.getElementById('plan-left').textContent }; if (step(1).disabled) break; step(1).click(); }
  return out;
})()`;
const CLOCK = /^(?:IN )?((?:\d+:)?\d{1,2}:\d\d)\b|(?:^|[ :·])((?:\d+:)?\d{1,2}:\d\d) left/;
const PUSH = /push \+|W more$|go harder|^push above/i, EASE = /ease -|W less$|ease off|^ease under/i, HOLD = /on target|hold it/i;

type Want = {number?: string, way?: string|null, gone?: string};
/** The time left that a view says, or undefined. The data view says it in the middle of a line. */
function leftOn(view: string, w: string[]) {
  if (view === 'data') return w.map((s) => /([\d:]+) left/.exec(s)?.[1]).find(Boolean);
  const t = w.map((s) => CLOCK.exec(s)).find(Boolean); return t?.[1] ?? t?.[2];
}
const WAYS: [string, RegExp][] = [['hold', HOLD], ['push', PUSH], ['ease', EASE]];
const wayOf = (s: string) => WAYS.find(([, r]) => r.test(s))?.[0];
/** What a view tells him to do, when it isn't what is wanted. */
function wrongWay(view: string, w: string[], way: string|null|undefined) {
  if (way === undefined) return [];
  return [...new Set(w.map(wayOf))].filter((x) => x && x !== way).map((x) => `${view} says ${x}, not ${way ?? 'nothing'}: ${w.filter(wayOf).join(' | ')}`);
}
const NO_POWER = /^0( W)?$|^easy$|^resting$/i;
/** What a view says of a reading that isn't there. */
function saysGone(view: string, w: string[], gone?: string) {
  if (gone === 'power' && w.some((s) => NO_POWER.test(s))) return [`${view} has no power and says ${w.filter((s) => NO_POWER.test(s)).join(', ')}`];
  if (gone === 'hr' && view !== 'pwr' && w.some((s) => /^0( bpm)?$/i.test(s))) return [`${view} says a heart beats 0 times a minute`];
  return [];
}
/** Is the number wanted missing on a view? The heart's own view has none. */
const lacks = (view: string, w: string[], n?: string) => Boolean(n) && view !== 'heart' && !w.some((s) => new RegExp(`(^|[^\\d:+.–-])${n}($|[^\\d:%–.])`).test(s));

/** What is wrong at one moment, in words. @param seen by view */
export function unlike(seen: Record<string, {words: string[], left: string}>, want: Want) {
  const bad = [], lefts: Loose = {};
  for (const [view, { words: w, left }] of Object.entries(seen)) {
    const says = leftOn(view, w); if (says) lefts[view] = says;
    if (says && says !== left) bad.push(`${view} says ${says} left, the workout's panel ${left}`);
    if (lacks(view, w, want.number)) bad.push(`${view} doesn't show ${want.number} W: ${w.slice(0, 14).join(' | ')}`);
    bad.push(...wrongWay(view, w, want.way));
    if (w.some((s) => /\b0 W (more|less)|[+-]0 W/.test(s))) bad.push(`${view} asks for 0 W`);
    bad.push(...saysGone(view, w, want.gone));
  }
  return { bad, lefts };
}

const MOST_MS = 90000;
export const readingsScenario = {
  name: 'the ride views agree on one moment',
  async run(p, base, device, o = {}) {
    if (device && !device.metrics.mobile) return { skipped: 'what a view says is the same on every size' };
    let late; const cut = new Promise((_, no) => { late = setTimeout(() => no(new Error(`no end after ${MOST_MS / 1000} s, at ${p.doing}`)), MOST_MS); });
    try { return await Promise.race([readingsScenario.walk(p, base, o), cut]); } finally { clearTimeout(late); }
  },
  async walk(p, base, { plant }: { plant?: any } = {}) {
    for (const source of [FIRST, `${worldSource({})}\nwindow.ownScripts = 'src';`]) await p.send('Page.addScriptToEvaluateOnNewDocument', { source });
    const bad = [], met: Loose = {}, ride = () => p.evaluate(`({ clock: document.getElementById('clock').textContent, left: document.getElementById('plan-left').textContent, miles: document.getElementById('m-dist')?.textContent })`), secs = (t) => t.split(':').reduce((a, n) => a * 60 + Number(n), 0);
    const moment = async (what, set, ms, want) => {
      p.doing = what; await p.evaluate(`Object.assign(rehearsal.ble, ${JSON.stringify(set)})`); await p.evaluate(`rehearsal.run(${ms})`);
      const seen = await p.evaluate(LOOK), got = unlike(seen, want); met[what] = Object.fromEntries(Object.entries<{ words: string[] }>(seen).map(([v, { words: w }]) => [v, w.filter((x) => CLOCK.test(x) || PUSH.test(x) || EASE.test(x) || HOLD.test(x) || /lost|signal|strap/.test(x)).join(' | ')]));
      for (const v of VIEWS) if (!seen[v] || seen[v].words.length < 3) bad.push(`${what}: the walk never saw ${v}, only ${Object.keys(seen).join(', ')}`);
      if (Object.keys(got.lefts).length < VIEWS.length - 1) bad.push(`${what}: a time left on ${Object.keys(got.lefts).join(', ') || 'no view'} alone`);
      for (const b of got.bad) bad.push(`${what}: ${b}`);
      return got.lefts;
    };
    p.doing = 'the page'; await p.go(`${base}ride.html`); await p.waitFor('window.started', 'the ride page'); await p.evaluate('rehearsal.run(1500)');
    await p.evaluate(`document.getElementById('setup-bike')?.click(); Object.assign(rehearsal.ble, { hr: 120, watts: 120, rpm: 85 })`);
    for (const kind of ['hr', 'power']) { p.doing = `connecting ${kind}`; await p.tap(`#connect-${kind}`); await p.evaluate('rehearsal.run(2500)'); }
    await p.tap('#start'); await p.evaluate('rehearsal.run(3000)'); if (plant) await p.evaluate(plant);
    const [lo, hi] = await p.evaluate(`document.getElementById('plan-do').textContent.match(/\\d+/g).map(Number)`);
    await moment('on target', { watts: Math.round((lo + hi) / 2) }, 12000, { number: String(Math.round((lo + hi) / 2)), way: 'hold' });
    // pedals that send lo, lo and one less give an average a third under the edge: it reads as the edge
    await p.evaluate(`{ let n = 0; Object.defineProperty(rehearsal.ble, 'watts', { configurable: true, get: () => ((n += 1) % 6 < 2 ? ${lo - 1} : ${lo}), set(v) { Object.defineProperty(rehearsal.ble, 'watts', { value: v, writable: true, configurable: true }); } }); }`);
    await moment('a hair under the target', {}, 12000, { number: String(lo), way: 'hold' });
    await moment('far over', { watts: hi + 90 }, 12000, { number: String(hi + 90), way: 'ease' });
    // between two seconds: a busy phone looks 0.4 s late each time, so one of the three falls nearer to the second it is coming to than to the one it is in
    for (const n of [1, 2, 3]) { await p.evaluate('rehearsal.sleep(1400)'); await moment(`between two seconds, ${n}`, { watts: Math.round((lo + hi) / 2) }, n === 1 ? 12000 : 2000, { way: 'hold' }); }
    await moment('a strap off the skin', { hr: 0 }, 2000, { gone: 'hr' });
    await moment('the strap quiet', {}, 8000, { gone: 'hr' });
    await moment('the strap back', { hr: 150 }, 4000, { way: 'hold' });
    const before = await ride();
    await p.evaluate('rehearsal.sleep(60000)'); await moment('the phone slept a minute', {}, 1500, {}); const after = await ride();
    const [rode, stepped] = [secs(after.clock) - secs(before.clock), secs(before.left) - secs(after.left)]; if (Math.abs(rode - stepped) > 1) bad.push(`after a minute asleep the ride went on ${rode} s and the step ${stepped} s`);
    await p.evaluate('rehearsal.sleep(-20000)'); await moment('the phone\'s clock went back', {}, 23000, {}); const back = await ride(); if (secs(back.clock) < secs(after.clock) || Number(back.miles) < Number(after.miles)) bad.push(`the clock went back and took some of the ride: ${JSON.stringify([after, back])}`);
    await moment('the pedals quiet', { watts: null, rpm: 0 }, 4000, { gone: 'power', way: undefined });
    if (bad.length) throw Object.assign(new Error(`${bad.length} where the views don't agree:\n${bad.join('\n')}`), { found: true, met });
    return { moments: Object.keys(met).length, views: VIEWS.length, met: met['a hair under the target'] };
  },
};
