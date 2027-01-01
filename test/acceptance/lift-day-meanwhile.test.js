/**
 * Lifting's first screen when something changes under it (ADR 0156): a workout done on the phone while the laptop shows it, other days a week, a workout left half done. Title, week and Start
 * never name two workouts, and what is left of one is never begun anew without a word. Found by a fresh reader of the code, Jan 1 2027. Made-up numbers.
 */
import { mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { byId, storage } from '../strength/page-dom.js';
import { KEY } from '../../src/strength/store.js';
import { DEFAULT_KIT, EXERCISES } from '../../src/strength/library.js';
import { DAYS, resolveDay } from '../../src/strength/program.js';

const MON = new Date(2027, 1, 1).getTime(), at = (n        , h = 9) => new Date(2027, 1, 1 + n, h).getTime(), rows = new Map(), hears                                          = {};
const soon = (result         ) => { const r      = { result }; queueMicrotask(() => r.onsuccess?.()); return r; };
const shelf = { put: (v) => { rows.set(v.id, structuredClone(v)); return {}; }, get: (id) => ({ result: rows.get(id) }), getAll: () => ({ result: [...rows.values()] }), getAllKeys: () => ({ result: [...rows.keys()] }), delete: (id) => { rows.delete(id); return {}; } };
Object.assign(globalThis, { addEventListener: (t        , f                     ) => { (hears[t] ??= []).push(f); }, indexedDB: { open: () => soon({ transaction: () => { const tx      = { objectStore: () => shelf }; queueMicrotask(() => queueMicrotask(() => tx.oncomplete())); return tx; }, close() {} }) } });
/** A workout as it is kept, with its first n sets. */
const did = (dayId        , n        , h = 8, sets = 99) => {
  const { items } = resolveDay(dayId, { kit: DEFAULT_KIT }), steps = items.flatMap((it) => Array.from({ length: it.sets }, (_, k) => ({ kind: 'work', ex: it.ex, name: EXERCISES[it.ex].name, load: EXERCISES[it.ex].load, set: k + 1, of: it.sets, reps: it.reps, low: it.low, high: it.high, weight: it.weight, side: null })));
  const log = steps.slice(0, sets).map((s) => ({ ...s, rir: 2, t: at(n, h) })), s = { dayId, name: DAYS[dayId].name, at: at(n, h), coached: true, setsDone: log.length, setsPlanned: steps.length, minutes: 20, reps: 100, upCount: 0, lifts: [] };
  rows.set(s.at, { id: s.at, ...s, items, log });
  return s;
};
const $ = (id        ) => byId[id], text = (id        ) => $(id).textContent, settle = async () => { for (let i = 0; i < 800; i += 1) await Promise.resolve(); };
const press = (wd        ) => $('day-week').children.find((c) => c.textContent.startsWith(wd)).control.click(), week = () => $('day-week').children.map((c) => c.textContent);
const names = () => [text('today-title').split(' · ')[1], $('start').hidden ? '' : text('start').replace(/^(Start|Carry on) /, '')];
/** What is saved changes from outside, as when another device's workouts come. */
const comes = async (more        ) => { storage.set(KEY, JSON.stringify({ ...JSON.parse(storage.get(KEY)), ...more })); for (const f of hears['domestique:came']) f({}); await settle(); };
const BEFORE = [did('u4a', 0)];
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: at(1, 18) });
storage.set(KEY, JSON.stringify({ days: 4, startAt: at(-20), planAt: MON, buddy: false, gearSeen: true, superset: false, usual: { at: 1, weights: {} }, lifts: {}, sessions: BEFORE }));
await import('../../src/strength/main.js'); await settle();

test('Q: "I took Friday\'s in on the laptop, and did it on the phone." It is done, and not offered once more', async () => {
  press('Fri'); $('day-do').click();
  assert.deepEqual(names(), ['Hips and core', 'Hips and core']);
  await comes({ sessions: [did('l4b', 1, 17), ...BEFORE] });
  assert.deepEqual([...names(), $('day-undo').hidden], ['Hips and core', '', true]); assert.match(text('today-title'), /done$/);
  rows.delete(at(1, 17)); await comes({ sessions: BEFORE });
});

test('Q: "I only looked at it, and it went from the week." The screen is about today again, title and lifts alike', async () => {
  press('Fri'); await comes({ sessions: [did('l4b', 1, 17), ...BEFORE] });
  assert.match(text('today-title'), /^Today, Tuesday · Hips and core · done$/);
  rows.delete(at(1, 17)); await comes({ sessions: BEFORE });
});

test('Q: "I took Friday\'s in, then went to three days a week." Title and Start name the same workout, one of the new plan', async () => {
  press('Fri'); $('day-do').click(); await comes({ days: 3 });
  assert.equal(names()[0], names()[1]); assert.match(names()[0], /^Day [ABC]$/);
  await comes({ days: 4 });
});

test('Q: "Seven sets of Bench are left, and I look at Friday." They are named before another workout can take their place, and one press leads back', async () => {
  const half = did('l4a', 1, 8, 9); await comes({ sessions: [half, ...BEFORE] });
  const left = /^(\d+) sets left/.exec(text('front-line'))?.[1]; assert.ok(Number(left) > 0, text('front-line'));
  $('left-later').click(); press('Fri');
  assert.equal(text('front-line'), `Thighs: ${left} sets left ›`);
  $('front-line').click(); assert.equal($('pick').dataset.open, 'true', 'what is left, whole');
  $('left-later').click(); assert.match(text('start'), /^Carry on Thighs/);
  rows.delete(half.at); await comes({ sessions: BEFORE });
});

test('Q: "Two workouts in one day?" The week keeps the day\'s own name, and says both', async () => {
  await comes({ sessions: [did('easy', 1, 12), did('l4a', 1, 8), ...BEFORE] });
  assert.equal(week()[1].slice(0, 9), 'TueThighs');
  assert.match($('day-week').children[1].control.attrs['aria-label'], /Thighs and calves, Easy day, done/);
});
