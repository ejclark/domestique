/**
 * Per-part doc pages and llms.txt (tools/parts/docs.mjs) are generated from
 * the catalogue, so they must be in step with it on disk, say what the
 * catalogue says, and list every piece once. A catalogue change without
 * regenerating fails here with the command that fixes it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { check, write, generate, closest, codeOf } from '../../tools/parts/docs.mjs';
import { CATALOG } from '../../src/part-catalog.js';
import { DATA } from '../../src/parts.js';

const FIX = 'npm run parts:docs -- --write';

test('every piece has a page on disk, in step with the catalogue', () => {
  for (const id of Object.keys(CATALOG)) assert.ok(existsSync(`docs/parts/${id}.md`), `docs/parts/${id}.md missing: run ${FIX}`);
  const problems = check();
  assert.deepEqual(problems, [], `parts docs out of step with the catalogue (${problems.join('; ')}): run ${FIX}`);
});

test('--check passes in step, and names a changed page, a missing page and a stale page', () => {
  const root = mkdtempSync(join(tmpdir(), 'parts-docs-'));
  try {
    write(root);
    assert.deepEqual(check(root), []);
    const page = join(root, 'docs/parts/gauge.power.md');
    writeFileSync(page, readFileSync(page, 'utf8') + 'hand edit\n');
    rmSync(join(root, 'docs/parts/gauge.hr.md'));
    writeFileSync(join(root, 'docs/parts/gauge.gone.md'), '# gone\n');
    assert.deepEqual(check(root).sort(), ['missing docs/parts/gauge.hr.md', 'no such part docs/parts/gauge.gone.md', 'stale docs/parts/gauge.power.md']);
    const { removed } = write(root);
    assert.deepEqual(removed, ['docs/parts/gauge.gone.md'], '--write deletes pages for pieces that no longer exist');
    assert.deepEqual(check(root), []);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('the power gauge page leads with its question and says what it reads, its default and what it is built from', () => {
  // expected values come from the catalogue, so another builder's wording change can't turn this red
  const p = CATALOG['gauge.power'];
  const lines = generate().get('docs/parts/gauge.power.md').split('\n');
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
  assert.ok(lines.some((l) => l.startsWith('- [cluster.effort-now](cluster.effort-now.md): ')), 'Used in');
  assert.ok(lines.includes(`draw('gauge.power', mockData('on'), { variant: '${p.default}' }) // returns HTML`));
  assert.ok(lines.includes('- Colour comes only from theme tokens, by job: `npm run parts:tokens -- --text`'), 'colours point to the token registry, not to CSS');
});

test('an atom page shows its arguments and draws with one of them', () => {
  const page = generate().get('docs/parts/atom.number.md');
  assert.match(page, /- code: src\/part-atoms\.js \(ATOMS\)/);
  assert.match(page, /draw\('atom\.number', \{"value":192,"unit":"W","m":"power"\}, \{ variant: 'inline' \}\)/);
});

test('each piece is found in the module that defines it', () => {
  assert.equal(codeOf('cluster.trace'), 'src/part-templates.js (BESPOKE)');
  assert.equal(codeOf('screen.ride'), 'src/part-clusters.js (SCREENS)');
  assert.equal(codeOf('no.such'), 'unknown');
});

test('llms.txt links every piece exactly once, with its question', () => {
  const txt = readFileSync('llms.txt', 'utf8');
  assert.equal(txt.split('\n')[0], '# Domestique');
  assert.match(txt, /^> /m, 'a one-paragraph summary');
  for (const [id, p] of Object.entries(CATALOG)) {
    const hits = txt.split('\n').filter((l) => l.includes(`(docs/parts/${id}.md)`));
    assert.equal(hits.length, 1, `${id} listed ${hits.length} times`);
    assert.ok(hits[0].endsWith(p.question), `${id} line ends with its question`);
  }
  assert.match(txt, /- `npm run info`: /, 'commands come from npm run info, so a new script never stales llms.txt');
  assert.doesNotMatch(txt, /npm run e2e/, 'no script list copied from package.json');
});

test('the command prints a known piece (exit 0) and refuses an unknown one with the closest ids (exit 1)', () => {
  const ok = execFileSync(process.execPath, ['tools/parts/docs.mjs', 'gauge.power'], { encoding: 'utf8' });
  assert.equal(ok, generate().get('docs/parts/gauge.power.md'));
  const bad = spawnSync(process.execPath, ['tools/parts/docs.mjs', 'gauge.powr'], { encoding: 'utf8' });
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /no part "gauge\.powr"; closest: gauge\.power/);
  assert.equal(closest('gauge.power')[0], 'gauge.power', 'an exact id is its own closest');
});
