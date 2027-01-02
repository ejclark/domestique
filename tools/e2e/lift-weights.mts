/**
 * "The option to change weights is not apparent in the ui" and "a new user to the app is going to have to adjust weights" (Eric, Dec 29), in a real
 * Chrome with nothing saved. At each size every weight has its − and + in sight and whole, big enough for a tired thumb on a phone, with sets and
 * reps beside it, and + stays where it is while the number changes. Then a small change, a far one and one with the keys; it stays after a reload
 * and is what the workout begins with. What the lines of code can hold: test/acceptance/lift-weight-control.test.ts.
 *   node tools/look/ask.mts run tools/e2e/run.mts --only "someone new sets" --shots "{out}"
 */
import { writeFileSync } from 'node:fs';
import { worldSource } from '../rehearse/world.ts';
import { fresh } from './lift-mic.mts';

const must = (ok, why) => { if (!ok) throw new Error(why); };
const READY = `document.documentElement.dataset.ready === 'strength'`;
/** The day with the longest names beside a bench, the one with eight lifts, the short one, whose names stand large, and one where a lift stands in for another (Dec 31: that one had no control). */
const DAYS = [[3, 'easy', 'Curl'], [3, 'f3a', 'Split squat'], [4, 'u4a', 'Close-grip press'], [4, 'l4b', 'deadlift'], [4, 'l4a', 'deadlift']];
type Size = [name: string, width: number, height: number, mobile: boolean];
const SIZES: Size[] = [['phone', 412, 785, true], ['small phone', 360, 640, true], ['phone on its side', 785, 360, true], ['laptop', 1512, 860, false], ['TV', 1920, 1080, false]];
/** Page code: four days a week, no leg curl on the bench, and nothing lifted yet. */
const FOUR = `(async () => { const { KEY } = await import('./src/strength/store.js'); localStorage.setItem(KEY, JSON.stringify({ days: 4, startAt: Date.now(), planAt: Date.now(), gearSeen: true, kit: { legcurl: false }, lifts: {}, sessions: [] })); })()`;
/** Where every moment of a workout is walked: the three laptop sizes, a TV, and a phone each way. */
const MOMENTS: Size[] = [['laptop 1280', 1280, 720, false], ['laptop 1440', 1440, 900, false], ['laptop short', 1440, 700, false], ['TV', 1920, 1080, false], ['phone', 412, 785, true], ['small phone', 360, 640, true], ['phone on its side', 780, 360, true]];
/** Page code: every weight's control that shows, and what is wrong with it. A size is in the page's own px, as a thumb meets it. */
const FAULTS = (thumb) => `(() => {
  const seen = [...document.querySelectorAll('.st-lbs')].filter((n) => n.checkVisibility()), bad = [];
  const ink = (n) => { const r = document.createRange(); r.selectNodeContents(n); return r.getBoundingClientRect(); };
  for (const n of seen) {
    const home = n.closest('li, .st-lift-card'), name = home.querySelector('.st-tile-name b, li b, b').textContent, say = (why) => bad.push(name + ': ' + why);
    const [less, mid, more] = [...n.children], box = (e) => e.getBoundingClientRect(), edge = box(home);
    for (const b of [less, more].filter((e) => e.checkVisibility())) { const r = box(b); if (${thumb} && Math.min(r.width, r.height) < ${thumb}) say(b.textContent + ' is ' + Math.round(r.width) + ' by ' + Math.round(r.height)); }
    const now = mid.children[0].textContent; mid.children[0].textContent = '12.5'; // the widest a weight gets, whatever stands there today
    const words = [...mid.children].filter((e) => e.tagName !== 'SELECT').map(ink), arrow = getComputedStyle(mid, '::after'), zoom = mid.currentCSSZoom || 1;
    const right = Math.max(...words.map((r) => r.right)) + (arrow.content === 'none' ? 0 : 1) * (parseFloat(arrow.width) + parseFloat(arrow.marginLeft) + (parseFloat(getComputedStyle(mid).columnGap) || 0)) * zoom;
    if (Math.min(...words.map((r) => r.left)) < box(mid).left + 2 || right > box(mid).right - 1) say('12.5 has ' + Math.round(box(mid).width) + ' px and takes ' + Math.round(right - Math.min(...words.map((r) => r.left))));
    mid.children[0].textContent = now;
    if (box(n).right > edge.right + 9 || box(n).left < edge.left) say('the control leaves its lift'); if (box(n).right > innerWidth || edge.right > innerWidth) say('it is cut off at the edge of the window');
    const title = ink(home.querySelector('.st-tile-name, li > span > b')); if (Math.min(title.right, box(n).right) - Math.max(title.left, box(n).left) > 1 && Math.min(title.bottom, box(n).bottom) - Math.max(title.top, box(n).top) > 6) say('it lies over the name');
    const dose = [...home.querySelectorAll('.st-tile-dose, .st-day-sets')].find((e) => e.checkVisibility()); if (!dose || !/\\d × \\d/.test(dose.textContent)) say('no sets and reps beside it');
    if (more.checkVisibility()) { const hit = document.elementFromPoint((box(more).left + box(more).right) / 2, (box(more).top + box(more).bottom) / 2); if (hit && hit !== more && hit.closest('.st-lift-card, li') === home) say('something lies over +'); }
  }
  return { n: seen.length, bad };
})()`;

/** Page code: the ways to change a weight that stand on the workout's screen: what each says, and whether a press lands on it. */
const NOW = `(() => {
  const live = document.getElementById('live'), W = innerWidth, H = innerHeight, all = [...live.querySelectorAll('#load-pick .st-lbs > button, #load-pick select, .st-on-weight, .st-by-step')].filter((e) => e.checkVisibility());
  const text = [...live.querySelectorAll('#label, #clock, .st-next-name, #exercise, #steps li, .st-ask-line, .st-ask-ways button, #lift-ctl button, #count-ctl button, #rest-ctl button, #done, #set-was, #set-say, .st-count-in, .st-count-in *, #target .st-cell, .st-next-target .st-cell')].filter((e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && e.textContent.trim() && getComputedStyle(e).clipPath === 'none');
  const box = document.querySelector('#load-pick:not([hidden]) .st-lbs')?.getBoundingClientRect(), over = !box?.width ? [] : text.filter((e) => { const r = document.createRange(); r.selectNodeContents(e); const q = e.matches('button') ? e.getBoundingClientRect() : r.getBoundingClientRect(); return Math.min(q.right, box.right) - Math.max(q.left, box.left) > 2 && Math.min(q.bottom, box.bottom) - Math.max(q.top, box.top) > 3; }).map((e) => e.id || e.textContent.trim().slice(0, 30));
  const ways = all.map((e) => { const r = e.getBoundingClientRect(), at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { what: e.getAttribute('aria-label'), high: Math.round(r.height), hit: Boolean(at && (at === e || e.contains(at))), out: r.right > W + 1 || r.bottom > H + 1 || r.x < -1 }; });
  const go = [...document.querySelectorAll('#done, #skip')].find((e) => e.checkVisibility()), g = go?.getBoundingClientRect(), on = g && document.elementFromPoint(g.x + g.width / 2, g.bottom - 6);
  return { screen: live.dataset.screen, go: Boolean(g && g.bottom <= H + 1 && on && (on === go || go.contains(on))), wide: document.documentElement.scrollWidth - W, tall: document.documentElement.scrollHeight - H, ways, over, plus: [...document.querySelectorAll('#load-pick .st-lbs > button, #live .st-by-step')].filter((e) => e.checkVisibility()).length, asked: Boolean(document.querySelector('#ask-box:not([hidden]) .st-ask-ways button') || !document.getElementById('ask').hidden) };
})()`;
/** Every moment of a workout that begins with weights a stranger was given: is there a way to change the one on the screen? With the microphone blocked, so by hand. */
async function everyMoment(p, base, [size, width, height, mobile], shot) {
  const bad = [], run = (ms) => p.evaluate(`rehearsal.run(${ms})`), seen: Loose = {};
  await p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: mobile ? 2 : 1, mobile }); await p.send('Emulation.setTouchEmulationEnabled', { enabled: mobile });
  await fresh(p, base); await p.evaluate(FOUR); await p.go(`${base}apps.html`); await p.go(`${base}strength.html?look=u4a`);
  await p.waitFor(`${READY} && window.rehearsal`, 'the lifting page');
  await p.evaluate(`rehearsal.ear.die(); document.getElementById('start').click()`); await run(1500);
  const press = (q) => p.evaluate(`(() => { const b = [...document.querySelectorAll('${q}')].filter((e) => e.checkVisibility() && !e.disabled).pop(); b?.click(); return Boolean(b); })()`);
  for (let i = 0; i < 6 && await press('#ask-box:not([hidden]) .st-ask-ways button'); i += 1) await run(1500);
  const look = async (when) => {
    const v = await p.evaluate(NOW); seen[when] = v.ways.length; await shot(`${size}-${when}`);
    if (!v.go) bad.push(`${size}, ${when}: the button that goes on is off the screen or covered`);
    if (v.wide > 1) bad.push(`${size}, ${when}: the page is ${v.wide} px too wide`);
    if (v.tall > 1) bad.push(`${size}, ${when}: the page scrolls by ${v.tall} px`);
    if (!v.ways.length) bad.push(`${size}, ${when}: no way to change the weight`);
    for (const w of v.ways) if (!w.hit || w.out || w.high < (mobile ? 44 : 26)) bad.push(`${size}, ${when}: "${w.what}" can't be pressed: ${JSON.stringify(w)}`);
    if (!v.asked && v.plus !== 2) bad.push(`${size}, ${when}: ${v.plus} of − and +`);
    if (v.over.length) bad.push(`${size}, ${when}: it lies over ${v.over.join(', ')}`);
  };
  await look('before the first set');
  await press('#done'); await run(3000); await press('#options'); await run(1000); await look('in a set, its options open');
  await press('#options'); await run(500); await press('#done'); await run(9000); await look('after a warm-up');
  for (let i = 0; i < 30; i += 1) {
    const at = await p.evaluate(`(() => { const l = document.getElementById('live'); return [l.dataset.screen, /set 1 of/.test(document.getElementById('next').textContent) && l.dataset.screen === 'rest' && !/Warm-up/.test(document.getElementById('next').textContent) && document.getElementById('sets-done').textContent + document.getElementById('progress').textContent]; })()`);
    if (at[0] === 'rest' && at[1] && await p.evaluate(`!document.getElementById('set-was').hidden || !document.getElementById('ask').hidden || !document.getElementById('ask-box').hidden`)) { await run(9000); await look('before the next lift, never done today'); break; }
    await press(at[0] === 'rest' ? '#skip' : '#done'); await run(2500);
  }
  if (!seen['before the next lift, never done today']) bad.push(`${size}: no rest before a lift that is new today`);
  return { bad, seen };
}

export const liftWeightsScenario = {
  name: 'someone new sets their weights: seen at once, a little or a lot, and kept',
  async run(p, base) {
    const bad = [], [, width, height] = SIZES[0];
    const shot = async (n) => { if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/weights-${n.replace(/[^a-z0-9]+/gi, '-')}.png`, Buffer.from((await p.shot({ format: 'png' })).data, 'base64')); };
    const size = async (w, h, mobile, scale = 1) => { await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: scale, mobile }); await p.send('Emulation.setTouchEmulationEnabled', { enabled: mobile }); };
    const again = async () => { await p.evaluate(`document.documentElement.dataset.ready = ''`); await p.send('Page.reload'); await p.waitFor(READY, 'the lifting page again'); };
    const live = (what) => `[...document.querySelectorAll('[data-aim="${what}"]')].find((n) => n.checkVisibility())`;
    const number = (ex) => p.evaluate(`${live(ex)}.parentElement.querySelector('b').textContent`);
    const look = async (name, w, h, mobile, day) => {
      await size(w, h, mobile, mobile ? 2 : 1);
      await p.evaluate(`${mobile ? `document.querySelector('.st-lift-card').scrollIntoView({ block: 'start' });` : 'scrollTo(0, 0);'} new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))`);
      const { n, bad: b } = await p.evaluate(FAULTS(name.includes('side') ? 36 : mobile ? 44 : 0));
      must(n > 1, `${name}, ${day}: ${n} weights can be changed`);
      bad.push(...b.map((x) => `${name}, ${day}, ${x}`));
      await shot(`${name}-${day}`);
    };
    for (const [days, day, has] of DAYS) {
      await size(width, height, true);
      if (days === 4) { await p.evaluate(FOUR); }
      await p.go(`${base}strength.html?look=${day}`); await p.waitFor(READY, `the lifting page on ${day}`); await p.letters();
      must((await p.evaluate(`document.getElementById('plan').textContent`)).includes(has), `${day} has no ${has}: another day stands there`);
      for (const s of SIZES) await look(...s, day);
      await size(1512, 860, false); await p.waitFor(`document.querySelector('#plan .st-lbs').checkVisibility()`, 'the day on a laptop');
      await look('laptop, the day', 1512, 860, false, day);
    }
    must(!bad.length, bad.join('; '));
    // every lift of the last day, the one that stands in too: a step on, and it is kept
    const weights = () => p.evaluate(`Object.fromEntries([...document.querySelectorAll('#plan .st-lbs select')].map((s) => [s.dataset.aim, Number(s.value)]))`);
    const before = await weights();
    for (const ex of Object.keys(before)) await p.evaluate(`document.querySelector('#plan [data-aim="${ex}+"]').click()`);
    const after = await weights();
    await p.go(`${base}strength.html?look=${DAYS.at(-1)[1]}&again`); await p.waitFor(READY, 'the same day, opened again'); // a plain reload opens on today's
    const kept = await weights(), stuck = Object.keys(before).filter((ex) => !(after[ex] > before[ex]) || kept[ex] !== after[ex]);
    must(Object.keys(before).length === 5 && !stuck.length, `these don't change and stay: ${stuck.join(', ')} of ${JSON.stringify({ before, after, kept })}`);
    await p.evaluate('localStorage.clear()');
    await p.go(`${base}strength.html?look=f3a`); await p.waitFor(READY, 'the lifting page');

    await size(width, height, true);
    await p.evaluate(`${live('split-squat+')}.scrollIntoView({ block: 'center' })`);
    const at = `${live('split-squat+')}.getBoundingClientRect().left`, was = await p.evaluate(at), from = await number('split-squat');
    for (let k = 0; k < 2; k += 1) await p.tap('#plan [data-aim="split-squat+"]');
    const two = await number('split-squat');
    must(Number(two) > Number(from), `+ twice left ${from} at ${two}`);
    must(await p.evaluate(at) === was, '+ moved from under the finger');
    must(!(await p.evaluate(`document.getElementById('tech')?.checkVisibility() ?? false`)), 'a tap on + opened the lift');
    await p.evaluate(`(() => { const s = ${live('db-bench')}; s.value = '50'; s.dispatchEvent(new Event('change')); })()`);
    must(await number('db-bench') === '50', `picked 50, and it says ${await number('db-bench')}`);
    must(await p.evaluate(`${live('db-bench')}.closest('.st-lift-card').innerText.includes('was 20')`), 'nothing says what it was');
    await shot('phone-changed');
    await again();
    must(await number('split-squat') === two && await number('db-bench') === '50', 'gone after a reload');

    // with the keys: the focus stays on + through each step
    await p.waitFor(`(() => { const b = ${live('row+')}; if (document.activeElement === b && window.focusHeld) return true; window.focusHeld = document.activeElement === b; b.focus(); return false; })()`, 'the focus on +'); // the page draws once more just after it opens
    const row = Number(await number('row'));
    for (let k = 0; k < 2; k += 1) await p.evaluate('document.activeElement.click()');
    must(Number(await number('row')) > row + 2.5, `twice + with the keys: ${row} to ${await number('row')}`);
    await p.evaluate(`document.getElementById('start').click()`);
    // a first workout asks what they usually lift, then what hurts: "not sure" and "no" leave what they set
    const step = `document.querySelector('#live:not([hidden]) #target')?.textContent ?? ''`;
    await p.waitFor(`(() => { [...document.querySelectorAll('#ask-box button, #usual-light')].find((b) => b.checkVisibility() && /^(No|Not sure)\\b/.test(b.textContent))?.click(); return document.getElementById('ask-box').hidden && /\\d/.test(${step}); })()`, 'the first set');
    const first = await p.evaluate(step), lbs = Number(/([\d.]+) lb/.exec(first)?.[1]);
    must([Number(two), Number(two) / 2].includes(lbs), `the workout begins at "${first}": neither ${two} nor its warm-up of half that`);
    await shot('phone-workout');
    // after the first real set at a weight they set: how to change it stands there, and nothing had to be answered or opened first (LESSONS 142)
    const screen = `document.getElementById('live').dataset.screen`, up = (id) => `document.getElementById('${id}').checkVisibility()`;
    const trail = `(window.trail ??= [])`;
    await p.waitFor(`(() => {
      const at = ${screen}, now = [at, at === 'set' ? ${step} : document.getElementById('next').textContent.slice(0, 40), ${up('ask')} ? 'asked' : ''].filter(Boolean).join(' | ');
      if (${trail}.at(-1) !== now) ${trail}.push(now);
      if (at === 'rest' && window.liftedIt) return true;
      window.liftedIt = at === 'set' && /(^|\\D)${two} lb/.test(${step}); // the set they are in, not "Last set": that line gives way to a blocked microphone or a voice that stopped, as here
      [...document.querySelectorAll('#skip, #done')].find((b) => b.checkVisibility())?.click();
      return false;
    })()`, 'the rest after the first working set', 60000).catch(async (e) => { await shot('phone-rest-after-lost'); throw new Error(`${e.message}: ${(await p.evaluate(trail)).join(' > ')}`); });
    await shot('phone-rest-after');
    const ways = await p.evaluate(`[...document.querySelectorAll('#load-pick .st-lbs > button, #load-pick select')].map((b) => { const r = b.getBoundingClientRect(); return r.height >= 44 && b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); })`);
    must(!(await p.evaluate(up('ask'))) && ways.length === 3 && ways.every(Boolean), `after a set, the weight can't be changed: ${JSON.stringify(ways)}`);
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: worldSource({}) });
    const all = [];
    for (const it of MOMENTS) { const { bad: b, seen } = await everyMoment(p, base, it, shot); bad.push(...b); all.push(`${it[0]} ${Object.values(seen).join('/')}`); }
    must(!bad.length, `${bad.length}: ${bad.slice(0, 14).join('; ')}`);
    return { sizes: SIZES.length, moments: all };
  },
};
