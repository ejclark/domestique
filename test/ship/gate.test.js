/** The pull request gate (gate.yml, ADR 0048): one check name on every pull request, that can't pass by being skipped. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/** A workflow's text without its comments. */
const yml = (name) => readFileSync(new URL(`../../.github/workflows/${name}.yml`, import.meta.url), 'utf8').replace(/^\s*#.*\n/gm, '').replace(/ # .*$/gm, '');
const on = (text) => text.match(/^on:\n([^]*?)^permissions:/m)[1];
const gate = yml('gate');

test('the gate runs on every pull request, again when a draft turns ready, and on nothing else', () => {
  assert.deepEqual([...on(gate).matchAll(/^ {2}(\w+):/gm)].map((m) => m[1]), ['pull_request']);
  assert.match(on(gate), /types: \[opened, synchronize, reopened, ready_for_review\]/);
  assert.doesNotMatch(on(gate), /paths|branches/, 'a filtered required check never starts, and the pull request waits forever');
});

test('its one job is called gate, always runs, and no step may fail quietly', () => {
  const jobs = [...gate.split(/^jobs:\n/m)[1].matchAll(/^ {2}([\w-]+):\n/gm)].map((m) => m[1]);
  assert.deepEqual(jobs, ['gate'], 'the rule on main names this job');
  assert.doesNotMatch(gate, /^ {4}(name|if):/m, 'a skipped job counts as passed');
  assert.doesNotMatch(gate, /continue-on-error|\|\| true/);
  assert.match(gate, /bash -eo pipefail/, 'a red npm test stops the step though its output is piped');
});

test('the gate can only read, and nothing in it merges, approves or publishes', () => {
  assert.match(gate, /^permissions:\n {2}contents: read\n/m);
  assert.doesNotMatch(gate, /: write|secrets\.|merge|approve|deploy-pages/);
});

test('shipping starts from main only, never from a pull request', () => {
  assert.doesNotMatch(on(yml('deploy')), /pull_request/);
  assert.match(yml('deploy'), /if: github\.ref == 'refs\/heads\/main'/);
});
