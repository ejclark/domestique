/**
 * Every stylesheet the page links is copied by the deploy (story.css once wasn't),
 * and gets the build stamp (.github/workflows/build-site.sh, which deploy.yml runs), so a stream can add its own sheet without editing the workflow.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('the deploy copies every local stylesheet the ride page and the list link', () => {
  const html = ['ride.html', 'index.html'].map((f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')).join('');
  const yml = readFileSync(new URL('../.github/workflows/build-site.sh', import.meta.url), 'utf8');
  const copied = yml.split('\n').find((l) => l.includes('cp -r index.html')) ?? '';
  const linked = [...html.matchAll(/href="([a-z0-9-]+\.css)"/g)].map((m) => m[1]);
  assert.ok(linked.length > 5);
  const words = copied.split(/\s+/);
  for (const css of linked) assert.ok(words.includes('*.css') || words.includes(css), `${css} is linked but not deployed`);
});

test('the build stamp matches sheet names with digits and hyphens', () => {
  const yml = readFileSync(new URL('../.github/workflows/build-site.sh', import.meta.url), 'utf8');
  assert.match(yml, /href=\\"\(\[a-z0-9-\]\+\\\.css\)\\"/);
});
