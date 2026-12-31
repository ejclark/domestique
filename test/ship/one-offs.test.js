/** The lifting page's one-off styles only go down (ADR 0136). Took one out? Lower the number here, in the same change. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { oneOffs } from '../../tools/kit/one-offs.mjs';

const MOST = { sheets: 36, looks: 47 };

for (const what of Object.keys(MOST)) test(`the lifting page has no more ${what === 'sheets' ? 'style files' : 'button looks'} than it had`, () => {
  const now = oneOffs('strength.html')[what];
  assert.ok(now.length <= MOST[what], `${now.length}, and ${MOST[what]} is the most: use what is there (strength.css, "button") or take one out. node tools/kit/one-offs.mjs --list`);
  assert.equal(now.length, MOST[what], `down to ${now.length}: lower MOST in this file, so that it stays there`);
});
