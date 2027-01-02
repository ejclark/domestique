/**
 * Out of "Practice the position" (src/strength/position-ui.ts), in a browser whose step back comes a moment later, as every browser's does.
 * His question: I tapped the last button twice. Where am I? At the how-to I came from, not two places back.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { byId } from './page-dom.ts';
import { madeUp } from '../../tools/types/made-up.mts';

const past = [{ hash: '', state: null }], places = [], location = { pathname: '/strength.html', search: '', get hash() { return past.at(-1).hash; } };
const history = {
  get state() { return past.at(-1).state; },
  pushState: (state, _, url) => past.push({ hash: url.startsWith('#') ? url : '', state }),
  replaceState: (state, _, url) => { past[past.length - 1] = { hash: url.startsWith('#') ? url : '', state }; },
  back: () => places.push(() => { past.pop(); look(); }),
};
Object.defineProperty(globalThis, 'location', { value: location, configurable: true }); globalThis.history = madeUp(history);
const { go, look } = await import('../../src/strength/places.ts'), { wirePosition } = await import('../../src/strength/position-ui.ts');
wirePosition();
const settle = () => { while (places.length) places.shift()(); }, tap = (id) => byId[id].click();

test('Q: I tapped Close twice, or the last button twice. Where am I? At the how-to, and the lesson opens and closes again', () => {
  go('#how-split-squat');
  for (const id of ['position-close', 'position-next']) {
    tap('tech-position');
    assert.equal(location.hash, '#position-split-squat');
    if (id === 'position-next') for (let i = 0; !places.length && i < 60; i++) tap(id); else tap(id);
    tap(id); settle();
    assert.equal(location.hash, '#how-split-squat', `${id} twice`);
    assert.equal(byId.position.hidden, true);
  }
});
