/**
 * The finish page, read in a real browser with its real letters: on day one, in the fourth week and nine weeks in, on a laptop, a TV and a phone both ways, no word
 * is cut off by the edge of what holds it, none lies over another, and "Don't count this workout" is in view, over nothing and far from Done. Dec 26:
 * "Lifting about 18% more" had lost its last letter on a laptop, and only a picture showed it.
 */
import { writeFileSync } from 'node:fs';
import { seedOf } from '../finish/seed.mjs';
import { finishOn, quietButton } from '../finish/open.mjs';

/** Page code: the words in q that are cut, or that lie over one another. A line's box is higher than its letters, so a sixth of it is air. */
const CUT = (q) => `(() => {
  const root = document.querySelector(${JSON.stringify(q)}), bad = [], words = [];
  const drawn = (e) => { for (let n = e; n && n !== document.body; n = n.parentElement) { const s = getComputedStyle(n); if (s.visibility === 'hidden' || s.opacity === '0' || s.clipPath === 'inset(50%)' || s.display === 'none') return false; } return true; };
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let t = walk.nextNode(); t; t = walk.nextNode()) {
    const e = t.parentElement, said = t.textContent.trim();
    if (!said || !e.getClientRects().length || !drawn(e) || e.closest('details:not([open]) > :not(summary)')) continue;
    const pic = e.closest('svg'), range = document.createRange(); range.selectNodeContents(t);
    for (const r of range.getClientRects()) {
      if (r.width < 1) continue;
      const box = { said, x: r.left, r: r.right, y: r.top + r.height / 6, b: r.bottom - r.height / 6, e };
      words.push(box);
      if (box.x < -1 || box.r > innerWidth + 1) bad.push('"' + said + '" runs off the screen, to ' + Math.round(box.r) + ' of ' + innerWidth);
      if (pic) { const s = pic.getBoundingClientRect(); if (box.x < s.left - 1 || box.r > s.right + 1 || box.y < s.top - 1 || box.b > s.bottom + 1) bad.push('"' + said + '" is cut by its picture, by ' + Math.round(Math.max(s.left - box.x, box.r - s.right, s.top - box.y, box.b - s.bottom)) + ' px'); }
      for (let n = pic ? pic.parentElement : e; n && n !== document.documentElement; n = n.parentElement) {
        const o = getComputedStyle(n), s = n.getBoundingClientRect();
        if (o.overflowX !== 'visible' && (box.x < s.left - 1 || box.r > s.right + 1)) bad.push('"' + said + '" is cut at the side by ' + (n.id || n.className));
        if (['hidden', 'clip'].includes(o.overflowY) && n !== document.body && (box.y < s.top - 1 || box.b > s.bottom + 1)) bad.push('"' + said + '" is cut in its height by ' + (n.id || n.className));
      }
    }
  }
  words.forEach((a, i) => { for (const b of words.slice(i + 1)) if (a.e !== b.e && Math.min(a.r, b.r) - Math.max(a.x, b.x) > 1 && Math.min(a.b, b.b) - Math.max(a.y, b.y) > 1) bad.push('"' + a.said + '" lies over "' + b.said + '"'); });
  return [...new Set(bad)];
})()`;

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

export const liftEndScenario = {
  name: 'the finish: every word whole, and "Don\'t count this workout" in view, over nothing',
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
