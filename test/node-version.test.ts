import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { files } from '../tools/ci/files.mts';

const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('mise.toml alone names the exact Node: what the release checks and package.json say goes with it', () => {
  const pin = read('mise.toml').match(/^node = "(\d+)\.(\d+)\.\d+"$/m);
  assert.ok(pin, 'mise.toml names one exact Node');
  const [major, minor] = pin.slice(1).map(Number);
  const said = files(/^\.github\/workflows\/.*\.yml$/).flatMap((f) => [...read(f).matchAll(/node-version: *(.+)/g)].map((m) => `${f} ${m[1].trim()}`));
  assert.ok(said.length, 'the release checks name a Node');
  assert.deepEqual(said.filter((s) => s.split(' ')[1] !== `${major}`), [], `mise.toml says Node ${major}`);
  const least = JSON.parse(read('package.json')).engines.node.match(/^>=(\d+)\.(\d+)$/).slice(1).map(Number);
  assert.ok(major > least[0] || (major === least[0] && minor >= least[1]), 'no older than package.json asks for');
});
