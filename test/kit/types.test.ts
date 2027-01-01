/** What the type checker refuses for the kit's parts, so no test of ours has to read the code for it (ADR 0154). Each line is a mistake that somebody made or could make, and the checker has to stop it. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tsc } from '../../tools/types/check.mts';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const LIES = {
  'a button that says nothing of what it does': "action('Forget these')",
  'values, and still nothing of what it does': "action('Forget these', { type: 'button' })",
  'a word nobody knows': "action('Forget these', { does: 'forget' })",
  'a word nobody knows, on an element': "actionNode('Forget these', { does: 'forget' })",
  'a word that every object has': "action('Forget these', { does: 'toString' })",
  'a word from a wider value': "action('Forget these', { does: String(1) })",
  'pressed, on a button that only opens': "action('How it works', { does: 'open', 'aria-pressed': 'true' })",
  'the name of another button': "action('Next day', { does: 'open', 'aria-label': 'Delete the plan' })",
  'open written by hand': "action('See it', { does: 'open', 'aria-expanded': 'false' })",
  'open that is a word': "action('See it', { does: 'open', open: 'false' })",
  'dressed as something else': "action('Louder', { does: 'run', role: 'switch' })",
  'another part\'s name': "action('Louder', { does: 'run', 'data-part': 'atom.number' })",
  'a hold that changes a thing nobody knows': "holdToRepeat(btn, btn, { turns: 'colour', name: (w) => w, shows: 'x', step() {} })",
  'a hold with no name': "holdToRepeat(btn, btn, { turns: 'weight', shows: 'x', step() {} })",
  'a line of a kind the coach doesn\'t have': "coach.say('Go', 'shout')",
  'a sound nobody made': "chime('gong')",
  'a buzz nobody made': "buzz('zap')",
};
const FINE = ["action('See it', { does: 'open', open: false, class: 'a', 'data-n': 1, disabled: true, id: undefined, about: ' now' })", "actionNode('Go', { does: 'run' }, () => {})", "coach.say('Go', 'step')", "chime('go')", 'buzz(null)'];

test('the checker stops each of these, and nothing that is fine', () => {
  const dir = mkdtempSync(join(ROOT, 'node_modules/.lies-')), at = join(dir, 'lies.ts');
  try {
    const lines = ['import { action, actionNode } from "../../src/kit/press/button.ts"; import { holdToRepeat } from "../../src/kit/hold/repeat.ts"; import type { Director } from "../../src/director.ts"; import { chime } from "../../src/voice.ts"; import { buzz } from "../../src/haptics.ts"; declare const btn: HTMLButtonElement, coach: Director;', ...Object.values(LIES), ...FINE];
    writeFileSync(at, lines.join(';\n'));
    const { stdout } = spawnSync(process.execPath, [tsc(), at, '--ignoreConfig', '--noEmit', '--pretty', 'false', '--target', 'esnext', '--module', 'nodenext', '--allowImportingTsExtensions', '--skipLibCheck', '--strict', 'false', '--types', 'node'], { cwd: ROOT, encoding: 'utf8' });
    const hit = new Set([...stdout.matchAll(/lies\.ts\((\d+),/g)].map((m) => Number(m[1])));
    assert.deepEqual(Object.keys(LIES).filter((_, i) => !hit.has(i + 2)), [], 'the checker lets these through');
    assert.deepEqual(FINE.filter((_, i) => hit.has(i + 2 + Object.keys(LIES).length)), [], `the checker refuses these, which are fine: ${stdout.split('\n').filter((l) => l.includes('lies.ts')).slice(-3).join('\n')}`);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
