/** The critics' gate (tools/critic, ADR 0083): a judged page can't ship unless a critic looked at exactly this version. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { atTheDoor, check, filesOf, fingerprint, links, owed, receipts, stops } from '../tools/critic/gate.mts';
import { alike, changed, closest, glances, heldTo, LIFT_LIKE, modeFor, newOnes, needed, readAnswer, redrawn, saidAlike, share, shotsOf, sawTheControl, settles, signature, stills, stoodAlike, tally, touched } from '../tools/critic/critic.mts';
import { bonesPrompt, glancePrompt, LOOKS, looksPrompt, recheckPrompt, talkPrompt } from '../tools/critic/looks.mts';
import { codeHash } from '../tools/critic/walk.mts';
import { toText } from '../tools/critic/text.mts';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

/** A tiny site: one judged page, one that needs no judge. */
function site({ rows = [], pages = {}, files = {} }: { rows?: any; pages?: any; files?: any } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'critic-'));
  const put = (f, t) => { mkdirSync(dirname(join(root, f)), { recursive: true }); writeFileSync(join(root, f), t); };
  put('lift.html', '<link rel="stylesheet" href="lift.css"><script type="module" src="src/a.js?v=1"></script><section id="live"></section>');
  put('lift.css', 'body { color: red }');
  put('src/a.js', "import { say } from './b.js';\nconst later = () => import('./c.js');");
  put('src/b.js', "export const say = 'Go.';");
  put('src/c.js', 'export const x = 1;');
  put('src/other.js', 'export const y = 1;');
  put('tools/critic/screens.json', JSON.stringify({ pages: { 'lift.html': { judged: 'every push', walk: 'lift' }, ...pages } }));
  for (const [f, t] of Object.entries(files)) put(f, t);
  const now = fingerprint(root, 'lift.html');
  put('metrics/critic.jsonl', rows.map((r) => JSON.stringify(r.page ? { fingerprint: now, sections: ['live'], ...r } : r)).join('\n'));
  return { root, put, now, done: () => rmSync(root, { recursive: true, force: true }) };
}
const judged = { id: 'K-1', page: 'lift.html', kind: 'full', stops: [] };
const reasons = (root) => check(root).map((r) => r.why);

test('at the door (CI, the push tool) no judged page ships without a critic having looked at this very version', { skip: !atTheDoor() && 'only where something ships: CI, or tools/ci/push.mts' }, () => {
  assert.deepEqual(stops(check(ROOT)).map((r) => r.why), [], 'node tools/critic/critic.mts says what to do');
});

test('a held draft may owe a reading and nothing else: only the pages the workflow names wait, and with none named all of it stops (ADR 0110)', () => {
  const bad = [{ page: 'a.html', unread: true, why: 'unread' }, { page: 'b.html', unread: true, why: 'unread too' }, { page: 'a.html', why: 'a stop nobody answered' }, { page: 'new.html', why: 'a new page no critic knows' }];
  assert.deepEqual(owed(bad), ['a.html', 'b.html']);
  assert.deepEqual(stops(bad, {}), bad, 'not a draft, main, or by hand');
  assert.deepEqual(stops(bad, { CRITIC_OWED: '' }), bad);
  assert.deepEqual(stops(bad, { CRITIC_OWED: 'a.html b.html' }).map((r) => r.why), ['a stop nobody answered', 'a new page no critic knows']);
  assert.deepEqual(stops(bad, { CRITIC_OWED: 'a.html' }).map((r) => r.why), ['unread too', 'a stop nobody answered', 'a new page no critic knows'], 'a page it did not name still stops');
  const s = site();
  assert.deepEqual([owed(check(s.root)), stops(check(s.root), { CRITIC_OWED: owed(check(s.root)).join(' ') })], [['lift.html'], []]);
  s.done();
});

test('every page of the site has a row in the coverage list, and every row a page', () => {
  assert.deepEqual(check(ROOT).filter((r) => /new page|which is gone/.test(r.why)), []);
});

test('the fingerprint covers what can reach the screen or the speaker: page, sheets, imports, imports of imports, late ones', () => {
  const s = site();
  assert.deepEqual(filesOf(s.root, 'lift.html'), ['lift.css', 'lift.html', 'src/a.js', 'src/b.js', 'src/c.js']);
  for (const [f, t] of [['src/b.js', "export const say = 'Stop.';"], ['lift.css', 'body { color: blue }'], ['src/c.js', 'export const x = 2;']]) {
    const before = fingerprint(s.root, 'lift.html');
    s.put(f, t);
    assert.notEqual(fingerprint(s.root, 'lift.html'), before, f);
  }
  const still = fingerprint(s.root, 'lift.html');
  s.put('src/other.js', 'export const y = 2;');
  assert.equal(fingerprint(s.root, 'lift.html'), still, 'a file the page never loads changes nothing');
  assert.deepEqual(links('a/x.css', "@import 'y.css'; .z { background: url(\"../p.png\") } .w { background: url(data:abc) }"), ['a/y.css', 'p.png']);
  s.done();
});

test('the real lifting page: its words, its figure and the ride modules it borrows are all in the fingerprint', () => {
  const files = filesOf(ROOT, 'strength.html', ['tools/local']);
  for (const f of ['strength.css', 'theme.css', 'src/strength/buddy-words.ts', 'src/strength/figure.ts', 'src/strength/live-ui.ts', 'src/voice.ts']) assert.ok(files.includes(f), f);
});

test('nobody looked: red. Looked: green. One word changed after: red again', () => {
  const never = site();
  assert.match(reasons(never.root)[0], /no critic has looked at this version of lift\.html/);
  never.done();
  const s = site({ rows: [judged] });
  assert.deepEqual(reasons(s.root), []);
  s.put('src/b.js', "export const say = 'Go!';");
  assert.match(reasons(s.root)[0], /no critic has looked/);
  s.done();
});

test('what would stop a person has to be answered, by its number, with a reason', () => {
  const stops = [{ n: 1, moment: 'the set', what: 'Nothing says how heavy.' }, { n: 2, moment: 'the rest', what: 'Two buttons read the same.' }];
  const open = site({ rows: [{ ...judged, stops }, { id: 'K-1', stop: 2, answer: 'They go tomorrow, with the new rest screen.' }] });
  assert.equal(reasons(open.root).length, 1);
  assert.match(reasons(open.root)[0], /Nothing says how heavy.*answer K-1 1/);
  open.done();
  const same = site({ rows: [{ ...judged, fingerprint: 'older', stops }, { id: 'K-2', page: 'lift.html', kind: 'same', of: 'K-1' }] });
  assert.equal(reasons(same.root).length, 2, 'a free receipt inherits the open points of the one it stands on');
  same.done();
  const lost = site({ rows: [{ id: 'K-2', page: 'lift.html', kind: 'same', of: 'K-9' }] });
  assert.match(reasons(lost.root)[0], /stands on K-9, which isn't there/);
  lost.done();
});

test('a new page and a new section fail until somebody says who judges them', () => {
  const s = site({ rows: [judged], files: { 'new.html': '<p>hi</p>' } });
  assert.match(reasons(s.root)[0], /new\.html is a new page no critic knows/);
  s.done();
  const t = site({ rows: [{ ...judged, sections: [] }] });
  assert.match(reasons(t.root)[0], /the walk never opens "live"/);
  t.done();
  const u = site({ rows: [{ ...judged, sections: [] }], pages: { 'lift.html': { judged: 'every push', unwalked: { live: 'read by hand' } }, 'gone.html': { judged: 'no', why: 'x' } } });
  assert.deepEqual(reasons(u.root).map((w) => /names gone\.html, which is gone/.test(w)), [true]);
  u.done();
});

test('answers land on their receipt whatever the order of ids', () => {
  const [a, b] = receipts(['{"id":"K-1","page":"p","stops":[]}', '{"id":"K-2","page":"p","stops":[]}', '{"id":"K-1","stop":3,"answer":"why"}', ''].join('\n'));
  assert.deepEqual([a.answers, b.answers], [{ 3: 'why' }, {}]);
});

test('a reader who skipped a picture, or left a finding half written, gets no receipt', () => {
  const codes = { '01.png': codeHash('01.png', 'ABCD'), '02.png': codeHash('02.png', 'EFGH') };
  const f = { moment: '01', what: 'x', hurts: 'slows', seen: 'y' };
  const give = (o) => readAnswer(JSON.stringify(o), codes, codeHash);
  assert.equal(give({ codes: { '01.png': 'ABCD', '02.png': 'efgh' }, findings: [f] }).ok, true, 'small letters are fine');
  assert.equal(give({ codes: { '01': 'ABCD', '02': 'EFGH' }, findings: [f] }).ok, true, 'so is a name without its .png');
  assert.match(give({ codes: { '01.png': 'ABCD' }, findings: [f] }).why[0], /never opened.*02\.png/);
  assert.match(give({ codes: { '01.png': 'ABCD', '02.png': 'ABCD' }, findings: [f] }).why[0], /02\.png/);
  assert.match(give({ codes: { '01.png': 'ABCD', '02.png': 'EFGH' }, findings: [{ ...f, seen: '' }] }).why[0], /1 finding/);
  assert.match(readAnswer('I think', codes, codeHash).why[0], /not JSON/);
  assert.match(readAnswer('{}', codes, codeHash).why.join(), /no findings list/);
});

test('the glance reader has to report the picture we spoilt on purpose', () => {
  assert.equal(sawTheControl([{ moment: 'p03, p04', what: 'A grey box covers the middle', seen: '' }], 'p04.png'), true);
  assert.equal(sawTheControl([{ moment: 'p03.png', what: 'A grey box covers the middle', seen: '' }], 'p04.png'), false);
  assert.equal(sawTheControl([{ moment: 'p04.png', what: 'The rest is too short', seen: '0:45' }], 'p04.png'), false);
});

test('cost: the same walk is free, a change after a whole reading costs one reader, the fourth change a whole reading again', () => {
  const row = (id, kind, walk) => ({ id, page: 'p', kind, walk, looks: 'l' });
  const at = (rows, walk, full?) => modeFor(rows, 'p', { walk, looks: 'l' }, full).kind;
  assert.equal(at([], 'a'), 'full');
  assert.equal(at([row('K-1', 'full', 'a')], 'a'), 'same');
  assert.equal(at([row('K-1', 'full', 'a')], 'b'), 'recheck');
  assert.equal(at([row('K-1', 'full', 'a')], 'b', true), 'full');
  const three = [row('K-1', 'full', 'a'), row('K-2', 'recheck', 'b'), row('K-3', 'recheck', 'c'), row('K-4', 'same', 'c'), row('K-5', 'recheck', 'd')];
  assert.equal(at(three.slice(0, 4), 'e'), 'recheck');
  assert.equal(at(three, 'e'), 'full');
  assert.deepEqual(modeFor(three.slice(0, 4), 'p', { walk: 'e', looks: 'l' }).of.map((r) => r.id), ['K-1', 'K-2', 'K-3']);
  assert.equal(modeFor(three, 'p', { walk: 'b', looks: 'l' }).of.id, 'K-2', 'going back to an older version is free too');
  assert.equal(modeFor(three, 'p', { walk: 'b', looks: 'other' }).kind, 'full', 'the same words over another drawing are not the same');
});

test('what a change took away is worked out by code: a line that only moved in time is no change', () => {
  const was = '0:36  ON SCREEN NOW: Go | 13 reps x 20 lb | [Done]\n0:40  IT SAYS: Go.\n1:10  IT SAYS: Go.';
  assert.deepEqual(changed(was, '0:38  ON SCREEN NOW: Go | [Done]\n0:40  IT SAYS: Go.\n1:12  IT SAYS: Go.'), { gone: ['ON SCREEN NOW: Go | 13 reps x 20 lb | [Done]'], come: ['ON SCREEN NOW: Go | [Done]'] });
  assert.deepEqual(changed(was, was.replace('0:36', '0:50')), { gone: [], come: [] });
  assert.deepEqual(changed('0:01  A\n0:02  A', '0:01  A').gone, ['A'], 'said twice before, once now');
  const walks = { 'K-1': 'a\nb\nc', 'K-2': 'x\ny\nz' };
  assert.equal(closest([{ id: 'K-1' }, { id: 'K-2' }, { id: 'K-3' }], (id) => walks[id] ?? null, 'a\nb\nd').id, 'K-1', 'the version it came from, not the last one judged');
});

test('a glance gets one picture of a moving strip, eleven at most, first and last among them', () => {
  const rows = Array.from({ length: 30 }, (_, i) => ({ who: 'PICTURE', what: `${i}.png`, why: i > 2 && i < 6 ? `the set, moving, ${i - 1} of 4, a second apart` : 'the rest' }));
  const got = glances(rows);
  assert.equal(got.length, 11);
  assert.deepEqual([got[0], got.at(-1)], ['0.png', '29.png']);
  assert.ok(!['3.png', '4.png', '5.png'].some((p) => got.includes(p)));
});

test('the prompts: seven looks in order, every picture named, nothing about who built it; a recheck asks for the old points first', () => {
  const o = { as: 'lift' as const, dir: '/d', pictures: ['01.png', '02.png'], out: '/d/looks.json' };
  const p = looksPrompt(o);
  assert.equal(LOOKS.length, 7);
  assert.deepEqual([...p.matchAll(/^\d\. ([A-Z]+)\. /gm)].map((m) => m[1]), LOOKS.map(([k]) => k));
  for (const t of [p, glancePrompt(o)]) { assert.ok(t.includes('01.png, 02.png')); assert.ok(!/eric|owner's words|gate|receipt/i.test(t)); }
  const r = recheckPrompt({ ...o, before: [{ n: 1, moment: 'the set', what: 'Nothing says how heavy.' }] });
  assert.match(r, /Read \/d\/changed\.txt[\s\S]*Then judge it seven ways[\s\S]*"worse": \[/);
  assert.match(r, /1\. the set: Nothing says how heavy\.[\s\S]*"before": \{"1"/);
  assert.ok(!recheckPrompt({ ...o, before: [] }).includes('"before"'));
});

test('the planted picture never shows up in what the readers read', () => {
  const t = toText([{ s: 1, who: 'PICTURE', what: '01.png', why: 'the set' }, { s: 1, who: 'CONTROL', what: 'control.png', code: 'x' }]);
  assert.equal(t, '0:01  PICTURE 01.png: the set\n');
});

test('his finds are scored by kind, never as one number', () => {
  assert.deepEqual(tally([{ kind: 'words', caught: true }, { kind: 'words', caught: false }, { kind: 'timing', caught: false }]), [{ kind: 'words', caught: 1, of: 2 }, { kind: 'timing', caught: 0, of: 1 }]);
});

test('the ride page: a change of words alone needs no reader of pictures, a change of drawing alone none of words', () => {
  const pic = (look) => [{ who: 'PICTURE', what: '01.png', look }];
  const was = signature(pic('a'), 'x', 'Go.');
  assert.deepEqual(needed(signature(pic('a'), 'y', 'Go. Now.'), was, true), ['talk']);
  assert.deepEqual(needed(signature(pic('b'), 'y', 'Go.'), was, true), ['recheck']);
  assert.deepEqual(needed(signature(pic('a'), 'y', 'Go.'), was, false), ['recheck'], 'the same drawing with other words on it');
  assert.deepEqual(needed(signature(pic('b'), 'y', 'Stop.'), was, false), ['recheck', 'talk']);
  assert.deepEqual(needed(signature(pic('b'), 'y'), signature(pic('a'), 'x'), false), ['recheck'], 'the lifting page has no talk of its own');
  const rows = [{ id: 'K-1', page: 'p', kind: 'full', ...was }];
  const mode = (sig, seen) => modeFor(rows, 'p', sig, false, () => seen).kind;
  assert.equal(mode({ ...was, walk: 'later' }, true), 'same', 'free, though no two walks fall on the same half second');
  assert.equal(mode({ ...was, walk: 'later' }, false), 'recheck');
  assert.equal(mode({ ...was, talk: 'other' }, true), 'recheck', 'another ride than the one walked says something new');
});

test('two walks of the same ride show the same: clocks and live watts aside, and whatever only flashed by in one of them', () => {
  const walk = (left, watts, target, more = '') => `0:10  ON SCREEN NOW: Interval 1 | ${target} | ${left} left | ${watts} W\n${more}`;
  const was = walk('2:58', 224, '212–240 W');
  assert.equal(alike(was, walk('2:56', 219, '212–240 W')), true);
  assert.equal(alike(was, walk('2:58', 224, '190–210 W')), false, 'another target');
  assert.equal(alike(walk('2:58', 90, 'under 110 W'), walk('2:58', 90, 'under 190 W')), false, 'another ceiling');
  assert.equal(signature([], '', 'Go.\n\n(The end. The code is ZAVF.)\n').talk, signature([], '', 'Go.\n\n(The end. The code is QWER.)\n').talk, 'the code at the end is new each time and says nothing');
  assert.equal(alike(was, walk('2:58', 224, '212–240 W').replace('Interval 1', 'Rest')), false, 'a word that went');
  assert.equal(alike(was, walk('2:58', 224, '212–240 W', '0:11  ON SCREEN NOW (new): Start ride\n0:12  GONE AGAIN: "Start ride" after 1.3 s')), true);
  assert.equal(alike(was, walk('2:58', 224, '212–240 W', '0:11  ON SCREEN NOW (new): Start ride')), false, 'one that stayed');
});

test('two walks of the same lifting page show the same: a clock and a flash aside, every word and number counts', () => {
  const lift = LIFT_LIKE;
  const walk = (kg = '20 lb', more = '', at = '0:58') => `0:10  ON SCREEN NOW: Bench press | ${kg} | Rest | ${at} | 9 min early\n0:12  IT SAYS: Ready at ${at}?\n${more}`;
  assert.equal(alike(walk(), walk('20 lb', '', '0:57').replace('9 min', '10 min'), lift), true, 'the clock');
  assert.equal(alike(walk(), walk('25 lb'), lift), false, 'on the ride that is a live number; here it is his weight');
  assert.equal(alike(walk(), walk('20 lb', '0:11  ON SCREEN NOW (new): Waiting\n0:12  GONE AGAIN: "Waiting" after 0.5 s'), lift), true, 'a flash');
  assert.equal(alike(walk(), walk('20 lb', '0:11  ON SCREEN NOW (new): Waiting\n0:12  GONE AGAIN: "Waiting" after 1.3 s'), lift), false, 'long enough to be read');
  assert.equal(saidAlike(walk(), walk('20 lb', '', '0:57')), true);
  assert.equal(saidAlike(walk(), walk('20 lb', '0:14  IT SAYS: Does anything hurt?')), false, 'a new spoken line');
  assert.equal(saidAlike(walk('20 lb', '0:14  IT SAYS: Go.\n0:15  IT SAYS: Go.'), walk('20 lb', '0:14  IT SAYS: Go.')), false, 'said once instead of twice');
});

test('cost: a page judged by size is read whole again when much of it changed, not at every fourth change', () => {
  const row = (id, kind, walk) => ({ id, page: 'p', kind, walk, looks: 'l' });
  const rows = [row('K-1', 'full', 'a'), row('K-2', 'recheck', 'b'), row('K-3', 'recheck', 'c'), row('K-4', 'recheck', 'd')];
  const at = (percent) => modeFor(rows, 'p', { walk: 'e', looks: 'l' }, false, undefined, (whole) => { assert.deepEqual(whole.map((r) => r.id), ['K-1']); return percent; }).kind;
  assert.equal(at(3), 'recheck');
  assert.equal(at(40), 'full');
  assert.equal(at(Infinity), 'full', 'no walk kept of any whole reading');
  const seen = (...phrases) => phrases.map((x, i) => `0:0${i}  ON SCREEN NOW (new): ${x}`).join('\n');
  assert.equal(share(seen('Warm-up', '128 W'), seen('131 W', 'Warm-up')), 0, 'the legs are no change');
  assert.equal(share(seen('Warm-up', 'Pause'), seen('Warm-up', 'Stop')), 50);
  assert.deepEqual(newOnes(seen('Warm-up', '128 W'), seen('131 W', 'Warm-up | Stop')), ['ON SCREEN NOW (new): Warm-up | Stop']);
});

test('cost: the reader of a change opens the pictures that changed and their neighbours', () => {
  const walk = (looks) => looks.map((look, i) => ({ who: 'PICTURE', what: `${String(i + 1).padStart(2, '0')}.png`, look: look.repeat(16) }));
  const was = shotsOf(walk([...'abcdefghij'])), now = walk([...'abcdXfghij']);
  const text = now.map((r, i) => `0:0${i}  IT SAYS: ${i}\n0:0${i}  PICTURE: ${r.what} (why)`).join('\n');
  assert.deepEqual(touched(now, was, text, []), ['04.png', '05.png', '06.png']);
  assert.deepEqual(touched(now, was, text, ['IT SAYS: 0']), ['01.png', '02.png', '04.png', '05.png', '06.png'], 'and the one beside a new line');
  assert.equal(touched(now, undefined, text, []).length, 10, 'all, when nobody knows what it showed before');
  assert.equal(touched(walk([...'abcdefghij']), was, text, []).length, 10, 'all, when no picture explains the change');
  assert.equal(touched(walk([...'aXcdXfgXij']), was, text, []).length, 10, 'all, when most would be opened anyway');
  assert.deepEqual(redrawn(now, was), ['05.png']);
  assert.deepEqual(redrawn(now, undefined), []);
  const p = recheckPrompt({ as: 'lift', dir: '/d', pictures: ['04.png'], alike: 36, redrawn: ['05.png'], out: '/o', before: [] });
  assert.match(p, /36 more pictures/);
  assert.match(p, /drew 05\.png differently/, 'a number gone pale was found and called slow, and slow holds nothing back (Dec 29)');
});

test('a page judged by size gets one reader only when that reader can be told which pictures changed', () => {
  const was = '0:01  ON SCREEN NOW: Warm-up | Pause', texts = { old: '0:01  ON SCREEN NOW: Other | Words', now: was };
  const row = (id, shots?) => ({ id, talk: 't', looks: 'l', shots });
  const to = (rows, bySize) => heldTo(rows, { kept: (id) => texts[id] ?? null, sig: { talk: 't', looks: 'new' }, text: was, heard: was, ride: true, bySize });
  const told = to([row('old', ['a']), row('now', ['a', 'b'])], true);
  assert.deepEqual([told.kind, told.of.id], ['recheck', 'now']);
  assert.deepEqual(to([row('old', ['a']), row('now')], true), { kind: 'full', of: undefined }, 'the nearest reading kept no picture hashes: a reader nobody told called a planted fault small (Dec 30)');
  assert.equal(to([row('now', [])], true).kind, 'full', 'an empty list tells no more than none');
  assert.equal(to([row('now')], false).kind, 'recheck', 'the lifting page keeps its whole reading at every fourth change');
});

test('a line gone before it can be read is a change', () => {
  const walk = (s) => `0:10  GONE AGAIN: "Down to your chest" after ${s} s`;
  assert.equal(stoodAlike(walk('12'), walk('12.8')), true);
  assert.equal(stoodAlike(walk('12'), walk('4')), false);
});

test('nothing changed is never said of what no picture shows: the 3D lifter owes a reader', () => {
  const was = { walk: 'w', looks: 'l' }, rows = [{ id: 'K-1', page: 'p', kind: 'full', ...was, unseen: 'a' }];
  assert.equal(modeFor(rows, 'p', { walk: 'later', looks: 'l', unseen: 'a' }, false, () => true).kind, 'same');
  assert.equal(modeFor(rows, 'p', { walk: 'later', looks: 'l', unseen: 'b' }, false, () => true).kind, 'recheck');
});

test('a point about the talk is settled by who reads the talk, and stands when nobody does', () => {
  const stops = [{ n: 1, by: 'bones', moment: 'the end' }, { n: 2, by: 'talk', moment: 'ride 3' }, { n: 3, moment: 'TALK, ride 1' }];
  const n = (l) => l.map((s) => s.n);
  const both = settles(stops, ['recheck', 'talk']);
  assert.deepEqual([n(both.recheck), n(both.talk), n(both.stand)], [[1], [2, 3], []]);
  assert.deepEqual(n(settles(stops, ['recheck']).stand), [2, 3], 'never gone because nobody looked');
  assert.match(talkPrompt({ dir: '/d', out: '/o', before: [{ n: 2, moment: 'ride 3', what: 'costs $& all' }] }), /2\. ride 3: costs \$& all[\s\S]*Write a JSON object[\s\S]*"before": \{"2"/);
  assert.ok(!talkPrompt({ dir: '/d', out: '/o' }).includes('"before"'));
});

test('the structure reader gets each place once, and not the pictures where only a number moved', () => {
  const p = (what, why) => ({ who: 'PICTURE', what, why });
  assert.deepEqual(stills([p('1', 'getting ready'), p('2', 'about to begin, 1 of 3, 5 s apart'), p('3', 'about to begin, 2 of 3, 5 s apart'), p('4', 'over the target, just said'), p('5', 'resting')]), ['1', '2', '5']);
  assert.match(bonesPrompt({ dir: '/d', pictures: ['01.png'], out: '/o', ship: true }), /structure only[\s\S]*01\.png/);
});

test('the gate says which page to run, so the lifting page is not judged by mistake', () => {
  const s = site({ rows: [judged], files: { 'ride.html': '<p>ride</p>' }, pages: { 'ride.html': { judged: 'every push', walk: 'ride' } } });
  assert.match(reasons(s.root)[0], /no critic has looked at this version of ride\.html.*critic\.m[jt]s --page ride\.html/);
  s.done();
});

test('the progress screen is on the walk now that the start page leads to it', () => {
  const pages = JSON.parse(readFileSync(join(ROOT, 'tools/critic/screens.json'), 'utf8')).pages;
  assert.equal(pages['strength.html'].unwalked['progress-sheet'], undefined);
  assert.match(readFileSync(join(ROOT, 'tools/critic/scripts.mts'), 'utf8'), /tap\('progress-row'\)/);
  assert.doesNotMatch(readFileSync(join(ROOT, 'progress.css'), 'utf8'), /#progress-row[^{]*\{ display: none/);
});

test('two branches gave two readings the same number: after the merge both still count, and the answers stay with the one that was read', () => {
  const rows = [{ id: 'K-9', page: 'ride.html', kind: 'recheck', fingerprint: 'a', stops: [{ n: 1 }] }, { id: 'K-9', stop: 1, answer: 'settled' }, { id: 'K-9', page: 'strength.html', kind: 'same', of: 'K-1', fingerprint: 'b' }];
  const got = receipts(rows.map((r) => JSON.stringify(r)).join('\n'));
  assert.deepEqual(got.map((r) => [r.page, r.fingerprint, r.answers[1]]), [['ride.html', 'a', 'settled'], ['strength.html', 'b', undefined]]);
});
