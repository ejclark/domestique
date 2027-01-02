#!/usr/bin/env node
/**
 * Every screen a lifting workout passes through, photographed at the moment a person meets it, on the laptop's window, a phone
 * upright and a phone on its side. The walk (walk.mts) lives through 14 minutes in order; this opens the doors it never does:
 * the week, the finish, what hurts, behind, paused, a workout left open, progress and the tape. No tokens, about a minute.
 *
 *   node tools/critic/states.mts --out <dir> [--root <checkout>] [--size laptop|phone|side|tv|4k] [--walk name,name] [--only words]
 *
 * Leaves <size>/<state>.png, <state>.long.png where the page is longer than the window, and states.json: for each picture the
 * moment in a person's words, the words on the screen, how much room each part takes, and any fault plain code can see.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Cdp, findChrome, launch, serve } from '../e2e/run.mts';
import { MAC_LAPTOP, PIXEL_6, PAGE_HEIGHT } from '../e2e/devices.mts';
import { worldSource } from '../rehearse/world.ts';
import { madeUpLifter, madeUpRow } from '../../test/strength/made-up-lifter.ts';
import { K } from '../../src/saved-keys.ts';
import { DEFAULT_KIT, EXERCISES } from '../../src/strength/library.ts';
import { DAYS, resolveDay } from '../../src/strength/program.ts';
import { looker } from './look.ts';
import { laptop } from './walk.mts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const KEY = 'domestique:strength:v2';
const phone = (width, height) => ({ ...PIXEL_6, metrics: { ...PIXEL_6.metrics, width, height, deviceScaleFactor: 2 } });
const desk = (width, height) => ({ ...MAC_LAPTOP, metrics: { ...MAC_LAPTOP.metrics, width, height, deviceScaleFactor: 1 } });
export const SIZES = { laptop: desk(1512, 860), tv: desk(1920, 1080), '4k': { ...desk(1920, 1080), metrics: { ...desk(1920, 1080).metrics, deviceScaleFactor: 2 } }, phone: phone(412, PAGE_HEIGHT), side: phone(780, 328) };

/** Made-up days: somebody's first Monday, and a Thursday five weeks in. */
const FIRST = Date.UTC(2027, 0, 4, 15);
const LATER = Date.UTC(2027, 1, 4, 6);
/** The fourth week's Monday, at noon in Chicago: the first day a lift can have been done four times. */
const BEHIND = Date.UTC(2027, 0, 18, 18);

/** The Sunday before a Monday of the four-day plan, a little after ten in the morning. */
const SUNDAY = Date.UTC(2027, 0, 10, 16);
/** One go at a full-body day, as the page keeps it: these lifts done, the rest left; made up. */
function goOf(at, done, partOf = null) {
  const row = { ...madeUpRow('f3a', at, (it) => ({ weight: it.weight, reps: it.reps })), changed: at, ...(partOf && { partOf }) };
  row.log = row.log.filter((l) => done.includes(l.ex));
  Object.assign(row, { setsDone: row.log.length, setsPlanned: row.items.reduce((n, it) => n + it.sets, 0), lifts: row.items.map((it) => ({ ex: it.ex, name: it.ex, done: row.log.filter((l) => l.ex === it.ex).length, sets: '', nextText: '' })) });
  const { items, log, end, id, ...said } = row;
  return { said, forRow: { at, items, log, end } };
}
/** @param goes newest first */
const goesSaved = (goes: ReturnType<typeof goOf>[], o) => ({ [KEY]: { buddy: false, watch: false, gearSeen: true, superset: true, usual: { at: 1, weights: {} }, lifts: {}, sessions: goes.map((g) => g.said), forRows: goes.map((g) => g.forRow), ...o } });
/** Two lifts done late on the Saturday, before the four-day plan's first Monday. */
const sundaySaved = (now) => goesSaved([goOf(now - 11 * 3600000, ['split-squat', 'row'])], { days: 4, planAt: Date.UTC(2027, 0, 11, 6), startAt: now - 11 * 3600000 });
/** The evening before the last day of a week: two lifts, left open or finished the day after; then the first Monday of four days a week. @param monday its time */
export function weekendSaved(monday: number, finished: boolean) {
  const start = new Date(monday).setHours(0, 0, 0, 0), at = start - 28 * 3600000, first = ['split-squat', 'row'];
  const rest = resolveDay('f3a', { kit: DEFAULT_KIT }).items.map((it) => it.ex).filter((ex) => !first.includes(ex));
  return goesSaved([...(finished ? [goOf(start - 14 * 3600000, rest, at)] : []), goOf(at, first)], { days: 4, planAt: start, startAt: at, lifts: { row: { weight: 25, reps: 10, guess: false }, ...(finished && { 'db-bench': { weight: 25, reps: 10, guess: false } }) } });
}
/** A day with only the band left to do: the set before it just in. */
function bandLeft(now: number) {
  const saved = lastSetIn(now, { 'split-squat': [10, 10, 10], row: [10, 10, 10], 'db-bench': [10, 10, 10], rdl: [10, 10, 10], 'leg-extension': [12, 12, 12], 'ez-curl': [10, 10, 10], 'lateral-raise': [12, 12], 'band-pull-apart': [15, 15] }), session = saved[K.liftOpen].session;
  for (const s of session?.steps ?? []) Object.assign(s, { rir: [2, 3] });
  if (session) Object.assign(session, { phase: 'rest', restSec: 30, i: session.steps.length - 3, log: session.log.filter((l) => l.ex !== 'band-pull-apart') });
  return saved;
}
/** The same day in goes: two lifts, then three more. */
const fiveDone = (now) => goesSaved([goOf(now - 3 * 3600000, ['db-bench', 'rdl', 'leg-extension'], now - 8 * 3600000), goOf(now - 8 * 3600000, ['split-squat', 'row'])], { days: 3, planAt: now - 9 * 3600000, startAt: now - 9 * 3600000 });
/** And the last three, their last set just in. */
function lastGo(now) {
  const saved = lastSetIn(now, { 'ez-curl': [10, 10, 10], 'lateral-raise': [12, 12], 'band-pull-apart': [15, 15] }), open = saved[K.liftOpen];
  open.workout = { ...open.workout, items: open.workout.items.filter((it) => ['ez-curl', 'lateral-raise', 'band-pull-apart'].includes(it.ex)) };
  return { ...fiveDone(now), [K.liftOpen]: { ...open, partOf: now - 8 * 3600000 } };
}

/** Thursday at noon where he lifts, and the evening in the cloud: one day on either clock. The plan was changed to four days that week and saved as beginning on the Monday after, as pages did until Dec 31; two of its workouts are done. */
const THURSDAY = Date.UTC(2027, 1, 11, 18);
function twoDone(now, three = false) {
  const night = (n) => new Date(new Date(now).setHours(18, 30, 0, 0)).getTime() - n * 86400000;
  const go = (dayId, at) => ({ dayId, name: DAYS[dayId].name, at, coached: true, setsDone: 14, setsPlanned: 14, minutes: 36, reps: 140, upCount: 1, lifts: [] });
  return { [KEY]: { days: 4, planAt: new Date(new Date(now).setHours(0, 0, 0, 0)).getTime() + (three ? 3 : 4) * 86400000, startAt: now - 12 * 86400000, buddy: false, watch: false, gearSeen: true, superset: true, usual: { at: 1, weights: {} }, lifts: {}, sessions: [...(three ? [go('l4a', night(1))] : []), go('u4b', night(three ? 2 : 1)), go('u4a', night(three ? 3 : 2)), go('f3a', night(6))] } };
}

/** Somebody five weeks in, as the page keeps them. */
export function lifterSaved(now, o = {}) {
  const { rows, body } = madeUpLifter(now, o);
  const start = Date.UTC(2026, 11, 26);
  return {
    [KEY]: { days: 4, planAt: Date.UTC(2026, 11, 28), startAt: start, buddy: false, watch: false, gearSeen: true, superset: true, usual: { at: 1, weights: {} }, sessions: rows.toReversed().map((r) => ({ ...r, lifts: r.items.map((it) => ({ ex: it.ex, name: it.ex, done: it.sets, planned: it.sets, sets: `${it.sets} × ${it.low}` })) })), lifts: { 'db-bench': { weight: 30, reps: 10, guess: false }, row: { weight: 35, reps: 10, guess: false } } },
    body,
  };
}

/** Somebody who did today's workout once before, a week ago: the bench at today's weight for two reps fewer, the row 5 lb lighter. */
function beforeSaved(now) {
  const did = { 'db-bench': { weight: 20, reps: 9 }, row: { weight: 20, reps: 10 } };
  const last = madeUpRow('u4a', now - 7 * 86400000, (it) => did[it.ex] ?? { weight: it.weight, reps: it.low });
  const kept = lifterSaved(now);
  return { ...kept, [KEY]: { ...kept[KEY], buddy: true, superset: false, ease: false, sessions: [{ ...last, lifts: last.items.map((it) => ({ ex: it.ex, name: it.ex, done: it.sets, planned: it.sets, sets: `${it.sets} × ${it.low}` })) }], lifts: { 'db-bench': { weight: 20, reps: 11, guess: false }, row: { weight: 25, reps: 9, guess: false } } } };
}

/** Day A of the plan, made up, its last set just in: did, the reps of each lift that was done (the others were skipped one by one); null: all of it. */
function lastSetIn(now, did) {
  const workout = resolveDay('f3a', { kit: DEFAULT_KIT }), at = now - 40 * 60000, reps = (it) => (did ? did[it.ex] ?? [] : it.ex === 'ez-curl' ? [10, 8, 6] : Array(it.sets).fill(it.reps));
  const last = did ? [] : [madeUpRow('f3a', now - 7 * 86400000, (it) => ({ weight: it.weight, reps: it.reps - ({ 'split-squat': 1, 'db-bench': 2 }[it.ex] ?? 0) }))].map((r) => ({ ...r, lifts: r.items.map((it) => ({ ex: it.ex, name: it.ex, done: it.sets, planned: it.sets, sets: `${it.sets} × ${it.reps}` })) })); // a week ago: two lifts have gone up since, the curl fell short today
  const steps = workout.items.flatMap((it) => reps(it).map((r, k) => ({ kind: 'work', ex: it.ex, name: EXERCISES[it.ex].name, load: EXERCISES[it.ex].load, set: k + 1, of: reps(it).length, reps: it.reps, weight: it.weight, restSec: 90 })));
  const log = workout.items.flatMap((it) => reps(it).map((r, k) => ({ kind: 'work', ex: it.ex, set: k + 1, reps: r, weight: it.weight, rir: 2 })));
  return {
    [KEY]: { days: 3, planAt: now - 9 * 3600000, startAt: now - 9 * 3600000, buddy: false, watch: false, gearSeen: true, superset: true, usual: { at: 1, weights: {} }, lifts: {}, sessions: last },
    [K.liftOpen]: { savedAt: now - 20000, dayId: 'f3a', watch: false, gate: false, answer: '', pace: null, workout, session: { steps, phase: 'checkin', i: steps.length - 1, log, pending: null, startedAt: did ? now - 18 * 60000 : at, awayMs: 0, dropped: null, chosen: null, raised: [], limits: [], times: {}, stillFrom: null } },
  };
}

const shown = (id) => `Boolean(document.getElementById('${id}')?.getClientRects().length)`;
const screen = `document.getElementById('live').dataset.screen`;

const counts = (state) => `document.getElementById('live').dataset.count === '${state}'`;

/** Faults plain code can see: a word cut off, two words over each other, a small button on a phone, a page that runs off sideways. */
function plain(mobile) {
  const W = document.documentElement.clientWidth;
  const seen = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const top = document.querySelector('[role="dialog"]:not([hidden])');
  const root = top?.getClientRects().length ? top : document.querySelector('main');
  const out = [];
  const k = Number(getComputedStyle(document.body).zoom) || 1;
  for (const e of root.querySelectorAll('button,p,h1,h2,h3,li,label,summary,b,span')) {
    if (!seen(e) || e.closest('svg') || getComputedStyle(e).clipPath === 'inset(50%)' || e.closest('.st-off')) continue;
    const r = e.getBoundingClientRect();
    const words = e.textContent.replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!words || !r.width) continue;
    if (r.right > W + 2 || r.left < -2) { if (!e.closest('#gear-cards')) out.push(`"${words}" runs off the side`); }
    if (e.scrollWidth > e.clientWidth + 2 && e.clientWidth && getComputedStyle(e).overflowX !== 'visible') out.push(`"${words}" is cut off`);
    if (mobile && e.tagName === 'BUTTON' && r.height < 44) out.push(`button "${words}" is ${Math.round(r.height)} px high`);
    if (!mobile && !e.children.length && parseFloat(getComputedStyle(e).fontSize) * k < 18 && r.top < innerHeight) out.push(`"${words}" is ${Math.round(parseFloat(getComputedStyle(e).fontSize) * k)} px`);
  }
  return [...new Set(out)];
}

/** The page open at a moment, with what was saved before. */
export async function open(cdp, base, { device, now, saved = {} as Record<string, string|object>, path = 'strength.html', deaf = false, theme = 'dark', warmUp = false }) {
  const p = await cdp.page(device, { warmUp });
  await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }] });
  const seed = Object.entries({ ...saved, ...(saved.body && { 'domestique:strength:body': saved.body }) }).filter(([k]) => k !== 'body').map(([k, v]) => `if (!localStorage.getItem('${k}')) localStorage.setItem('${k}', ${JSON.stringify(JSON.stringify(v))});`).join('');
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `if (location.protocol.startsWith('http')) { sessionStorage.setItem('rehearsal:clock', sessionStorage.getItem('rehearsal:clock') ?? '${now}'); ${seed} }${worldSource()};${deaf ? 'delete window.SpeechRecognition; delete window.webkitSpeechRecognition;' : ''}` });
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `(${looker})()` });
  await p.go(`${base}${path}`);
  await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the lifting page', 90000);
  await p.evaluate('rehearsal.held = true, rehearsal.run(1500)');
  return p;
}

/** What a walk does with its hands. */
export function hands(p) {
  const run = (sec) => p.evaluate(`rehearsal.run(${sec * 1000})`);
  const tap = async (id) => { await p.evaluate(`document.getElementById('${id}').click()`, { userGesture: true }); await run(1); };
  const press = async (sel) => { const hit = await p.evaluate(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); e?.click(); return Boolean(e); })()`, { userGesture: true }); await run(1); return hit; };
  const say = async (line) => { await p.evaluate(`rehearsal.ear.say(${JSON.stringify(line)})`); await run(3); };
  const up = (id) => p.evaluate(shown(id));
  const until = async (expr, most = 240) => { for (let s = 0; s < most; s += 1) { if (await p.evaluate(expr)) return true; await run(1); } return false; };
  /** Through a set and to its rest, by the button. */
  const oneSet = async () => { await until(`${screen} === 'set' && ${shown('done')}`); await run(20); await tap('done'); };
  /** On to the set of a lift, by voice, with everything before it done or skipped. */
  const toLift = async (name) => {
    for (let n = 0; n < 40; n += 1) {
      const at = await p.evaluate(`(() => { const l = document.getElementById('live').dataset; return { screen: l.screen, held: l.held, lift: document.getElementById('exercise').textContent }; })()`);
      if (at.screen === 'set' && name.test(at.lift)) return;
      if (at.screen === 'set') { await run(10); await say('done'); } else if (at.held === 'true' || at.screen === 'ready') await say('ready');
      else if (await up('ask')) await say('two left');
      else { await tap('skip'); await run(3); }
    }
    throw new Error(`never got to ${name}`);
  };
  return { run, tap, press, say, up, is: (expr) => p.evaluate(expr), until, oneSet, toLift };
}

type Hands = ReturnType<typeof hands>;
type Snap = (state: string, moment: string) => Promise<void>;
/** Each walk: { name, now, saved, path, deaf, go(h, snap) }. snap(state, moment): the moment in the person's own words, for whoever judges the picture. */
export const WALKS = [
  { name: 'first-voice', voice: true, now: FIRST, path: 'strength.html?look=easy', async go(h, snap, p) {
    await snap('start-first', 'You have never used this. You just opened it and want to start lifting.');
    await h.tap('start');
    await h.run(3);
    await snap('hurt-ask', 'You just pressed Start.');
    await h.say('yes');
    await snap('hurt-where', 'You said something hurts.');
    await h.press('#ask-box .st-ask-part:nth-of-type(4)'); // arms
    await snap('hurt-move', 'You said which part.');
    await h.press('#ask-box .st-ask-ways button:nth-of-type(2)');
    await h.run(2);
    await snap('hurt-done', 'You said it only hurts with weight.');
    await h.press('#ask-box .st-ask-ways button:nth-of-type(1)');
    await h.run(8);
    await snap('usual-voice', 'You answered what hurts. The coach just asked out loud what you usually lift.');
    await h.say('start light');
    await h.until('!speechSynthesis.speaking', 30);
    await snap('ready-first', 'Your very first lift is about to begin. You stand 3 metres from the screen.');
    for (let n = 0; n < 4 && !(await h.is(`${screen} === 'set'`)); n += 1) await h.say('ready'); // a phone may still be talking over the first one
    await h.run(3);
    await snap('set-getting-in', 'The first set starts in a few seconds.');
    await h.until(counts('lead'), 30);
    await snap('set-last-seconds', 'You are in place. The first rep starts any moment.');
    await h.until(counts('follow'), 30);
    await snap('set-go', 'You were waiting for the first rep.');
    await h.run(20);
    await snap('set-lifting', 'You are in the middle of the set.');
    await p.evaluate("dispatchEvent(new Event('pointerdown'))");
    await snap('set-touched', 'You are in the middle of the set, the microphone works, and you touched the screen.');
    await h.until(counts('finished'), 60);
    await h.run(1);
    await snap('set-reached', 'You just did the last rep of the set and look up.');
    await h.say('done');
    await h.run(3);
    await snap('rest-same', 'You just finished a set. The same lift comes again.');
    await h.tap('options');
    await snap('options', 'You are resting and pressed Options.');
    await h.tap('options');
    for (let n = 0; n < 10 && !(await h.is(`document.querySelectorAll('#steps:not([hidden]) li[data-part]').length > 3`)); n += 1) await h.run(2); // the four lines come once the questions are over
    if (await h.press('#steps li[data-part="1"]')) { await h.run(3); await snap('step-tapped', 'You are resting and tapped the second step of the lift, to see that part.'); }
    if (await h.press('#steps li[data-part="3"]')) { await h.run(4); await snap('avoid-tapped', 'You are resting and tapped what to avoid.'); }
    await h.oneSet();
    await h.oneSet();
    await h.until(`${screen} === 'rest' && document.getElementById('live').dataset.same === 'false'`, 30);
    await h.run(4);
    await snap('rest-change', 'You finished the last set of one lift. A different lift comes next.');
    await h.until(`document.getElementById('live').dataset.held === 'true'`, 180);
    await h.run(2);
    await snap('rest-waiting', 'The rest is over and the app waits for you to be set up at the bench.');
  } },
  { name: 'later-sets', voice: true, now: FIRST, path: 'strength.html?look=easy', async go(h, snap) {
    await h.tap('start'); await h.run(3);
    await h.press('#ask-box .st-ask-ways button:nth-of-type(1)');
    await h.run(14); await h.say('start light');
    await h.toLift(/bench press/i);
    await h.run(3);
    await snap('bench-getting-in', 'You said ready and are getting onto the bench with the dumbbells.');
    await h.until(counts('lead'), 30);
    await snap('bench-last-seconds', 'You lie on the bench and look over at the screen.');
    await h.until(counts('follow'), 30);
    await h.run(14);
    await snap('bench-lifting', 'You lie on the bench in the middle of the set and look over.');
    await h.until(counts('finished'), 90);
    await h.run(1);
    await snap('bench-reached', 'You lie on the bench and just pressed the last rep.');
    await h.toLift(/row/i);
    await h.until(counts('follow'), 30);
    await h.run(18);
    await snap('side-lifting', 'You are in a set that is done one arm at a time.');
    await h.until(counts('switch'), 90);
    await h.run(1);
    await snap('side-switch', 'You just did the last rep with your first arm.');
    await h.until(counts('follow'), 30);
    await h.run(10);
    await snap('side-other', 'You are lifting with your second arm.');
  } },
  { name: 'later-rests', voice: true, now: FIRST, path: 'strength.html?look=easy', async go(h, snap) {
    await h.tap('start'); await h.run(3);
    await h.press('#ask-box .st-ask-ways button:nth-of-type(1)');
    await h.run(14); await h.say('start light');
    await h.toLift(/squat/i);
    /** A whole set, as planned: nothing about it needs asking. */
    const whole = async () => { await h.until(counts('finished'), 120); await h.run(1); await h.say('done'); };
    await whole();
    const live = `document.getElementById('live').dataset`;
    const left = (sec) => `(() => { const m = /(\\d+):(\\d\\d)/.exec(document.getElementById('clock').textContent); return m ? 60 * m[1] + 1 * m[2] <= ${sec} : ${live}.held === 'true'; })()`;
    await h.run(5);
    await snap('again-early', 'You just finished a set. The same lift comes again.');
    await h.until(`${live}.soon === 'true'`, 200);
    await h.run(3);
    await snap('again-soon', 'You have been resting; the same lift comes again.');
    await h.until(`${screen} === 'set'`, 30);
    await h.until(counts('follow'), 30); await h.run(20); await h.say('done'); // half of it: that doesn't add up
    await h.until(`/did you get/i.test(document.getElementById('foot').textContent)`, 12);
    await snap('asked-reps', 'You stopped a set early and said "done". Now you rest.');
    await h.say('I got 8');
    await h.run(9);
    await snap('put-right', 'You told the coach how many you got.');
    const rests = async (name, lift) => {
      for (let n = 0; n < 30; n += 1) { // to the rest before it
        if (await h.is(`${screen} === 'rest' && ${live}.same === 'false' && ${lift}.test(document.getElementById('next').textContent)`)) break;
        if (await h.is(`${screen} === 'set'`)) { await whole(); } else if (await h.is(`${live}.held === 'true'`)) await h.say('ready'); else if (await h.up('ask')) await h.say('two left'); else { await h.tap('skip'); await h.run(2); }
      }
      await h.run(4);
      await snap(`${name}-early`, 'You just finished the last set of one lift and are breathing hard. Another lift comes next.');
      let was = '';
      for (let n = 1; n <= 3; n += 1) { // its short steps, one at a time
        const cue = `(document.querySelector('#foot[data-cue="true"]:not([hidden])')?.textContent ?? '')`;
        if (!(await h.until(`!['', ${JSON.stringify(was)}].includes(${cue}) || ${live}.soon === 'true' || ${live}.held === 'true'`, 40)) || !(await h.is(cue))) break;
        was = await h.is(cue);
        await h.run(0.7);
        await snap(`${name}-cue-${n}`, 'You are resting. Another lift comes next.');
      }
      await h.run(9);
      await snap(`${name}-middle`, 'You are resting. Another lift comes next.');
      await h.until(`${live}.held === 'true' || ${screen} !== 'rest'`, 200);
      await h.run(3);
      await snap(`${name}-over`, 'Your rest is over.');
    };
    await rests('to-bench', '/bench press/i');
    await rests('to-row', '/row/i');
    await rests('to-incline', '/incline/i');
    await rests('to-curl', '/curl/i');
  } },
  { name: 'first-voice-told', voice: true, now: FIRST, path: 'strength.html?look=easy', async go(h, snap, p) {
    await h.tap('start'); await h.run(3);
    await h.press('#ask-box .st-ask-ways button:nth-of-type(1)');
    await h.run(6);
    const line = 'bench press, 40';
    await p.evaluate(`rehearsal.ear.say(${JSON.stringify(line)}), rehearsal.run(1200)`);
    await snap('usual-hearing', 'The coach asked what you usually lift. You just said your bench press.');
    await h.until(`document.querySelector('.st-ask-tile')?.dataset.on === 'true' && /another lift/.test(document.querySelector('.st-ask-say').textContent)`, 8);
    await snap('usual-told', 'You told the coach your bench press, 40 pounds.');
    await h.until(`document.getElementById('ask-box').hidden`, 20); // nothing more said: it goes on by itself
    await h.until('!speechSynthesis.speaking', 30);
    await p.evaluate(`rehearsal.ear.say('it was in the kitchen drawer last night'), rehearsal.run(4000)`);
    await p.evaluate(`rehearsal.ear.say('no the other one next to the oven'), rehearsal.run(4000)`);
    await p.evaluate(`rehearsal.ear.say('go ahead'), rehearsal.run(2500)`);
    await snap('was-that-for-me', 'You were talking to somebody else in the room, and then said "go ahead".');
  } },
  { name: 'set-moments', voice: true, now: FIRST, path: 'strength.html?look=easy', async go(h, snap, p) {
    const rep = (n) => `document.querySelector('#target .st-n').textContent === '${n}'`;
    await h.tap('start'); await h.run(3);
    await h.press('#ask-box .st-ask-ways button:nth-of-type(1)');
    await h.run(14); await h.say('start light');
    await h.until('!speechSynthesis.speaking', 30);
    await h.say('ready');
    await h.until(counts('lead'), 60); await h.run(1);
    await snap('moment-last-seconds', 'The first set of the workout is about to begin. You are in place and look up.');
    await h.until(counts('follow'), 10);
    await snap('moment-go', 'The first set, the moment it begins.');
    await h.until(rep(11), 90);
    await snap('moment-nearly', 'You are two reps from the end of your first set and wonder how to stop it.');
    await h.until(counts('finished'), 60); await h.run(1);
    await snap('moment-reached', 'You just did the last rep of the set.');
    await h.run(6);
    await snap('moment-still-there', 'You did the last rep a while ago and the set is still on the screen.');
    await h.tap('options');
    await snap('moment-options', 'You are in a set, the microphone works, and you pressed Options.');
    await h.tap('options'); await h.run(8);
    await h.toLift(/bench press/i);
    await h.until(counts('watch'), 20);
    await h.until(`Number(document.querySelector('#count-in b')?.textContent) <= 6`, 30);
    await snap('moment-lying-down', 'You are lying down on the bench with the weights and look at the screen from there.');
    await h.until(`${counts('follow')} && ${rep(3)}`, 60);
    await snap('moment-warm-up', 'You lie on the bench and press a lighter weight first.');
    await h.toLift(/row/i);
    await h.run(3);
    await snap('moment-one-side', 'A lift that is done one arm at a time is about to begin.');
    await h.until(counts('switch'), 120); await h.run(1);
    await snap('moment-switch', 'You finished one arm. The other one is still to do.');
  } },
  { name: 'voice-looks', voice: true, now: FIRST, path: 'strength.html?look=easy', async go(h, snap, p) { // what the microphone shows, and the words that always work (mic-look.ts, step-back.ts)
    const coming = (t) => p.evaluate(`rehearsal.ear.coming(${JSON.stringify(t)}), rehearsal.run(250)`);
    await h.tap('start'); await h.run(3);
    await h.press('#ask-box .st-ask-ways button:nth-of-type(1)');
    await h.run(14); await h.say('start light');
    await h.until('!speechSynthesis.speaking', 30); await h.run(4);
    await snap('voice-first', 'Before the first set. You wonder whether it can hear you, and what you can say.');
    await coming('did you see');
    await snap('voice-coming', 'You are talking right now.');
    await h.run(6); await h.say('did you see where the keys went'); await h.run(0.5);
    await snap('voice-left', 'You just said something, and nothing happened.');
    await h.run(8); await h.say('what can I say'); await h.run(0.5);
    await snap('voice-words', 'You asked "what can I say?"');
    await h.run(12); await h.say('ready');
    await h.until(counts('finished'), 90); await h.say('done'); await h.run(0.3);
    await snap('voice-got', 'You said "done" after your set.');
    await h.run(6); await h.say('the clock is hard to read from the bench'); await h.run(2);
    await snap('voice-remark', 'You just told it what bothers you about the app.');
    await h.run(3); await h.say('back'); await h.run(1);
    await snap('voice-back', 'You ended the set by mistake, and said "back".');
  } },
  { name: 'asked', voice: true, now: FIRST, path: 'strength.html?look=easy', async go(h, snap, p) { // every question the coach puts in a workout, on the screen with its answers (buddy-asks.ts)
    const asks = (re) => h.until(`!document.getElementById('ask-box').hidden && ${re}.test(document.querySelector('#ask-box .st-ask-line').textContent)`, 60);
    const must = async (what, ok) => { if (!await ok) throw new Error(`${what} never came up`); };
    const pick = async (id) => { await h.run(1); await p.evaluate(`[...document.querySelectorAll('#ask-box button')].find((b) => b.textContent.startsWith(${JSON.stringify(id)}))?.click()`, { userGesture: true }); }; // a question takes no tap in its first moment
    await h.tap('start'); await h.run(3);
    await h.press('#ask-box .st-ask-ways button:nth-of-type(1)');
    await h.run(14); await h.say('start light');
    await h.toLift(/squat/i);
    await h.until(counts('finished'), 120);
    await h.until(`/\\?/.test(document.getElementById('done').textContent)`, 40);
    await snap('asked-through', 'You did the last rep of the set a while ago. The coach has just asked "Rest now?".');
    await h.say('done');
    await h.toLift(/bench press/i);
    await h.until(counts('finished'), 120); await h.say('done'); // the warm-up
    await h.toLift(/bench press/i);
    await h.until(counts('follow'), 60); await h.run(9); await h.say('done');
    await must('did they get them all', asks('/Last set: all/'));
    await snap('asked-all', 'You stopped the bench press early and said done. The coach has just asked "Did you get them all?".');
    await pick('No'); await h.run(3);
    await must('how many', asks('/How many did you get/'));
    await snap('asked-count', 'You pressed No. The coach has just asked "How many did you get?".');
    await pick('6'); await h.run(2);
    await h.toLift(/row/i);
    await h.until(counts('finished'), 200); await h.run(3); for (let n = 0; n < 5 && await h.is(`${screen} === 'set'`); n += 1) await h.say('done'); // a phone may still be talking over the first one
    await must('how many more', asks('/how many more/i'));
    await snap('asked-left', 'You finished a set with a weight that was a guess. The coach has just asked how many more you could have done.');
    await h.say('two left'); await h.run(8);
    await h.say('seventeen');
    await must('pounds or reps', asks('/pounds or reps/'));
    await snap('asked-unit', 'You said "seventeen" and the coach has just asked "Pounds or reps?".');
    await h.say('reps');
    await h.say('end workout');
    await must('End here?', h.up('sure'));
    await snap('asked-end', 'You are resting and said "end workout". The coach has just asked "End the workout here?".');
    await p.evaluate(`document.getElementById('sure-stay').click()`, { userGesture: true }); await h.run(3);
    if (await h.up('sure')) throw new Error('Keep going left the question up');
    for (let n = 0; n < 40 && !await h.is(`${screen} === 'set'`); n += 1) { await h.say('ready'); await h.run(3); }
    await h.until('!speechSynthesis.speaking', 30); await h.run(2);
    await h.say('end workout');
    await must('End here? in a set', h.up('sure'));
    await snap('asked-end-set', 'A set is on and you said "end workout". The coach has just asked "End the workout here?".');
    await p.evaluate(`document.getElementById('sure-go').click()`, { userGesture: true }); await h.run(3);
    if (!await p.evaluate(`!document.getElementById('summary').hidden`)) throw new Error('End workout did not end it');
  } },
  { name: 'uncounted', voice: true, now: FIRST, path: 'strength.html?look=easy', async go(h, snap, p) { // a set stopped early that nobody answered for: "10?" until somebody does (session.ts, unsure)
    await h.tap('start'); await h.run(3);
    await h.press('#ask-box .st-ask-ways button:nth-of-type(1)');
    await h.run(14); await h.say('start light');
    for (let n = 0; n < 40 && !(await h.is(`${screen} === 'set' && /bench press/i.test(document.getElementById('exercise').textContent) && !/warm/i.test(document.getElementById('label').textContent)`)); n += 1) { // every set before it in full
      if (await h.is(`${screen} === 'set'`)) { await h.until(counts('finished'), 120); await h.run(2); await h.say('done'); } else { await h.say('ready'); await h.run(3); }
    }
    await h.until(counts('follow'), 60); await h.run(12);
    for (let n = 0; n < 5 && await h.is(`${screen} === 'set'`); n += 1) await h.say('done');
    if (!await h.until(`/\\?/.test(document.querySelector('#set-was b')?.textContent ?? '') && !document.getElementById('set-was').hidden`, 80)) throw new Error('the last set never showed as a question');
    await snap('uncounted-rest', 'You stopped the last set early and did not answer how many it was. You rest.');
    await h.until(`/how many more/i.test(document.querySelector('#ask-box .st-ask-line')?.textContent ?? '')`, 60); await h.say('two left'); await h.run(6);
    await snap('uncounted-two-left', 'You rest. You said "two left", but not how many you did.');
    await p.evaluate(`document.getElementById('set-was').click()`, { userGesture: true }); await h.run(1);
    if (!await h.is(`/did you get/.test(document.querySelector('#ask-box:not([hidden]) .st-ask-line')?.textContent ?? '')`)) throw new Error('pressing the last set did not ask again');
    await snap('uncounted-pressed', 'You pressed "10? reps".');
    await h.say('end workout'); await h.say('yes'); await h.run(14);
    if (!await h.up('sum-open')) throw new Error('the end does not ask how many it was');
    await snap('uncounted-end', 'You ended the workout early. One set stopped early and you never said how many it was.');
    await p.evaluate(`document.getElementById('sum-more').open = true`); await h.run(1);
    await snap('uncounted-list', 'You opened the list of today\'s lifts.');
    await p.evaluate(`[...document.querySelectorAll('#sum-open button')].at(-2).click()`, { userGesture: true }); await h.run(3);
    await snap('uncounted-put-right', 'You tapped a number.');
  } },
  { name: 'goblet', voice: true, now: LATER, path: 'strength.html?look=l4a', saved: beforeSaved(LATER), async go(h, snap, p) { // the squat of the other pair of hands, in words and drawing
    await h.tap('start'); await h.run(3);
    await h.press('#ask-box .st-ask-ways button:nth-of-type(1)'); await h.run(14);
    const next = `(document.getElementById('live').dataset.screen === 'rest' ? document.getElementById('next') : document.getElementById('exercise')).textContent`;
    for (let n = 0; n < 40 && !/dumbbell squat/i.test(await p.evaluate(next)); n += 1) { if (await p.evaluate(`${screen} === 'set'`)) { await h.run(30); await h.say('done'); } else await h.say('ready'); await h.run(2); }
    await p.evaluate("document.getElementById('swap').click()", { userGesture: true }); await h.run(24);
    if (!/goblet/i.test(await p.evaluate(next))) throw new Error(`the swap gave ${await p.evaluate(next)}`);
    await snap('goblet-rest', 'You swapped the squat for the other one and rest before it.');
    await p.evaluate("dispatchEvent(new Event('pointerdown'))"); await h.run(0.3);
    await h.tap('how'); await h.run(2);
    if (await h.up('how')) await h.tap('how');
    await h.run(2);
    await snap('goblet-how', 'You asked how to do the goblet squat.');
  } },
  { name: 'rest-flow', voice: true, now: FIRST, path: 'strength.html?look=easy', async go(h, snap, p) { // one clock (ADR 0136): what was heard, whole; "wait"; far behind the plan
    await h.tap('start'); await h.run(3);
    await h.press('#ask-box .st-ask-ways button:nth-of-type(1)');
    await h.run(14); await h.say('start light'); await h.toLift(/bench press/i);
    await h.until(counts('finished'), 120); await h.say('done'); await h.run(8);
    await h.say('my left shoulder clicked a little on the last two but it does not hurt at all'); await h.run(6);
    await snap('rest-flow-heard', 'You rest, and have just told the coach something.');
    await h.say('wait'); await h.run(3);
    await snap('rest-flow-wait', 'You rest and said "wait". You are not back at the bench yet.');
    await p.evaluate("dispatchEvent(new Event('pointerdown'))"); await h.run(0.3);
    await snap('rest-flow-wait-touched', 'The same, and you touched the screen.');
    await h.run(330); await h.say('ready');
    for (let n = 0; n < 30 && !await p.evaluate(`Boolean(document.querySelector('.st-offer'))`); n += 1) { if (await h.is(`${screen} === 'set'`)) { await h.until(counts('finished'), 120); await h.say('done'); } else if (await h.is(`document.getElementById('live').dataset.held === 'true'`)) await h.say('ready'); else await h.say('two left'); await h.run(4); }
    await snap('rest-flow-late', 'You rest. You took a long break earlier, and the workout is behind its plan.');
  } },
  { name: 'rest-touched', voice: true, now: FIRST, path: 'strength.html?look=easy', async go(h, snap, p) { // a touch while the microphone works: what shares a place, together
    const touch = async () => { await p.evaluate("dispatchEvent(new Event('pointerdown'))"); await h.run(0.3); };
    await h.tap('start'); await h.run(3);
    await h.press('#ask-box .st-ask-ways button:nth-of-type(1)');
    await h.run(14); await h.say('start light');
    await h.toLift(/bench press/i);
    await h.until(counts('finished'), 120); await h.say('done'); // the warm-up
    await h.toLift(/bench press/i);
    await h.until(counts('finished'), 120); await h.say('done');
    await h.run(6); await touch();
    await snap('touched-asked', 'You rest after the first set with a weight that was a guess, and touched the screen.');
    await h.tap('options');
    await snap('touched-options', 'You are resting and pressed Options.');
    await h.tap('options'); await h.say('fix last set'); await touch();
    await snap('touched-fix', 'You are resting and want to put the number of the last set right.');
    await h.tap('options'); await h.say('two left'); await touch();
    await snap('touched-weights', 'You said two were left, and touched the screen. The set you did felt heavy.');
    await h.tap('options');
    await snap('touched-weights-options', 'You are resting and pressed Options.');
  } },
  { name: 'with-history', voice: true, now: LATER, path: 'strength.html?look=u4a', saved: beforeSaved(LATER), async go(h, snap) {
    await h.tap('start'); await h.run(3);
    await h.press('#ask-box .st-ask-ways button:nth-of-type(1)');
    await h.run(8);
    await snap('ready-last-time', 'You are back for a lift you did a week ago. It is about to begin.');
    await h.toLift(/bench press/i);
    const reps = "Number(document.querySelector('#target .st-n').textContent)";
    const work = `/^Set/.test(document.getElementById('label').textContent)`;
    for (let n = 0; n < 5 && !(await h.is(work)); n += 1) { await h.until(counts('finished'), 90); await h.say('done'); await h.until(`${screen} === 'set' || document.getElementById('live').dataset.held === 'true'`, 200); if (!(await h.is(`${screen} === 'set'`))) { await h.say('ready'); await h.until(`${screen} === 'set'`, 30); } }
    await h.until(`${counts('follow')} && ${reps} >= 5`, 90);
    await snap('set-to-beat', 'You did this lift a week ago. You are in the middle of the set now.');
    await h.until(`${reps} >= 10`, 90);
    await snap('set-beaten', 'You did this lift a week ago. You are near the end of the set now.');
    await h.until(counts('finished'), 60); await h.run(1); await h.say('done');
    await h.run(5);
    await snap('rest-last-time', 'You just did a set of a lift you did a week ago, and rest.');
    await h.until(`${screen} === 'rest' && document.getElementById('live').dataset.soon === 'true'`, 200);
    await snap('rest-last-time-soon', 'Your rest is nearly over.');
  } },
 { name: 'first-touch', now: FIRST, path: 'strength.html?look=easy', deaf: true, async go(h, snap) {
    await snap('start-first-deaf', 'You have never used this. You just opened it, in a browser that cannot listen.');
    await h.tap('start');
    await snap('usual-touch', 'You just pressed Start for the first time.');
    await h.tap('usual-light');
    await h.run(2);
    await h.press('#ask-box .st-ask-ways button:nth-of-type(1)');
    await h.until(counts('follow'), 40);
    await h.run(14);
    await snap('set-touch', 'You are in the middle of a set, in a browser that cannot listen.');
    await h.tap('options');
    await snap('set-touch-options', 'You are in a set and pressed Options.');
    await h.tap('options');
    await h.until(counts('finished'), 90);
    await snap('set-touch-reached', 'You just did the last rep, in a browser that cannot listen.');
    for (let n = 0; n < 8; n += 1) { await h.oneSet(); await h.run(3); if (await h.up('ask')) break; }
    await snap('checkin-guess', 'You just finished your first set with a weight that was a guess.');
    await h.press('#rir-row button:nth-of-type(3)');
    await h.oneSet();
    await h.run(2);
    if (await h.up('options')) await h.tap('options');
    if (await h.up('set-was')) await h.tap('set-was');
    await snap('fix-set', 'You are resting and want to put the number of the last set right: you did two fewer.');
    for (let n = 0; n < 9 && !(await h.up('load-pick')); n += 1) { // slow sets and long looks at the phone
      await h.until(`${screen} === 'set'`, 200); await h.run(200); await h.tap('done'); await h.run(2);
      if (await h.up('ask')) await h.press('#rir-row button:nth-of-type(3)');
      await h.run(2);
    }
    await snap('choose-weight', 'You are resting after a set of rows.');
    await h.tap('skip');
    await h.until(`${screen} === 'set'`, 700);
    await h.run(1500);
    await snap('paused', 'You walked off in the middle of a set and come back 25 minutes later.');
  } },
  { name: 'finish', voice: true, now: FIRST, path: 'strength.html?look=easy', async go(h, snap) {
    await h.tap('start'); await h.run(3);
    await h.press('#ask-box .st-ask-ways button:nth-of-type(1)');
    await h.run(6); await h.run(8); await h.say('start light');
    for (let n = 0; n < 6 && !(await h.until(`${screen} === 'set'`, 1)); n += 1) { await h.run(10); await h.say('ready'); }
    for (let n = 0; n < 60; n += 1) {
      const at = await h.until(`['set','checkin'].includes(${screen}) || ${shown('summary')} || document.getElementById('live').dataset.held === 'true'`, 200);
      if (!at || await h.up('summary')) break;
      if (await h.up('skip')) { await h.tap('skip'); continue; }
      if (await h.is(`document.getElementById('live').dataset.held === 'true'`)) { await h.say('ready'); continue; } // a phone hides the button while the microphone hears
      const last = !(await h.up('done'));
      if (last) { await h.run(3); await snap('last-question', 'You just did the very last set of the workout.'); await h.say('two left'); await h.run(5); if (!(await h.up('summary'))) { await h.press('#rir-row button:nth-of-type(3)'); } break; }
      await h.run(14); await h.tap('done');
    }
    await h.until(shown('summary'), 30);
    await h.run(3);
    await snap('finish', 'The workout is over. You are out of breath and look up.');
    await h.press('.st-hard-row button:nth-of-type(7)');
    await h.until(`!${shown('buddy-bar')}`, 90);
    await snap('finish-later', 'You tapped how hard it was. A minute later you look again before you leave.');
    await h.tap('sum-progress');
    await h.run(2);
    await snap('progress-first', 'You did one workout and want to see your progress.');
    await h.tap('progress-close');
    await new Promise((r) => setTimeout(r, 300)); // the browser's own Back
    await h.run(1);
    await snap('start-after', 'You just did a workout and are back on the first screen.');
  } },
  { name: 'ended-early', now: LATER, saved: lifterSaved(LATER), async go(h, snap) {
    await h.tap('start'); await h.run(2);
    await h.press('#ask-box .st-ask-ways button:nth-of-type(1)');
    for (let n = 0; n < 5; n += 1) await h.oneSet();
    await h.run(3);
    await h.tap('finish');
    await snap('end-sure', 'You have to stop early and pressed End workout.');
    await h.tap('sure-go'); await h.run(2);
    await snap('finish-early', 'You stopped after a few sets.');
  } },
  ...[['skipped', { 'split-squat': [10, 10], row: [9, 10] }, 'You did a few sets, skipped the other lifts, and the workout is over.'], ['full', null, 'You did every lift of the day and the workout is over.']].map(([name, did, moment]) => (
    { name: `recap-${name}`, now: FIRST, saved: lastSetIn(FIRST, did), async go(h, snap) { // what was lifted, in pictures (finish/recap.ts)
      await h.tap('open-done'); await h.run(3);
      await snap(`recap-${name}`, moment);
      await h.press('#sum-menu li:nth-of-type(2) .st-tile-go'); await h.run(1);
      await snap(`recap-${name}-tapped`, 'The workout is over and you tapped the second lift.');
      await h.press('.st-hard-row button:nth-of-type(6)'); await h.run(1);
      await snap(`recap-${name}-answered`, 'The workout is over and you said how hard it was.');
      await h.tap('sum-next'); await h.run(1);
      await snap(`recap-${name}-next`, 'The workout is over and you tapped what comes next.');
    } })),
  { name: 'visits', now: FIRST, saved: lastSetIn(FIRST, { 'split-squat': [10, 10, 10], row: [9, 10, 10] }), async go(h, snap) { // a workout in two goes (visits.ts)
    await h.tap('open-done'); await h.run(3);
    await snap('visits-stop', 'You did two lifts and have to go. The workout is put down.');
    await h.tap('again'); await h.run(2);
    await snap('visits-left', 'You come back to the page some time later, with ten minutes to lift.');
    await h.tap('left-later'); await h.run(1);
    await snap('visits-later', 'You want to do the rest later today.');
    await h.tap('front-line'); await h.run(1); await h.tap('left-end'); await h.run(1);
    await snap('visits-end', 'You do not want to do the rest of this workout at all.');
    await h.tap('sure-stay'); await h.run(1); await h.tap('left-go'); await h.run(2);
    await snap('visits-on', 'You went on with the rest of the workout.');
  } },
  { name: 'visits-five', now: FIRST + 9 * 3600000, saved: fiveDone(FIRST + 9 * 3600000), async go(h, snap) {
    await snap('visits-five', 'You open the page in the evening. You lifted this morning and again after lunch.');
  } },
  { name: 'visits-all', now: FIRST + 9 * 3600000, saved: lastGo(FIRST + 9 * 3600000), async go(h, snap) {
    await h.tap('open-done'); await h.run(3);
    await snap('visits-all', 'You just did the last lifts of today’s workout, on your third visit.');
  } },
  { name: 'visits-sunday', now: SUNDAY, saved: sundaySaved(SUNDAY), async go(h, snap) {
    await snap('visits-sunday', 'It is Sunday. You did two lifts late last night, and your next workout is on Monday.');
  } },
  { name: 'band-day', now: FIRST, path: 'strength.html?look=u4b', saved: { [KEY]: { ...lastSetIn(FIRST, {})[KEY], days: 4 } }, async go(h: Hands, snap: Snap) { // every place that says which band (load-ui.ts, front.ts)
    await snap('band-day', 'You are about to lift and look at what you need.');
    await h.press('#plan [data-lift="band-pull-apart"]'); await h.run(2);
    await snap('band-large', 'You tapped one lift of the day to see it large.');
  } },
  { name: 'band-sets', now: FIRST, saved: bandLeft(FIRST), async go(h: Hands, snap: Snap) {
    await snap('band-open', 'You come back to a workout you left open.');
    await h.tap('open-go'); await h.run(3);
    await snap('band-next', 'You are resting before the last lift of the day.');
    await h.until(`${screen} === 'set'`, 400); await h.run(8);
    await snap('band-set', 'You are in the first set of the last lift.');
    await h.run(1500);
    await snap('band-paused', 'You walked off in the middle of a set and come back 25 minutes later.');
    await h.tap('still-finish'); await h.run(1); await h.tap('sure-go'); await h.run(2);
    await snap('band-done', 'You stopped there, and the workout is over.');
  } },
  { name: 'day-list', now: FIRST, saved: { [KEY]: lastSetIn(FIRST, {})[KEY] }, async go(h, snap) { // the day before it starts: names, weights, and a weight changed on its tile (lift-tile.ts, tile-weight.ts)
    await snap('day-list', 'You are about to lift and look at what is coming.');
    await h.press('#plan [data-aim="split-squat+"]'); await h.run(1);
    await snap('day-list-weight', 'You tapped + on the weight of the first lift.');
    await h.press('#plan [data-aim="split-squat+"]'); await h.run(1);
    await snap('day-list-big-step', 'You tapped + twice on the first lift.');
  } },
  { name: 'weeks-in', now: LATER, saved: lifterSaved(LATER), async go(h, snap) {
    await snap('start-regular', 'You have trained for five weeks. It is a training day and you want to start.');
    const back = async () => { await new Promise((r) => setTimeout(r, 300)); await h.run(1); }; // the browser's own Back
    await h.tap('settings-row'); await h.run(1); await h.tap('week-row'); await h.run(1); // both far down Plan
    await snap('week', 'You want to see this week and maybe pick another day.');
    await h.tap('week-close');
    await back();
    await snap('settings', 'You want to change how the plan is set up.');
    await h.tap('usual-row');
    await snap('usual-later', 'You want to change what you usually lift.');
    await h.tap('usual-close');
    await h.tap('settings-close');
    await back();
    await h.tap('progress-row'); await h.run(1);
    await snap('progress', 'You have trained for five weeks and want to know if it is working.');
    await h.tap('tape-open');
    await new Promise((r) => setTimeout(r, 300)); // the address changes
    await h.run(1);
    await snap('measuring', 'You hold a tape measure and want to write down your arm and chest.');
    for (let n = 0; n < 2; n += 1) { await h.tap('progress-close'); await new Promise((r) => setTimeout(r, 300)); } // Back, then Close
    await h.tap('body-row'); await h.run(1);
    await snap('body', 'You want to train one part of the body only.');
    await h.tap('body-chest');
    await snap('body-picked', 'You picked your chest.');
    await h.tap('body-close');
    await h.tap('gear-row'); await h.run(1);
    await snap('gear', 'You want to know what your equipment is called.');
  } },
  { name: 'one-missed-a-week', now: BEHIND, saved: lifterSaved(BEHIND, { miss: [3, 7, 11], stall: ['row'] }), async go(h, snap) {
    await h.tap('progress-row'); await h.run(1);
    await snap('progress-one-missed-a-week', 'You missed one workout in each of the first three weeks, and your row stayed the same. You want to know where you stand.');
  } },
  { name: 'missed-a-day', now: LATER + 86400000, saved: lifterSaved(LATER, { miss: [18] }), async go(h, snap) {
    await snap('start-missed', 'You have trained for weeks and missed one day this week. You open the app.');
    await h.tap('settings-row'); await h.run(1); await h.tap('week-row'); await h.run(1);
    await snap('week-missed', 'You missed one day this week and want to see what became of it.');
  } },
  { name: 'which-day', now: THURSDAY, saved: twoDone(THURSDAY), async go(h, snap) { // what today is, and a look at another day (render.ts `look`)
    await snap('start-midweek', 'You lifted on Tuesday and on Wednesday, and open the app on Thursday. You train four days a week.');
    await h.press('#day-week .st-wd[data-state="done"]'); await new Promise((r) => setTimeout(r, 300)); await h.run(1);
    await snap('look-done', 'You tapped a workout that you have already done this week.');
  } },
  { name: 'rest-day', now: THURSDAY + 86400000, saved: twoDone(THURSDAY + 86400000, true), async go(h, snap) {
    await snap('start-rest', 'You lifted on the last three days and open the app on Friday.');
  } },
  { name: 'left-open', now: LATER, saved: lifterSaved(LATER), async go(h, snap, p) {
    await h.tap('start'); await h.run(2);
    await h.press('#ask-box .st-ask-ways button:nth-of-type(1)');
    for (let n = 0; n < 5; n += 1) await h.oneSet();
    await h.run(8);
    await p.again(3 * 3600);
    await snap('left-open', 'The page closed in the middle of a workout three hours ago. You open it again.');
    await h.tap('open-drop');
    await snap('left-open-delete', 'You pressed Delete it.');
    await h.tap('sure-stay');
    await h.tap('open-go'); await h.run(3);
    await snap('resumed', 'You pressed Carry on.');
  } },
];

/** One walk at one size. */
async function shoot(cdp, bases, walk, sizeName, out, only) {
  const device = SIZES[sizeName];
  const onLaptop = Boolean(walk.voice) && !device.metrics.mobile;
  const base = onLaptop ? bases.laptop : bases.site;
  const p = await open(cdp, base, { ...walk, device });
  /** The page was closed, and is opened again this many seconds later with what it had kept. */
  p.again = async (later) => {
    const [kept, now] = await p.evaluate('[{ ...localStorage }, rehearsal.now()]');
    const was = p.close;
    Object.assign(p, await open(cdp, base, { ...walk, device, now: now + later * 1000, saved: Object.fromEntries(Object.entries<string>(kept).map(([k, v]) => { try { return [k, JSON.parse(v)]; } catch { return [k, v]; } })) }));
    await was();
  };
  const rows = [];
  const snap = async (state, moment, { at }: { at?: any } = {}) => {
    if (only && !state.includes(only)) return;
    await p.evaluate('looker.loaded()');
    if (at) await p.evaluate(`document.querySelector('${at}').scrollIntoView({ block: 'start' }), scrollBy(0, -80)`);
    const name = `${sizeName}/${state}`;
    const save = async (file, params) => writeFileSync(join(out, file), Buffer.from((await p.shot({ format: 'png', ...params })).data, 'base64'));
    await save(`${name}.png`, {});
    const { width, height } = device.metrics;
    const tall = await p.evaluate(`Math.max(document.documentElement.scrollHeight, 0)`);
    const long = tall > height * 1.05;
    if (long) await save(`${name}.long.png`, { captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: Math.min(tall, height * 6), scale: device.metrics.mobile ? 0.6 : 0.75 } });
    rows.push({ state, size: sizeName, moment, picture: `${name}.png`, ...(long && { long: `${name}.long.png`, screens: Math.round((10 * tall) / height) / 10 }), words: await p.evaluate('looker.lines()'), sizes: await p.evaluate('looker.sizes()'), plain: await p.evaluate(`(${plain})(${device.metrics.mobile})`), said: await p.evaluate('rehearsal.says.slice(-2).map((s) => s.text)') });
  };
  const h = hands(p);
  let why = null;
  try { await walk.go(h, snap, p); } catch (e) { why = `${walk.name} at ${sizeName}: ${e.message}`; }
  const errors = [...p.errors, ...(await p.evaluate('rehearsal.errors').catch(() => []))];
  await p.close();
  return { rows, trouble: [why, ...errors.map((e) => `${walk.name} at ${sizeName}, page error: ${e}`)].filter(Boolean) };
}

export async function states({ root = ROOT, out, sizes = ['laptop', 'phone', 'side'], only = '', walks = WALKS, chrome = findChrome() }: {root?: string, out: string, sizes?: string[], only?: string; walks?: any; chrome?: any }) {
  if (!chrome) throw new Error('no Chrome found (set CHROME=/path/to/chrome)');
  for (const s of sizes) mkdirSync(join(out, s), { recursive: true });
  const site = await serve(root);
  const lap = await laptop(root, { practice: false }); // a real workout: nothing on it says "nothing is saved"
  const queue = sizes.flatMap((s) => walks.map((w) => [w, s])).sort((a, b) => Number(b[0].name === 'finish') - Number(a[0].name === 'finish'));
  const got = [];
  const worker = async () => { // a Chrome each: one renders for one walk at a time
    const browser = await launch(chrome);
    const cdp = await Cdp.open(browser.ws);
    try { for (let job = queue.shift(); job; job = queue.shift()) got.push(await shoot(cdp, { site: site.url, laptop: lap.url }, job[0], job[1], out, only)); } finally { await browser.stop(); }
  };
  const ends = await Promise.allSettled(Array.from({ length: Math.min(4, queue.length) }, worker)); // one that fails lets the others put their Chrome away
  site.close();
  lap.close();
  const failed = ends.find((e) => e.status === 'rejected');
  if (failed) throw failed.reason;
  const rows = got.flatMap((g) => g.rows).sort((a, b) => a.size.localeCompare(b.size) || a.state.localeCompare(b.state));
  const trouble = got.flatMap((g) => g.trouble);
  writeFileSync(join(out, 'states.json'), JSON.stringify({ rows, trouble }, null, 1));
  return { pictures: rows.length, trouble };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2);
  const opt = (f, d?) => (a.includes(f) ? a[a.indexOf(f) + 1] : d);
  if (!opt('--out')) { console.error('--out <dir> is needed'); process.exit(1); }
  const from = Date.now();
  const r = await states({ root: resolve(opt('--root', ROOT)), out: resolve(opt('--out')), sizes: opt('--size')?.split(','), only: opt('--only', ''), walks: opt('--walk') ? WALKS.filter((w) => opt('--walk').split(',').some((n) => w.name.includes(n))) : WALKS });
  console.log(JSON.stringify({ ...r, seconds: Math.round((Date.now() - from) / 1000) }, null, 1));
  if (!r.pictures) console.error(`no such state. --walk: ${WALKS.map((w) => w.name).join(', ')}`);
  process.exit(r.trouble.length || !r.pictures ? 1 : 0);
}
