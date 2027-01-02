/**
 * Lessons that heal (ADR 0119). A lesson is a small judge in test/lessons/: look(code) finds a fault the owner once named. Here every
 * lesson proves itself both ways, then goes over the whole app, not the place he pointed at. So a new lesson fails work that used
 * to pass, in the same change that brings it, and that change can't land until each place is mended.
 * In test/lessons/kit/, one for each part of the kit: nobody makes it by hand. Those may name places that stay, each with why.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { files } from '../tools/ci/files.mts';
import { wrongIn, type Judge } from './kit/code.ts';

/** The app as it ships: the pages, their sheets and every script. The lesson has no say in this list. */
const app = new Map(files(/^(src\/.*|[^/]+)\.(html|css|m?[jt]s)$/, /\/vendor\//).map((f) => [f, readFileSync(f, 'utf8')]));
const as = (piece: string | [string, string]): [string, string] => (typeof piece === 'string' ? ['src/new.ts', piece] : piece);

for (const file of files(/^test\/lessons\/.*\.ts$/)) {
  const judge: Judge = await import(`../${file}`), { caught, fine, known = [], never = [], how } = judge;
  const name = file.replace(/^test\/lessons\/|\.ts$/g, '').replaceAll('-', ' '), at = (piece: string | [string, string]) => judge.look(as(piece)[1], as(piece)[0], app);

  test(`lesson "${name}": it catches what he saw, and passes what is right`, () => {
    assert.ok(caught?.length && fine?.length, 'a lesson brings both: the fault as it stood, and work it must let pass');
    for (const was of caught) assert.ok(at(was).length, `missed: ${was}`);
    for (const ok of fine) assert.deepEqual(at(ok), [], `a false alarm: ${ok}`);
    for (const [f, no] of never) assert.ok(wrongIn(judge, f, no, app).some((x) => x.line), `a reason excuses it: ${f}, ${no}`);
    for (const [f, piece, why] of known) assert.ok(why.split(' ').length > 2, `${f}, ${piece}: say why it stays, in a few words`);
  });

  test(`lesson "${name}": nowhere in the app does it still happen`, () => {
    for (const [f] of known) assert.ok(app.has(f) && !judge.not?.test(f), `${f} is known and nobody reads it: take its line out`);
    const open = [...app].flatMap(([f, code]) => wrongIn(judge, f, code, app).map((x) => `${f}:${x.line}  ${x.what.slice(0, 400)}`));
    assert.deepEqual(open, [], how ? `We have this: ${how}\nNone of them fits? Name the place in known, in ${file}, with why, in a few words.\n${open.join('\n')}` : `mend each place, don't narrow the lesson:\n${open.join('\n')}`);
  });
}

test('a place that may stay excuses itself and nothing else, and goes from the list with the place', () => {
  const judge: Judge = { look: (code) => [...code.matchAll(/x\w|!/g)].map((m) => ({ line: 1, what: m[0], always: m[0] === '!' })), caught: [], fine: [], not: /^home/, known: [['a', 'xa', ''], ['b', 2, '']] };
  const says = (f: string, code: string) => wrongIn(judge, f, code).map((x) => x.what.split(' ')[0]);
  assert.deepEqual([says('new', 'xa'), says('home', 'xa'), says('a', 'xa'), says('a', 'xa xb'), says('a', ''), says('a', 'xa !')], [['xa'], [], [], ['xb'], ['nothing'], ['!']]);
  assert.deepEqual([says('b', 'xa xb'), says('b', 'xa xb xc'), says('b', 'xa'), says('b', 'xa xb !')], [[], ['xa', 'xb', 'xc'], ['2'], ['!']]);
});
