/** Every default cue names a source; unsourced rules stay in Lab (Eric, Dec 19). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SOURCES, CUES, UNSOURCED } from '../src/sources.js';
import { SOURCED } from '../src/zone-style.js';
import { EXPERIMENTS } from '../src/lab-state.js';

test('every cue points at a real source with a page and a note', () => {
  for (const [cue, id] of Object.entries({ ...CUES, ...Object.fromEntries(Object.entries(SOURCED).map(([k, v]) => [`zone-style ${k}`, v])) })) {
    const s = SOURCES[id];
    assert.ok(s, `${cue} names no source`);
    assert.match(s.url, /^https:\/\//, `${cue} source has no page`);
    assert.ok(s.note.length > 20, `${cue} source has no note`);
  }
});

test('unsourced coaching rules are Lab experiments, off by default', () => {
  const ids = new Set(EXPERIMENTS.map((e) => e.id));
  for (const id of Object.keys(UNSOURCED)) assert.ok(ids.has(id), `${id} ships outside Lab with no source`);
});

test('no default words promise what we cannot back', () => {
  // the blurbs and lines a rider sees before Lab is on
  const files = ['src/plan.js', 'src/zone-style.js', 'src/start-steps.js', 'src/story.js'];
  return import('node:fs').then(({ readFileSync }) => {
    for (const f of files) {
      const s = readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
      for (const claim of [/Lifts your FTP/, /Raises your ceiling/, /cool down/, /Builds endurance/]) assert.doesNotMatch(s, claim, `${f}: ${claim}`);
    }
  });
});
