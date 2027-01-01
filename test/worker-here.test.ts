import test from 'node:test';
import assert from 'node:assert/strict';
import { TAKE, workerHere } from '../src/worker-here.ts';

/** A browser's side of it: what was registered, and what the worker was told. */
function browser({ controller = null, refuses = false }: { controller?: object|null, refuses?: boolean } = {}) {
  const did: string[] = [], active = { postMessage: (m: string) => did.push(m) };
  const sw = { controller, register: async (f: string) => { if (refuses) throw new Error('refused'); did.push(f); }, ready: Promise.resolve({ active }) };
  return { did, sw: sw as unknown as ServiceWorkerContainer };
}

test('a page the service worker missed asks for it; one it has asks nothing', async () => {
  const missed = browser(), has = browser({ controller: {} });
  await workerHere(missed.sw); await workerHere(has.sw);
  assert.deepEqual(missed.did, ['sw.js', TAKE]);
  assert.deepEqual(has.did, ['sw.js']);
});

test('no service worker, or one that is refused, never stops the page', async () => {
  const no = browser({ refuses: true });
  await workerHere(undefined); await workerHere(no.sw);
  assert.deepEqual(no.did, []);
});
