/** Tests for the persona audit's measuring tools (tools/audit/vision.mjs). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { arcmin, fontFor, contrast, deltaE, simulate } from '../tools/audit/vision.mjs';

test('contrast matches WCAG: black on white is 21, a color on itself is 1', () => {
  assert.equal(Math.round(contrast('#000000', '#ffffff')), 21);
  assert.equal(contrast('#3a6e00', '#3a6e00'), 1);
});

test('visual angle and font size are inverses', () => {
  const px = fontFor(16, 750);
  assert.ok(Math.abs(arcmin(px, 750) - 16) < 1e-9);
  assert.ok(arcmin(20, 600) > arcmin(20, 750), 'farther looks smaller');
});

test('red and green collapse for deutan vision but not for normal vision', () => {
  const normal = deltaE('#ff0000', '#00aa00');
  const deutan = deltaE(simulate('#ff0000', 'deutan'), simulate('#00aa00', 'deutan'));
  assert.ok(deutan < normal / 2, `${deutan} vs ${normal}`);
  assert.equal(simulate('#808080', 'normal'), '#808080');
});
