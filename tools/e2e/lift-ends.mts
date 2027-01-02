/**
 * The end of a set (src/strength/ends.ts), on his laptop, a TV and a phone both ways: the reps are done and nobody has said so. “Done” and “Keep going” stand there at once,
 * big enough to be read from the mat, each lands where it is drawn, nothing lies over them, and "keep going" lets the count go on past the number with “Done” still there.
 * On a page from before it (ask.mts --camera) it only takes the pictures and the sizes. PRETEND: a made-up lifter's workout.
 */
import { writeFileSync } from 'node:fs';
import type { Cdp } from './run.mts';
import { worldSource } from '../rehearse/world.ts';
import { seedOf } from '../finish/seed.mts';
import { finishOn } from '../finish/open.mts';
import { CUT } from './words.mts';

const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const SIZES = { mac: [1270, 730], tv: [1873, 1079], phone: [412, 839], side: [863, 360] } as const;
/** The smallest the two words may be, a share of the screen's short side (our own number: a 60th is about what an eye chart asks for from across a room). */
const LEAST = 1 / 40;
/** Page code: every word that ends the set or goes on, where it is seen: what it says, how high its letters are, and does a press on it land. */
const SEEN = `(() => { const out = []; for (const e of document.querySelectorAll('#live .st-end, #done, #set-say, #live button')) {
  const t = e.textContent.trim(); if (!/done|keep going|other side/i.test(t) || out.some((o) => o.t === t) || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
  const b = e.getBoundingClientRect(), hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
  out.push({ t, button: e.tagName === 'BUTTON', px: Math.round(parseFloat(getComputedStyle(e).fontSize) * (b.width / (e.offsetWidth || b.width))), of: Math.min(innerWidth, innerHeight), lands: Boolean(hit && e.contains(hit)), in: b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth, tall: Math.round(b.height) }); } return out; })()`;

type Page = Awaited<ReturnType<Cdp['page']>>;
/** The pretend gym, whose clock only turns here. */
function gymOn(p: Page) {
  const run = (sec: number) => p.evaluate(`rehearsal.run(${Math.round(sec * 1000)})`);
  const say = async (t: string, sec = 1) => { await p.evaluate(`rehearsal.ear.say(${JSON.stringify(t)})`); await run(t.split(' ').length * 0.33 + 0.5 + sec); };
  const is = () => p.evaluate(`(() => { const l = document.getElementById('live'); return l.hidden ? 'none' : l.dataset.screen; })()`);
  const counted = () => p.evaluate(`document.getElementById('live').dataset.count`);
  const size = (at: keyof typeof SIZES) => p.send('Emulation.setDeviceMetricsOverride', { width: SIZES[at][0], height: SIZES[at][1], deviceScaleFactor: 1, mobile: at === 'phone' || at === 'side' });
  /** Until the next set is on. */
  const go = async () => { for (let k = 0; k < 90 && await is() !== 'set'; k += 1) await (k % 10 ? run(1) : say('ready')); if (await is() !== 'set') throw new Error(`never a set: ${await is()}`); };
  const over = async () => { for (let k = 0; k < 6 && await is() === 'set'; k += 1) await say('done'); await run(3); };
  const through = async () => { for (let k = 0; k < 400 && !['finished', 'switch'].includes(await counted()); k += 1) await run(0.5); };
  return { run, say, is, counted, size, go, over, through };
}
type Word = {t: string, button: boolean, px: number, of: number, lands: boolean, in: boolean, tall: number};
/** What is wrong with the button that says this. */
function wrongWith(seen: Word[], w: RegExp): string {
  const hits = seen.filter((x) => w.test(x.t) && x.button), [s] = hits;
  if (hits.length !== 1) return `${hits.length} buttons say ${w}`;
  return !s.lands || !s.in || s.tall < 44 || s.px < s.of * LEAST ? JSON.stringify(s) : '';
}

/** Page code: the workout as it is saved: each set with what hangs on its count, and every lift's next time. */
const KEPT = `(async () => { const { records } = await import(new URL('src/saved.js', document.baseURI).href), row = (await records('lift').all()).sort((a, b) => a.at - b.at).at(-1);
  return { log: row.log.filter((r) => r.kind === 'work').map(({ ex, set, reps, unsure, toldReps, byCount }) => ({ ex, set, reps, unsure, toldReps, byCount })), next: JSON.parse(localStorage.getItem('domestique:strength:v2')).lifts }; })()`;
/** The workout ends there, and a count is said, taken back, said again and pressed: what is saved follows each, and the last press stands. @returns what went wrong */
async function correctedOn(p: Page, { say, run }: ReturnType<typeof gymOn>): Promise<string[]> {
  const bad: string[] = [], kept = () => p.evaluate(KEPT), first = (k) => k.log[0].reps;
  await say('done'); await run(4); await say('end the workout', 4); await say('yes', 8);
  await p.waitFor(`!document.getElementById('summary').hidden`, 'the last page');
  await run(25); await wait(800);
  const was = await kept(), to = first(was) - 3, { ex } = was.log[0], tell = async (words: string) => { await say(words, 5); await run(1); await wait(900); return kept(); };
  const said = await tell(`the first set of bench press was ${to}`);
  if (ex !== 'db-bench' || first(said) !== to) bad.push(`said ${to}: ${JSON.stringify([ex, first(was), first(said)])}`);
  const back = await tell('go back');
  if (JSON.stringify(back) !== JSON.stringify(was)) bad.push(`"go back": it was ${JSON.stringify(was)}, and is ${JSON.stringify(back)}`);
  await tell(`the first set of bench press was ${to}`);
  for (const words of ['', String(to), String(to - 1)]) { // its picture, the set, the number
    await p.evaluate(words ? `[...document.querySelectorAll('#sum-open .st-open-row button')].find((b) => b.textContent.trim() === '${words}')?.click()` : `document.querySelector('#sum-menu [data-ex="db-bench"] .st-tile-go')?.click()`);
    await run(1); await wait(900);
  }
  const pressed = await kept();
  if (first(pressed) !== to - 1) bad.push(`pressed ${to - 1}, and ${first(pressed)} is saved`);
  const late = await tell('go back');
  if (first(late) !== to - 1) bad.push(`pressed ${to - 1}, then a late "go back": ${first(late)}`);
  if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/ends-corrected.png`, Buffer.from((await p.shot({ format: 'png' }) as { data: string }).data, 'base64'));
  return bad;
}

export const liftEndsScenario = {
  name: 'the reps are done: both ways out stand there, big, and “keep going” goes on', here: true,
  long: true,
  async run(p: Page, base: string) {
    const bad: string[] = [], sizes: Record<string, object> = {}, { run, say, is, counted, size, go, over, through } = gymOn(p);
    await p.send('Emulation.setTouchEmulationEnabled', { enabled: false });
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: worldSource({}) });
    await finishOn(p, base, seedOf({ days: 24 }), { size: 'mac', open: true });
    await p.evaluate(`localStorage.removeItem('domestique:strength:open')`);
    await size('mac');
    await p.go(`${base}apps.html`); await p.go(`${base}strength.html?look=u4a`);
    await p.waitFor(`document.documentElement.dataset.ready === 'strength' && window.rehearsal`, 'the lifting page');
    await p.evaluate('rehearsal.held = true');
    if (await p.evaluate(`/off/i.test(document.getElementById('buddy-title')?.textContent ?? '')`)) await p.evaluate(`document.getElementById('buddy-row').click()`);
    const isNew = await p.evaluate(`Boolean(document.getElementById('ends'))`);
    await p.evaluate(`document.getElementById('start').click()`); await run(6); await say('no', 6);
    const look = async (what: string, want: RegExp[]) => {
      for (const at of Object.keys(SIZES) as (keyof typeof SIZES)[]) {
        await size(at); await wait(150); await run(0.05);
        const seen = await p.evaluate(SEEN) as Word[];
        sizes[`${what}, ${at}`] = seen.map((s) => `${s.t} ${s.px}px of ${s.of}`);
        if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/ends-${what.replace(/[^a-z0-9]+/gi, '-')}-${at}.png`, Buffer.from((await p.shot({ format: 'png' }) as { data: string }).data, 'base64'));
        if (!isNew) continue;
        for (const w of want.map((x) => wrongWith(seen, x)).filter(Boolean)) bad.push(`${what}, ${at}: ${w}`);
        for (const b of await p.evaluate(CUT('#live'))) bad.push(`${what}, ${at}: ${b}`);
      }
      await size('mac');
    };
    await go();
    while (await p.evaluate(`/Warm-up/.test(document.getElementById('label').textContent)`)) { await through(); await over(); await go(); }
    await through(); await run(1);
    await look('just done', [/^Done$/, /^Keep going$/]);
    await run(8);
    await look('nine seconds on', [/^Done$/, /^Keep going$/]);
    await say('keep going', 7);
    await look('two more', [/^Done$/]);
    if (isNew && await counted() !== 'follow') bad.push(`"keep going", and the count is ${await counted()}`);
    await over();
    if (isNew && await is() !== 'rest') bad.push(`"done" after it, and it is ${await is()}`);
    for (let k = 0; k < 6 && await counted() !== 'switch'; k += 1) { await go(); await through(); if (await counted() !== 'switch') await over(); }
    await run(0.5);
    await look('between two arms', [/^Keep going$/]);
    await say('keep going', 2);
    await look('two more on that arm', [/^Other side$/]);
    if (isNew) bad.push(...await correctedOn(p, gymOn(p)));
    if (bad.length) throw new Error(bad.slice(0, 30).join('\n'));
    return sizes;
  },
};
