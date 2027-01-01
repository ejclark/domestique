/**
 * One lift large on a laptop, a TV, a tablet and a phone on its side (lift-lesson.css): opened from the day's own list, he has the screen and teaches himself, his line is read from the bench, and his
 * name, weight and Start stand beside him. And in a workout that is half done, on a phone and on a laptop: a lift opened there takes nothing from it.
 *   node tools/look/ask.mjs run tools/e2e/run.mjs --only "one lift large" --shots "{out}"
 */
import { writeFileSync } from 'node:fs';
import { LOOK } from './lift-wide.mjs';

const must = (ok, why) => { if (!ok) throw new Error(why); };
const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
const READY = `document.documentElement.dataset.ready === 'strength'`;
/** [what it is, width, height, does a finger point] */
const SIZES = [['a small laptop', 1270, 730, false], ['his laptop', 1512, 860, false], ['a TV', 1920, 1080, false], ['half a window', 756, 860, false], ['a phone on its side', 866, 360, true]];
/** Five lifts and eight at every size; the other days, for their names, on his laptop. */
const DAYS = [[4, 'u4a', SIZES], [3, 'f3a', SIZES], [4, 'l4a', [SIZES[1]]], [4, 'l4b', [SIZES[1]]]];
const LESSON = `document.querySelector('#plan [data-on="true"] lift-lesson')`;
/** Page code: is he large, is everything beside him, and does nothing lie over anything? hand: a finger points */
const FAULTS = (hand) => `(() => {
  const bad = [], $ = (id) => document.getElementById(id), W = innerWidth, H = innerHeight, box = (e) => e.getBoundingClientRect(), ink = (n) => { const r = document.createRange(); r.selectNodeContents(n); return r.getBoundingClientRect(); };
  const l = ${LESSON}; if (!l) return ['he does not teach']; if (!l.dataset.drawn) bad.push('nothing is drawn');
  const pic = box(l.querySelector('.ll-pic')), line = l.querySelector('.ll-line'), words = ink(line), row = box($('plan-row')), start = box($('start')), name = ink($('front-name')), lb = box(document.querySelector('#plan [data-on="true"] :is(.st-lbs, .st-tile-load)'));
  if (pic.height < (W > H ? H * 0.68 : W * 0.45)) bad.push('his picture is ' + Math.round(pic.height) + ' of ' + H + ' high'); if (words.height > box(line).height + 1) bad.push('his line takes more room than it has');
  if (parseFloat(getComputedStyle(line).fontSize) * (Number(getComputedStyle(document.body).zoom) || 1) < H * 0.045 && W > H) bad.push('his line is small for the bench');
  const all = [['his picture', pic], ['his line', words], ['the others', row], ['Start', start], ['his name', name], ['his sets', ink($('front-date'))], ['the weight', lb], ['the way back', box($('front-back'))]];
  for (const [what, q] of all) if (q.width < 2 || q.left < -1 || q.right > W + 1 || q.top < -1 || q.bottom > H + 1) bad.push(what + ' is not on the screen ' + JSON.stringify([q.left, q.top, q.right, q.bottom].map(Math.round)));
  all.forEach(([a, p], i) => { for (const [b, q] of all.slice(i + 1)) if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 4 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 5) bad.push(a + ' lies over ' + b); });
  if ($('front-name').scrollWidth > $('front-name').clientWidth + 1) bad.push('a word of his name is cut');
  if (${hand}) for (const e of [$('front-back'), $('start'), ...document.querySelectorAll('#plan [data-on="true"] .st-lbs > button')]) if (Math.min(box(e).width, box(e).height) < 43) bad.push((e.innerText || e.id) + ' is small for a finger');
  if (document.scrollingElement.scrollHeight > H + 1 && getComputedStyle(document.documentElement).overflowY !== 'hidden') bad.push('the page scrolls');
  return bad.concat((${LOOK}).bad);
})()`;

export const liftLargeScenario = {
  name: 'one lift large on a laptop, a TV and a phone on its side, and in a half-done workout',
  long: true,
  async run(p, base) {
    const bad = [], shot = async (n) => { if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/large-${n.replace(/[^a-z0-9]+/gi, '-')}.png`, Buffer.from((await p.shot({ format: 'png' })).data, 'base64')); };
    const size = async (width, height, hand) => { await p.send('Emulation.setTouchEmulationEnabled', { enabled: hand }); await p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: hand ? 2 : 1, mobile: hand }); };
    const seed = (days) => p.evaluate(`(async () => { const { KEY } = await import('./src/strength/store.js'); localStorage.clear(); sessionStorage.clear(); localStorage.setItem(KEY, JSON.stringify({ days: ${days}, startAt: Date.now(), planAt: Date.now(), gearSeen: true, buddy: false, usual: { at: 0, weights: {} }, lifts: {}, sessions: [] })); })()`);
    const drawn = (id = '') => p.waitFor(`${LESSON}?.dataset.drawn && (!'${id}' || ${LESSON}.getAttribute('lift') === '${id}')`, `him, large ${id}`, 15000);
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `addEventListener('beforeunload', (e) => e.stopImmediatePropagation(), true);` });
    await p.go(`${base}strength.html`); await p.waitFor(READY, 'the lifting page');
    // every lift of a day, at every size: from the list on a laptop, from its tile on a phone on its side
    const still = (on) => p.send('Emulation.setEmulatedMedia', { features: on ? [{ name: 'prefers-reduced-motion', value: 'reduce' }] : [] }); await still(true); // where things stand: no film has to come for that
    for (const [days, day, sizes] of DAYS) {
      await seed(days);
      for (const [what, width, height, hand] of sizes) {
        await size(width, height, hand); await p.go(`${base}strength.html?look=${day}&at=${width}`); await p.waitFor(READY, `${day} on ${what}`);
        const n = await p.evaluate(`[...document.querySelectorAll('.st-day-go')].filter((e) => e.checkVisibility()).length`); if (!hand && !n) { bad.push(`${what}, ${day}: nothing on the list opens`); continue; }
        await p.evaluate(`(${hand} ? document.querySelector('#plan .st-tile-go') : document.querySelector('.st-day-go')).click()`);
        await drawn(); await shot(`${what}, ${day}`);
        bad.push(...(await p.evaluate(`(async () => { const out = [], frame = () => new Promise(requestAnimationFrame); for (const b of [...document.getElementById('plan-row').children]) { const id = b.dataset.ex; b.click();
          const end = performance.now() + 4000; while (performance.now() < end && !(${LESSON}?.getAttribute('lift') === id && ${LESSON}.dataset.drawn)) await frame(); await frame(); out.push(...(${FAULTS(hand)}).map((w) => id + ': ' + w)); } return out; })()`)).map((b) => `${what}, ${day}, ${b}`));
        await p.evaluate('history.back()'); await p.waitFor(`!location.hash && !document.getElementById('pick').dataset.one`, 'one step back, the whole day again');
      }
    }
    await still(false);
    const tell = () => { if (bad.length) throw new Error(`${bad.length}: ${bad.slice(0, 14).join('; ')}`); };
    // what he does there: well, the mistake, held by a click; every lift's words fit their line
    await seed(4); await size(1512, 860, false); await p.go(`${base}strength.html?look=u4a`); await p.waitFor(READY, 'the laptop'); await shot('laptop, the day');
    const part = async (want) => { const says = await p.evaluate(`new Promise((ok) => { const end = performance.now() + 25000, look = () => { const l = ${LESSON}; if (l?.dataset.part === '${want}') ok(l.querySelector('.ll-line').textContent); else if (performance.now() > end) ok('nothing'); else requestAnimationFrame(look); }; look(); })`); await wait(1200); await shot(`laptop, ${want}`); return says; }; // read as it comes: asked for later, a busy machine was at the next one
    must(await p.evaluate(`['li:nth-child(4) b', 'li:nth-child(4) .st-day-sets'].every((s) => { const e = document.querySelector('.st-day-lifts ' + s), q = e.getBoundingClientRect(); return document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2)?.matches('.st-day-go'); })`), 'a click on a name of the list does not land on its row');
    await p.tap('.st-day-lifts li:nth-child(4) .st-day-go'); await drawn('hammer-curl'); await p.waitFor(`${LESSON}.dataset.state === 'plays'`, 'his film', 15000);
    await p.evaluate(`(() => { const n = ${LESSON}, h = n.parentElement; n.remove(); h.append(n); })()`);
    const said = [await part('rep'), await part('wrong')]; if (said.join() !== 'Elbows stay put,Elbows drifting') bad.push(`good form, then the mistake: ${said}`);
    await p.tap('#plan [data-on="true"] .st-tile-go'); await p.waitFor(`${LESSON}.dataset.state === 'held'`, 'a click to hold him');
    bad.push(...await p.evaluate(`(async () => { const { HOW } = await import('./src/lifter3d/how/index.js'), { lessonOf } = await import('./src/strength/how-show.js'), line = ${LESSON}.querySelector('.ll-line'), out = [];
      for (const id of Object.keys(HOW)) for (const w of Object.values(lessonOf(id).words).filter(Boolean)) { line.style.setProperty('--c', String(w.length + 2)); line.firstChild.textContent = w; const r = document.createRange(); r.selectNodeContents(line); if (r.getBoundingClientRect().height > line.getBoundingClientRect().height + 1 || r.getBoundingClientRect().width > line.getBoundingClientRect().width) out.push(id + ': ' + w); } return out; })()`));
    // from Plan and settings too, and back to it
    await p.evaluate('history.back()'); await p.waitFor(`!location.hash`, 'the day'); await p.evaluate(`document.getElementById('day-more').click()`); await p.waitFor(`location.hash === '#plan'`, 'Plan and settings'); await p.evaluate(`document.querySelector('#plan [data-lift="row"]').click()`); await drawn('row'); await p.tap('#front-back'); await p.waitFor(`location.hash === '#plan'`, 'Plan and settings again');
    // a workout under way, then one that was stopped half done: on a phone, and on the laptop
    const work = `(JSON.parse(localStorage.getItem('domestique:strength:open') ?? 'null')?.session.log.filter((r) => r.kind === 'work').length ?? 0)`, live = () => p.evaluate(`document.getElementById('live').dataset.screen`);
    for (const [what, width, height, hand] of [['phone', 412, 846, true], ['laptop', 1512, 860, false]]) {
      const open = hand ? `#plan [data-lift="hammer-curl"]` : `.st-day-lifts li:nth-child(4) .st-day-go`;
      await size(width, height, hand); await seed(4); await p.go(`${base}strength.html?look=u4a&half=${what}`); await p.waitFor(READY, `the ${what}`);
      await p.evaluate(`document.querySelector('${open}').click()`); await drawn('hammer-curl'); await p.tap('#start'); await p.waitFor(`location.hash === '#workout'`, 'Start, from the large lift');
      await p.waitFor(`document.getElementById('live').dataset.screen === 'ready'`, 'before the first set'); for (let i = 0; i < 12 && (await live()) === 'ready'; i += 1) { await p.evaluate(`[...document.querySelectorAll('#ask-box button')].find((b) => b.textContent === 'No')?.click()`); await wait(700); await p.evaluate(`{ const d = document.getElementById('done'); if (document.getElementById('live').dataset.screen === 'ready' && !d.hidden) d.click(); }`); await wait(300); }
      must((await live()) === 'set', `${what}: the first set never came`);
      for (let i = 0; i < 12 && !(await p.evaluate(work)); i += 1) { await wait(800); await p.evaluate(`document.getElementById({ set: 'done', rest: 'skip' }[document.getElementById('live').dataset.screen] ?? 'done').click()`); await wait(1200); } // the warm-up first: it doesn't count
      const had = await p.evaluate(work); must(had === 1, `${what}: no set that counts`);
      await p.evaluate('history.back()'); await p.waitFor(`document.getElementById('pick').checkVisibility()`, 'out of the rest'); await wait(300); await shot(`${what}, a workout under way`);
      must(await p.evaluate(`document.getElementById('open-go').checkVisibility()`), `${what}: Back from the workout has no way into it again`);
      must((await p.evaluate(work)) === had, `${what}: the set is gone`); await p.tap('#open-go'); await p.waitFor(`location.hash === '#workout'`, 'back in the workout');
      // stopped: ended with sets left, the day's rest kept for later
      await wait(700); await p.evaluate(`dispatchEvent(new Event('pointermove'))`); await p.tap('#finish'); await p.waitFor(`document.getElementById('sure').checkVisibility()`, 'the question before it ends'); await p.tap('#sure-go'); await wait(1500); await shot(`${what}, ended half done`);
      await p.go(`${base}strength.html?half=${what}2`); await p.waitFor(READY, 'the next look'); await wait(300);
      if (await p.evaluate(`document.getElementById('left-later').checkVisibility()`)) await p.tap('#left-later');
      await wait(300); await shot(`${what}, what is left`); if (!hand) bad.push(...(await p.evaluate(LOOK)).bad.map((b) => `the day with a workout half done: ${b}`)); const goes = await p.evaluate(`document.getElementById('start').textContent`);
      await p.evaluate(`document.querySelector('${hand ? '#plan .st-tile-go' : '.st-day-go'}').click()`); await drawn(); await wait(200); await shot(`${what}, a lift of what is left`);
      if (!hand) bad.push(...(await p.evaluate(FAULTS(false))).map((b) => `${what}, half done: ${b}`));
      must((await p.evaluate(`document.getElementById('start').textContent`)) === goes && /^(Go on|Finish|Carry on)/.test(goes), `${what}: Start says "${goes}"`);
      await p.tap('#start'); await p.waitFor(`location.hash === '#workout'`, 'on with what is left'); await wait(400); await p.evaluate('history.back()'); await wait(400);
    }
    tell(); return { looked: DAYS.reduce((n, d) => n + d[2].length, 0) };
  },
};
