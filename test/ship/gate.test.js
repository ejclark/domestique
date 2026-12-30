/** The check a pull request has to pass (ADR 0048): the owner's rule on main asks for it by the name `test`. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const yml = readFileSync(new URL('../../.github/workflows/deploy.yml', import.meta.url), 'utf8').replace(/^\s*#.*\n/gm, '');
/** One job's text. */
const job = (name) => yml.split('\njobs:\n')[1].match(new RegExp(`^  ${name}:\\n((?:    .*\\n|\\n)+)`, 'm'))?.[1] ?? '';

test('the check is there by its name on every pull request: renamed or filtered, nothing could merge until the owner edits his rule', () => {
  assert.ok(job('test'), 'no job called test');
  const on = yml.match(/^on:\n([^]*?)^permissions:/m)[1];
  const [, types, more] = on.match(/^  pull_request:\n    types: \[(.*)\]\n(    )?/m);
  assert.deepEqual([types.split(', '), more], [['opened', 'synchronize', 'reopened', 'ready_for_review'], undefined], 'GitHub\'s own three and one more; no paths or branches: a check that never starts keeps a pull request waiting forever');
});

/** What the walk's job hands on, by the rule in the file. A step that never ran gives null, which equals '' to GitHub. */
const cleared = (owed, outcome = 'success') => new Function('steps', `return ${job('reading').match(/^      cleared: \$\{\{ (.*) \}\}$/m)[1]}`)({ walk: { outcome, outputs: { owed: owed ?? '' } } });
/** The name GitHub gives the last job, worked out by the rule in the file. @param {{owed?: string, unit?: string, e2e?: string, word?: string}} o word: what arrived, when not what was handed on */
const named = ({ owed, unit = 'success', reading = 'success', e2e = 'success', faults = 'success', home = 'success', inside = 'success', word = cleared(owed), unsaid = '' }) => new Function('needs', `return ${job('test').match(/^    name: \$\{\{ (.*) \}\}$/m)[1]}`)({ unit: { result: unit }, reading: { result: reading, outputs: { cleared: word } }, e2e: { result: e2e }, faults: { result: faults }, home: { result: home }, inside: { result: inside, outputs: { unsaid } } });
/** Does it pass? Its one step, with the results filled in. */
const passes = (o) => {
  const step = job('test').match(/- run: '(.*)'/)[1];
  assert.equal(step, NEEDED.map((j) => `[ "\${{ needs.${j}.result }}" = success ]`).join(' && '));
  return NEEDED.every((j) => (o[j] ?? 'success') === 'success');
};
const MERGE_ASKS_FOR = 'test';
const NEEDED = ['unit', 'reading', 'e2e', 'faults', 'home', 'inside'];

test('a held draft that only owes a reading passes under another name, so no merge can ever use its green (ADR 0110)', () => {
  const held = { owed: 'strength.html ride.html' };
  assert.equal(passes(held), true, 'no failure, so no mail');
  assert.notEqual(named(held), MERGE_ASKS_FOR);
  assert.match(named(held), /held.*owed/, 'and the check says what it waits for');
  for (const word of ['', null]) assert.notEqual(named({ word }), MERGE_ASKS_FOR, 'the word got lost on the way (GitHub drops one that looks like a secret): held, never cleared');
  for (const outcome of ['failure', 'cancelled', 'skipped', undefined]) assert.equal(cleared('', outcome === undefined ? null : outcome), '', `the walk ${outcome}: nobody looked`);
});

test('a draft with another one inside it that nobody spoke for is held too, and so is a run by hand, which has no text to read (ADR 0124)', () => {
  assert.notEqual(named({ unsaid: 'yes' }), MERGE_ASKS_FOR);
  assert.equal(named({ unsaid: 'yes', e2e: 'failure' }), MERGE_ASKS_FOR, 'broken goes first');
  const out = (event, unsaid) => new Function('steps', 'github', `return ${job('inside').match(/^      unsaid: \$\{\{ (.*) \}\}$/m)[1]}`)({ look: { outputs: { unsaid } } }, { event_name: event });
  assert.deepEqual([out('pull_request', null), out('pull_request', 'yes'), out('workflow_dispatch', null)], ['', 'yes', 'yes']);
});

test('a draft that is really broken is red as ever, and by the name everybody looks at, whether or not it owes a reading', () => {
  for (const owed of ['', 'strength.html']) for (const bad of ['failure', 'cancelled', 'skipped']) for (const which of NEEDED) {
    assert.deepEqual([passes({ owed, [which]: bad }), named({ owed, [which]: bad })], [false, MERGE_ASKS_FOR], `${which} ${bad}, owes "${owed}"`);
  }
});

test('a page without a reading is let by in the tests alone: whether it may go is the walk\'s word, and a merge and a ship both wait for that (ADR 0129)', () => {
  const unit = job('unit'), walk = job('reading');
  assert.match(unit, /- name: Pages that have no reading of their own\n        id: unread\n        run: \|\n          owed=\$\(node tools\/critic\/gate\.mjs --owed\)\n/, 'on a line of its own, so a crash stops the job');
  assert.match(unit, /- name: Gate\n        env:\n          CRITIC_OWED: \$\{\{ steps\.unread\.outputs\.owed \}\}\n/);
  assert.equal(yml.match(/CRITIC_OWED/g).length, 1);
  const rule = (name) => job(name).match(/^    if: (.*)$/m)[1];
  assert.equal(rule('reading'), rule('unit'), 'whenever the tests run, the walk does');
  assert.match(job('test').match(/^    needs: \[(.*)\]$/m)[1], /\breading\b/);
  assert.match(job('ship').match(/^    needs: \[(.*)\]$/m)[1], /\breading\b/);
  assert.doesNotMatch(walk, /continue-on-error|\|\| true/);
  const said = walk.match(/run: timeout \d+ node tools\/critic\/same\.mjs \$\{\{ (.*) \}\}$/m)[1];
  const word = (github) => new Function('github', `return ${said.replace('github.event.pull_request.draft', 'github.event.pull_request?.draft')}`)(github);
  assert.deepEqual([word({ event: { pull_request: { draft: true } } }), word({ event: { pull_request: { draft: false } } }), word({ event: {} })], ['--draft', '', ''], 'only a draft may owe one: ready, or on main, it is red');
  assert.equal(named({}), MERGE_ASKS_FOR, 'nothing owed: the check a merge asks for');
});

test('it runs on every branch, even when a job it needs failed, because GitHub counts a skipped check as passed', () => {
  assert.match(job('test'), /^    if: always\(\) && github\.ref != 'refs\/heads\/main'$/m);
});

test('a pull request can only read, and never goes live by itself', () => {
  assert.match(yml, /^permissions:\n  contents: read\n/m);
  for (const name of ['unit', 'e2e', 'test']) assert.doesNotMatch(job(name), /: write|secrets\.|deploy-pages/, name);
  assert.match(job('ship'), /github\.event_name != 'pull_request' && github\.ref == 'refs\/heads\/main'/);
});

test('no workflow waits for an event GitHub turns away: pull_request_target on a public repository, since Dec 2, 2026', () => {
  const dir = new URL('../../.github/workflows/', import.meta.url);
  for (const file of readdirSync(dir)) assert.doesNotMatch(readFileSync(new URL(file, dir), 'utf8').replace(/^\s*#.*\n/gm, ''), /pull_request_target/, `${file} would fail at startup every time, and nothing in it would run`);
});
