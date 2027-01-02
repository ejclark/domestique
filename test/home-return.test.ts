/** "I press Sign in on a page. Where am I once I'm in?" On that page, which says so. The walk in a real browser: tools/e2e/return.mts. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cameFrom, goBack, ours, wayTo } from '../src/home/return.ts';
import { homeWay, wayHtml } from '../src/home/follow.ts';
import { madeUp } from '../tools/types/made-up.mts';

const SITE = 'https://rider.example/domestique/';
const LAPTOP = 'http://localhost:8765/';

test('the way to sign in carries the page it is on, with its day and its part', () => {
  for (const [at, says] of [['', 'index.html'], ['index.html', 'index.html'], ['strength.html?day=u4a', 'strength.html?day=u4a'], ['ride.html#past', 'ride.html#past'], ['strength.html#progress', 'strength.html#progress']]) {
    for (const base of [SITE, LAPTOP]) {
      const way = wayHtml(homeWay({ home: 'h' }, null, {}), `${base}${at}`).match(/href="([^"]+)"/)[1];
      assert.equal(cameFrom(new URL(way, base).href), says, `${base}${at}`);
    }
  }
});

test('it never leads out of our own pages', () => {
  const bad = ['https://evil.example/strength.html', '//evil.example/domestique/strength.html', 'javascript:alert(1)', 'data:text/html,x', '../other/strength.html', 'devices.html', 'devices.html?from=ride.html', 'sub/ride.html', 'http://rider.example/domestique/ride.html', 'https://rider.example:444/domestique/ride.html', '\\\\evil.example\\ride.html', 'https://rider.example@evil.example/domestique/ride.html', ''];
  for (const b of bad) assert.equal(cameFrom(`${SITE}devices.html?from=${encodeURIComponent(b)}`), '', b);
  assert.equal(cameFrom(`${SITE}devices.html`), '');
  assert.equal(cameFrom(`${SITE}devices.html#laptop`), '');
  assert.equal(ours('strength.html', undefined), '', 'no page to be on');
  assert.equal(wayTo(`${SITE}today.html`), 'devices.html', 'a page without that way isn’t gone back to');
});

/** A browser's window, as far as going back needs one. */
function win(pages, index = pages.length - 1) {
  const did = [];
  return { did, location: { href: pages[index], replace: (to) => did.push(to) }, history: { back: () => did.push('back') }, navigation: { currentEntry: { index }, entries: () => pages.map((url) => ({ url })) } };
}

test('back is the browser’s own Back when that is the page before, and else that page in this one’s place', () => {
  const at = (...pages) => { const w = win(pages.map((p) => `${SITE}${p}`)); goBack('strength.html?day=a', madeUp(w)); return w.did.join(); };
  assert.equal(at('', 'strength.html?day=a', 'devices.html'), 'back');
  assert.equal(at('strength.html?day=a', 'ride.html', 'devices.html'), `${SITE}strength.html?day=a`, 'another page is before it');
  assert.equal(at('devices.html'), `${SITE}strength.html?day=a`, 'opened in a tab of its own');
  const old = win([`${SITE}strength.html?day=a`, `${SITE}devices.html`]);
  delete old.navigation;
  goBack('strength.html?day=a', madeUp(old));
  assert.deepEqual(old.did, [`${SITE}strength.html?day=a`], 'a browser that can’t say what was before');
});

test('signed out and signed in are other words, on the same spot', () => {
  const says = (me, mark, round?) => { const w = homeWay({ home: 'h' }, me, mark, round); return `${w.title}: ${w.note}`; };
  assert.equal(says(null, {}), 'Sign in: By invite');
  assert.equal(says({ token: 't' }, {}), 'Signed in: Syncing…', 'at once, while it copies');
  assert.equal(says({ token: 't' }, {}, { did: 'later', at: Date.now() }), 'Signed in: Will sync later', 'and when copying failed');
});
