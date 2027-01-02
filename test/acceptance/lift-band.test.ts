/**
 * The lifter's question: "what is this, and what do I go and get?" Key: the medium band, in the same words wherever it stands, with no drawing that
 * has to be guessed (the owner, Jan 2: "The band icon is an unknown"). On one screen it said "medium" and "Light" of the same band.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSvg } from '../../src/strength/load-ui.ts';
import { shortLoad } from '../../src/strength/front.ts';
import { weightText } from '../../src/strength/words.ts';
import { EXERCISES } from '../../src/strength/library.ts';

for (const [weight, name] of [[1, 'medium band'], [2, 'heavy band'], [3, 'both bands']] as [number, string][]) {
  test(`band ${weight} is the ${name} everywhere, in words alone`, () => {
    const svg = loadSvg({ load: 'band', weight });
    assert.equal(svg.replace(/<[^>]*>/g, ''), name);
    assert.doesNotMatch(svg, /<(rect|path|circle|g)\b/, 'no shape to guess at');
    assert.equal(weightText({ load: 'band', weight }), name);
    assert.equal(shortLoad({ load: 'band', weight }), name.split(' ')[0], 'under the small picture of it, where six lifts share a phone: the same name, short');
  });
}

test('the warm-up asks for the band by the name it has', () => {
  const { lb, line } = EXERCISES['band-pull-apart'].easy ?? {};
  assert.ok(line?.toLowerCase().startsWith(weightText({ load: 'band', weight: lb })));
});
