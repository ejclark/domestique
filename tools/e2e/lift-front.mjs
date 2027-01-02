/**
 * The first screen of Lifting on a phone held upright (Eric's pick, Dec 29: "C, both in one"), in a real Chrome: every kind of day, on four sizes of phone. All lifts at once: each has its picture with the
 * whole rep in it, its name, its sets and its weight, nothing over anything else, and the first ones stand on the first screen. One tapped is large, the others in a row over Start. Start never moves.
 * What the lines of code can hold: test/acceptance/lift-front.test.js.
 *   node tools/look/ask.mjs run tools/e2e/run.mjs --only "lifts first" --shots "{out}"
 */
import { writeFileSync } from 'node:fs';

const must = (ok, why) => { if (!ok) throw new Error(why); };
const READY = `document.documentElement.dataset.ready === 'strength'`;
const SIZES = [['phone', 412, 846], ['big phone', 430, 932], ['small phone', 360, 640], ['tiny phone', 320, 568]];
/** Five and six lifts, eight, the easy one that stands one under the other, and the longest names. */
const DAYS = [[4, 'u4a'], [4, 'l4a'], [4, 'u4b'], [4, 'l4b'], [3, 'f3a'], [3, 'f3b'], [3, 'easy'], [3, 'bonus']];
/** Page code: what is wrong with the screen as it stands. */
const FAULTS = `(() => {
  const bad = [], seen = (e) => e && e.checkVisibility() && e.getClientRects().length, box = (e) => e.getBoundingClientRect(), $ = (id) => document.getElementById(id), H = innerHeight, W = innerWidth;
  const ink = (n) => { const r = document.createRange(); r.selectNodeContents(n); return r.getBoundingClientRect(); };
  const over = (a, b, px = 1.5) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > px && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > px;
  const start = box($('start')), mic = box($('buddy-row')), one = $('pick').dataset.one, cards = [...document.querySelectorAll('#plan .st-lift-card')].filter(seen);
  if (one && cards[0]?.querySelector('lift-lesson')) { // the large one teaches: his picture, a line, his weight, one under the other
    const c = cards.shift(), say = (why) => bad.push(one + ', large: ' + why), edge = box(c), l = c.querySelector('lift-lesson'), pic = box(l.querySelector('.ll-pic')), line = box(l.querySelector('.ll-line')), words = ink(l.querySelector('.ll-line')), lb = box(c.querySelector('.st-lbs, .st-tile-load')), row = box($('plan-row'));
    if (!l.dataset.drawn) say('nothing is drawn'); if (pic.width < W * 0.85 || pic.height < (H < 600 ? 80 : H * 0.2)) say('his picture is ' + Math.round(pic.width) + ' by ' + Math.round(pic.height));
    if (!l.querySelector('.ll-line').textContent.trim()) say('no words'); if (words.height > line.height + 1 || words.left < edge.left || words.right > edge.right) say('the words leave their line: ' + l.querySelector('.ll-line').textContent);
    if (over(line, lb) || lb.bottom > row.top + 1 || lb.top < line.bottom - 1) say('the weight lies over something ' + JSON.stringify([line.bottom, lb.top, lb.bottom, row.top].map(Math.round)));
    const dose = ink($('front-date')), top = ink($('front-name')); if (over(top, dose, 5) || dose.bottom > pic.top + 2 || dose.right > W - 8) say('name, sets and picture run into each other ' + JSON.stringify([top.bottom, dose.top, dose.bottom, pic.top, dose.right].map(Math.round)));
    if (over(ink($('front-back')), box($('front-plan')))) say('the way back lies over Plan'); if (Math.abs((lb.left + lb.right) / 2 - W / 2) > 3) say('the weight is not in the middle');
    for (const b of c.querySelectorAll('.st-lbs > button')) if (Math.min(box(b).width, box(b).height) < 44) say(b.textContent + ' is small');
    cards.push(c);
  } else for (const c of cards) {
    const name = c.querySelector('.st-tile-name b'), say = (why) => bad.push(name.textContent + ': ' + why), edge = box(c), title = ink(name), dose = c.querySelector('.st-tile-dose b'), lb = c.querySelector('.st-lbs, .st-tile-load'), note = c.querySelector('.st-note'), pic = c.querySelector('.st-rep');
    if (!pic || box(pic).height < 40) { say('no picture'); continue; }
    const s = getComputedStyle(pic), v = (k) => parseFloat(s.getPropertyValue('--' + k)), him = pic.querySelector('lift-loop') ?? pic.querySelector('img'), r = box(him), clear = parseFloat(getComputedStyle(c).getPropertyValue('--clear'));
    const at = { left: r.left + r.width * v('l'), right: r.left + r.width * v('r'), top: r.top + r.height * v('t'), low: r.top + r.height * v('low') };
    if (at.left < edge.left - 1 || at.right > edge.right + 1 || at.top < edge.top - 1 || at.low > edge.bottom - clear + 2) say('part of the rep leaves the picture ' + JSON.stringify([at.left - edge.left, edge.right - at.right, at.top - edge.top, edge.bottom - clear - at.low].map(Math.round)));
    if ((at.right - at.left) < edge.width * 0.3 && (at.low - at.top) < (edge.height - clear) * 0.6) say('he is small in his picture');
    for (const [what, q] of [['the name', title], ['the sets', ink(dose)], ['the weight', box(lb)], ...(note ? [['the note', box(note)]] : [])]) if (q.left < edge.left - 0.5 || q.right > edge.right + 0.5 || q.bottom > edge.bottom + 1 || q.top < edge.top) say(what + ' leaves the tile');
    if (over(title, ink(dose))) say('the sets lie over the name'); if (over(title, box(lb), 3) || over(ink(dose), box(lb), 3)) say('the weight lies over the words'); if (title.height > 44) say('three lines of name');
    for (const b of c.querySelectorAll('.st-lbs > button')) { const q = box(b); if (Math.min(q.width, q.height) < 40) say(b.textContent + ' is ' + Math.round(q.width) + ' by ' + Math.round(q.height)); }
  }
  if (box($('front-name')).left < 0 || ink($('front-name')).right > W) bad.push('the word runs off the page'); if (!one && seen($('front-date')) && over(ink($('front-name')), ink($('front-date')))) bad.push('the date lies over the word');
  if (seen($('front-line')) && over(ink($('front-line')), box($('front-plan')))) bad.push('the line on top lies over Plan'); if (seen($('front-line')) && ink($('front-line')).height > 42) bad.push('the line on top takes three lines');
  if (start.bottom > H || start.top < H - 100 || start.height < 56 || over(start, mic) || mic.width < 48) bad.push('Start or the microphone is out of place');
  if (document.documentElement.scrollWidth > W) bad.push('the page is wider than the phone');
  if (!one) { const whole = cards.filter((c) => box(c).bottom <= start.top + 2).length; if (whole < Math.min(4, cards.length)) bad.push('only ' + whole + ' lifts whole on the first screen'); }
  else { const row = [...$('plan-row').children].map(box); if (!row.length || row.some((q) => q.bottom > start.top + 2 || q.right > W || q.width < 36)) bad.push('the row under him does not fit'); if (cards.length !== 1) bad.push(cards.length + ' large ones'); if (row.some((q) => over(q, box(cards[0])))) bad.push('the row lies over him'); if (!seen($('front-back'))) bad.push('no way back to all lifts'); }
  const first = cards[0] && box(cards[0]);
  return { bad, start: [start.left, start.top, start.width, start.height].map(Math.round), top: first && Math.round(first.top), words: [...document.querySelectorAll('#front > *, #plan .st-tile-name, #plan .st-tile-dose b')].filter(seen).map((e) => e.textContent).join(' ').split(/\\s+/).length };
})()`;

export const liftFrontScenario = {
  name: 'the lifts first: every lift on the first screen of a phone, and the one tapped has all of it',
  async run(p, base) {
    const bad = [], tops = [];
    const shot = async (n) => { if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/front-${n.replace(/[^a-z0-9]+/gi, '-')}.png`, Buffer.from((await p.shot({ format: 'png' })).data, 'base64')); };
    const calm = `new Promise((ok) => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(ok)), 60))`;
    const pics = `Promise.all([...document.querySelectorAll('#pick .st-rep img')].filter((i) => i.checkVisibility()).map((i) => { i.loading = 'eager'; return i.decode().catch(() => {}); }))`;
    const look = async (what) => { await p.evaluate(`${pics}.then(() => ${calm})`); const got = await p.evaluate(FAULTS); bad.push(...got.bad.map((b) => `${what}: ${b}`)); await shot(what); return got; };
    await p.send('Emulation.setTouchEmulationEnabled', { enabled: true }); await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }); // the change itself is looked at once, below
    await p.go(`${base}strength.html`); await p.waitFor(READY, 'the lifting page');
    for (const [days, day] of DAYS) {
      await p.evaluate(`(async () => { const { KEY } = await import('./src/strength/store.js'); localStorage.setItem(KEY, JSON.stringify({ days: ${days}, was: ${day === 'u4a' ? 3 : null}, startAt: Date.now(), planAt: Date.now(), gearSeen: true, lifts: { 'db-bench': { weight: 52.5 }, 'close-press': { weight: 12.5 } }, sessions: [] })); })()`);
      for (const [size, width, height] of SIZES) {
        await p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true });
        await p.go(`${base}strength.html?look=${day}&front=${size.replace(' ', '')}`); await p.waitFor(READY, `${day} on a ${size}`);
        const all = await look(`${size}, ${day}`); tops.push(all.top);
        await p.evaluate(`document.querySelector('#plan .st-tile-go').click()`); await p.waitFor(`document.getElementById('pick').dataset.one`, 'the large one');
        const one = await look(`${size}, ${day}, one large`);
        if (one.start.join() !== all.start.join()) bad.push(`${size}, ${day}: Start moved from ${all.start} to ${one.start}`);
        await p.evaluate('history.back()'); await p.waitFor(`!document.getElementById('pick').dataset.one`, 'all lifts again');
      }
    }
    const tell = () => { if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/front.json`, JSON.stringify({ tops, bad }, null, 1)); if (bad.length) throw new Error(`${bad.length}: ${bad.slice(0, 14).join('; ')}`); };
    tell();
    // the page under it, and the change as he sees it: he grows out of his tile, and + leaves the picture shut
    await p.send('Emulation.setEmulatedMedia', { features: [] }); await p.send('Emulation.setDeviceMetricsOverride', { width: 412, height: 846, deviceScaleFactor: 2, mobile: true });
    await p.evaluate(`(async () => { const { KEY } = await import('./src/strength/store.js'); localStorage.setItem(KEY, JSON.stringify({ days: 4, was: 3, startAt: Date.now(), planAt: Date.now(), lifts: {}, sessions: [] })); })()`);
    await p.go(`${base}strength.html?look=u4a`); await p.waitFor(READY, 'the page once more');
    await p.tap('#plan [data-aim="db-bench+"]'); must(!(await p.evaluate(`document.getElementById('pick').dataset.one || location.hash`)), 'a tap on + opened the lift');
    must((await p.evaluate(`document.querySelector('#plan .st-lbs-n b').textContent`)) === '22.5', 'and + did nothing'); await look('phone, a weight changed');
    await p.evaluate(`[...document.querySelectorAll('#plan .st-tile-go')].at(3).click()`); await p.evaluate(`new Promise((ok) => setTimeout(ok, 150))`); await shot('phone, on the way');
    await p.waitFor(`document.getElementById('pick').dataset.one === 'hammer-curl' && !document.documentElement.matches(':active-view-transition')`, 'the hammer curl, large'); await look('phone, hammer curl');
    const at = `document.querySelector('#plan [data-on="true"] lift-lesson')`, part = async (want, what) => { // his words are read in the moment they stand there: a second and a half later a slow machine read the next ones (Dec 31, on main)
      const { words } = await p.waitFor(`(() => { const n = ${at}, w = n?.dataset.part === '${want}' && n.querySelector('.ll-line > span'); return w && Number(getComputedStyle(w).opacity) > 0.95 && { words: n.querySelector('.ll-line').textContent }; })()`, `${what}, its words in sight`, 20000); await shot(`phone, ${what}`); return words; };
    await p.waitFor(`${at}?.dataset.state === 'plays'`, 'his film'); must((await p.evaluate(`document.querySelectorAll('#pick :is(lift-loop, lift-lesson)').length`)) === 1, 'two of him move');
    await p.evaluate(`(() => { const n = ${at}, h = n.parentElement; n.remove(); h.append(n); })()`); // from the beginning: this process may have been slower than a whole round
    // good form first, then the mistake (Eric, Dec 31), a tap holds him, a swipe is not needed for the calm end
    const said = [await part('rep', 'done well'), await part('wrong', 'the mistake')]; must(said.join() === 'Elbows stay put,Elbows drifting', `good form, then the mistake: ${said}`);
    await p.tap('#plan [data-on="true"] .st-tile-go'); await p.waitFor(`${at}.dataset.state === 'held'`, 'a tap to hold him'); must(!(await p.evaluate(`document.getElementById('pick').hidden || !location.hash.startsWith('#lift-')`)), 'a tap on him opened something');
    await p.tap('#plan [data-on="true"] .st-tile-go'); await p.waitFor(`${at}.dataset.state === 'plays'`, 'a tap to go on'); await part('calm', 'only good form in the end');
    // on every lift there is: his picture is there, and its words fit
    const all = await p.evaluate(`(async () => { const [{ HOW }, { lessonOf }] = [await import('./src/lifter3d/how/index.js'), await import('./src/strength/how-show.js')], host = ${at}.parentElement, bad = []; const old = ${at}; old.remove();
      for (const [i, id] of Object.keys(HOW).entries()) { const n = Object.assign(document.createElement('lift-lesson'), lessonOf(id)); n.setAttribute('lift', id); host.append(n); const end = performance.now() + 9000, plays = i % 8 === 0; /* every eighth is played: each film is a file of its own, but one player plays them */ while (plays && performance.now() < end && n.dataset.state !== 'plays') await new Promise(requestAnimationFrame); if (plays && n.dataset.state !== 'plays') bad.push(id + ' does not play');
        const line = n.querySelector('.ll-line'); for (const w of Object.values(n.words).filter(Boolean)) { line.firstChild.textContent = w; const r = document.createRange(); r.selectNodeContents(line); if (r.getBoundingClientRect().height > line.clientHeight + 1) bad.push(id + ': ' + w); } n.remove(); }
      host.append(old); return bad; })()`); bad.push(...all);
    // and how to get in, on a lift that has to be got into
    await p.evaluate(`document.querySelector('#plan-row [data-ex="db-bench"]').click()`); must((await part('wrong', 'the bench press, wrong')) === 'Elbows too wide', 'the bench press says another mistake'); must((await part('in', 'getting in')) === 'First: knees kick the weights up', 'the way in has no words'); must(await p.evaluate(`[...${at}.querySelectorAll('.ll-way img')].every((i) => i.complete && i.naturalWidth)`), 'the way in has no pictures');
    await p.evaluate(`document.querySelector('#plan-row [data-ex="hammer-curl"]').click()`); await p.waitFor(`${at}?.getAttribute('lift') === 'hammer-curl'`, 'the hammer curl again');
    await p.tap('#front-back'); await p.waitFor(`!document.getElementById('pick').dataset.one`, 'all lifts, by the button');
    await p.evaluate(`document.getElementById('front-plan').click(); new Promise((ok) => setTimeout(ok, 900))`); must((await p.evaluate(`document.getElementById('front-week').getBoundingClientRect().top`)) < 200, 'Plan does not go to the plan'); await shot('phone, the plan');
    await p.evaluate(`scrollBy(0, 700); new Promise((ok) => setTimeout(ok, 200))`); await shot('phone, further down');
    tell();
    return { screens: DAYS.length * SIZES.length * 2, firstPictureAt: Math.max(...tops) };
  },
};
