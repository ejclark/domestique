/** ADR 0071: the third miss of a kind starts its own fix, picked from the rows, and every fix has a way out. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KINDS_FILE, due, fixFor, lapsed, line, onMiss, problems, start } from '../tools/loop/repeats.mjs';
import { row } from '../tools/loop/signal.mjs';
import { queue } from '../tools/loop/next.mjs';

const now = new Date('2026-12-24T20:00:00Z');
const m = (miss, at, c = 'check') => ({ miss, at, catch: c });
const kind = (id, more = {}) => ({ id, name: `the ${id} thing`, source: 's', added: '2026-12-24', fix: null, ...more });
const three = (id, c) => ['2026-12-20', '2026-12-21', '2026-12-22'].map((d) => m(id, `${d}T10:00:00.000Z`, c));

test('Q: Do I have to ask for the fix? No: the third time starts it, the second does not', () => {
  const reg = { kinds: [kind('jumps')] };
  assert.equal(due(three('jumps').slice(1), reg, now).length, 0);
  assert.match(onMiss('jumps', three('jumps').slice(1), reg, now), /2 on record/);
  assert.match(onMiss('jumps', three('jumps'), reg, now), /START, without asking him.*3 times/);
  assert.doesNotMatch(onMiss('jumps', three('jumps').slice(1), reg, now), /START/);
});

test('Q: Always another skill? No: what could have caught the misses picks the fix', () => {
  assert.equal(fixFor(three('x', 'check')), 'check');
  assert.equal(fixFor(three('x', 'question')), 'question');
  assert.equal(fixFor(three('x', 'judgment')), 'skill');
  assert.equal(fixFor([...three('x', 'check'), ...three('x', 'judgment')]), 'check', 'a tie goes to the one that costs no tokens');
  assert.equal(fixFor([...three('x', 'question'), ...three('x', 'judgment')]), 'question');
  assert.equal(fixFor([m('x', '', 'check'), ...three('x', 'question')]), 'question');
});

test('Q: It came back after the fix. Another rule on top? No: replace that fix or take it out', () => {
  const fix = { kind: 'check', what: 'w', at: '2026-12-21T12:00:00Z', source: 's', until: '2027-01-14' };
  const reg = { kinds: [kind('jumps', { fix })] };
  assert.equal(due(three('jumps'), reg, now).length, 0, 'only misses after the fix count');
  const later = ['2026-12-22', '2026-12-23', '2026-12-24'].map((d) => m('jumps', `${d}T01:00:00.000Z`));
  const [k] = due([...three('jumps').slice(0, 2), ...later], reg, now);
  assert.equal(k.fix, 'change'); assert.equal(k.since, 3);
  assert.match(line(k), /since its last fix.*never add a second/);
});

test('Q: Nineteen at once? One at a time, the one that hurts most this week first', () => {
  const old = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'].map((d) => m('old', `${d}T10:00:00.000Z`));
  const reg = { kinds: [kind('old'), kind('jumps')] };
  const list = due([...old, ...three('jumps')], reg, now);
  assert.deepEqual(list.map((k) => k.id), ['jumps', 'old']);
  assert.equal(start(list, reg, now).id, 'jumps'); assert.equal(start([], reg, now), null);
  assert.match(onMiss('old', [...old, ...three('jumps')], reg, now), /but jumps comes first\. START/);
  assert.deepEqual(due(old, { ...reg, on: false }, now), []); assert.match(onMiss('old', old, { ...reg, on: false }, now), /switched off/);
  const busy = { kinds: [kind('old', { building: '2026-12-23T10:00:00Z' }), kind('jumps')] };
  assert.equal(start(due([...old, ...three('jumps')], busy, now), busy, now), null);
  const later = new Date('2026-12-27T10:00:00Z');
  assert.equal(start(due([...old, ...three('jumps')], busy, later), busy, later).id, 'jumps', 'a job that died does not hold the rest for good');
  assert.match(onMiss('jumps', three('jumps'), busy, now), /^Queued behind old/);
});

test('every kind has a source and a date; every fix the day it is kept or removed', () => {
  assert.deepEqual(problems(JSON.parse(readFileSync(KINDS_FILE, 'utf8'))), []);
  assert.match(problems({ kinds: [kind('a', { source: '' })] }).join(), /no source/);
  const p = problems({ kinds: [kind('a', { fix: { kind: 'poster', what: 'w', at: '2026-12-20', source: 's' } }), kind('a')] }).join('; ');
  assert.match(p, /fix\.kind is one of/); assert.match(p, /no until/); assert.match(p, /needs the time too/); assert.match(p, /used twice/);
  const until = (d) => ({ kinds: [kind('a', { fix: { kind: 'check', what: 'w', at: '2026-12-20', source: 's', until: d } })] });
  assert.deepEqual(lapsed(until('2026-12-23'), now), ['a']); assert.deepEqual(lapsed(until('2026-12-24'), now), []);
});

test('a correction is logged with its kind and what could have caught it, or refused', () => {
  const f = { kind: 'reaction', verdict: 'worse', note: 'n' };
  assert.deepEqual(['miss', 'catch'].map((k) => row({ ...f, miss: 'jumps', catch: 'check' }, 0, now, ['jumps'])[k]), ['jumps', 'check']);
  assert.throws(() => row({ ...f, miss: 'new', catch: 'check' }, 0, now, ['jumps']), /metrics\/repeats\.json/);
  assert.throws(() => row({ ...f, miss: 'jumps' }, 0, now, ['jumps']), /--catch/);
  assert.ok(!('miss' in row(f, 0, now, ['jumps'])));
});

test('the lap card carries it, after a fault that blocks shipping', () => {
  const s = { incidents: [], findings: [], signals: [], ideas: '', repeat: due(three('jumps'), { kinds: [kind('jumps')] }, now)[0], now };
  const q = queue(s, {}, { checks: [] });
  assert.equal(q.fix[0].kind, 'repeat'); assert.match(q.fix[0].what, /^jumps: the jumps thing, 3 times/);
  const f = { id: 'F-1', where: 'w', severity: 4, status: 'open' };
  assert.deepEqual(queue({ ...s, findings: [f] }, {}, { checks: [] }).fix.map((x) => x.kind), ['finding', 'repeat']);
  assert.equal(queue({ ...s, repeat: null }, {}, { checks: [] }).fix.length, 0);
});
