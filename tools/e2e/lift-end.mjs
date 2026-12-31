/**
 * The finish page, read in a real browser with its real letters: on day one, in the fourth week and nine weeks in, on a laptop, a TV and a phone both ways, no word
 * is cut off by the edge of what holds it, none lies over another, and "Don't count this workout" is in view, over nothing and far from Done. Dec 26:
 * "Lifting about 18% more" had lost its last letter on a laptop, and only a picture showed it.
 */
import { writeFileSync } from 'node:fs';
import { seedOf } from '../finish/seed.mjs';
import { finishOn, quietButton } from '../finish/open.mjs';
import { CUT } from './words.mjs';

/** Page code: the climb drawn for every fourth day and for one, two and three digits, in the letters it is really drawn in: what runs off it or lies over him. */
const SWEEP = `(async () => {
  const { SHAPES, climbSvg, layout } = await import('/src/strength/finish/scene.js'), DAY = 86400000, T0 = Date.UTC(2027, 0, 4, 12), end = T0 + 62 * DAY, bad = [], host = document.createElement('div');
  await document.fonts.ready;
  document.body.append(host); host.setAttribute('style', 'position: fixed; left: 0; top: 0; width: 900px');
  const grown = [{ name: 'Single-leg Romanian deadlift', unit: 'lb', from: 100, to: 105 }, { name: 'Bulgarian split squat', unit: 'reps', from: 10, to: 12 }, { name: 'Incline press', unit: 'lb', from: 100, to: 125 }];
  let drawn = 0;
  for (const [shape, g] of Object.entries(SHAPES)) for (let day = 1; day <= 62; day += 4) for (const more of [0.08, 0.18, 1.08]) {
    const view = { first: false, more, points: [{ at: T0, more: 0, away: false }, { at: T0 + day * DAY, more, away: false }] };
    host.innerHTML = climbSvg({ view, end, name: 'x', grown, ahead: [], next: null, body: { then: '', now: '' } }, shape); drawn += 1;
    const { now, y } = layout(view, end, g), head = y(more) - g.man, half = g.man * 0.2, all = [...host.querySelectorAll('text')].map((t) => ({ said: t.textContent, b: t.getBBox() }));
    for (const { said, b } of all) {
      if (b.x < 0 || b.x + b.width > g.w) bad.push(shape + ' day ' + day + ', ' + more + ': "' + said + '" runs from ' + Math.round(b.x) + ' to ' + Math.round(b.x + b.width) + ' of ' + g.w);
      if (b.y + b.height * 0.8 > head && b.y < g.base * 0.4 && !said.startsWith('+') && b.x < now + half && b.x + b.width > now - half) bad.push(shape + ' day ' + day + ', ' + more + ': "' + said + '" lies over him');
    }
    all.forEach((a, i) => { for (const c of all.slice(i + 1)) if (Math.min(a.b.x + a.b.width, c.b.x + c.b.width) - Math.max(a.b.x, c.b.x) > 1 && Math.min(a.b.y + a.b.height * 0.8, c.b.y + c.b.height * 0.8) - Math.max(a.b.y + a.b.height * 0.2, c.b.y + c.b.height * 0.2) > 1) bad.push(shape + ' day ' + day + ': "' + a.said + '" lies over "' + c.said + '"'); });
  }
  host.remove();
  return { bad: [...new Set(bad)], drawn };
})()`;

/** Page code: all lifts, as tiles in the day's own list and in the list at the end, at this window's size: a name is on two lines at most, on a laptop or a TV on one, and nothing in a tile is wider than it. Eric, Dec 27: "the title itself is pushed on the 3 lines". */
const NAMES = `(async () => {
  const [{ EXERCISES, DEFAULT_KIT }, { liftTile }] = await Promise.all([import('/src/strength/library.js'), import('/src/strength/lift-tile.js')]);
  await document.fonts.ready;
  const bad = [], host = document.getElementById('sum-menu'), was = [...host.childNodes], all = Object.values(EXERCISES);
  const day = all.map((e) => ({ id: e.id, name: e.name })), framed = document.getElementById('summary').dataset.scene === 'true'; // on a laptop or a TV one line (Eric, Dec 27)
  Object.assign(host.dataset, { across: '3', deep: '3' });
  for (const pair of [false, true]) for (const e of all) {
    const li = document.createElement('li'); li.dataset.did = 'true'; li.dataset.open = 'true';
    li.append(liftTile({ id: e.id, name: e.name, dose: '10, 10, 10', load: { load: e.load, weight: 22.5 } }, DEFAULT_KIT, { near: true, day: pair ? day : undefined, onTap: () => {} }));
    host.replaceChildren(li);
    const b = li.querySelector('.st-tile-name b'), r = document.createRange(); r.selectNodeContents(b);
    const lines = new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size, box = li.getBoundingClientRect(), over = Math.max(...[...li.querySelectorAll('.st-tile-words *')].filter((x) => x.getClientRects().length).map((x) => x.getBoundingClientRect().right)) - box.right;
    if (lines > (framed ? 1 : 2)) bad.push('"' + b.textContent + '" is on ' + lines + ' lines');
    if (over > 1 && li.scrollWidth > li.clientWidth) bad.push('"' + b.textContent + '" runs ' + Math.round(over) + ' px out of its tile');
  }
  host.replaceChildren(...was);
  return bad;
})()`;

export const liftEndScenario = {
  name: 'the finish: every word whole, and "Don\'t count this workout" in view, over nothing', here: true, // it draws tiles from scripts as written, which only a local run has
  long: true,
  async run(p, base) {
    const bad = [], wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
    let looked = 0;
    const look = async (what, q = '#summary') => {
      looked += 1;
      if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/end-${what.replace(/[^a-z0-9]+/gi, '-')}.png`, Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
      for (const b of await p.evaluate(CUT(q))) bad.push(`${what}: ${b}`);
    };
    for (const [size, day] of [['mac', 0], ['phone', 0], ['side', 0], ['mac', 24], ['tv', 24], ['phone', 24], ['side', 24], ['mac', 60], ['phone', 60], ['side', 60]]) {
      const what = `${size}, day ${day}`, seed = seedOf({ days: day });
      await finishOn(p, base, seed, { size });
      await look(what);
      if (day === 24) for (const b of await p.evaluate(NAMES)) bad.push(`${what}: ${b}`);
      const b = await quietButton(p);
      if (!b.good) bad.push(`${what}: the quiet button is out of sight, over other words, or by Done: ${JSON.stringify(b)}`);
      if (day === 24) {
        const press = async () => { await p.evaluate(`document.getElementById('sum-not').click()`); await wait(1200); };
        await press(); await look(`${what}, not counted`);
        const back = await p.evaluate(`(() => { const e = document.getElementById('sum-not'), r = e.getBoundingClientRect(); return { said: e.textContent, high: r.bottom <= innerHeight && r.top >= 0, not: document.getElementById('sum-not-said').getClientRects().length > 0 }; })()`);
        if (!back.high || !back.not || back.said !== 'Count it') bad.push(`${what}: not counted, and the way back is out of sight: ${JSON.stringify(back)}`);
        await press(); await wait(3000); await look(`${what}, counted again`);
        for (const left of [false, true]) { await finishOn(p, base, seed, { size, open: true, left }); await look(`${what}, left open${left ? ' with sets to do' : ''}`, '#open-lift'); }
      }
    }
    const sweep = await p.evaluate(SWEEP);
    bad.push(...sweep.bad);
    if (bad.length) throw new Error(`${looked} screens. ${bad.slice(0, 40).join('\n')}`);
    return { looked, drawn: sweep.drawn };
  },
};
