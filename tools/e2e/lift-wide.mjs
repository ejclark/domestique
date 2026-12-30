/**
 * Lifting's first screen on a laptop and a TV: one screen, no scrolling, so whatever has more to say must not lie over anything else. "Gym buddy can't chat" lay half over
 * Start once a lift was left over (Dec 30, live at 1440 wide). Every row the left column can have, together and apart, on the longest day names.
 *   node tools/look/ask.mjs run tools/e2e/run.mjs --only "on a laptop's first screen" --shots "{out}"
 */
import { writeFileSync } from 'node:fs';

const READY = `document.documentElement.dataset.ready === 'strength'`;
const SIZES = [[1280, 720], [1440, 813], [1512, 860], [1920, 1080]];
/** Words each row has at its longest, as strength.html's own script writes them. */
const SAYS = {
  'today-did': 'Done today: 1 set of Easy day, ended early.',
  'left-row': ['1 lift left in Easy day ›', 'Open today'],
  'buddy-row': ["Gym buddy can't chat", "Add the Claude key: ride page, Preflight, Coach's voice."],
  'easy-row': null, 'bonus-row': null,
};
const WITH = [[], ['buddy-row'], ['today-did', 'left-row'], ['today-did', 'left-row', 'buddy-row'], ['easy-row', 'buddy-row'], ['today-did', 'bonus-row', 'buddy-row'], ['today-did', 'left-row', 'easy-row', 'buddy-row']];
/** Page code: puts the rows there, then says what lies over what. */
const LOOK = (rows) => `(() => {
  const says = ${JSON.stringify(SAYS)}, on = ${JSON.stringify(rows)}, $ = (id) => document.getElementById(id), W = innerWidth, H = innerHeight;
  for (const id of Object.keys(says)) {
    const e = $(id), up = on.includes(id); e.hidden = !up && id !== 'buddy-row' && id !== 'today-did';
    if (id === 'today-did') e.textContent = up ? says[id] : '';
    if (id === 'buddy-row') e.dataset.tone = up ? 'warn' : 'on';
    if (up && Array.isArray(says[id])) { e.querySelector('b').textContent = says[id][0]; e.querySelector('span').textContent = says[id][1]; }
  }
  const seen = (e) => e && e.checkVisibility({ visibilityProperty: true }) && e.getClientRects().length && e.textContent.trim();
  const ink = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
  const both = (a, b) => ({ left: Math.min(a.left, b.left), right: Math.max(a.right, b.right), top: Math.min(a.top, b.top), bottom: Math.max(a.bottom, b.bottom) });
  const all = [...document.querySelectorAll('#pick .st-now > *, #pick > .st-day-side li, #pick > .st-day-week li')].filter(seen).map((e) => ({ name: e.id || e.textContent.trim().slice(0, 24), r: e.tagName === 'BUTTON' ? both(e.getBoundingClientRect(), ink(e)) : ink(e) }));
  const map = $('day-body')?.querySelector('img'); if (map?.getClientRects().length) all.push(...[...$('day-body').querySelectorAll('img')].map((e) => ({ name: 'the lifter', r: e.getBoundingClientRect() })));
  const bad = [];
  all.forEach((a, i) => {
    if (a.r.left < -1 || a.r.right > W + 1 || a.r.top < -1 || a.r.bottom > H + 1) bad.push(a.name + ' runs off the screen');
    for (const b of all.slice(i + 1)) {
      if (a.name === 'the lifter' && b.name === 'the lifter') continue;
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (w > 2 && h > 2) bad.push(a.name + ' and ' + b.name + ' share ' + Math.round(w) + ' by ' + Math.round(h));
    }
  });
  return { bad, n: all.length };
})()`;

export const liftWideScenario = {
  name: "nothing lies over anything else on a laptop's first screen",
  async run(p, base) {
    const bad = []; let looked = 0;
    await p.send('Emulation.setTouchEmulationEnabled', { enabled: false });
    for (const [i, day] of ['u4a', 'l4a', 'f3a'].entries()) for (const [k, [width, height]] of SIZES.entries()) {
      await p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      if (!i && !k) await p.go(`${base}strength.html?day=${day}`);
      else { await p.evaluate(`document.documentElement.dataset.ready = ''; location.href = 'strength.html?day=${day}&${k}'`).catch(() => {}); }
      await p.waitFor(`${READY} && location.search.startsWith('?day=${day}')`, `${day} at ${width}`);
      await new Promise((ok) => { setTimeout(ok, 250); });
      for (const rows of WITH) {
        const { bad: found, n } = await p.evaluate(LOOK(rows)); looked += 1;
        if (n < 8) bad.push(`${day} at ${width}: only ${n} things on the screen`);
        if (found.length) bad.push(`${day} at ${width} with ${rows.join(', ') || 'nothing more'}: ${found.slice(0, 3).join(', ')}`);
        if (process.env.SHOTS && (found.length || rows.length === 3)) writeFileSync(`${process.env.SHOTS}/wide-${day}-${width}-${rows.join('-') || 'plain'}.png`, Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
      }
    }
    if (bad.length) throw new Error(`${bad.length} of ${looked}: ${bad.slice(0, 12).join('; ')}`);
    return { looked };
  },
};
