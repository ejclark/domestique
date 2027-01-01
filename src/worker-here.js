/**
 * The service worker (sw.ts) has this page too. As it gets ready it takes the pages that are open, and Chrome leaves out one still on its way: that page stayed
 * without until it was loaded again, and an update in the middle of its ride had nothing to keep the next version (tools/e2e/left-early.mts). So a page that is
 * there and has none asks for it. A phone without one, or one that refuses, works as it always did.
 */
export const TAKE = 'take this page';

export async function workerHere(sw                                   = globalThis.navigator?.serviceWorker) {
  if (!sw) return;
  try {
    await sw.register('sw.js');
    const { active } = await sw.ready;
    if (!sw.controller) active?.postMessage(TAKE);
  } catch { /* no worker: network only */ }
}
