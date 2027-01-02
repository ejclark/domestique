// Overview, Power and Heart rate in the app (Eric, Dec 22: "a good foundation to build from ... I would like to see
// these views kind of integrated"), first beside Bars, which left on Dec 23 (ADR 0068). Rider's questions and answer keys.
import test from 'node:test';
import assert from 'node:assert/strict';
import { VIEWS, firstView, lineOf } from '../../src/views.ts';
import { CHARTERS } from '../../src/view-charters.ts';
import { asksFor, stepFacts, feed, CLUSTER_VIEWS, overviewHigh, overviewRoomy } from '../../src/cluster-views.ts';
import { powerCluster } from '../../src/clusters.ts';
import { PLANS, Plan } from '../../src/plan.ts';

const anchors = { power: 200, hr: 190 };

test('Q: Does a ride open on Overview, with Heart rate and Power a swipe on?', () => {
  assert.deepEqual(lineOf('overview').slice(0, 3), ['overview', 'heart', 'pwr']);
  for (const [id, name] of Object.entries(CLUSTER_VIEWS)) {
    assert.equal(CHARTERS[id].pill, name);
    assert.ok(CHARTERS[id].focus, `${id} is one screen`);
  }
  // nothing was taken away: the older views are all still there, to add in Settings
  for (const v of ['dial', 'lap', 'power', 'all', 'data']) assert.ok(VIEWS.includes(v), v);
});

test('Q: Which comes first, heart rate or power? Heart rate, all things equal; the number I am coached by leads the whole ride', async () => {
  const { overviewSvg } = await import('../../src/cluster-draw.ts');
  const { feedGroups } = await import('../../src/data-feed.ts');
  const { freeRows, storyHtml, StepLog } = await import('../../src/story.ts');
  const { finishModel } = await import('../../src/finish.ts');
  const { answer, talkFacts } = await import('../../src/talk.ts');
  const { Coach } = await import('../../src/coach.ts');
  const first = { hr: ['hr', 'power'], power: ['power', 'hr'] };
  const seen = (html, h, p) => (html.search(h) < html.search(p) ? 'hr' : 'power');
  const log = new StepLog();
  for (let t = 0; t < 60000; t += 1000) log.add(0, { t, watts: 160, hr: 140 }, [0, Infinity], 'free', t);
  for (const mode of ['hr', 'power'] as const) {
    // the swipe line, with the trial right after the view it is a trial of
    const line = lineOf('overview', { lead: mode, trial: true, added: ['dial'] });
    assert.deepEqual(line, mode === 'hr' ? ['overview', 'heart', 'pwr', 'power', 'dial', 'data'] : ['overview', 'pwr', 'power', 'heart', 'dial', 'data']);
    // Overview with no step to show: the one that leads is on top, cadence always beside power
    const r = { watts: 160, hr: 140, rpm: 88 };
    const cells = [['hr', '140', 'heart'], ['power', '160', 'power'], ['rpm', '88', 'cadence']].map(([key, text, label]) => ({ key, text, label, unit: '' }));
    const m = { zone: 2, zoneFrac: 0.5, zoneName: 'Tempo', ask: null };
    const svg = overviewSvg({ power: m, hr: m, cells, h: 500, lead: mode });
    const y = (label) => Number(svg.match(new RegExp(`y="([\\d.]+)"[^>]*>${label}<`))[1]);
    assert.equal(y('heart') < y('power') ? 'hr' : 'power', mode);
    assert.equal(y('heart') < y('cadence') ? 'hr' : 'power', mode);
    // Data, the free ride's rows, the finish screen and the spoken answers
    const titles = feedGroups({ live: r, ftp: 200, maxHr: 190, mode, zones: { power: [], hr: [] } }).map((g) => g.title);
    assert.equal(titles.indexOf('Heart rate') < titles.indexOf('Power') ? 'hr' : 'power', mode);
    assert.equal(titles.indexOf('Time in heart-rate zones') < titles.indexOf('Time in power zones') ? 'hr' : 'power', mode);
    assert.equal(seen(storyHtml(freeRows(log, 60000, r), 200, 190, mode), /sy-n" data-m="hr"/, /sy-n" data-m="power"/), mode);
    const fin = finishModel({ sum: { moving: '1:00', avgW: 160 }, samples: [{ t: 0, watts: 160, hr: 140 }], ftp: 200, maxHr: 190, lead: mode });
    assert.deepEqual(fin.facts.slice(0, 2).map(([, what]) => (/heart/.test(what) ? 'hr' : 'power')), first[mode]);
    const facts = { ...talkFacts({ coach: new Coach({ mode, low: 100, high: 170 }), live: r, snap: { avgWatts: 150, avgHr: 135 } }), hold: null };
    for (const ask of ['average', 'status']) assert.equal(seen(answer(ask, facts), /heart rate/i, /watts/), mode, answer(ask, facts));
  }
});

test('Q: My phone was on Bars, or on the Lab stop: what does a ride open on now? Overview, every time', () => {
  const phone = (kept) => ({ kept, getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } });
  assert.equal(firstView(phone({})), 'overview');
  for (const gone of ['focus', 'lab', 'junk']) {
    const mine = phone({ 'ride-coach:view': gone, 'ride-coach:view-first': 'overview' });
    assert.deepEqual([firstView(mine), firstView(mine)], ['overview', 'overview'], gone);
  }
  assert.equal(firstView(phone({ 'ride-coach:view': 'heart' })), 'heart', 'any other view they chose is kept');
});

test('Q: What should I chase? The band the coach asks for, on the number it coaches and only there', () => {
  const work = { kind: 'work' as const, target: [1.06, 1.2] satisfies [number, number] };
  assert.deepEqual(asksFor({ band: [212, 240], mode: 'power', step: work }), { power: { lo: 212, hi: 240 }, hr: null, hard: true });
  // a nudge moves the coach's band, and with it the screen
  assert.equal(asksFor({ band: [214, 242], mode: 'power', step: work }).power.lo, 214);
  // coached by heart rate, power has no target of its own, even when the step also names watts
  assert.deepEqual(asksFor({ band: [123, 149], mode: 'hr', step: { kind: 'work', target: [0.6, 0.72] } }), { power: null, hr: { lo: 123, hi: 149 }, hard: false });
  // a rest is a ceiling: easier is fine
  assert.deepEqual(asksFor({ band: [80, 110], mode: 'power', step: { kind: 'rest' } }).power, { lo: 0, hi: 110 });
  // no band (the coach is easing you down from a hot heart): no verdict to argue with it
  assert.equal(asksFor({ band: null, mode: 'power', step: work }).power, null);
});

test('Q: How long is left and what comes next, at any step? A free ride shows neither', () => {
  const plan = new Plan(PLANS.vo2.steps);
  plan.tick(600000, true);
  plan.tick(90000, true);
  assert.deepEqual(stepFacts(plan), { leftMs: 90000, ms: 180000, name: 'Interval 1 of 5', next: { name: 'rest', kind: 'rest', ms: 180000 } });
  plan.tick(90000, true);
  assert.deepEqual(stepFacts(plan).next, { name: 'interval 2', kind: 'work', ms: 180000 });
  assert.equal(stepFacts(plan, 'power', 200).next.target, '212\u2013240 W');
  assert.equal(stepFacts(plan, 'power', 200).target, 'under 110 W', 'and what to hold now');
  assert.equal(stepFacts(null), null);
});

test('Q: Do the number, the lit zone and the marker agree? One source for all three', () => {
  let r;
  for (let s = 1; s <= 30; s++) r = feed({ watts: s < 20 ? 150 : 290, hr: 150, rpm: 90, mph: 20 }, s * 1000, anchors);
  const m = powerCluster(r);
  assert.equal(m.value, m.smooth);
  assert.equal(m.pct, Math.round((m.value / 200) * 100));
  assert.ok(m.zoneFrac >= 0 && m.zoneFrac <= 1);
});

test('Q: A paused or new ride: does the record follow the ride clock, not wall time?', () => {
  const a = feed({ watts: 200, hr: 140, rpm: 90, mph: 20 }, 600000, { power: 210, hr: 190 });
  const sec = a.sec;
  assert.equal(feed({ watts: 200, hr: 140, rpm: 90, mph: 20 }, 600000, { power: 210, hr: 190 }).sec, sec, 'same second, no new reading');
  const b = feed({ watts: 200, hr: 140, rpm: 90, mph: 20 }, 3000, { power: 210, hr: 190 });
  assert.notEqual(a, b, 'a clock that went back starts a new record');
});

test('Q: I look at the ride on my laptop. Can I read Overview, or do its parts lie over each other?', async () => {
  const { STEPS_MIN, STEPS_MIN_HELD } = await import('../../src/overview-steps.ts');
  // the room the view gets on his laptop, a big TV, a window in between, his phone and one held sideways; riding, and with the Paused sign at the foot
  for (const [w, high] of [[1488, 698], [1896, 918], [800, 640], [388, 651], [756, 166]]) for (const held of [false, true]) {
    const h = high - (held ? 80 : 0);
    const least = overviewRoomy(w, h, held) ? (held ? STEPS_MIN_HELD : STEPS_MIN) : 230; // the shortest its drawing can be with nothing overlapping
    assert.ok(overviewHigh(w, h) >= least, `${w} by ${h}${held ? ', paused' : ''}: drawn ${overviewHigh(w, h)} high, it needs ${least}`);
  }
  assert.ok(overviewRoomy(1488, 698, false) && overviewRoomy(1488, 618, true), 'a laptop has the room for the steps');
  assert.equal(overviewHigh(388, 651), Math.floor(651 * (412 / 388)) - 2, 'a phone draws as it did');
});
