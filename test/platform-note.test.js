/** The platform note strip: drawn before #warn, a button per fixable note, hidden once all is well. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paintPlatformNotes, platformHealth } from '../src/platform-note.js';

/** Just enough DOM for the strip. */
function fakeDoc() {
  const el = (tag) => {
    const e = {
      tagName: tag.toUpperCase(), id: '', hidden: false, textContent: '', className: '', dataset: {}, children: [], attrs: {}, on: {},
      setAttribute: (k, v) => (e.attrs[k] = v),
      addEventListener: (k, fn) => (e.on[k] = fn),
      replaceChildren: (...c) => (e.children = c),
      before: (n) => body.children.splice(body.children.indexOf(e), 0, n),
      prepend: (n) => e.children.unshift(n),
    };
    return e;
  };
  const body = el('body');
  const warn = el('p');
  warn.id = 'warn';
  body.children.push(warn);
  return { body, createElement: el, getElementById: (id) => body.children.find((c) => c.id === id) ?? null };
}

test('a voice failure draws a tappable note above the warning line, and clears when fixed', () => {
  const restore = globalThis.document;
  globalThis.document = fakeDoc();
  try {
    const taps = [];
    let riding = true;
    const h = platformHealth({ isRiding: () => riding, onTap: (a) => taps.push(a) });
    h.set('voice', 'failed');
    const box = document.getElementById('platform-note');
    assert.equal(document.body.children.indexOf(box), 0, 'sits before #warn');
    assert.equal(box.attrs.role, 'alert');
    assert.equal(box.children[0].tagName, 'BUTTON');
    assert.equal(box.children[0].textContent, 'Voice is off: tap to retry');
    box.children[0].on.click();
    assert.deepEqual(taps, ['voice']);
    h.set('wake', 'unsupported');
    assert.deepEqual(box.children.map((c) => c.tagName), ['BUTTON', 'P']);
    h.set('voice', 'ok');
    riding = false;
    h.set('wake', null);
    assert.equal(box.hidden, true);
    paintPlatformNotes([], () => {});
    assert.equal(box.hidden, true);
  } finally {
    globalThis.document = restore;
  }
});
