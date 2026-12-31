/**
 * One number, one decision record (docs/adr/). Drafts that are written at the same time take the same next number, and nobody sees it until "ADR 0135" means three things.
 * It can't look into other people's drafts: the one that comes in second goes red against main, and takes the number named here.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';

/** Pairs from before this check. They keep their numbers, because code and records already point at them. Don't add to these. */
const BEFORE = ['0037-cluster-views.md', '0107-every-lifting-screen-has-an-address.md', '0119-a-hearing-test-for-the-phone.md', '0128-a-second-screen-follows-the-phone.md'];

test('no two decision records share a number', () => {
  const files = readdirSync(new URL('../docs/adr/', import.meta.url)).filter((f) => /^\d{4}-/.test(f)).sort(), free = String(Number(files.at(-1).slice(0, 4)) + 1).padStart(4, '0');
  const mine = files.filter((f) => !BEFORE.includes(f)), twice = mine.filter((f, i) => i > 0 && f.slice(0, 4) === mine[i - 1].slice(0, 4)).map((f) => `${mine[mine.indexOf(f) - 1]} and ${f}`);
  assert.deepEqual(twice, [], `the same number twice. Give yours ${free} (file name, first line, and what points at it), after a look at the open drafts for who else took it`);
});
