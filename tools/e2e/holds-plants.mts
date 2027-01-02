#!/usr/bin/env node
/**
 * Does the walk that holds every hold (holds.mts) see one that lies, and keep quiet about the rest? Each change is made in our own source, one at a time, on a copy that is served by itself.
 *   node tools/look/ask.mts run tools/e2e/holds-plants.mts       exit 1 when a lie isn't seen or a harmless change is
 */
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PIXEL_6 } from './devices.mts';
import { holdsScenario } from './holds.mts';
import { Cdp, findChrome, launch, serve } from './run.mts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), PRESS = 'src/kit/hold/press.ts', END = 'src/kit/hold/end.ts', REPEAT = 'src/kit/hold/repeat.ts', RIDE = 'src/coach-ui.ts';
/** [what, file, from, to, a word of what has to be said] */
type Plant = [what: string, file: string, from: string, to: string, words?: string];
const LIES: Plant[] = [
  ['says harder and goes easier', RIDE, 'gauge.nudge(by)', 'gauge.nudge(-by)', 'tapped'],
  ['the names of a pair changed round', REPEAT, 'const said = named(word);', 'const said = named(words[word === words[0] ? 1 : 0]); if (said) { btn.setAttribute("aria-label", said); continue; }', "its name doesn't"],
  ['says it changes something else', RIDE, "shows: 'effort-pct'", "shows: 'version'", 'This step'],
  ['says it repeats and steps once', PRESS, 'if (next && finger !== null)', 'if (!next && finger !== null)', 'held for a second'],
  ['runs on after the finger lifted', PRESS, 'const letGo = () => {', 'const letGo = () => { if (next) return;', 'finger lifted'],
  ['no slide off', PRESS, 'if (mine(e) && slipped(btn, e, slip)) letGo();', '', 'slid off'],
  ['Finish ends the ride at a tap', END, 'if (!e.pointerType) ask(); }, // a finger', 'end(); }, // a finger', 'at a tap'],
  ['Finish held does nothing', END, 'onHeld: end,', 'onHeld: () => {},', 'ends nothing'],
  ['Finish takes three times as long as it says', END, 'ms: HOLD_MS,', 'ms: 3 * HOLD_MS,', 'ends nothing'],
  ['pressed twice it ends nothing', END, 'if (asking) return end();', 'if (asking) return;', 'second press'],
  ['it goes on saying that it ends the ride', END, 'hush() { delete btn.dataset.hold;', 'hush() {', 'nothing to end'],
];
const HARMLESS: Plant[] = [
  ['a little quicker', END, 'HOLD_MS = 900', 'HOLD_MS = 800'],
  ['another name round the same word', RIDE, '`This step only, ${tap} ${unit} ${word}`', '`Make it ${word}`'],
  ['two percent a step', RIDE, 'gauge.nudge(by)', 'gauge.nudge(2 * by)'],
];

/** The site with one file changed: everything else is only pointed at. */
function copy(file, from, to) {
  const at = mkdtempSync(join(tmpdir(), 'holds-')), text = readFileSync(join(ROOT, file), 'utf8');
  if (!text.includes(from)) throw new Error(`${file} no longer holds "${from}"`);
  const link = (dir) => { mkdirSync(join(at, dir), { recursive: true }); for (const n of readdirSync(join(ROOT, dir))) { const p = join(dir, n); if (n === '.git' || p === file) continue; if (file.startsWith(`${p}/`)) link(p); else symlinkSync(join(ROOT, p), join(at, p)); } };
  link('.'); writeFileSync(join(at, file), text.replace(from, () => to)); return at;
}

const b = await launch(findChrome()), cdp = await Cdp.open(b.ws), todo = [...LIES.map((x) => [true, ...x] as const), ...HARMLESS.map((x) => [false, ...x] as const)]; let wrong = 0;
await Promise.all([0, 1, 2].map(async () => { for (let t = todo.shift(); t; t = todo.shift()) {
  const [lie, what, file, from, to, words] = t, at = copy(file, from, to), site = await serve(at), p = await cdp.page(PIXEL_6); let said = '';
  try { await holdsScenario.run(p, site.url, PIXEL_6); } catch (e) { said = e.found ? e.message : `the walk itself broke at ${p.doing}: ${e.message}`; }
  const ok = lie ? said.includes(words) : !said; if (!ok) wrong += 1;
  console.log(`${ok ? 'ok ' : 'NO '} ${lie ? 'seen' : 'quiet'}: ${what}${ok ? '' : `   it said: ${said || 'nothing'}`}`);
  await p.close(); site.close(); rmSync(at, { recursive: true });
} }));
console.log(`${LIES.length} lies and ${HARMLESS.length} harmless changes, ${wrong} wrong`);
cdp.ws.close(); await b.stop(); process.exit(wrong ? 1 : 0);
