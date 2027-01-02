/**
 * A count that went in wrong, put right on the last page with a finger (src/strength/finish/sets.ts), on a laptop, a TV and a phone both ways: press the lift, its set, the
 * right number. Every press lands where it is drawn and in sight, no word is cut or lies over another, the number on the picture and the one that is saved are the new one, and
 * "How hard was it?" is still to be answered. PRETEND: a made-up lifter's last workout.
 */
import { writeFileSync } from 'node:fs';
import type { Cdp } from './run.mts';
import { seedOf } from '../finish/seed.mts';
import { finishOn } from '../finish/open.mts';
import { CUT } from './words.mts';

const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
/** Page code: where a button stands that says this, and what a finger finds there. */
const where = (q: string, words: string) => `(() => { const e = [...document.querySelectorAll(${JSON.stringify(q)})].find((x) => !${JSON.stringify(words)} || x.textContent.trim() === ${JSON.stringify(words)}); if (!e) return null;
  const b = e.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, hit = document.elementFromPoint(x, y); return { x, y, inView: b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth, mine: Boolean(hit && e.contains(hit)), tall: Math.round(b.height), wide: Math.round(b.width) }; })()`;

export const liftFixCountScenario = {
  name: 'the finish: a count that is wrong is put right with three presses', here: true,
  long: true,
  async run(p: Awaited<ReturnType<Cdp['page']>>, base: string) {
    const bad: string[] = [], walks: Record<string, object> = {};
    for (const size of ['mac', 'phone', 'side', 'tv'] as const) {
      const seed = seedOf({ days: 24 }), lift = seed.rows && seed.open.session.log.at(-1).ex, was = seed.open.session.log.filter((r) => r.ex === lift).map((r) => r.reps), presses: object[] = [];
      await finishOn(p, base, seed, { size });
      const look = async (what: string) => {
        if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/fix-${size}-${what}.png`, Buffer.from((await p.shot({ format: 'png' }) as { data: string }).data, 'base64'));
        for (const b of await p.evaluate(CUT('#summary'))) bad.push(`${size}, ${what}: ${b}`);
      };
      const press = async (what: string, q: string, words = '') => {
        await wait(700); // the page takes no tap for a moment after it changed
        const at = await p.evaluate(where(q, words));
        if (!at?.mine || !at.inView || Math.min(at.tall, at.wide) < 36) bad.push(`${size}: ${what} can't be pressed: ${JSON.stringify(at)}`);
        if (!at) return;
        presses.push(at);
        for (const type of ['mousePressed', 'mouseReleased']) await p.send('Input.dispatchMouseEvent', { type, x: at.x, y: at.y, button: 'left', clickCount: 1 });
        await wait(500);
      };
      await look('1-before');
      await press('the lift', `#sum-menu [data-ex="${lift}"] .st-tile-go`);
      await look('2-its-sets');
      await press('its last set', '#sum-open .st-open-row button:last-child');
      await look('3-the-numbers');
      const to = was.at(-1) - 3;
      await press('the right number', '#sum-open .st-open-row button', String(to));
      await wait(900);
      await look('4-after');
      const now = await p.evaluate(`(async () => { const { records } = await import(new URL('src/saved.js', document.baseURI).href), all = await records('lift').all(), row = all.sort((a, b) => a.at - b.at).at(-1); return { log: row.log.filter((r) => r.ex === ${JSON.stringify(lift)}).map((r) => r.reps), tile: document.querySelector('#sum-menu li[data-open="true"] .st-tile-dose')?.textContent ?? '', said: document.querySelector('.st-open-say')?.textContent ?? '', hard: !document.getElementById('hard').hidden }; })()`);
      const want = [...was.slice(0, -1), to];
      if (JSON.stringify(now.log) !== JSON.stringify(want)) bad.push(`${size}: saved ${now.log}, not ${want}`);
      if (!now.tile.includes(String(to))) bad.push(`${size}: the picture still says ${now.tile}`);
      if (!/^Set \d is \d+ now/.test(now.said) || !now.hard) bad.push(`${size}: after it the page says ${JSON.stringify(now)}`);
      walks[size] = { presses: presses.length, want, said: now.said };
    }
    if (bad.length) throw new Error(bad.slice(0, 30).join('\n'));
    return walks;
  },
};
