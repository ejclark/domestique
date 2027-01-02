#!/usr/bin/env node
/** The app from its source, on this machine: npm run serve [port]. The server is the browser checks' own (tools/e2e/run.mts). */
import { serve } from '../e2e/run.mts';

const port = Number(process.argv[2] ?? 8000);
try {
  const { url } = await serve(undefined, {}, port);
  console.log(`Domestique is at ${url}\nOpen it in Chrome, and leave this window open. Control and C stops it.`);
} catch (err) {
  if ((err as NodeJS.ErrnoException).code !== 'EADDRINUSE') throw err;
  console.error(`Something is already running at http://127.0.0.1:${port}/. It may be this app in another window: open that address, or start this one at another with: mise run start ${port + 1} (or npm run serve ${port + 1})`);
  process.exit(1);
}
