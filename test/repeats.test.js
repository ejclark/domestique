/** ADR 0071: the third miss of a kind starts its own fix, picked from the rows, and every fix has a way out. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { KINDS_FILE, due, fixFor, lapsed, line, onMiss, problems, quiet, reminders, start, told } from '../tools/loop/repeats.mjs';
import { row } from '../tools/loop/signal.mjs';
import { queue } from '../tools/loop/next.mjs';
import { brief } from '../tools/kit/brief.mjs';

const now = new Date('2026-12-24T20:00:00Z');
const m = (miss, at, c = 'check') => ({ miss, at, catch: c });
const kind = (id, more = {}) => ({ id, name: `the ${id} thing`, source: 's', added: '2026-12-24', fix: null, ask: 'q', ...more });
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

test('Q: I said it yesterday. Does the next job know? Twice in two days puts one line in its brief, once does not', () => {
  const reg = { kinds: [kind('jumps', { ask: 'Does anything move?' }), kind('words', { ask: 'Plain?' })] };
  const rows = [m('jumps', '2026-12-23T10:00Z'), m('jumps', '2026-12-24T10:00Z'), m('words', '2026-12-24T11:00Z'), m('words', '2026-12-20T11:00Z')];
  assert.deepEqual(reminders(rows, reg, now), [{ id: 'jumps', ask: 'Does anything move?' }], 'one remark is a note, and an old one has gone quiet');
  assert.deepEqual(reminders(rows, { ...reg, on: false }, now), []);
  const four = { kinds: ['a', 'b', 'c', 'd'].map((id) => kind(id, { ask: id })) };
  const all = [...'abbcccddadd'].map((id, i) => m(id, `2026-12-24T${String(i + 5).padStart(2, '0')}:00Z`));
  assert.deepEqual(reminders(all, four, now).map((k) => k.id), ['d', 'c', 'a'], 'three at most: most said first, a tie to the latest');
  const once = ['10:00', '10:04', '10:29'].map((h) => m('jumps', `2026-12-24T${h}Z`));
  assert.deepEqual(reminders(once, reg, now), [], 'three words on one picture are one occasion');
  assert.equal(reminders([...once, m('jumps', '2026-12-24T11:00Z')], reg, now).length, 1);
  const text = brief({ task: 't', name: 'n', again: ['Does anything move?'] });
  assert.match(text, /came up twice in two days[^\n]*\n- Does anything move\?/); assert.doesNotMatch(brief({ task: 't', name: 'n', again: [] }), /two days/);
});

test('Q: Nothing came back this week, or did nobody write it down? A silent count says so', () => {
  const reg = { kinds: [kind('jumps')] };
  assert.match(quiet([m('jumps', '2026-12-22T10:00Z')], reg, now), /Nothing logged since 2026-12-22/);
  assert.equal(quiet([m('jumps', '2026-12-23T10:00Z')], reg, now), null);
  assert.match(quiet([m('jumps', '2026-12-24T10:00Z'), m('gear', '2026-12-24T10:00Z')], reg, now), /not in metrics\/repeats\.json: gear \(1\)/);
  assert.match(quiet([], reg, now), /Nothing logged yet/, 'an empty count is not a calm one');
  assert.match(problems({ kinds: [kind('a', { ask: '' })] }).join(), /no ask/);
});

test('Q: Does being told help? The same kind within two days, after a brief that carried it and after spikes before briefs did', () => {
  const rows = [m('jumps', '2026-12-10T10:00Z'), m('jumps', '2026-12-10T12:00Z'), m('jumps', '2026-12-11T12:00Z'), m('words', '2026-12-12T10:00Z'), m('words', '2026-12-12T12:00Z'), m('jumps', '2026-12-20T10:00Z')];
  const reg = { kinds: [kind('jumps'), kind('words')] };
  // spikes stand on Dec 10 (came back), 11 (didn't) for jumps, 12 (didn't) for words
  assert.deepEqual(told(rows, [], reg, now).before, { back: 1, of: 3 });
  const briefs = [{ at: '2026-12-19T09:00Z', kinds: ['jumps', 'words'] }, { at: '2026-12-19T15:00Z', kinds: ['jumps'] }, { at: '2026-12-24T19:00Z', kinds: ['jumps'] }];
  assert.deepEqual(told(rows, briefs, reg, now).after, { back: 1, of: 2 }, 'a kind counts once a day, and only once its two days are over');
});

test('Q: Who looks at a picture before I do? The brief asks someone who did not make it', () => {
  const text = brief({ task: 't', name: 'n' });
  assert.match(text, /picture, clip, screen or message[^\n]*didn't make it[^\n]*What would he want fixed before seeing this\?/);
  assert.match(text, /No helper\? Report "nobody has looked"/);
});

test('a printed brief carries the questions and logs which kinds went in, in the folder it was given', () => {
  const dir = mkdtempSync(join(tmpdir(), 'loop-')), at = (h) => new Date(Date.now() - h * 36e5).toISOString();
  const run = () => execFileSync('node', ['tools/kit/brief.mjs', '--task', 't', '--name', 'n'], { cwd: new URL('..', import.meta.url), env: { ...process.env, LOOP_PRIVATE_DIR: dir }, encoding: 'utf8', stdio: 'pipe' });
  try {
    run(); assert.ok(!existsSync(join(dir, 'briefs.jsonl')), 'nothing carried, nothing logged');
    writeFileSync(join(dir, 'misses.jsonl'), [m('nothing-jumps', at(5)), m('nothing-jumps', at(2))].map((r) => `${JSON.stringify(r)}\n`).join(''));
    assert.match(run(), /does anything move, appear late or get covered\?/);
    const [row, ...more] = readFileSync(join(dir, 'briefs.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    assert.deepEqual([row.name, row.kinds, more.length], ['n', ['nothing-jumps'], 0]);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
