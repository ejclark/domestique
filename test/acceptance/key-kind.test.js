/**
 * Eric pasted his Claude key into the intervals.icu box (Dec 21). It was kept and sent to the wrong company, his Garmin
 * key was replaced, and the coach stayed deaf all evening. The rider's question: did I put it in the right place?
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { isClaudeKey, notForIcu, notForClaude } from '../../src/key-kind.js';

const CLAUDE = 'sk-ant-made_up-NOT-REAL'; // made up; no real key ever goes in a test
const ICU = 'madeup0notarealkey0000';

test('each box turns down the other kind of key, and says where it goes', () => {
  assert.equal(isClaudeKey(` ${CLAUDE} `), true); assert.equal(isClaudeKey(ICU), false); assert.equal(isClaudeKey(null), false);
  assert.match(notForIcu(CLAUDE), /wasn't kept or sent.*Talk to the coach/); assert.equal(notForIcu(ICU), null); assert.equal(notForIcu(''), null);
  assert.match(notForClaude(ICU), /start with sk-ant-/); assert.equal(notForClaude(CLAUDE), null);
  for (const t of [notForIcu(CLAUDE), notForClaude(ICU)]) assert.ok(!t.includes(CLAUDE) && !t.includes(ICU), 'the words never hold the key');
});
