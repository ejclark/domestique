/**
 * The eval tools read any task bank in the frozen bank's format with
 * --bank (tools/ux-eval/bank.mjs), so a bank kept outside the repo is
 * measured the same way; the default stays test/ux/tasks.json.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { bankPath, loadBank, positionals, DEFAULT_BANK } from '../../tools/ux-eval/bank.mjs';

const tool = (name) => new URL(`../../tools/ux-eval/${name}`, import.meta.url).pathname;
const dir = mkdtempSync(join(tmpdir(), 'bank-'));
const bank = {
  personas: { p: 'You ride sometimes.' },
  tasks: [{ id: 'x-01', area: 'start', where: 'Start screen, nothing connected', persona: 'p', screen: 'start', state: { profile: 'new', hr: 'live' }, question: 'What do I press first?', key: '', evidence: [['Preflight']], must: [['connect']] }],
};
const file = join(dir, 'tasks.json');
writeFileSync(file, JSON.stringify(bank));

test('bankPath defaults to the frozen bank and resolves --bank from the current directory', () => {
  assert.equal(bankPath([]), DEFAULT_BANK);
  assert.ok(DEFAULT_BANK.endsWith('test/ux/tasks.json'));
  assert.equal(bankPath(['--ids', 'a', '--bank', 'some/t.json']), resolve('some/t.json'));
  assert.throws(() => bankPath(['--bank']), /needs a path/);
  assert.throws(() => bankPath(['--bank', '--dry']), /needs a path/);
});

test('loadBank reads a bank and refuses a file that is not one', () => {
  assert.equal(loadBank(file).tasks[0].id, 'x-01');
  assert.ok(loadBank().tasks.length >= 30);
  const bad = join(dir, 'bad.json');
  writeFileSync(bad, '{"tasks": []}');
  assert.throws(() => loadBank(bad), /not a task bank/);
});

test('positionals skip option values, so --bank before the answers file still works', () => {
  assert.deepEqual(positionals(['--bank', 'b.json', 'answers.json', '--dry']), ['answers.json']);
  assert.deepEqual(positionals(['answers.json', '--commit', 'abc', '--date', '2026-12-19']), ['answers.json']);
});

test('render, evidence and score all read the bank named by --bank', () => {
  const out = join(dir, 'out');
  execFileSync('node', [tool('render.mjs'), '--bank', file, '--out', out, '--batch', '5']);
  assert.deepEqual(readdirSync(out).sort(), ['batch-1.md', 'x-01.md']);
  assert.match(readFileSync(join(out, 'x-01.md'), 'utf8'), /What do I press first\?/);
  assert.match(execFileSync('node', [tool('evidence.mjs'), '--bank', file]).toString(), /Answer on screen: 1\/1/);
  const answers = join(dir, 'answers.json');
  writeFileSync(answers, JSON.stringify([{ id: 'x-01', answer: 'Connect the strap', ease: 6 }]));
  const score = execFileSync('node', [tool('score.mjs'), '--bank', file, answers, '--dry', '--commit', 'abc1234']).toString();
  assert.match(score, /Task success 100% \(1\/1, 95% CI/);
});
