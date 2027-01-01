#!/usr/bin/env node
/**
 * The talk's walk (talk.mjs) again and again on one machine, for a failure that comes by chance. On GitHub's machine:
 *   node tools/look/ask.mjs run tools/hear/talk-again.mjs --times 8 [--lose]     --lose: nobody holds the made-up room, as before Jan 1
 */
import { Cdp, findChrome, launch, serve } from '../e2e/run.mjs';
import { ROOM, both } from './talk.mjs';

const times = Number(process.argv[process.argv.indexOf('--times') + 1]) || 1, room = process.argv.includes('--lose') ? ROOM.replace('window.held = [c, o];', '') : ROOM, home = await serve(process.cwd());
let bad = 0;
for (let i = 0; i < times; i += 1) {
  const browser = await launch(findChrome());
  try { await both(await Cdp.open(browser.ws), null, home.url, undefined, room); console.log('passed'); } catch (err) { bad += 1; console.log('FAILED', err.message); } finally { await browser.stop(); }
}
home.close();
process.exit(bad ? 1 : 0);
