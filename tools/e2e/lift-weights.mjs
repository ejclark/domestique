/**
 * "The option to change weights is not apparent in the ui" and "a new user to the app is going to have to adjust weights" (Eric, Dec 29), in a real
 * Chrome with nothing saved. At each size every weight has its − and + in sight and whole, big enough for a tired thumb on a phone, with sets and
 * reps beside it, and + stays where it is while the number changes. Then a small change, a far one and one with the keys; it stays after a reload
 * and is what the workout begins with. What the lines of code can hold: test/acceptance/lift-weight-control.test.js.
 *   node tools/look/ask.mjs run tools/e2e/run.mjs --only "someone new sets" --shots "{out}"
 */
import { writeFileSync } from 'node:fs';

const must = (ok, why) => { if (!ok) throw new Error(why); };
const READY = `document.documentElement.dataset.ready === 'strength'`;
/** The day with the longest names beside a bench, the one with eight lifts, and the short one, whose names stand large. */
const DAYS = [[3, 'easy', 'Curl'], [3, 'f3a', 'Split squat'], [4, 'u4a', 'Close-grip press'], [4, 'l4b', 'deadlift']];
const SIZES = [['phone', 412, 785, true], ['small phone', 360, 640, true], ['phone on its side', 785, 360, true], ['laptop', 1512, 860, false], ['TV', 1920, 1080, false]];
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
    const right = Math.max(...words.map((r) => r.right)) + (parseFloat(arrow.width) + parseFloat(arrow.marginLeft) + (parseFloat(getComputedStyle(mid).columnGap) || 0)) * zoom;
    if (Math.min(...words.map((r) => r.left)) < box(mid).left + 2 || right > box(mid).right - 1) say('12.5 has ' + Math.round(box(mid).width) + ' px and takes ' + Math.round(right - Math.min(...words.map((r) => r.left))));
    mid.children[0].textContent = now;
    if (box(n).right > edge.right + 9 || box(n).left < edge.left) say('the control leaves its lift'); if (box(n).right > innerWidth || edge.right > innerWidth) say('it is cut off at the edge of the window');
    const title = ink(home.querySelector('.st-tile-name, li > span > b')); if (Math.min(title.right, box(n).right) - Math.max(title.left, box(n).left) > 1 && Math.min(title.bottom, box(n).bottom) - Math.max(title.top, box(n).top) > 6) say('it lies over the name');
    const dose = [...home.querySelectorAll('.st-tile-dose, .st-day-sets')].find((e) => e.checkVisibility()); if (!dose || !/\\d × \\d/.test(dose.textContent)) say('no sets and reps beside it');
    if (more.checkVisibility()) { const hit = document.elementFromPoint((box(more).left + box(more).right) / 2, (box(more).top + box(more).bottom) / 2); if (hit && hit !== more && hit.closest('.st-lift-card, li') === home) say('something lies over +'); }
  }
  return { n: seen.length, bad };
})()`;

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
      if (days === 4) { await p.evaluate(`(async () => { const { KEY } = await import('./src/strength/store.js'); localStorage.setItem(KEY, JSON.stringify({ days: 4, startAt: Date.now(), planAt: Date.now(), gearSeen: true, lifts: {}, sessions: [] })); })()`); }
      await p.go(`${base}strength.html?day=${day}`); await p.waitFor(READY, `the lifting page on ${day}`);
      must((await p.evaluate(`document.getElementById('plan').textContent`)).includes(has), `${day} has no ${has}: another day stands there`);
      for (const s of SIZES) await look(...s, day);
      await size(1512, 860, false); await p.evaluate(`document.getElementById('day-more').click()`); await p.waitFor(`document.querySelector('#plan .st-lbs').checkVisibility()`, 'the plan on a laptop');
      await look('laptop, the plan', 1512, 860, false, day);
    }
    must(!bad.length, bad.join('; '));
    await p.evaluate('localStorage.clear()');
    await p.go(`${base}strength.html?day=f3a`); await p.waitFor(READY, 'the lifting page');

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
    await p.evaluate(`${live('row+')}.focus()`);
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
    // after the first real set at a weight they set: how to change it stands there, and nothing had to be answered or opened first (LESSONS 241)
    const screen = `document.getElementById('live').dataset.screen`, up = (id) => `document.getElementById('${id}').checkVisibility()`;
    const trail = `(window.trail ??= [])`;
    await p.waitFor(`(() => {
      const last = document.getElementById('set-was'), was = ${up('set-was')} ? last.textContent : '', now = [${screen}, document.getElementById('next').textContent.slice(0, 40), was, ${up('ask')} ? 'asked' : '', document.getElementById('live').dataset.lesson === 'true' ? 'lesson' : ''].filter(Boolean).join(' | ');
      if (${trail}.at(-1) !== now) ${trail}.push(now);
      if (${screen} === 'rest' && was.includes('${two} lb')) return true;
      if (${screen} !== 'rest' || !/Split squat/.test(was)) [...document.querySelectorAll('#skip, #done')].find((b) => b.checkVisibility())?.click();
      return false;
    })()`, 'the rest after the first working set', 60000).catch(async (e) => { await shot('phone-rest-after-lost'); throw new Error(`${e.message}: ${(await p.evaluate(trail)).join(' > ')}`); });
    await shot('phone-rest-after');
    const ways = await p.evaluate(`[...document.querySelectorAll('#load-pick .st-lbs > button, #load-pick select')].map((b) => { const r = b.getBoundingClientRect(); return r.height >= 44 && b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); })`);
    must(!(await p.evaluate(up('ask'))) && ways.length === 3 && ways.every(Boolean), `after a set, the weight can't be changed: ${JSON.stringify(ways)}`);
    return { sizes: SIZES.length };
  },
};
