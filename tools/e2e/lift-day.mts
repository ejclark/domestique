/**
 * Lifting's first screen in every state it can be in, at every size (ADR 0156): what it says, that nothing lies over anything or is cut off, and that the days do what they say. A workout day, a rest day, one
 * that is done, a week that is done, a day missed, a workout half done, eight lifts, lifts one by one, another day, a workout taken into today, and one lift large. The clock stands still: a made-up week.
 * What lines of code can hold: test/acceptance/lift-day.test.ts.
 *   node tools/look/ask.mts run tools/e2e/run.mts --only "every day of Lifting" --shots "{out}"
 */
import { writeFileSync } from 'node:fs';
import { LOOK } from './lift-wide.mts';
import { K } from '../../src/saved-keys.ts';
import { DEFAULT_KIT, EXERCISES } from '../../src/strength/library.ts';
import { DAYS, resolveDay } from '../../src/strength/program.ts';

const READY = `document.documentElement.dataset.ready === 'strength'`;
/** [name, width, height, a finger points] His MacBook's window, a small laptop, a TV, half a window, a phone on its side, and phones held upright. */
const SIZES: [string, number, number, boolean][] = [['laptop', 1512, 860, false], ['small laptop', 1270, 730, false], ['tv', 1920, 1080, false], ['half', 756, 860, false], ['side', 866, 360, true], ['phone', 412, 846, true], ['big phone', 430, 932, true], ['small phone', 360, 640, true], ['tiny phone', 320, 568, true]];
const MON = new Date(2026, 11, 28).getTime(), DAY = 86400000, at = (n: number, h = 9) => MON + n * DAY + h * 3600000;
const did = (dayId: string, n: number, h = 8) => ({ dayId, name: DAYS[dayId].name, at: at(n, h), coached: true, setsDone: 19, setsPlanned: 19, minutes: 44, lifts: [] });
const WEEK = ['l4b', 'u4b', 'l4a', 'u4a'], LAST = [did('l4b', -3), did('u4b', -4), did('l4a', -6), did('u4a', -7)];
const weights = Object.fromEntries(Object.values(DAYS).flatMap((d) => resolveDay(d.id, { kit: DEFAULT_KIT }).items).map((it) => [it.ex, { weight: it.weight, reps: it.reps, tempo: false, guess: false, last: 'hold' }]));
weights['goblet-squat'] = { ...weights['goblet-squat'], last: 'up' };
const own = (more: object) => ({ days: 4, startAt: at(-28), planAt: MON - 28 * DAY, buddy: false, watch: false, gearSeen: true, superset: true, usual: { at: 1, weights: {} }, lifts: weights, sessions: LAST, ...more });
/** A workout begun this morning and left after two lifts. */
function begun(): object {
  const workout = resolveDay('l4a', { kit: DEFAULT_KIT }), done = workout.items.slice(0, 2).map((it) => it.ex);
  const steps = workout.items.flatMap((it) => Array.from({ length: it.sets }, (_, k) => ({ kind: 'work', ex: it.ex, name: EXERCISES[it.ex].name, load: EXERCISES[it.ex].load, set: k + 1, of: it.sets, reps: it.reps, low: it.low, high: it.high, weight: it.weight, restSec: 75, side: null, pair: '', item: workout.items.indexOf(it) })));
  const log = steps.filter((s) => done.includes(s.ex)).map((s) => ({ ...s, rir: 2, t: at(1, 8) }));
  return { savedAt: at(1, 8.5), dayId: 'l4a', watch: false, workout, session: { steps, phase: 'rest', i: log.length - 1, log, pending: null, startedAt: at(1, 7.7), awayMs: 0, dropped: null, chosen: null, raised: [], limits: [], times: {} } };
}
const press = (sel: string) => `document.querySelector(${JSON.stringify(sel)}).click()`;
const dayOf = (wd: string) => `[...document.querySelectorAll('#day-week .st-wd')].find((e) => e.textContent.startsWith('${wd}')).querySelector('input').click()`;
type State = { now: number, value: object, open?: object, then?: string[], says: { title: RegExp, line?: RegExp, start?: RegExp, does?: string, adds?: number, lifts?: number, undo?: boolean }, every?: boolean };
const PART = [did('u4a', 0), ...LAST], HALF = [did('l4a', 1), ...PART];
const STATES: Record<string, State> = {
  workout: { now: at(1), value: own({ sessions: PART }), says: { title: /^Today, Tuesday · Thighs and calves · about \d+ min$/, start: /^Start Thighs and calves$/, lifts: 5 }, every: true },
  'other day': { now: at(1), value: own({ sessions: PART }), then: [dayOf('Fri')], says: { title: /^Friday · Hips and core · about \d+ min$/, does: 'Do it today', lifts: 5 }, every: true },
  'one large': { now: at(1), value: own({ sessions: PART }), then: [press('#plan .st-tile-go')], says: { title: /^Today, Tuesday/, start: /^Start/ }, every: true },
  rest: { now: at(2), value: own({ sessions: HALF }), says: { title: /^Today, Wednesday · Rest$/, line: /rests? today$|day off/, adds: 3 }, every: true },
  'pulled in': { now: at(2), value: own({ sessions: HALF }), then: [press('#day-add-list button')], says: { title: /^Today, Wednesday · Incline and curls · about \d+ min$/, start: /^Start Incline and curls$/, lifts: 6, undo: true }, every: true },
  'one by one': { now: at(2), value: own({ sessions: HALF }), then: [press('#day-add-list li:nth-child(2) button')], says: { title: /^Today, Wednesday · Easy day/, start: /^Start Easy day$/, lifts: 5, undo: true }, every: true },
  done: { now: at(1, 19), value: own({ sessions: HALF }), says: { title: /^(Today, Tuesday|Tonight) · Thighs and calves · done$/, adds: 3 }, every: true },
  'week done': { now: at(6), value: own({ sessions: [did('l4b', 4), did('u4b', 3), ...HALF] }), says: { title: /^Today, Sunday · Rest$/, line: /^All done this week$/, adds: 3 } },
  missed: { now: at(1), value: own({}), says: { title: /^Today, Tuesday · Bench and rows/, line: /^You missed a day\. What happened\?/, start: /^Start Bench and rows$/, lifts: 5 }, every: true },
  'missed, asked': { now: at(1), value: own({}), then: [press('#front-line')], says: { title: /^Today, Tuesday/, start: /^Start/ }, every: true },
  'half done': { now: at(1), value: own({ sessions: PART }), open: begun(), says: { title: /^Today, Tuesday · Thighs and calves · about \d+ min left$/, line: /^\d+ sets left/, start: /^Carry on Thighs and calves$/, lifts: 3 }, every: true },
  eight: { now: at(0), value: own({ days: 3, sessions: []  }), says: { title: /^Today, Monday · Day A/, start: /^Start Day A$/, lifts: 8 }, every: true },
  'eight, one large': { now: at(0), value: own({ days: 3, sessions: [] }), then: [press('#plan .st-tile-go')], says: { title: /^Today, Monday/, start: /^Start/ } },
  'mic in trouble': { now: at(1), value: own({ sessions: PART, buddy: true }), says: { title: /^Today, Tuesday/, line: /^Gym buddy/, start: /^Start/, lifts: 5 } },
};
/** Page code: what the page says and can do, and whether it holds together: one day, by one name, in the title, in the week and on the button. */
const SAYS = `(() => { const $ = (id) => document.getElementById(id), up = (e) => Boolean(e?.checkVisibility()), lit = document.querySelector('#day-week :checked'), cells = [...document.querySelectorAll('#day-week .st-wd')], bad = [];
  const title = $('today-title').textContent, name = $('front-name').textContent, large = Boolean($('pick').dataset.one), week = lit?.closest('.st-wd').querySelector('b').textContent.trim();
  if (!large && !(name + ' ').startsWith(week + ' ')) bad.push('the big word says ' + name + ', the week ' + week); if (!large && !title.split(' · ')[1].startsWith(name)) bad.push('the title says ' + title + ', the big word ' + name);
  if (up($('start')) && !$('start').textContent.includes(title.split(' · ')[1])) bad.push('Start says ' + $('start').textContent + ', the title ' + title);
  if (cells.length !== 7 || new Set(cells.map((c) => c.textContent.slice(0, 3))).size !== 7) bad.push('the week has not seven days of their own'); if (up($('start')) && up($('day-do'))) bad.push('two big buttons');
  if (!large && !document.querySelector('dialog[open]')) for (const c of cells) { const b = c.querySelector('b'), r = document.createRange(); r.selectNodeContents(b); const q = r.getBoundingClientRect(), e = c.getBoundingClientRect(); if (q.left < e.left - 1 || q.right > e.right + 1) bad.push(b.textContent + ' runs out of its day in the week'); }
  const html = document.scrollingElement; if (html.scrollWidth > innerWidth + 1) bad.push('the page is wider than the screen');
  return { bad, title, line: up($('front-line')) ? $('front-line').textContent : '', start: up($('start')) ? $('start').textContent : '', does: up($('day-do')) ? $('day-do').textContent : '', adds: up($('day-add')) ? document.querySelectorAll('#day-add-list button').length : 0,
    lifts: [...document.querySelectorAll('#plan .st-lift-card')].filter(up).length, undo: up($('day-undo')), words: document.getElementById('pick').innerText.split(/\\s+/).filter(Boolean).length }; })()`;
/** Page code: on a screen a finger points at, is everything that can be pressed there large enough? */
const FINGER = `[...document.querySelectorAll('#pick button, #pick .st-wd')].filter((e) => e.checkVisibility() && !e.matches('.st-tile-go')).map((e) => [e.innerText.replace(/\\s+/g, ' ').trim() || e.id, e.getBoundingClientRect()]).filter(([, q]) => q.height < 39 || q.width < 32).map(([t, q]) => t + ' is ' + Math.round(q.width) + ' by ' + Math.round(q.height))`;

export const liftDayScenario = {
  name: 'every day of Lifting: workout, rest, done, missed, half done and another day, at every size',
  long: true,
  async run(p, base: string) {
    const bad: string[] = [], words: Record<string, number> = {}; let looked = 0;
    const shot = async (n: string) => { if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/day-${n.replace(/[^a-z0-9]+/gi, '-')}.png`, Buffer.from((await p.shot({ format: 'png' })).data, 'base64')); };
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `{ const Real = Date, at = Number(sessionStorage.getItem('made-up-now')) || ${at(1)}, off = at - Real.now(); globalThis.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [Real.now() + off])); } static now() { return Real.now() + off; } }; }` });
    await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    const open = async (why: string) => { looked += 1; await p.go(`${base}strength.html?day=${looked}`); await p.waitFor(READY, why); };
    await open('the lifting page');
    for (const [name, s] of Object.entries(STATES)) {
      for (const [size, width, height, hand] of s.every ? SIZES : SIZES.filter(([n]) => ['laptop', 'side', 'phone'].includes(n))) {
        const where = `${name}, ${size}`;
        await p.send('Emulation.setTouchEmulationEnabled', { enabled: hand }); await p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: hand ? 2 : 1, mobile: hand });
        await p.evaluate(`(async () => { const { records } = await import(new URL('src/saved.js', document.baseURI).href), rows = records('lift'); for (const r of await rows.all()) await rows.remove(r.id); // another state's workouts
          localStorage.clear(); sessionStorage.clear(); sessionStorage.setItem('made-up-now', '${s.now}'); localStorage.setItem(${JSON.stringify(K.strength)}, ${JSON.stringify(JSON.stringify(s.value))}); ${s.open ? `localStorage.setItem(${JSON.stringify(K.liftOpen)}, ${JSON.stringify(JSON.stringify(s.open))});` : ''} })()`);
        await open(where);
        if (s.open) { await p.evaluate(press('#open-done')); await p.waitFor(`document.getElementById('again').checkVisibility()`, 'the finish'); await p.evaluate(press('#again')); await p.waitFor(`document.getElementById('left-later').checkVisibility()`, 'what is left'); await shot(`${where} asked`); await p.evaluate(press('#left-later')); }
        for (const act of s.then ?? []) await p.evaluate(act);
        await p.evaluate(`Promise.all([...document.querySelectorAll('#pick .st-rep img')].filter((i) => i.checkVisibility()).map((i) => { i.loading = 'eager'; return i.decode().catch(() => {}); })).then(() => new Promise((ok) => setTimeout(ok, 120)))`);
        const got = await p.evaluate(SAYS), { says } = s; p.doing = where; words[where] = got.words;
        bad.push(...got.bad.map((b: string) => `${where}: ${b}`), ...(await p.evaluate(LOOK)).bad.map((b: string) => `${where}: ${b}`), ...(hand ? await p.evaluate(FINGER) : []).map((b: string) => `${where}: ${b}`));
        const wrong = (['title', 'line', 'start'] as const).filter((k) => says[k] && !says[k].test(got[k])).map((k) => `${k} says "${got[k]}"`);
        if (got.does !== (says.does ?? '')) wrong.push(`the button for another day says "${got.does}"`); if (got.undo !== Boolean(says.undo)) wrong.push(`Undo ${got.undo ? 'stands there' : 'is missing'}`);
        if (got.adds !== (says.adds ?? 0)) wrong.push(`${got.adds} workouts to take in`); if (says.lifts != null && got.lifts !== says.lifts) wrong.push(`${got.lifts} lifts`);
        bad.push(...wrong.map((w) => `${where}: ${w}`)); await shot(where);
      }
    }
    // the days, pressed by hand: nothing is saved by looking, or by taking a workout in, before Start; Undo and a press on today bring it all back
    await p.send('Emulation.setTouchEmulationEnabled', { enabled: false }); await p.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 860, deviceScaleFactor: 1, mobile: false });
    await p.evaluate(`localStorage.clear(); sessionStorage.setItem('made-up-now', '${at(2)}'); localStorage.setItem(${JSON.stringify(K.strength)}, ${JSON.stringify(JSON.stringify(STATES.rest.value))})`); await open('a rest day');
    const saved = () => p.evaluate(`localStorage.getItem(${JSON.stringify(K.strength)})`), title = () => p.evaluate(`document.getElementById('today-title').textContent`), was = await saved(), first = await title();
    for (const step of [dayOf('Fri'), press('#day-do'), press('#day-undo'), dayOf('Mon'), press('#day-do'), press('#day-undo')]) { await p.evaluate(step); if ((await saved()) !== was) bad.push(`something was saved before Start, at ${await title()}`); }
    if ((await title()) !== first) bad.push(`after Undo the page is about ${await title()}, and it began with ${first}`);
    if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/day.json`, JSON.stringify({ bad, words }, null, 1));
    if (bad.length) throw new Error(`${bad.length} of ${looked}: ${bad.slice(0, 20).join('; ')}`);
    return { looked };
  },
};
