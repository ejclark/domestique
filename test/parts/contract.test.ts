/**
 * The parts contract (src/parts.ts, ADR 0011): every part declares the data
 * it reads and reads exactly that, is drawn in every state with words beside
 * every mark, and writes no colour value. A phone that saved a pick of a
 * part's look still gets it. Answer keys in test names.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PARTS } from '../../tools/parts/list.ts';
import { draw, stateOf, gapOf, stateWords, view } from '../../src/parts.ts';
import { fmt, esc } from '../../src/part-atoms.ts';
import { savedPicks } from '../../src/part-picks.ts';

const gauges = Object.values(PARTS).filter((p) => p.level === 'molecule');
const looks = gauges.flatMap((p) => Object.keys(p.variants).map((name) => [p, name] as const));
/** An invented lifter in four states. */
const STATES = {
  on: { recovery: { hrv: 54, hrvNormal: [46, 62], restingHr: 52, restingUsual: 52, sleep: 7.6, sleepNeed: [7, 9] }, strength: { reps: 10, repTarget: [8, 12] } },
  under: { recovery: { hrv: 38, hrvNormal: [46, 62], restingHr: 45, restingUsual: 52, sleep: 5.9, sleepNeed: [7, 9] }, strength: { reps: 6, repTarget: [8, 12] } },
  over: { recovery: { hrv: 71, hrvNormal: [46, 62], restingHr: 59, restingUsual: 52, sleep: 9.6, sleepNeed: [7, 9] }, strength: { reps: 14, repTarget: [8, 12] } },
  missing: { recovery: { hrv: null, hrvNormal: [46, 62], restingHr: null, restingUsual: 52, sleep: null, sleepNeed: [7, 9] }, strength: { reps: null, repTarget: [8, 12] } },
};
const as = (p, name, s) => draw(p, STATES[s], { picks: { [p.id]: name } });

test('every part has its own id, the rider question it answers, and a default that is one of its looks', () => {
  for (const [id, p] of Object.entries(PARTS)) assert.ok(p.id === id && p.title && p.question && p.variants[p.default], id);
});

test('a part is handed only the data it declares, and reads all of it in some state', () => {
  for (const p of gauges) {
    const seen = new Set();
    for (const s of Object.keys(STATES)) {
      const data = Object.fromEntries(Object.entries(view(STATES[s], p.reads)).map(([g, o]) => [g, new Proxy(o, { get: (t, k) => { seen.add(`${g}.${String(k)}`); return t[k]; } })]));
      for (const v of Object.values<{ render: (...a: object[]) => string }>(p.variants)) v.render(data, { atom: () => '' }, {});
    }
    assert.deepEqual([...seen].sort(), [...p.reads].sort(), p.id);
  }
  assert.deepEqual(view({ a: { x: 1, y: 2 }, b: { z: 3 } }, ['a.x']), { a: { x: 1 } });
});

test('every look in every state: no NaN, no "undefined", tagged with its id and its look, no colour value written', () => {
  for (const [p, name] of looks) for (const s of Object.keys(STATES)) {
    const html = as(p, name, s);
    assert.doesNotMatch(html, /NaN|undefined|Infinity/, `${p.id} ${name} ${s}`);
    assert.doesNotMatch(html, /#[0-9a-f]{3,8}\b|rgba?\(|hsl\(/i, `${p.id} ${name} writes a colour`);
    assert.ok(html.startsWith(`<div data-variant="${name}" class="pt-gauge pt-${name} pt-big" data-part="${p.id}"`), `${p.id} ${name}`);
  }
});

test('"Is that dash a zero?" With no reading a gauge shows a dash and says so, never 0', () => {
  for (const [p, name] of looks) {
    const html = as(p, name, 'missing');
    assert.match(html, /<b>–<\/b>/, `${p.id} ${name}`);
    assert.match(html, /class="pt-state[^"]*" data-state="missing"/, `${p.id} ${name} names the missing reading`);
  }
});

test('"Am I where I should be?" Every state comes with words, and the words match the state', () => {
  const words = { on: /in your|in the range/, under: /below|short/, over: /above|more than|past/ };
  for (const p of gauges) for (const s of ['on', 'under', 'over']) {
    const m = as(p, 'number', s).match(/class="pt-state[^"]*" data-state="([a-z]+)">([^<]+)</);
    if (p.id === 'gauge.resting-hr') assert.ok(m[1] === 'none' && /usual/.test(m[2]), 'an average but no range: where it sits against the usual, no verdict');
    else assert.ok(m[1] === s && words[s].test(m[2]), `${p.id} ${s}: "${m[2]}"`);
  }
});

test('state edges: 179.9 under, 180 on, 200 on, 200.1 over a 180-200 band; no reading is missing; no band is none', () => {
  const b = [180, 200] satisfies [number, number];
  assert.deepEqual([179.9, 180, 200, 200.1, null, NaN].map((v) => stateOf(v, b)), ['under', 'on', 'on', 'over', 'missing', 'missing']);
  assert.equal(stateOf(190, null), 'none');
});

test('gap and words: 163 on 180-200 is "17 W under"; whole above 10, one decimal below', () => {
  assert.deepEqual([163, 190, null].map((v) => gapOf(v, [180, 200])), [17, 0, null]);
  assert.equal(stateWords(163, [180, 200], { unit: 'W' }), '17 W under');
  assert.equal(stateWords(210.4, [180, 200], { unit: 'W' }), '10 W over');
  assert.equal(stateWords(190, [180, 200]), 'on target');
  assert.equal(stateWords(5.84, [7, 9], { unit: 'h', under: 'short of your aim' }), '1.2 h short of your aim');
  assert.equal(stateWords(null, [7, 9]), 'no reading');
  assert.equal(stateWords(8, null), '');
  assert.deepEqual([7.6, 191, 0, null, undefined].map(fmt), ['7.6', '191', '0', '–', '–']);
});

test('esc makes text safe for HTML', () => {
  assert.equal(esc('<b>"x" & \'y\'</b>'), '&lt;b&gt;&quot;x&quot; &amp; &#39;y&#39;&lt;/b&gt;');
});

test('a phone that saved a look keeps it; an unknown one, a part that is gone and a broken store fall back to the default', () => {
  const store = (text) => ({ getItem: (k) => (k === 'domestique:parts-picks' ? text : null), setItem() {} });
  const picks = savedPicks(store(JSON.stringify({ 'gauge.sleep': 'ring', 'gauge.hrv': 'nope', 'gauge.reps': 'toString', 'gauge.power': 'arc', 'cluster.ship': 'stack', 'atom.state': 'dot' })));
  assert.match(draw(PARTS['gauge.sleep'], STATES.on, { picks }), /pt-gauge pt-ring[\s\S]*pt-ring-fill/);
  assert.match(draw(PARTS['gauge.reps'], STATES.on, { picks }), /pt-gauge pt-bar[\s\S]*pt-state pt-dot/, 'a pick of an atom shows on every gauge');
  assert.match(draw(PARTS['gauge.hrv'], STATES.on, { picks }), /pt-gauge pt-bar/);
  for (const s of [store('{oops'), store('null'), store(null), null, { getItem() { throw new Error('private'); }, setItem() {} }]) assert.deepEqual(savedPicks(s), {});
});

test('parts.css uses theme tokens only, so day mode darkens every part', () => {
  const css = readFileSync(new URL('../../parts.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgba?\(|hsl\(/i);
});

test('one vocabulary: no ride screen writes its own words for the state the coach names', () => {
  for (const f of ['src/panels.ts', 'src/trace.ts', 'src/zone-bars.ts']) assert.doesNotMatch(readFileSync(f, 'utf8'), /Under your band|Over your band|In your band'/, f);
});

test('the ride story uses the parts chip: filled only when an interval asks for action, quiet when on target; missed words get their own row', async () => {
  const { StepLog, storyRows, storyHtml } = await import('../../src/story.ts');
  const { Plan } = await import('../../src/plan.ts');
  const plan = new Plan([{ kind: 'work', sec: 60, rep: 1 }, { kind: 'rest', sec: 60, rep: 1 }, { kind: 'work', sec: 60, rep: 2 }]);
  const log = new StepLog();
  for (let i = 0; i < 60; i++) log.add(0, { watts: 230, hr: 160 }, [212, 240], 'work', i * 1000); plan.advance();
  for (let i = 0; i < 60; i++) log.add(1, { watts: 100, hr: 140 }, [0, 110], 'rest', i * 1000); plan.advance();
  for (let i = 0; i < 60; i++) log.add(2, { watts: 190, hr: 170 }, [212, 240], 'work', i * 1000);
  const html = storyHtml(storyRows(plan, log, 200, 190, null), 200, 190);
  assert.match(html, /class="sy-chip pt-state pt-chip" data-v="ok" data-state="on" data-weight="quiet"/);
  assert.match(html, /data-v="under" data-state="under" data-final/);
  const { readFileSync } = await import('node:fs');
  const css = readFileSync('story.css', 'utf8');
  assert.match(css, /"detail detail" "miss miss"/);
  assert.match(css, /\.sy-detail\.sy-miss \{ grid-area: miss; \}/);
});
