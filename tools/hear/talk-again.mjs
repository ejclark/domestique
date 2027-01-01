#!/usr/bin/env node
/**
 * The talk's walk (talk.mjs) again and again on one busy machine, for a failure that comes by chance: once in about sixteen in the release check (Jan 1). On GitHub's machine:
 *   node tools/look/ask.mjs run tools/hear/talk-again.mjs --times 6 --side 4
 */
import { Cdp, findChrome, launch, serve } from '../e2e/run.mjs';
import { both } from './talk.mjs';

const opt = (k) => Number(process.argv[process.argv.indexOf(k) + 1]) || 1, home = await serve(process.cwd());
let bad = 0;
const one = async () => {
  const browser = await launch(findChrome());
  try { await both(await Cdp.open(browser.ws), null, home.url); console.log('passed'); } catch (err) { bad += 1; console.log('FAILED', err.message); } finally { await browser.stop(); }
};
for (let i = 0; i < opt('--times'); i += 1) await Promise.all(Array.from({ length: opt('--side') }, one));
home.close();
process.exit(bad ? 1 : 0);
