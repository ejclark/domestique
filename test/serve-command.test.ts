import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { serve } from '../tools/e2e/run.mts';

test('started twice, the app says where it already runs, in words and not as a crash', async () => {
  const first = await serve();
  const port = new URL(first.url).port;
  const second = spawnSync(process.execPath, [fileURLToPath(new URL('../tools/ts/serve.mts', import.meta.url)), port], { encoding: 'utf8' });
  first.close();
  assert.equal(second.status, 1);
  assert.match(second.stderr, new RegExp(`already running at http://127.0.0.1:${port}/`));
  assert.match(second.stderr, new RegExp(`mise run start ${Number(port) + 1} `), 'a command that works with only mise there');
  assert.doesNotMatch(second.stderr, /at Server|node:events/);
});
