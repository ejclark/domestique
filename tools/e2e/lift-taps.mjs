/**
 * A tap on what is drawn, on every Lifting screen, at the size of Eric's phone and of a laptop (taps.mjs says what is asked, and why). A workout's own sets and rests are asked the same in lift-screens.mjs.
 *   node tools/look/ask.mjs run tools/e2e/run.mjs --only "a tap on what is drawn" --shots "{out}"
 */
import { writeFileSync } from 'node:fs';
import { PLACES } from '../../src/strength/places.js';
import { finishOn } from '../finish/open.mjs';
import { seedOf } from '../finish/seed.mjs';
import { notebook } from '../pieces/note.mjs';
import { MISSED, middleOf } from './taps.mjs';

const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
const READY = `document.documentElement.dataset.ready === 'strength'`;
/** His Pixel as the app stands on it, 1080 by 2400 less the two bars; and his laptop's window. */
const SIZES = [['phone', 412, 866, true], ['laptop', 1512, 860, false]];

export const liftTapsScenario = {
  name: 'a tap on what is drawn is taken, on every lifting screen, on a phone and a laptop',
  async run(p, base) {
    const seen = new Map(), tapped = new Set(); let looked = 0, visit = 0; const pieces = notebook();
    const shot = async (n) => { if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/taps-${n.replace(/[^a-z0-9]+/gi, '-')}.png`, Buffer.from((await p.shot({ format: 'png' })).data, 'base64')); };
    const size = async ([, width, height, mobile]) => { await p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: mobile ? 2 : 1, mobile }); await p.send('Emulation.setTouchEmulationEnabled', { enabled: mobile }); await wait(150); };
    const look = async (what) => { p.doing = what; await p.waitFor(`!document.documentElement.matches(':active-view-transition')`, 'the page to stand still'); await pieces.look(p, `lifting, ${what}`); const bad = await p.evaluate(MISSED); looked += 1; for (const b of bad) seen.set(b, [...(seen.get(b) ?? []), what]); if (bad.length) await shot(what); };
    /** A finger, or a mouse: where it is put, not the button it is meant for. */
    const press = async ({ x, y }, finger) => {
      if (finger) { await p.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 0 }] }); await p.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
      else for (const type of ['mousePressed', 'mouseReleased']) await p.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    };
    const open = async (query, saved = null) => {
      await p.evaluate(`(async () => { localStorage.clear(); sessionStorage.clear(); const { KEY } = await import(new URL('src/strength/store.js', document.baseURI).href); localStorage.setItem(KEY, JSON.stringify({ days: 4, was: 3, startAt: Date.now(), planAt: Date.now(), gearSeen: true, lifts: {}, sessions: [], ...${JSON.stringify(saved ?? {})} })); })()`);
      await p.go(`${base}strength.html?taps=${visit += 1}${query}`); await p.waitFor(READY, `the lifting page, ${query}`); await p.letters(); await wait(300);
    };
    await p.go(`${base}strength.html`); await p.waitFor(READY, 'the lifting page');
    for (const s of SIZES) {
      const [name, , , finger] = s; await size(s);
      for (const [day, kit] of [['u4a'], ['l4a'], ['l4a', { legcurl: false }], ['u4b'], ['l4b'], ['easy']]) { // no leg curl: another lift stands in for it, and its weight is only told, as on his screen of Dec 30
        await open(`&day=${day}`, kit && { kit }); await look(`${name}, ${day}`);
        if (!finger) continue;
        // each lift large, and a finger on "How to": its page has to open, whether its weight can be set here or not
        const ids = await p.evaluate(`[...document.querySelectorAll('#plan .st-tile-go')].map((b) => b.dataset.lift)`);
        for (const [i, id] of ids.entries()) {
          if (tapped.has(id) && !(kit && id === 'sl-rdl')) continue; tapped.add(id); // the same tile on another day
          await p.evaluate(`location.hash = '#lift-${id}'`); await p.waitFor(`document.getElementById('pick').dataset.one === '${id}' && !document.documentElement.matches(':active-view-transition')`, `${id}, large`); await wait(80);
          if (!i || kit) await look(`${name}, ${day}, ${id} large`); // the rest of the screen is the same for every lift
          if (kit && id === 'sl-rdl') await shot('his screen'); // the one on his picture
          const how = await p.evaluate(middleOf('How to')), key = 'a finger on "How to" does not open the lift\'s page';
          if (!how) { seen.set(`${id} large has no "How to"`, [name]); continue; }
          await press(how, true); await wait(250);
          if ((await p.evaluate('location.hash')) !== `#how-${id}`) { seen.set(key, [...(seen.get(key) ?? []), `${id} at ${Math.round(how.x)},${Math.round(how.y)}: ${how.hit}`]); } else await p.evaluate('history.back()');
          await p.waitFor(`document.getElementById('pick').dataset.one === '${id}'`, 'the large one again');
        }
      }
      for (const place of [...PLACES.filter((x) => !['workout', 'demo', 'done'].includes(x)), 'how-sl-rdl', 'how-incline-press', 'how-goblet-squat', 'how-curl', 'position-split-squat']) {
        await p.evaluate(`location.hash = '#${place}'`); await wait(450);
        if ((await p.evaluate('location.hash')) !== `#${place}`) { seen.set(`#${place} didn't open`, [name]); continue; }
        await look(`${name}, #${place}`); if (place === 'how-incline-press') await shot(`${name} how to page`);
      }
    }
    // the finish, on both
    await finishOn(p, base, seedOf({ days: 24 }), { size: 'phone' });
    for (const s of SIZES) { await size(s); await look(`${s[0]}, the finish`); }
    await p.evaluate('localStorage.clear(); sessionStorage.clear()');
    if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/taps.json`, JSON.stringify([...seen], null, 1));
    pieces.keep('taps');
    if (seen.size) throw new Error(`${seen.size}: ${[...seen].slice(0, 12).map(([b, at]) => `${b} [${at.slice(0, 3).join('; ')}${at.length > 3 ? ` and ${at.length - 3} more` : ''}]`).join('\n')}`);
    return { looked };
  },
};
