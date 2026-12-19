/**
 * The catalogue as data for agents (tools/parts/catalog.mjs) must say the
 * same as the gallery: every piece, its question, its variants and every
 * key it reads with that key's meaning, and a picks line changes what it
 * says each piece draws.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { catalogJson } from '../../tools/parts/catalog.mjs';
import { CATALOG } from '../../src/part-catalog.js';
import { encode } from '../../src/part-picks.js';

test('every piece is in the JSON with its question, variants and the meaning of each key it reads', () => {
  const all = catalogJson();
  assert.equal(all.length, Object.keys(CATALOG).length);
  const hrv = all.find((p) => p.id === 'gauge.hrv');
  assert.ok(hrv.question);
  assert.ok(hrv.variants.some((v) => v.name === 'bar'));
  assert.ok(hrv.reads.every((r) => r.key && r.what), 'each read carries its meaning');
  assert.ok(catalogJson({ level: 'molecule' }).every((p) => p.level === 'molecule'));
});

test('a copied picks line changes what each piece draws, from the command line too', () => {
  const line = encode({ 'gauge.hrv': 'arc' }, []);
  assert.equal(catalogJson({ picks: { 'gauge.hrv': 'arc' } }).find((p) => p.id === 'gauge.hrv').draws, 'arc');
  const out = JSON.parse(execFileSync(process.execPath, ['tools/parts/catalog.mjs', '--level', 'molecule', '--picks', line], { encoding: 'utf8' }));
  assert.equal(out.find((p) => p.id === 'gauge.hrv').draws, 'arc');
});
