/** Tests for the plain layout candidates and their checks (layouts.js). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { LAYOUTS, mappingChecks, encloses, graphicGap, textBox, sampleRide, questions, scoreMeaning } from '../src/layouts.js';

const RIDE = { ftp: 200, maxHr: 190, power: 203, hr: 151, rpm: 88, target: [190, 210] };
const pass = (c) => c.named && c.owned && c.size;

test("today's dial fails the way Eric found: power's number sits inside heart rate's arc", () => {
  const checks = mappingChecks(LAYOUTS.find((l) => l.id === 'dial').draw(RIDE).spec);
  const power = checks.find((c) => c.m === 'power');
  assert.equal(power.owned, false);
  assert.match(power.why, /inside the heart rate arc/);
  assert.equal(checks.find((c) => c.m === 'hr').owned, false);
});

test('value on its arc fails too: the heart rate arc rings the power number', () => {
  const power = mappingChecks(LAYOUTS.find((l) => l.id === 'onarc').draw(RIDE).spec).find((c) => c.m === 'power');
  assert.equal(power.owned, false);
  assert.match(power.why, /inside the heart rate arc/);
});

test('split gauges, stacked bars and trace pass every check, whatever the numbers', () => {
  let r = 7;
  const rand = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 40; i++) {
    const ride = sampleRide(rand);
    for (const l of LAYOUTS.filter((x) => !['dial', 'onarc'].includes(x.id))) {
      for (const c of mappingChecks(l.draw(ride).spec)) assert.ok(pass(c), `${l.id} ${c.m} ${c.why} (${JSON.stringify(ride)})`);
    }
  }
});

test('every layout fits its numbers inside the view', () => {
  for (const l of LAYOUTS) {
    for (const v of l.draw({ ...RIDE, power: 300, hr: 188, rpm: 104 }).spec.values) {
      assert.ok(v.x >= 0 && v.x + v.w <= 400 && v.y >= 0 && v.y + v.h <= 300, `${l.id} ${v.m}`);
    }
  }
});

test('an arc encloses what sits inside it, above its ends', () => {
  const g = { kind: 'arc', cx: 200, cy: 170, r: 100, a0: -105, a1: 105, sw: 8 };
  assert.equal(encloses(g, [200, 170]), true);
  assert.equal(encloses(g, [200, 260]), false);
  assert.equal(encloses(g, [400, 170]), false);
  assert.ok(graphicGap(textBox(200, 50, 20, '99', 'middle'), g) < 30);
});

test('sample rides keep power and heart rate apart', () => {
  for (let i = 0; i < 200; i++) {
    const d = sampleRide();
    assert.ok(Math.abs(d.power - d.hr) >= 25);
    assert.ok(d.target[0] < d.power + 30);
  }
});

test('questions ask for each number, and for scales a layout draws', () => {
  const onarc = questions(LAYOUTS.find((l) => l.id === 'onarc').draw(RIDE).spec);
  assert.equal(onarc.length, 5);
  assert.deepEqual(onarc.map((q) => q.m + q.role).slice(0, 3), ['powervalue', 'hrvalue', 'rpmvalue']);
});

test('meaning scores count right answers, mix-ups and a typical time', () => {
  const s = scoreMeaning([
    { layout: 'a', m: 'power', role: 'value', tapM: 'power', tapRole: 'value', ms: 1000 },
    { layout: 'a', m: 'hr', role: 'value', tapM: 'power', tapRole: 'value', ms: 3000 },
    { layout: 'a', m: 'hr', role: 'graphic', tapM: null, tapRole: null, ms: 2000 },
  ]);
  assert.deepEqual(s.a, { asked: 3, right: 1, mixups: 1, medianS: 2 });
});
