#!/usr/bin/env node
/**
 * Does the walk that presses the plain buttons (presses.mts) see one that lies, and keep quiet about the rest? Each change is made on the running page, one at a time.
 *   node tools/look/ask.mts run tools/e2e/presses-plants.mts       exit 1 when a lie isn't seen or a harmless change is
 */
import { fileURLToPath } from 'node:url';
import { PIXEL_6 } from './devices.mts';
import { LIFTER, LIFTING, pressesScenario, PRESSED } from './presses.mts';
import { Cdp, findChrome, launch, serve } from './run.mts';

const dead = (id) => `{ const o = document.getElementById('${id}'), n = o.cloneNode(true); o.replaceWith(n); }`, does = (id, d) => `document.getElementById('${id}').dataset.does = '${d}'`;
const PREFS = PRESSED[0], BUILD = PRESSED[1], PLAN = LIFTING[0], WEEK = LIFTING[1];
/** [what, screen, what is done to the page, a word of what has to be said] */
type Plant = [what: string, screen: typeof PREFS, plant: string, words?: string];
const LIES: Plant[] = [
  ['takes the key away and says it only opens', PREFS, does('talk-forget', 'open'), 'away'],
  ['takes the key away and says it only runs', PREFS, does('icu-forget', 'run'), 'away'],
  ['says gone for good and does nothing', PREFS, dead('talk-forget'), 'nothing is gone'],
  ['says copy and copies nothing', BUILD, dead('diag-copy'), 'sends nothing'],
  ['copies and says it only runs', BUILD, does('diag-copy', 'run'), 'out of the app'],
  ['says it opens a sample and opens nothing', BUILD, dead('sample-free'), 'nothing changed'],
  ['says gone for good on a button that copies', BUILD, does('diag-copy', 'delete'), 'out of the app'],
  ['in Lifting: says it keeps a workout and keeps nothing', PLAN, dead('mark'), 'nothing changed'],
  ['in Lifting: shuts nothing', WEEK, dead('week-close'), 'nothing changed'],
];
const HARMLESS: Plant[] = [
  ['another class', BUILD, `document.getElementById('diag-copy').className = 'fit-use'`],
  ['other words on it', PREFS, `document.getElementById('talk-forget').textContent = 'Take my key off'`],
];
const b = await launch(findChrome()), cdp = await Cdp.open(b.ws), site = await serve(fileURLToPath(new URL('../../', import.meta.url))), todo = [...LIES, ...HARMLESS]; let wrong = 0;
await Promise.all([0, 1, 2].map(async () => { for (let t = todo.shift(); t; t = todo.shift()) {
  const [what, screen, plant, words] = t, p = await cdp.page(PIXEL_6); let said = '';
  try { await pressesScenario.run(p, site.url, PIXEL_6, { screens: [screen], plant, ...(LIFTING.includes(screen) && { kept: LIFTER }) }); } catch (e) { said = e.found ? e.message : `the walk itself broke at ${p.doing}: ${e.message}`; }
  const ok = words ? said.includes(words) : !said; if (!ok) wrong += 1;
  console.log(`${ok ? 'ok ' : 'NO '} ${words ? 'seen' : 'quiet'}: ${what}${ok ? '' : `   it said: ${said || 'nothing'}`}`);
  await p.close();
} }));
console.log(`${LIES.length} lies and ${HARMLESS.length} harmless changes, ${wrong} wrong`);
site.close(); cdp.ws.close(); await b.stop(); process.exit(wrong ? 1 : 0);
