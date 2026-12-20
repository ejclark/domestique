/**
 * Per-part doc pages (tools/parts/docs.mjs) print on demand from the
 * catalogue, so a catalogue change needs no regenerate step; llms.txt is a
 * short static index whose links must all resolve.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { pageFor, listText, closest, codeOf } from '../../tools/parts/docs.mjs';
import { catalogJson } from '../../tools/parts/catalog.mjs';
import { CATALOG } from '../../src/part-catalog.js';
import { DATA } from '../../src/parts.js';


test('the power gauge page leads with its question and says what it reads, its default and what it is built from', () => {
  // expected values come from the catalogue, so another builder's wording change can't turn this red
  const p = CATALOG['gauge.power'];
  const lines = pageFor(catalogJson().find((x) => x.id === 'gauge.power')).split('\n');
  assert.equal(lines[0], `# ${p.title} (\`gauge.power\`)`);
  assert.equal(lines[2], `Answers the rider's question: ${p.question}`);
  assert.ok(lines.includes(`- level: ${p.level}`));
  assert.ok(lines.includes('- code: src/part-gauges.js (GAUGES)'));
  assert.ok(lines.includes(`- ${p.default}: ${p.variants[p.default].label} (default)`));
  const other = Object.keys(p.variants).find((v) => v !== p.default);
  assert.ok(lines.includes(`- ${other}: ${p.variants[other].label}`), 'a non-default variant carries no default mark');
  const d = DATA['live.power'];
  assert.ok(lines.includes(`- live.power (${d.unit}): ${d.what}. From ${d.from}.`));
  assert.ok(lines.some((l) => /[├└]── atom\.state {2}/.test(l)), 'Built from tree');
  assert.ok(lines.some((l) => l.startsWith('- cluster.effort-now: ')), 'Used in');
  assert.ok(lines.includes(`draw('gauge.power', mockData('on'), { variant: '${p.default}' }) // returns HTML`));
  assert.ok(lines.includes('- Colour comes only from theme tokens, by job: `npm run parts:tokens -- --text`'), 'colours point to the token registry, not to CSS');
});

test('an atom page shows its arguments and draws with one of them', () => {
  const page = pageFor(catalogJson().find((x) => x.id === 'atom.number'));
  assert.match(page, /- code: src\/part-atoms\.js \(ATOMS\)/);
  assert.match(page, /draw\('atom\.number', \{"value":192,"unit":"W","m":"power"\}, \{ variant: 'inline' \}\)/);
});

test('each piece is found in the module that defines it', () => {
  assert.equal(codeOf('cluster.trace'), 'src/part-templates.js (BESPOKE)');
  assert.equal(codeOf('screen.ride'), 'src/part-clusters.js (SCREENS)');
  assert.equal(codeOf('no.such'), 'unknown');
});

test('--list names every piece once with its question, and llms.txt links only files that exist', () => {
  const lines = listText().split('\n');
  for (const [id, p] of Object.entries(CATALOG)) {
    const hits = lines.filter((l) => l.startsWith(`${id}  `));
    assert.equal(hits.length, 1, `${id} listed ${hits.length} times`);
    assert.ok(hits[0].endsWith(p.question), `${id} ends with its question`);
  }
  const txt = readFileSync('llms.txt', 'utf8');
  assert.equal(txt.split('\n')[0], '# Domestique');
  const links = [...txt.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]);
  assert.ok(links.length >= 5);
  for (const l of links) assert.ok(existsSync(l), `llms.txt links ${l}, which exists`);
  assert.doesNotMatch(txt, /docs\/parts\//, 'no committed part pages to go stale');
});

test('the command prints a known piece (exit 0) and refuses an unknown one with the closest ids (exit 1)', () => {
  const ok = execFileSync(process.execPath, ['tools/parts/docs.mjs', 'gauge.power'], { encoding: 'utf8' });
  assert.equal(ok, pageFor(catalogJson().find((x) => x.id === 'gauge.power')));
  const bad = spawnSync(process.execPath, ['tools/parts/docs.mjs', 'gauge.powr'], { encoding: 'utf8' });
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /no part "gauge\.powr"; closest: gauge\.power/);
  assert.equal(closest('gauge.power')[0], 'gauge.power', 'an exact id is its own closest');
});
