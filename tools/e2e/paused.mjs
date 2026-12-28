/**
 * Paused, on every ride view (src/paused.js, paused.css): the sign stands on the bar and the time on the bar waits; nothing on the
 * screen asks for watts from somebody standing still; and nothing is lost: whatever a finger could reach while riding it still
 * reaches, in the same place and no smaller, and the \u00b1 still changes the target. Eric, Dec 23, disliked losing "access to do this
 * thing". Then pedaling ends the pause, and its seconds are on the clock. The legs keep turning at first, on target, because that
 * is when a screen still said so.
 *
 * The ride's time goes on only when this turns it (rehearsal.held). Left running between two looks, a slow machine put seconds there: the target
 * put itself away after its five before the ± could, and the clock moved on between reading it and tapping Pause (Dec 27).
 */
import { worldSource } from '../rehearse/world.js';
import { check, clean, realRide } from './swap.mjs';

/** What a finger reaches in the middle of each thing that can be tapped: its name, and the middle and size of its box. */
const REACH = `(() => {
  const seen = {};
  for (const e of document.querySelectorAll('button, a[href], summary, input, [role=button], .ov-pm')) {
    const r = e.getBoundingClientRect();
    const [x, y] = [r.x + r.width / 2, r.y + r.height / 2];
    if (!r.width || !r.height || x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
    const hit = document.elementFromPoint(x, y);
    const own = e.matches('.ov-pm') ? hit?.closest('[data-effort], #effort-tap') : e.contains(hit);
    if (own) seen[e.matches('.ov-pm') ? 'effort-tap' : e.id || e.getAttribute('aria-label') || e.textContent.trim()] ??= { x, y, w: r.width, h: r.height };
  }
  return seen;
})()`;
/** Every word in sight, without the finished steps, which keep their verdict. */
const WORDS = `(() => {
  const got = [];
  const walk = document.createTreeWalker(document.querySelector('.ride'), NodeFilter.SHOW_TEXT, (n) => (n.parentElement.closest('[data-final="true"], .sl-rep, .sy-sum, title') || !n.parentElement.checkVisibility({ visibilityProperty: true }) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT));
  while (walk.nextNode()) if (walk.currentNode.data.trim()) got.push(walk.currentNode.data.trim());
  return got.join(' | ');
})()`;
const ORDERS = /on target|\bpush\b|\bease\b|too hard/i;
const box = (sel) => `(({ top, bottom, left, right, height }) => ({ top, bottom, left, right, height }))(document.querySelector('${sel}').getBoundingClientRect())`;
const text = (id) => `document.getElementById('${id}').textContent`;
const secs = (t) => t.split(':').reduce((a, n) => a * 60 + Number(n), 0);

export const pausedScenario = {
  name: 'paused, every view',
  long: true,
  async run(p, base) {
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `${worldSource()};window.addEventListener('domestique:booted', () => { window.started = true; })` });
    const run = (ms) => p.evaluate(`rehearsal.run(${ms})`);
    /** Between two questions the clock goes on at the usual speed, unless it is held. */
    const hold = (on) => p.evaluate(`void (rehearsal.held = ${on})`);
    await p.go(`${base}ride.html`);
    await p.waitFor('window.started', 'the page');
    await p.evaluate(`localStorage.setItem('ride-coach:lab', '{"partner":true,"trial":true}'); localStorage.setItem('domestique:views-added', '["dial","lap","all"]'); window.started = false`);
    await realRide(p, { url: base, run });
    const legs = (watts) => p.evaluate(`Object.assign(rehearsal.ble, { watts: ${watts}, rpm: ${watts ? 88 : 0}, hr: 150 })`);
    await p.evaluate('rehearsal.held = true');
    await legs(130); // on target in the warm-up
    await run(45000);
    const lens = () => p.evaluate('document.body.dataset.lens');
    /** Real time, for what the page animates by itself. */
    const settled = () => p.waitFor(`document.querySelector('main.ride').getAnimations({ subtree: true }).every((a) => !['rise', 'effort-up'].includes(a.animationName) || a.playState !== 'running')`, 'the view to settle');
    const each = async (look) => {
      const out = {};
      while (await p.evaluate(`!document.querySelector('[data-view-step="-1"]').disabled`)) { await p.tap('[data-view-step="-1"]'); await run(200); }
      for (;;) {
        await run(1200);
        await settled();
        out[await lens()] = await look(await lens());
        if (await p.evaluate(`document.querySelector('[data-view-step="1"]').disabled`)) return out;
        await p.tap('[data-view-step="1"]');
      }
    };
    const riding = await each(async () => ({ reach: await p.evaluate(REACH), words: await p.evaluate(WORDS) }));
    const views = Object.keys(riding);
    check(views.length >= 9, `only ${views} were looked at`);
    for (const v of ['overview', 'pwr', 'heart', 'dial', 'workout']) check(ORDERS.test(riding[v].words), `${v}: riding on target, it doesn't say so: ${riding[v].words}`);

    const at = await p.evaluate(text('clock'));
    await p.tap('#pause');
    const began = await p.evaluate('rehearsal.now()');
    await run(1200);
    /** One view, paused. */
    const look = async (v) => {
      const [shown, now] = await p.evaluate(`[${text('paused-for')}, rehearsal.now()]`); // both at once: the clock goes on between two questions, by half a second on a slow machine
      const [sign, bar, clock, words, reach] = [await p.evaluate(box('#paused-sign')), await p.evaluate(box('.controls')), await p.evaluate(text('clock')), await p.evaluate(WORDS), await p.evaluate(REACH)];
      check(clock === at, `${v}: paused at ${at}, the clock says ${clock}`);
      const behind = (now - began) / 1000 - secs(shown); // whole seconds, drawn once a second: up to two behind, never ahead
      check(behind > -0.5 && behind < 2.2, `${v}: paused for ${(now - began) / 1000} s, the sign says ${shown}`);
      check(sign.height >= 56 && Math.abs(sign.bottom - bar.top) < 1 && sign.left === bar.left && sign.right === bar.right, `${v}: the sign is not one piece with the bar: ${JSON.stringify([sign, bar])}`);
      const over = await p.evaluate(`(() => { const s = document.getElementById('paused-sign'), r = s.getBoundingClientRect(); return [.03, .25, .5, .75, .97].map((f) => document.elementFromPoint(r.left + r.width * f, r.top + r.height / 2)).filter((e) => !s.contains(e)).map((e) => e?.id || e?.className || e?.nodeName).join(); })()`);
      check(!over, `${v}: ${over} lies over the sign`);
      const order = words.split(' | ').find((w) => ORDERS.test(w));
      check(!order, `${v}: paused, it says "${order}"`);
      for (const [name, a] of Object.entries(riding[v].reach)) {
        if (name === 'pause') continue;
        const b = reach[name];
        check(b, `${v}: "${name}" can't be reached while paused`);
        check(Math.abs(a.x - b.x) < 2 && (Math.abs(a.y - b.y) < 2 || v === 'overview' && name === 'coach-me'), `${v}: "${name}" moved from ${a.x},${a.y} to ${b.x},${b.y}`);
        check(b.w >= Math.min(a.w, 44) - 1 && b.h >= Math.min(a.h, 44) - 1, `${v}: "${name}" shrank`);
      }
      check(await p.evaluate(`(() => { const r = document.getElementById('effort-tap').getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.id === 'effort-tap'; })()`), `${v}: the \u00b1 is not in sight`);
      // the target opens right above the sign, and changes
      const plusMinus = () => p.evaluate(`(() => { const r = document.getElementById('effort-tap').getBoundingClientRect(); document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2).dispatchEvent(new MouseEvent('click', { bubbles: true })); })()`);
      await hold(true); // the target closes by itself after a while: a slow machine's looking is no while
      await plusMinus();
      await run(300);
      await settled();
      const was = await p.evaluate(text('effort-band'));
      const target = await p.evaluate(box('#effort-bar'));
      check(await p.evaluate(`document.body.dataset.effort === 'open'`) && target.bottom <= sign.top && target.bottom > sign.top - 24, `${v}: the target is not clear above the sign: ${JSON.stringify([target, sign])}`);
      await p.tap('#effort-up');
      await run(200);
      check((await p.evaluate(text('effort-band'))) !== was, `${v}: + left the target at ${was}`);
      await p.tap('#effort-down');
      await plusMinus();
      check(await p.evaluate(`document.body.dataset.effort === 'shut'`), `${v}: the target stays up`);
      await hold(false);
      // what else can wait at the foot stands above the sign, on the screen and clear of each other
      const foot = await p.evaluate(`(() => {
        const [u, n, s] = ['update-note', 'pause-notes', 'paused-sign'].map((id) => document.getElementById(id));
        const kept = [u.hidden, u.innerHTML, n.hidden, n.innerHTML];
        [u.hidden, u.innerHTML, n.hidden, n.innerHTML] = [false, 'New version ready<small>Tap to put it in.</small>', false, '<ul><li>A made-up note</li></ul><button type="button">Send this note</button>'];
        const got = [n, u, s].map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]; });
        [u.hidden, u.innerHTML, n.hidden, n.innerHTML] = kept;
        return got;
      })()`);
      check(foot[0][0] > 0 && foot[0][1] < foot[1][0] && foot[1][1] < foot[2][0] && foot[2][0] - foot[1][1] < 24, `${v}: feedback, a new version and the sign stand at ${JSON.stringify(foot)}`);
    };
    // legs that never stop end a pause after 30 s, so they stop once two views have been seen with them on target
    let n = 0;
    const seen = await each(async (v) => { if (n++ === 2) await legs(0); return look(v); });
    check(views.join() === Object.keys(seen).join(), `paused, the views were ${Object.keys(seen)}`);

    // pedaling ends it, and what was pedaled counts
    await hold(true); // fourteen seconds, and none of those it takes to ask
    await legs(130);
    await run(14000);
    check(await p.evaluate(`document.body.dataset.paused === 'false'`), 'fourteen seconds of pedaling did not end the pause');
    const [clock, sign] = [secs(await p.evaluate(text('clock'))) - secs(at), await p.evaluate(`document.getElementById('paused-sign').checkVisibility()`)];
    check(clock >= 11 && clock <= 15 && !sign, `pedaling again for 14 s, the clock went on by ${clock} s; the sign is ${sign ? 'still up' : 'gone'}`);
    await hold(false);
    await clean(p);
    return { views, at };
  },
};
