/** The check a pull request has to pass (ADR 0048): the owner's rule on main asks for it by the name `test`. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const yml = readFileSync(new URL('../../.github/workflows/deploy.yml', import.meta.url), 'utf8').replace(/^\s*#.*\n/gm, '');
/** One job's text. */
const job = (name) => yml.split('\njobs:\n')[1].match(new RegExp(`^  ${name}:\\n((?:    .*\\n|\\n)+)`, 'm'))?.[1] ?? '';

test('the check is there by its name on every pull request: renamed or filtered, nothing could merge until the owner edits his rule', () => {
  assert.ok(job('test'), 'no job called test');
  assert.doesNotMatch(job('test'), /^    name:/m, 'a name would replace the one the rule asks for');
  const on = yml.match(/^on:\n([^]*?)^permissions:/m)[1];
  assert.match(on, /^  pull_request:\n(?!    )/m, 'no paths, branches or types: a check that never starts keeps a pull request waiting forever');
});

test('it runs on every branch, even when a job it needs failed, because GitHub counts a skipped check as passed', () => {
  assert.match(job('test'), /^    if: always\(\) && github\.ref != 'refs\/heads\/main'$/m);
});

test('a pull request can only read, and never goes live by itself', () => {
  assert.match(yml, /^permissions:\n  contents: read\n/m);
  for (const name of ['unit', 'e2e', 'test']) assert.doesNotMatch(job(name), /: write|secrets\.|deploy-pages/, name);
  assert.match(job('ship'), /github\.event_name != 'pull_request' && github\.ref == 'refs\/heads\/main'/);
});
