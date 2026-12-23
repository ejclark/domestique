/** ADR 0070: the plugin that carries our helpers into cloud jobs lists every one of them, from the one place they live. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const json = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const [plugin] = json('.claude-plugin/marketplace.json').plugins;
const manifest = json(join(plugin.source, '.claude-plugin/plugin.json'));

test('the marketplace and the plugin agree on the name, which the helpers are called by', () => {
  assert.equal(plugin.name, 'domestique');
  assert.equal(manifest.name, plugin.name);
  assert.match(readFileSync(join(ROOT, 'CLAUDE.md'), 'utf8'), /`domestique:<name>`/);
});

test('every helper in the repo is in the plugin, none is named that is gone, and each keeps its tool limit', () => {
  const files = readdirSync(join(ROOT, '.claude/agents')).filter((f) => f.endsWith('.md')).map((f) => `./${f}`);
  assert.deepEqual([...manifest.agents].sort(), files.sort());
  for (const f of files) assert.match(readFileSync(join(ROOT, plugin.source, f), 'utf8'), /^---\nname: .+\ndescription: .+\ntools: .+\n/, f);
});

test('no skill rides along: a plugin\'s skills would load in every Claude app on the account', () => {
  assert.equal(manifest.skills, undefined);
  assert.ok(!existsSync(join(ROOT, plugin.source, 'skills')));
});
