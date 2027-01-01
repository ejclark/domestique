/** Docs-only pushes skip the deploy, code pushes always ship, doubt ships (docs/adr/0009). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decide, isDocsPath } from '../../tools/ci/deploy-filter.mts';

const ahead = (...names) => ({ status: 'ahead', files: names.map((filename) => ({ filename })) });

test('docs, metrics, the agent kit and Markdown are docs-only; site files are not', () => {
  for (const p of ['docs/adr/0001-ship-safety.md', 'metrics/ci.jsonl', '.claude/skills/parts/SKILL.md', '.claude-plugin/marketplace.json', 'CLAUDE.md', 'LESSONS.md', 'test/lessons/kit/press.ts', 'src/notes.md']) assert.ok(isDocsPath(p), p);
  for (const p of ['src/app.ts', 'index.html', 'ride.html', 'styles.css', 'sw.ts', 'test/fixtures/icu/curve.json', '.github/workflows/deploy.yml', 'package.json', 'tools/ci/deploy-filter.mts', 'docs.html']) assert.ok(!isDocsPath(p), p);
});

test('a push with only docs changes since live skips the deploy', () => {
  const d = decide('abc1234', ahead('docs/ship-safety.md', 'metrics/ci.jsonl', 'CLAUDE.md'));
  assert.equal(d.deploy, false);
});

test('one site file among docs ships, and the reason names it', () => {
  const d = decide('abc1234', ahead('docs/a.md', 'src/app.ts'));
  assert.equal(d.deploy, true);
  assert.match(d.reason, /src\/app\.[jt]s/);
});

test('a rename out of the site counts as a site change', () => {
  assert.equal(decide('abc1234', { status: 'ahead', files: [{ filename: 'docs/old.js', previous_filename: 'src/old.js' }] }).deploy, true);
});

test('any doubt ships: unknown live, failed or non-fast-forward compare, empty or truncated list', () => {
  assert.equal(decide(null, ahead('docs/a.md')).deploy, true);
  assert.equal(decide('abc1234', null).deploy, true);
  for (const status of ['behind', 'diverged', 'identical']) assert.equal(decide('abc1234', { ...ahead('docs/a.md'), status }).deploy, true, status);
  assert.equal(decide('abc1234', ahead()).deploy, true);
  assert.equal(decide('abc1234', ahead(...Array.from({ length: 300 }, (_, i) => `docs/${i}.md`))).deploy, true);
});

test('deploy.yml gates build, upload, deploy and smoke on the plan; tests always run', () => {
  const yml = readFileSync(new URL('../../.github/workflows/deploy.yml', import.meta.url), 'utf8');
  const steps = yml.split(/\n      - /).slice(1);
  const step = (re) => steps.find((s) => re.test(s)) ?? '';
  const plan = step(/name: Plan/);
  assert.match(plan, /if: github\.event_name == 'push'/, 'plan only filters pushes; rollbacks and drills always deploy');
  assert.match(plan, /continue-on-error: true/, 'a broken filter must not block a ship');
  const gated = /if: steps\.plan\.outputs\.deploy != 'false'/;
  for (const re of [/name: Build site/, /upload-pages-artifact[^]*path: _site(?!_)/, /name: Deploy\n/, /name: Smoke\n/]) assert.match(step(re), gated, String(re));
  assert.ok(yml.indexOf('name: Gate') < yml.indexOf('\n  ship:') && yml.indexOf('name: Gate') > 0, 'the tests are a job before the ship');
  assert.doesNotMatch(yml.split('\n  ship:')[0], /steps\.plan/, 'tests run on every push');
});
