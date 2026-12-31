/**
 * build-site.sh builds from any folder into any folder: the revert drill once
 * built from a relative subfolder and handed Pages an empty site.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../..', import.meta.url));

test('build-site.sh works with relative source and output folders, and stamps the build', () => {
  const out = `domestique-build-${process.pid}`;
  try {
    execFileSync('bash', [join(repo, '.github/workflows/build-site.sh'), relative(tmpdir(), repo), out, 'abc1234def'], { cwd: tmpdir(), stdio: 'pipe' });
    const site = join(tmpdir(), out);
    assert.ok(readdirSync(join(site, 'b')).some((f) => /^run-\w+\.js$/.test(f)));
    assert.ok(existsSync(join(site, 'pulse.html')));
    assert.match(readFileSync(join(site, 'version.json'), 'utf8'), /"abc1234 /);
    assert.match(readFileSync(join(site, 'ride.html'), 'utf8'), /href="b\/ride-\w+\.css\?v=abc1234"/);
    assert.equal(JSON.parse(readFileSync(join(site, 'files.json'), 'utf8')).version, 'abc1234');
  } finally {
    rmSync(join(tmpdir(), out), { recursive: true, force: true });
  }
});

test('build-site.sh ships the intervals.icu fixtures that mock mode (?mock=icu) reads', () => {
  const out = join(tmpdir(), `domestique-build-fx-${process.pid}`);
  try {
    execFileSync('bash', [join(repo, '.github/workflows/build-site.sh'), repo, out, 'abc1234def'], { stdio: 'pipe' });
    for (const f of ['athlete.json', 'power-curve-42d.json', 'power-curve-1y.json', 'activities.json']) assert.ok(existsSync(join(out, 'test/fixtures/icu', f)), f);
    assert.match(readFileSync(join(out, 'ride.html'), 'utf8'), /src="b\/c-\w+\.js"/); // that the shim loads before app.js: bundle.test.js
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test('a way back to a commit from before the bundler is built as it was then, not through the bundler', () => {
  const dir = mkdtempSync(join(tmpdir(), 'domestique-old-'));
  try {
    mkdirSync(join(dir, 'src/.github/workflows'), { recursive: true });
    writeFileSync(join(dir, 'src/.github/workflows/build-site.sh'), 'mkdir -p "$2" && echo "apps.html $3" > "$2/as-then"\n');
    execFileSync('bash', [join(repo, '.github/workflows/build-site.sh'), join(dir, 'src'), join(dir, 'out'), 'abcdef1234']);
    assert.deepEqual(readdirSync(join(dir, 'out')), ['as-then']);
    assert.equal(readFileSync(join(dir, 'out/as-then'), 'utf8'), 'apps.html abcdef1234\n');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
