#!/usr/bin/env node
/**
 * Does the walk over what is typed, set and picked (sets.mts) see a fault, and keep quiet about the rest? Each change is made on the running page, one at a time.
 *   node tools/look/ask.mts run tools/e2e/sets-plants.mts       exit 1 when a fault isn't seen or a harmless change is
 */
import { fileURLToPath } from 'node:url';
import { PIXEL_6 } from './devices.mts';
import { setsScenario, PLACES } from './sets.mts';
import { Cdp, findChrome, launch, serve } from './run.mts';

const $ = (id) => `document.getElementById('${id}')`, deaf = (id) => `{ const o = ${$(id)}, n = o.cloneNode(true); o.replaceWith(n); }`, [PREFS, CARDS, RIDERS, WEEK, DINNER, LIFTING] = PLACES.keys();
/** [what, where, what is done to the page, a word of what has to be said] */
type Plant = [what: string, place: number, plant: string, words?: string];
const FAULTS: Plant[] = [
  ['a number nobody listens to', PREFS, deaf('ftp'), 'by itself'],
  ['a number without limits', PREFS, `${$('wheel-mm')}.dataset.part = 'atom.number '.trim(); document.addEventListener('change', (e) => { if (e.target.id === 'wheel-mm') e.target.value = '99999'; })`, 'it says 99999'],
  ['a switch that says its state', PREFS, `${$('buzz-on')}.addEventListener('change', (e) => { e.target.nextSibling.textContent = e.target.checked ? ' Buzz is on' : ' Buzz is off'; })`, 'words change'],
  ['a switch that turns back', PREFS, `${$('glance-words')}.addEventListener('click', (e) => e.preventDefault())`, 'stays as it was'],
  ['a switch that isn\'t kept', PREFS, `document.querySelector('#says-list').addEventListener('change', (e) => e.stopImmediatePropagation(), { capture: true })`, 'after loading'],
  ['a list that isn\'t kept', PREFS, deaf('weight-unit'), '#weight-unit said'],
  ['two picked at once', CARDS, `document.querySelectorAll('#wk-cards input').forEach((i, n) => { i.name += n; })`, 'the arrow'],
  ['something lies on a card', CARDS, `document.querySelectorAll('#wk-cards .opt').forEach((c) => { const d = document.createElement('div'); d.style.cssText = 'position:absolute;inset:0;z-index:9'; c.parentElement.style.position = 'relative'; c.parentElement.append(d); })`, 'lies on it'],
  ['a card that isn\'t kept', CARDS, `document.querySelectorAll('#wk-cards input').forEach((i) => i.addEventListener('click', (e) => e.stopImmediatePropagation(), { capture: true }))`, 'after loading'],
  ['a name that isn\'t kept', RIDERS, deaf('link-name'), '#link-name said'],
  ['a day that shows the other way round', WEEK, `document.querySelector('[data-kind="lift"][data-day="1"]').checked = false`, 'saved before'],
  ['the place is lost on a pick', DINNER, `document.getElementById('app').addEventListener('click', () => setTimeout(() => document.activeElement?.blur(), 0))`, 'place is lost'],
  ['a goal that isn\'t kept', LIFTING, `document.getElementById('phase').addEventListener('click', (e) => e.stopImmediatePropagation(), { capture: true })`, 'phase'],
];
const HARMLESS: Plant[] = [
  ['another look', DINNER, `document.querySelectorAll('.opt').forEach((o) => { o.style.borderRadius = '2px'; })`],
  ['other words on a switch', PREFS, `${$('buzz-on')}.nextSibling.textContent = ' Shake on a step change'`],
];
const b = await launch(findChrome()), cdp = await Cdp.open(b.ws), site = await serve(fileURLToPath(new URL('../../', import.meta.url))), todo = [...FAULTS, ...HARMLESS]; let wrong = 0;
await Promise.all([0, 1, 2].map(async () => { for (let t = todo.shift(); t; t = todo.shift()) {
  const [what, place, plant, words] = t, p = await cdp.page(PIXEL_6); let said = '';
  try { await setsScenario.run(p, site.url, PIXEL_6, { places: [PLACES[place]], plant }); } catch (e) { said = e.found ? e.message : `the walk itself broke at ${p.doing}: ${e.message}`; }
  const ok = words ? said.includes(words) : !said; if (!ok) wrong += 1;
  console.log(`${ok ? 'ok ' : 'NO '} ${words ? 'seen' : 'quiet'}: ${what}${ok ? '' : `   it said: ${said || 'nothing'}`}`);
  await p.close();
} }));
console.log(`${FAULTS.length} faults and ${HARMLESS.length} harmless changes, ${wrong} wrong`);
site.close(); cdp.ws.close(); await b.stop(); process.exit(wrong ? 1 : 0);
