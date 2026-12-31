/** The library's plain button (src/part-action.js): exactly the HTML it is given, with its name on it. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { action } from '../../src/part-action.js';

test('it writes what it is given, in that order, and says which part it is', () => {
  assert.equal(action('Try again', { class: 'dv-go', 'data-do': 'copy', type: 'button' }), '<button class="dv-go" data-do="copy" type="button" data-part="atom.action">Try again</button>');
});

test('disabled is there or not; aria and data say true and false in words; 0 and an empty value are values', () => {
  assert.equal(action('Back', { disabled: true }), '<button disabled data-part="atom.action">Back</button>');
  assert.equal(action('Back', { disabled: false, id: undefined, name: null }), '<button data-part="atom.action">Back</button>');
  assert.equal(action('Open', { 'aria-expanded': false, 'data-n': 0, 'data-open': '', 'data-on': true }), '<button aria-expanded="false" data-n="0" data-open="" data-on="true" data-part="atom.action">Open</button>');
});

test('a button without a type stays one without, so it still sends its form', () => {
  assert.doesNotMatch(action('Save'), /type=/);
});
