/**
 * The Today page (today.html, ADR 0047). The rider's questions: "What is next, when, and does it fit?", "Why this?",
 * "What did I already do?", and Eric's (Dec 22): one view every system joins, so the page never gets "pigeon holed".
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { SYSTEMS } from '../../src/today/systems.ts';
import { dayOf, dayText, fitLine, isItem, leadOf, reasons, timeText, whenText } from '../../src/today/day.ts';
import { cleanWeek, loadWeek, saveWeek, plannedOn, timeOn, WEEK_KEY } from '../../src/today/week.ts';
import { drawDay, drawOne, drawWeek } from '../../src/today/draw.ts';
import { freshWellness, readDay } from '../../src/today/main.ts';
import { keptWellness } from '../../src/ride-pick.ts';
import { workoutSvg } from '../../src/strength/body-map.ts';
import { nightsSvg } from '../../src/today/sleep.ts';
import { aimText } from '../../src/today/ride.ts';
import { PLANS } from '../../src/plan.ts';
import { ICU_LAST } from '../../src/icu.ts';
import { KEY, memoryStorage } from '../../src/strength/store.ts';
import { madeUp } from '../../tools/types/made-up.mts';

/** Tuesday Dec 22 2026, 7:00 in the morning, by this machine's clock. */
const at = (h, m = 0, d = 22) => new Date(2026, 11, d, h, m).getTime();
const WEEK = { set: true, lift: { days: [1, 3], at: '06:30', weekend: '' }, ride: { days: [1, 5], at: '18:00', weekend: '10:00' }, work: { days: [0, 1, 2, 3, 4], from: '09:00', to: '17:00', back: '' } };
const phone = (o = {}) => { const s = memoryStorage(); for (const [k, v] of Object.entries(o)) s.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); return s; };
const NIGHTS = Array.from({ length: 60 }, (_, i) => ({ day: new Date(Date.UTC(2026, 11, 22 - i)).toISOString().slice(0, 10), hrv: 60 + (i % 5), rhr: 50, sleepSecs: i ? 7 * 3600 : 6 * 3600 + 1200, sleepScore: 80 }));
/** What the page reads on a phone holding `kept`, at a moment. */
const read = ({ kept = { [WEEK_KEY]: WEEK }, rides = [], wellness = [], now = at(7), ahead }: { kept?: any; rides?: any; wellness?: any; now?: any; ahead?: any } = {}) => readDay({ storage: phone(kept), rides, wellness, nowMs: now, ahead });
const today = (o?) => { const ctx = read(o); return { ctx, day: dayOf(ctx, SYSTEMS), get html() { return drawDay(this.day, { now: ctx.now, date: 'Tue Dec 22', set: ctx.week.set, tomorrow: [] }); } }; };
const names = (day) => day.items.map((x) => x.name);

test('what is next: on a day with both, the morning lift leads, and the day reads in order', () => {
  const { ctx, day, html } = today({ wellness: NIGHTS });
  assert.deepEqual(names(day), ['Slept 6 h 20 min', 'Lift', 'Work', 'Ride']);
  assert.equal(day.lead.id, 'lift');
  assert.equal(whenText(day.lead, { lead: day.lead, now: ctx.now }), 'now', '30 minutes ahead already counts as now');
  assert.match(html, /Lift now/);
  assert.match(html, /href="strength\.html"/);
  assert.equal(html.match(/<a class="td-go"/g).length, 1, 'one filled button a screen');
  assert.match(dayText(day, ctx.now), /^Slept.*\n> Lift · now · \d+ min · .+\nWork · 9:00 AM · until 5:00 PM\nRide · 6:00 PM · /);
});

test('after the lift is done, the ride leads and the lift stays, ticked, with what was done', () => {
  const kept = { [WEEK_KEY]: WEEK, [KEY]: { sessions: [{ dayId: 'a', name: 'Whole body A', at: at(8, 5), minutes: 36, setsDone: 17, coached: true, lifts: [] }] } };
  const { day, html } = today({ kept, now: at(17, 40) });
  const lift = day.items.find((x) => x.id === 'lift');
  assert.equal(lift.done, true);
  assert.equal(lift.sub, 'Whole body A, 17 sets');
  assert.equal(day.lead.id, 'ride');
  assert.match(html, /Ride now/);
  assert.match(html, /td-ok" data-open="lift"/);
});

test('a session you haven’t done is never called missed: it still leads until a later one is due', () => {
  assert.equal(today({ now: at(15) }).day.lead.id, 'lift');
  assert.equal(today({ now: at(17, 35) }).day.lead.id, 'ride');
});

test('all done: no button, and it says so; a ride today shows its minutes', () => {
  const kept = { [WEEK_KEY]: { ...WEEK, lift: { days: [], at: '', weekend: '' } } };
  const { day, html } = today({ kept, now: at(20), rides: [{ id: at(17, 40), sum: { moveHours: 0.75, title: 'Steady' } }] });
  assert.equal(day.lead, null);
  assert.equal(day.items.find((x) => x.id === 'ride').min, 45);
  assert.match(html, /That’s today done/);
  assert.doesNotMatch(html, /td-go/);
});

test('a short test ride or an extra lift doesn’t end the day: the planned one is still open', () => {
  const ride = (h, m, mins) => ({ id: at(h, m), sum: { moveHours: mins / 60, title: 'Steady' } });
  const day = today({ now: at(12), rides: [ride(8, 0, 6), ride(7, 50, 0.3)] }).day;
  assert.deepEqual(day.items.filter((x) => x.icon === 'bike').map((x) => [x.id, x.name, x.done, x.min]), [['ride-done', 'Short ride', true, 6], ['ride', 'Ride', false, null]]);
  const stack = today({ now: at(20), rides: [ride(19, 0, 5), ride(18, 20, 30), ride(18, 5, 10)] }).day.items.filter((x) => x.icon === 'bike');
  assert.deepEqual(stack.map((x) => [x.name, x.done, x.min, x.sub]), [['Ride', true, 45, '3 rides']], 'warm-up, class and cool-down are one ride');
  assert.ok(!today({ now: at(12), rides: [ride(8, 0, 0.3)] }).html.includes('Short ride'), 'twenty seconds is not a ride');
  const kept = { [WEEK_KEY]: WEEK, [KEY]: { sessions: [{ dayId: null, name: 'Arms', at: at(6), minutes: 6, setsDone: 3, coached: true, lifts: [] }] } };
  assert.deepEqual(today({ kept }).day.items.filter((x) => x.name === 'Lift').map((x) => [x.id, x.done]), [['lift-1', true], ['lift', false]]);
});

test('an open-ended ride shows how long the last ones were; with nothing to show, a quiet picture', () => {
  const rides = [30, 45, 60, 2].map((m, i) => ({ id: at(18, 0, 20 - i), sum: { moveHours: m / 60 } }));
  const { ctx, day } = today({ rides });
  assert.equal(day.items.find((x) => x.id === 'ride').pic.cap, 'Minutes ridden, your last 3 rides. The latest: 30');
  assert.match(drawOne(day, 'work', { now: ctx.now }), /td-bare/);
});

test('a rest day says rest day, and tomorrow lists what is planned', () => {
  const now = at(7, 0, 23); // Wednesday
  const kept = { [WEEK_KEY]: { ...WEEK, work: { days: [], from: '', to: '', back: '' } } };
  const { ctx, day } = today({ kept, now });
  assert.deepEqual(day.items, []);
  const tomorrow = dayOf(read({ kept, now, ahead: 1 }), SYSTEMS).items.filter((x) => x.go);
  const html = drawDay(day, { now: ctx.now, date: 'Wed Dec 23', set: true, tomorrow });
  assert.match(html, /Rest day/);
  assert.match(html, /Tomorrow<\/span><b>Lift, 6:30 AM</);
});

test('first open, nothing known: it asks for the usual week once, and still offers a lift and a ride', () => {
  const { day, html } = today({ kept: {} });
  assert.match(html, /What’s your usual week\?/);
  assert.deepEqual(names(day), ['Lift', 'Ride']);
  assert.equal(whenText(day.items[1]), 'any time');
  assert.equal(html.match(/td-go/g).length, 1, 'asking for the week is the one button');
  assert.equal(day.lead.id, 'lift', 'with no times, the first in the list leads');
  assert.doesNotMatch(html, /Tomorrow/, 'tomorrow is unknown until the week is set');
  assert.doesNotMatch(html, /undefined|NaN|null/);
});

test('off work until a date: work is out of the day until then', () => {
  const kept = { [WEEK_KEY]: { ...WEEK, work: { ...WEEK.work, back: '2026-12-29' } } };
  assert.ok(!names(today({ kept }).day).includes('Work'));
  assert.ok(names(today({ kept, now: at(7, 0, 29) }).day).includes('Work'));
});

test('why this, now: sleep, whether it fits before work, and at most three reasons', () => {
  const { ctx, day } = today({ wellness: NIGHTS });
  const why = reasons(day.lead, day.items, ctx.now).map((w) => w.text);
  assert.ok(why.length <= 3);
  assert.match(why[0], /^Slept 6 h 20 min/);
  assert.match(why[1], /^Done by 7:\d\d AM, before work at 9:00 AM$/);
  const one = drawOne(day, 'lift', { now: ctx.now });
  for (const w of why) assert.ok(one.includes(w.replace(/&/g, '&amp;')), w);
  assert.match(one, /aria-current="true"/);
});

test('fit: says when it would run into the next thing, counting from now if it starts late', () => {
  const lift = { name: 'Lift', when: 390, min: 40, go: { label: 'x', href: 'y' } };
  const work = { name: 'Work', when: 540, until: 1020, busy: true, icon: 'case' };
  assert.equal(fitLine(lift, [lift, work], 420).text, 'Done by 7:40 AM, before work at 9:00 AM');
  assert.equal(fitLine(lift, [lift, work], 520).text, 'Runs into work at 9:00 AM');
  for (const now of [540, 600]) assert.equal(fitLine(lift, [lift, work, { name: 'Ride', when: 1080 }], now).text, 'During work, until 5:00 PM');
  assert.equal(fitLine(lift, [lift], 420), null);
});

test('a system nobody planned for joins with no edit to the page (Eric: not "pigeon holed")', () => {
  const dinner = { id: 'dinner', items: () => [{ id: 'dinner', icon: 'no-such-icon', name: 'Tacos <b>', when: 1125, min: 25, sub: 'Shop first', go: { label: 'Open recipe', href: '#x' }, lend: { icon: 'dot', text: 'Tacos tonight' } }] };
  const ctx = read({ now: at(18, 30) });
  const day = dayOf(ctx, [...SYSTEMS, dinner]);
  assert.equal(day.lead.id, 'dinner');
  const html = drawDay(day, { now: ctx.now, date: '', set: true, tomorrow: [] });
  assert.match(html, /Open recipe/);
  assert.ok(html.includes('Tacos &lt;b&gt;') && !html.includes('Tacos <b>'), 'names are escaped');
  assert.match(drawOne(day, 'dinner', { now: ctx.now }), /25<small>min/);
  assert.match(drawOne(day, 'ride', { now: ctx.now }), /Tacos tonight/, 'and it can lend a line to another');
  for (const f of ['draw.ts', 'day.ts']) {
    const code = readFileSync(new URL(`../../src/today/${f}`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
    assert.doesNotMatch(code, /id === '(ride|lift|sleep|work)'/, `${f} never asks which system it is`);
  }
});

test('a broken system is left out, and the rest of the day still shows', () => {
  const day = dayOf(read(), [{ id: 'bad', items: () => { throw new Error('no'); } }, { id: 'odd', items: () => [{ name: 'no id' }] }, ...SYSTEMS]);
  assert.deepEqual(day.failed, ['bad', 'odd']);
  assert.equal(day.lead.id, 'lift');
});

test('an item needs an id, a name, a real time and a real button', () => {
  assert.ok(isItem({ id: 'a', name: 'A' }));
  for (const bad of [null, {}, { id: 'a' }, { id: 'a', name: 'A', when: 1500 }, { id: 'a', name: 'A', go: { label: 'x' } }]) assert.ok(!isItem(bad));
  assert.equal(leadOf([{ id: 'a', name: 'A', busy: true }], 0), null, 'nothing to press never leads');
});

test('one thing: an unknown address shows the calm screen, not an error', () => {
  const { ctx, day } = today();
  assert.match(drawOne(day, 'gone', { now: ctx.now }), /td-over/);
});

test('the usual week: anything in, a whole week out; saved, read back, and honest when the phone is full', () => {
  assert.deepEqual(cleanWeek('nonsense').lift, { days: [], at: '', weekend: '' });
  assert.deepEqual(cleanWeek({ lift: { days: [9, 2, 2, 'x'], at: '25:00' } }).lift, { days: [2], at: '', weekend: '' });
  const s = memoryStorage();
  assert.equal(plannedOn(loadWeek(s), 'ride', 1), null, 'not set: the page doesn’t know');
  assert.equal(saveWeek(s, WEEK), true);
  assert.equal(plannedOn(loadWeek(s), 'ride', 1), true);
  assert.equal(timeOn(loadWeek(s), 'ride', 1), 1080);
  assert.equal(timeOn(loadWeek(s), 'ride', 5), 600, 'weekends have their own time');
  assert.equal(saveWeek({ getItem: () => null, setItem() { throw new Error('full'); } }, WEEK), false);
  assert.match(drawWeek(WEEK, { failed: true }), /data-urgent="true" data-said/);
  assert.equal(drawWeek(WEEK).match(/data-kind=/g).length, 21);
});

test('the usual week asks for lifting days only where the answer is used: a plan with days of its own asks for the hour', () => {
  const four = { [WEEK_KEY]: WEEK, [KEY]: { days: 4, daysAt: 1, startAt: at(0, 0, 21), planAt: at(0, 0, 21), sessions: [] } }, lifts = (kept, d) => read({ kept, now: at(7, 0, d) });
  assert.equal(lifts(four, 22).planned, true); assert.equal(read().planned, false, 'three days a week: the usual week is where its days come from');
  const html = drawWeek(WEEK, { planned: true });
  assert.deepEqual([html.match(/data-kind="lift"/g), html.match(/data-kind=/g).length, /id="wk-lift-at"[^>]*value="06:30"/.test(html)], [null, 14, true]);
  assert.match(html, /Your lifting plan has its own days\./);
  for (const d of [21, 22, 23, 24, 25, 26, 27]) { // whatever was ticked before, Today says the same: that is why it isn't asked
    const say = (days) => JSON.stringify(dayOf(lifts({ ...four, [WEEK_KEY]: { ...WEEK, lift: { ...WEEK.lift, days } } }, d), SYSTEMS).items.filter((x) => x.id.startsWith('lift')).map((x) => [x.name, x.when]));
    assert.equal(say([]), say([0, 1, 2, 3, 4, 5, 6]), `Dec ${d}`);
  }
});

test('opening the page writes nothing: rides, lifts and settings are only read', () => {
  const s = phone();
  s.setItem = () => assert.fail('wrote to the phone');
  readDay({ storage: s, rides: [], wellness: [], nowMs: at(7) });
});

test('the ride’s aim uses the number the coach uses, and a starting guess says so', () => {
  const plan = Object.values(PLANS).find((p) => p.steps.some((x) => x.kind === 'work'));
  assert.match(aimText(plan, { mode: 'power', anchor: 200, own: true }), /^Aim \d+ to \d+ W$/);
  assert.match(aimText(plan, { mode: 'hr', anchor: 160, own: false }), /bpm, a starting guess$/);
  assert.equal(aimText(plan, madeUp({ mode: 'power', anchor: null })), '');
});

test('the body shows what this lift trains, most lit first, not what the week is short of', () => {
  const svg = workoutSvg({ back: 3, shoulders: 6, chest: 3, arms: 2, legs: 9 });
  assert.match(svg, /data-m="legs" data-tone="aim"/);
  assert.match(svg, /data-m="chest" data-tone="part"/);
  assert.match(svg, /Trains legs, shoulders, back, chest, arms, most first/);
  assert.match(workoutSvg({ back: 4, shoulders: 0, chest: 0, arms: 2, legs: 0 }), /data-m="legs" data-tone="none"/);
  assert.match(today().day.lead.pic.body, /data-m="legs" data-tone="aim"/);
});

test('sleep: from what the ride page kept, then fresh; a failed read never breaks the page', async () => {
  assert.deepEqual(keptWellness(phone({ [ICU_LAST]: '{broken' })), []);
  assert.equal(keptWellness(phone({ [ICU_LAST]: { read: { wellness: NIGHTS } } })).length, 60);
  assert.equal(await freshWellness(phone()), null, 'no key saved, nothing asked');
  assert.ok(!names(today().day).some((n) => /Slept/.test(n)), 'no reading, no sleep row');
  const night = today({ wellness: NIGHTS }).day.items[0];
  assert.equal(night.pic.wide.match(/<rect/g).length, 14);
  assert.equal(night.pic.wide.match(/data-kind="work"/g).length, 1, 'last night is the lit one');
  assert.equal(nightsSvg(NIGHTS.slice(0, 2), at(12)), '', 'two nights are not a picture');
});

test('noon, midnight and the minute before', () => {
  assert.deepEqual([0, 719, 720, 1439].map(timeText), ['12:00 AM', '11:59 AM', '12:00 PM', '11:59 PM']);
});

test('the page is private to its address until he says otherwise, and in every deploy', () => {
  const link = /today\.html/;
  for (const f of ['ride.html', 'strength.html']) assert.doesNotMatch(readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8'), link);
  assert.match(readFileSync(new URL('../../.github/workflows/build-site.sh', import.meta.url), 'utf8'), link);
});

test('today.css paints from theme.css tokens only', () => {
  const css = readFileSync(new URL('../../today.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.deepEqual(css.match(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/gi) ?? [], []);
  const theme = readdirSync(new URL('../../', import.meta.url)).filter((f) => f.endsWith('.css')).map((f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8')).join('\n');
  for (const [, v] of css.matchAll(/var\((--[\w-]+)/g)) assert.ok(theme.includes(`${v}:`), `${v} is defined`);
});
