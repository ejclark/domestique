/** The bench (ADR 0113): what sits, what wakes it, what it may never leave unguarded; and a complaint that comes back. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ASK_AFTER, fold, isLifting, load, ownLines, picked, question, sit, spotCheck, text, tryRow } from '../tools/loop/bench.mts';
import { loadLenses, route, text as say } from '../tools/loop/reviewers.mts';
import { alike, ASKED, HIS, repeats, settled } from '../tools/critic/repeat.mts';
import { madeUp } from '../tools/types/made-up.mts';

const registry = loadLenses();
const items = fold('{"id":"self-review","state":"benched","at":"2026-12-27","name":"own walk","why":"w","run":"r"}');
const keys = Array.from({ length: 4000 }, (_, i) => `commit-${i}`);
const no = keys.find((k) => !picked(k)), yes = keys.find(picked);
const go = (files, o: { added?: string[] } & Partial<Parameters<typeof sit>[1]> = {}) => sit(route(files, o.added ?? [], registry), { files, items, key: no, lenses: registry.lenses, ...o });

test('Q: a lifting change, nothing special: does the builder still grade itself? No, and it is told so', () => {
  const r = go(['src/strength/live-ui.ts', 'strength-set.css', 'test/strength/live-ui.test.ts']);
  assert.ok(r.length && r.every((x) => x.bench));
  assert.match(say(r), /nobody has to look.*\n.*On the bench for lifting.*accessibility/);
});

test('Q: the ride, or both at once: every check stays', () => {
  for (const f of [['src/coach.ts', 'ride.html'], ['strength-set.css', 'styles.css'], ['docs/ideas.md']]) assert.ok(go(f).every((x) => !x.bench), f.join());
  assert.equal(isLifting(['test/strength/a.test.js', 'docs/strength.md']), false, 'tests and words alone say nothing about lifting');
  for (const f of ['.claude/skills/review/lenses.json', 'CLAUDE.md']) assert.equal(isLifting(['strength-set.css', f]), false, `${f} is shared`);
});

test('Q: saved lifts, sign-in, private details: who looks? A fresh reader, whichever way the change shows it', () => {
  const lens = (r, id) => r.find((x) => x.id === id);
  assert.deepEqual(lens(go(['src/strength/store.ts']), 'data').independent, ['src/strength/store.ts']);
  assert.equal(lens(go(['src/strength/new-thing.ts'], { lines: ["localStorage.setItem('x', y)"] }), 'data').bench, undefined);
  assert.ok(lens(go(['src/strength/hurt-private.ts']), 'security-privacy').independent.length);
  assert.ok(lens(go(['src/strength/x.ts'], { lines: ['await fetch(url)'] }), 'security-privacy').independent.length);
});

test('Q: the check is back, or retired, or a shared file rides along: do the guards still hold? Always', () => {
  const gone = [{ ...items[0], state: 'back' }, { ...items[0], state: 'retired' }];
  for (const f of ['store.ts', 'leave-out.ts', 'open-lift.ts', 'watch-icu.ts', 'buddy-plan.ts', 'hurt.ts']) {
    const fresh = (r) => r.some((x) => x.independent.includes(`src/strength/${f}`));
    for (const it of [items, [gone[0]], [gone[1]], []]) assert.ok(fresh(go([`src/strength/${f}`], { items: it })), f);
    assert.ok(fresh(go([`src/strength/${f}`, 'styles.css'])), `${f} beside a shared file`);
  }
});

test('Q: lines that save, send or warn in other words', () => {
  const lens = (l) => go(['src/strength/x.ts'], { lines: [l] }).filter((x) => x.independent.length).map((x) => x.id).join();
  for (const [l, id] of [["storage.setItem('a', b)", 'data'], ['await rows.put({ discarded: now })', 'data'], ["const API = 'https://elsewhere.example'", 'security-privacy'], ['hurtAsk(row)', 'product'], ["paint('green')", ''], ['the number of reps', '']]) assert.equal(lens(l), id, l);
});

test('Q: pain and safety: is anything switched off? Nothing, and a fresh reader comes on top', () => {
  for (const f of ['hurt.ts', 'torn.ts', 'limits.ts', 'put-down.ts']) {
    const r = go([`src/strength/${f}`, 'strength-set.css']);
    assert.ok(r.every((x) => !x.bench), f); assert.ok(r.some((x) => x.independent.length), f);
  }
});

test('Q: a guard is taken out, or a safety line lands in an ordinary file: does somebody fresh look? Yes, both ways', () => {
  const d = mkdtempSync(join(tmpdir(), 'bench-')), git = (...a) => execFileSync('git', a, { cwd: d, stdio: 'pipe' }).toString();
  const put = (f, s) => { mkdirSync(join(d, f, '..'), { recursive: true }); writeFileSync(join(d, f), s); };
  git('init', '-qb', 'main'); git('config', 'user.email', 'a@b.c'); git('config', 'user.name', 'a');
  put('src/strength/main.ts', "if (/sharp|dizzy/.test(said)) stopNow();\nshow(number);\n"); put('test/x.test.js', ''); git('add', '-A'); git('commit', '-qm', 'one');
  put('src/strength/main.ts', '// hurt is only a comment here\nshow(number);\n'); put('test/x.test.js', "'pain'\n"); put('src/strength/new.js', "localStorage.setItem('k', v);\n");
  const files = ['src/strength/main.ts', 'test/x.test.js', 'src/strength/new.js'], lines = ownLines(files, 'main', '', d);
  assert.deepEqual(lines.sort(), ["if (/sharp|dizzy/.test(said)) stopNow();", "localStorage.setItem('k', v);", ''].sort(), 'out and in, no tests, no comments');
  const r = go(files, { lines });
  assert.ok(r.every((x) => !x.bench)); assert.deepEqual(r.filter((x) => x.independent.length).map((x) => x.id).sort(), ['data', 'product']);
  assert.ok(go(['strength-set.css'], { lines: ['the number of reps'] }).every((x) => x.bench), '"number" is not numb');
});

test('Q: one in ten: does code pick, evenly, and always the same?', () => {
  const n = keys.filter(picked).length;
  assert.ok(n > 320 && n < 480, `${n} of 4000`);
  assert.equal(picked(yes), true); assert.equal(picked(null), false);
  assert.ok(go(['strength-set.css'], { key: yes }).every((x) => !x.bench));
  assert.match(spotCheck(['src/strength/render.ts'], yes, items).join('\n'), /one lifting change in ten.*\n- self-review: r/, 'also when no checklist is due');
  assert.deepEqual([spotCheck(['src/strength/render.ts'], no, items), spotCheck(['src/coach.ts'], yes, items)], [[], []]);
});

test('Q: a miss it would have caught: is it back by itself? Yes, and the walk with it', () => {
  const row = { id: 'self-review', state: 'benched', name: 'own walk', why: 'w', run: 'r' };
  const back = fold([row, { miss: 'm', at: '2026-12-30', sha: 'abc1234', caught: ['self-review'], how: 'h' }].map((x) => JSON.stringify(x)).join('\n'));
  assert.equal(back[0].state, 'back'); assert.match(back[0].sign, /2026-12-30.*"m".*abc1234/);
  assert.ok(go(['strength-set.css'], { items: back }).every((x) => !x.bench)); assert.equal(question(back), '');
});

test('Q: ten misses and nothing: is he asked, and only asked?', () => {
  const none = (n) => fold([JSON.stringify({ id: 'a', state: 'benched', name: 'A', why: 'w', run: 'r' }), ...Array.from({ length: n }, (_, i) => JSON.stringify({ miss: `m${i}`, at: 'd', sha: 'abc1234', caught: [], how: 'h' }))].join('\n'));
  assert.doesNotMatch(text(none(ASK_AFTER - 1)), /ASK HIM/); assert.match(text(none(ASK_AFTER)), /ASK HIM.*Retire "A"\?/);
  assert.equal(none(ASK_AFTER)[0].state, 'benched');
});

test('a try names the version with the fault, what was run, and a check that is on the bench', () => {
  assert.throws(() => tryRow(madeUp({ miss: 'm', caught: 'none', how: 'walked the checklist' }), items), /--sha/);
  assert.throws(() => tryRow({ miss: 'm', sha: 'abc1234', caught: 'nobody', how: 'walked the checklist' }, items), /isn't on the bench/);
  assert.deepEqual(tryRow({ miss: 'm', sha: 'abc1234', caught: 'none', how: 'walked the checklist' }, items).caught, []);
});

test('the real list: each has a state, a reason, a way to run it, and nothing that guards saved data or safety', () => {
  const real = load();
  assert.ok(real.length);
  for (const x of real) { assert.ok(['benched', 'back', 'retired'].includes(x.state)); for (const k of ['name', 'why', 'run', 'at', 'sign']) assert.ok(x[k], `${x.id} ${k}`); }
  assert.match(question(), /would anything on the bench have caught it/);
});

const name = 'Seconds before the set starts, the screen does not name the exercise.';
const old = (answer) => [{ id: 'K-1', stops: [{ n: 2, what: name }], answers: { 2: answer } }];
const words = 'The rest before it names the lift for its whole length and the coach says it.';

test('Q: the same complaint after a release: can it be waved off again? Not in the same words, nor in like ones with the same answer', () => {
  const out = new Set(['K-1 2']);
  assert.equal(repeats({ what: name }, 'Another reason altogether, quite new.', old(words), out), 'K-1, point 2');
  assert.equal(repeats({ what: 'The exercise is not named anywhere while the countdown to start is running, and the figure is only standing still.' }, words, old(words), out), 'K-1, point 2');
  assert.equal(repeats({ what: 'The rest clock jumps by three seconds when the phone wakes.' }, words, old(words), out), '', 'another complaint is new');
  assert.equal(repeats({ what: name }, words, old(words), new Set()), '', 'the same release: the answer still holds');
});

test('Q: he has decided: does it rest? Yes. Only asked: for one release', () => {
  assert.ok(settled(`${HIS} the rest is enough.`)); assert.equal(repeats({ what: name }, words, old(`${HIS} the rest is enough.`), new Set(['K-1 2'])), '');
  const asked = old(`${ASKED} name it there as well?`);
  assert.equal(repeats({ what: name }, words, asked, new Set()), ''); assert.equal(repeats({ what: name }, words, asked, new Set(['K-1 2'])), 'K-1, point 2', 'asked, released, never settled: words are not enough');
  assert.equal(alike('no', 'no'), 0, 'two short words say nothing');
});

test('the lifting page has the rule and the ride keeps its own', () => {
  const p = JSON.parse(readFileSync(new URL('../tools/critic/screens.json', import.meta.url), 'utf8')).pages;
  assert.equal(p['strength.html'].repeats, 'ask'); assert.equal(p['ride.html'].repeats, undefined);
});
