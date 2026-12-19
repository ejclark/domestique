/**
 * build-site.sh builds from any folder into any folder: the revert drill once
 * built from a relative subfolder and handed Pages an empty site.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../..', import.meta.url));

test('build-site.sh works with relative source and output folders, and stamps the build', () => {
  const out = `domestique-build-${process.pid}`;
  try {
    execFileSync('bash', [join(repo, '.github/workflows/build-site.sh'), relative(tmpdir(), repo), out, 'abc1234def'], { cwd: tmpdir(), stdio: 'pipe' });
    const site = join(tmpdir(), out);
    assert.ok(existsSync(join(site, 'src/app.js')));
    assert.ok(existsSync(join(site, 'pulse.html')));
    assert.match(readFileSync(join(site, 'version.json'), 'utf8'), /"abc1234 /);
    assert.match(readFileSync(join(site, 'index.html'), 'utf8'), /src="src\/smoke\.js\?v=abc1234"/);
  } finally {
    rmSync(join(tmpdir(), out), { recursive: true, force: true });
  }
});
