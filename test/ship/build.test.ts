/**
 * build-site.sh builds from any folder into any folder: the revert drill once
 * built from a relative subfolder and handed Pages an empty site.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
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
    assert.ok(readdirSync(join(site, 'b')).some((f) => /^run-\w+\.[jt]s$/.test(f)));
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
    assert.match(readFileSync(join(out, 'ride.html'), 'utf8'), /src="b\/c-\w+\.[jt]s"/); // that the shim loads before app.ts: bundle.test.ts
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test('a way back is built as it was then, with its own tools, a commit with a bundler too', () => {
  const dir = mkdtempSync(join(tmpdir(), 'domestique-old-'));
  try {
    mkdirSync(join(dir, 'src/.github/workflows'), { recursive: true });
    writeFileSync(join(dir, 'src/.github/workflows/build-site.sh'), 'mkdir -p "$2" && echo "apps.html $3" > "$2/as-then" # tools/bundle\n');
    execFileSync('bash', [join(repo, '.github/workflows/build-site.sh'), join(dir, 'src'), join(dir, 'out'), 'abcdef1234']);
    assert.deepEqual(readdirSync(join(dir, 'out')), ['as-then']);
    assert.equal(readFileSync(join(dir, 'out/as-then'), 'utf8'), 'apps.html abcdef1234\n');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('a release that can not be bundled stops; only a way back goes out as it is written', () => {
  const dir = mkdtempSync(join(tmpdir(), 'domestique-no-npm-')), build = (out, env) => spawnSync('bash', [join(repo, '.github/workflows/build-site.sh'), repo, join(dir, out), 'abcdef1234'], {
    encoding: 'utf8', env: { ...process.env, HOME: dir, npm_config_cache: join(dir, 'npm'), npm_config_registry: 'http://127.0.0.1:9/', npm_config_fetch_retries: '0', WAY_BACK: '', ...env } }); // no bundler here yet, and nobody to get it from
  try {
    const release = build('release', {}); assert.notEqual(release.status, 0); assert.match(release.stderr, /NOT bundled/);
    assert.ok(!existsSync(join(dir, 'release/files.json')), 'nothing to hand to Pages');
    const back = build('back', { WAY_BACK: '1' }); assert.equal(back.status, 0, back.stderr);
    assert.ok(existsSync(join(dir, 'back/src/app.js')) && existsSync(join(dir, 'back/files.json')));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('the release tells its build when it is a way back, and only then', () => {
  const yml = readFileSync(join(repo, '.github/workflows/deploy.yml'), 'utf8');
  assert.match(yml, /WAY_BACK: \$\{\{ inputs\.sha \}\}/); assert.match(yml, /WAY_BACK=1 \.github\/workflows\/build-site\.sh _green /); assert.equal(yml.match(/WAY_BACK/g).length, 2);
});
