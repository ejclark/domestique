import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STRENGTH_SOURCES, STRENGTH_CUES } from '../../src/strength/sources.ts';

test('every strength cue names a source with a link and a note', () => {
  for (const [cue, id] of Object.entries(STRENGTH_CUES)) {
    const s = STRENGTH_SOURCES[id];
    assert.ok(s, `${cue} → ${id}`);
    assert.match(s.url, /^https:\/\//);
    assert.ok(s.note.length > 40);
  }
});

test('every source in the list is used by some cue', () => {
  const used = new Set(Object.values(STRENGTH_CUES));
  for (const id of Object.keys(STRENGTH_SOURCES)) assert.ok(used.has(id), id);
});

test('each strength module that states a rule names its source id in its header', () => {
  const dir = new URL('../../src/strength/', import.meta.url);
  const need = {
    progression: ['double-progression', 'rir-accuracy', 'maxed-load', 'harder-variant', 'add-set'],
    planner: ['rest-interval', 'supersets', 'warm-up'],
    program: ['weekly-sets', 'indirect-half', 'frequency', 'superset-pairs', 'variation', 'lean-phase', 'short-day'],
    library: ['dumbbell-steps', 'ez-bar-weight', 'leg-attachment'],
  };
  for (const [f, ids] of Object.entries(need)) for (const id of ids) assert.match(readFileSync(new URL(`${f}.ts`, dir), 'utf8'), new RegExp(id), `${f} cites ${id}`);
});
