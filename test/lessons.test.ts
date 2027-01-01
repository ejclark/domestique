/**
 * Lessons that heal (ADR 0119). A lesson is a small judge in test/lessons/: look(code) finds a fault the owner once named. Here every
 * lesson proves itself both ways, then goes over the whole app, not the place he pointed at. So a new lesson fails work that used
 * to pass, in the same change that brings it, and that change can't land until each place is mended.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { files } from '../tools/ci/files.mts';

/** The app as it ships: the pages, their sheets and every script under src/. The lesson has no say in this list. */
const app = [...files(/^[^/]+\.(html|css)$/), ...files(/^src\/.*\.m?ts$/)];

for (const file of files(/^test\/lessons\/.*\.ts$/)) {
  const { look, caught, fine } = await import(`../${file}`);
  const name = file.split('/').at(-1).replace(/\.[jt]s$/, '').replaceAll('-', ' ');

  test(`lesson "${name}": it catches what he saw, and passes what is right`, () => {
    assert.ok(caught?.length && fine?.length, 'a lesson brings both: the fault as it stood, and work it must let pass');
    for (const was of caught) assert.ok(look(was).length, `missed: ${was}`);
    for (const ok of fine) assert.deepEqual(look(ok), [], `a false alarm: ${ok}`);
  });

  test(`lesson "${name}": nowhere in the app does it still happen`, () => {
    const open = app.flatMap((f) => look(readFileSync(f, 'utf8')).map((x) => `${f}:${x.line}  ${x.what}`));
    assert.deepEqual(open, [], `mend each place, don't narrow the lesson:\n${open.join('\n')}`);
  });
}
