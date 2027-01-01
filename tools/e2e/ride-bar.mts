/**
 * The ride bar, pressed on every ride view with a finger (DevTools touch events, so the page's own hit testing,
 * capture and clicks run): riding, it is one Pause and no Finish; a tap splits it into Resume and Finish; a brush on
 * Finish, a slide off it and a second finger do nothing; a hold ends the ride, and the finish screen's Resume rides
 * on. Then the same by key. On each view the ± opens the step's target with -2 and +2 above it. What only Android itself
 * does with a long press is tools/touch's job.
 */
import { HOLD_MS } from '../../src/kit/hold/end.ts';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const need = (ok, why) => { if (!ok) throw new Error(why); };

export const rideBarScenario = {
  name: 'ride bar, every view',
  long: true,
  async run(p, base, device) {
    const mobile = device?.metrics.mobile ?? true;
    await p.go(`${base}ride.html`)
    await p.evaluate(`localStorage.setItem('ride-coach:lab', '{"partner":true,"trial":true}'); localStorage.setItem('domestique:views-added', '["dial","lap","all"]')`); // every view there is: a group ride, the Stamina trial, and all that can be added
    await p.go(`${base}ride.html`)
    await p.waitFor(`document.readyState === 'complete' && Boolean(document.getElementById('demo'))`, 'the page');
    let sent = []; // when this side sent the last press, ms after its start
    /** Every finger event the page heard: when the browser took it, and when the page did. A failure says them, or nobody can tell a slow machine from a deaf button. */
    const HEARD = `window.fingers = []; for (const t of ['pointerdown', 'pointerup', 'pointercancel', 'click']) document.addEventListener(t, (e) => { fingers.push(t + ' ' + Math.round(e.timeStamp) + ' heard ' + Math.round(performance.now())); }, true)`;
    const ride = async () => {
      await p.evaluate(`document.getElementById('demo-workout').click()`);
      await p.waitFor(`document.body.dataset.riding === 'true'`, 'the practice ride');
    };
    await p.evaluate(HEARD);
    await ride();
    const at = (id) => p.evaluate(`(() => { const r = document.getElementById('${id}').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, top: r.top, bottom: r.bottom, left: r.left, right: r.right }; })()`);
    const state = () => p.evaluate(`(document.body.dataset.riding === 'true' ? 'riding' : 'stopped') + (document.body.dataset.paused === 'true' ? ' paused' : '')`);
    const is = async (want, what) => { const got = await state(); if (got !== want) throw new Error(`${await view()}: ${what}: ${got}, not ${want}; sent at 0, ${sent.join(', ')} ms; ${await p.evaluate(`fingers.slice(-6).join(', ') + ', now ' + Math.round(performance.now())`)}`); };
    const view = () => p.evaluate(`(document.body.dataset.view + ' ' + (document.body.dataset.lens ?? '')).trim()`);
    const touch = (type, points) => p.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(({ x, y }, id) => ({ x, y, id })) });
    /**
     * A finger down on a button for this long, then up. The browser times it, not this side: the other checks share this process, and one of
     * them held it up so long that a brush of 0.2 s lasted 1.7 (GitHub, Dec 27). One that slides goes down and
     * off in one go, and only then lies there: with 0.15 s between the two, a machine that stood still for 4.6 s left the finger on Finish as long
     * as a real hold, and the ride rightly ended (issue 209). How long it lies there after is timed here: longer changes nothing.
     */
    const press = async (id, ms, slide?) => {
      const from = await at(id), t0 = Date.now(); sent = [];
      if (!slide) await p.send('Input.synthesizeTapGesture', { x: from.x, y: from.y, duration: ms, tapCount: 1, gestureSourceType: 'touch' });
      else {
        const going = [touch('touchStart', [from]), touch('touchMove', [slide])];
        await wait(ms); await Promise.all([...going, touch('touchEnd', [])]);
      }
      sent.push(Date.now() - t0);
      await wait(60);
    };
    const settled = () => p.waitFor(`document.querySelector('.controls').getAnimations({ subtree: true }).concat(document.querySelector('main.ride').getAnimations()).every((a) => a.playState !== 'running')`, 'the view to settle');
    /**
     * A brush on Finish, which must never end the ride. Sent without waiting for the page's word on each touch: on a slow machine
     * that wait made it a real hold. The page keeps when Chrome says the finger came down and went up: one that lay there as long
     * as a hold is no brush, so the ride is started again and it's done over. @returns where Finish is
     */
    const brush = async (what, ms, two = false): Promise<Loose> => {
      const seen = await view();
      await p.evaluate(`(() => { if (window.e2eFinger) return; const f = window.e2eFinger = {}, b = document.getElementById('start');
        b.addEventListener('pointerdown', (e) => { if (e.isPrimary) Object.assign(f, { down: e.timeStamp, up: null }); }, true);
        b.addEventListener('pointerup', (e) => { if (e.isPrimary) f.up = e.timeStamp; }, true); })()`);
      for (let go = 1; ; go++) {
        const s = await at('start');
        const sent = [touch('touchStart', [s])];
        await wait(ms / 2);
        if (two) sent.push(touch('touchStart', [s, { x: s.x + 40, y: s.y }]));
        await wait(ms / 2);
        sent.push(touch('touchEnd', []));
        await Promise.all(sent);
        await wait(HOLD_MS + 200);
        if ((await state()) === 'riding paused') return s;
        const lay = await p.evaluate(`window.e2eFinger.up === null ? 'an unknown number of' : Math.round(window.e2eFinger.up - window.e2eFinger.down)`);
        need(lay >= HOLD_MS - 100, `${seen}: ${what}, ${lay} ms by Chrome's own clock: ${await state()}, not riding paused`);
        need(go < 4, `${seen}: this machine was too slow for ${what}: ${lay} ms, four times`);
        await wait(1100);
        await ride();
        for (let k = 0; (await view()) !== seen; k++) { need(k < 20, `no way back to ${seen}`); await p.evaluate(`document.querySelector('[data-view-step="1"]').click()`); }
        await settled();
        await press('pause', 60); await is('riding paused', 'a tap on Pause, to brush Finish again');
      }
    };
    /** What lies over an edge of these buttons, or ''. */
    const over = (ids) => p.evaluate(`${JSON.stringify(ids)}.flatMap((id) => { const r = document.getElementById(id).getBoundingClientRect(); return [[4, 38], [r.width - 5, 38], [r.width / 2, 3], [r.width / 2, r.height - 4]].map(([x, y]) => [id, x, y, document.elementFromPoint(r.left + x, r.top + y)]).filter(([, , , e]) => e?.closest('button')?.id !== id).map(([, x, y, e]) => id + ' at ' + x + ',' + y + ': ' + (e?.id || e?.className || e?.nodeName)); }).join('; ')`);
    /** The \u00b1 in sight opens the step's target and its two buttons right above Pause; they work, and tuck away. */
    const effort = async () => {
      const mark = await p.evaluate(`(() => { const r = (document.querySelector('#cluster-view .ov-pm') ?? document.getElementById('effort-tap')).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
      const tap = async ({ x, y }) => { if (mobile) { await touch('touchStart', [{ x, y }]); await touch('touchEnd', []); } else await p.evaluate(`document.elementFromPoint(${x}, ${y}).dispatchEvent(new MouseEvent('click', { bubbles: true }))`); await wait(260); };
      const open = () => p.evaluate(`document.body.dataset.effort`);
      if ((await open()) === 'open') await tap(mark); // it shows itself as a ride starts
      need((await open()) === 'shut', `${await view()}: a tap on \u00b1 does not put the target away`);
      await tap(mark);
      need((await open()) === 'open', `${await view()}: a tap on \u00b1 opens nothing`);
      const [bar, up, pause] = [await at('effort-bar'), await at('effort-up'), await at('pause')];
      need(bar.bottom <= pause.top && bar.bottom > pause.top - 24 && up.h >= 60 && !(await over(['effort-down', 'effort-up'])), `${await view()}: the target is not clear above Pause: ${JSON.stringify([bar, pause])} ${await over(['effort-down', 'effort-up'])}`);
      const said = () => p.evaluate(`document.getElementById('effort-band').textContent`);
      const was = await said();
      await tap(up);
      need((await said()) !== was, `${await view()}: + left the target at ${was}`);
      await tap(await at('effort-down'));
      await tap(mark);
      need((await open()) === 'shut', `${await view()}: the target stays up`);
    };
    const looked = [];
    for (;;) {
      if (looked.length) {
        const was = await view();
        await p.evaluate(`document.querySelector('[data-view-step="1"]').click()`);
        if ((await view()) === was) break; // the last view
      }
      await settled(); // a view rises into place
      // Overview's drawing says where Coach stands; every other view has its own place for it, never the one Overview left behind
      const stands = `(() => { const b = document.getElementById('coach-me'), was = b.hidden; b.hidden = false; const m = getComputedStyle(b).marginLeft; b.hidden = was; return m; })()`;
      if (await p.evaluate(`document.body.dataset.lens === 'overview'`)) await p.waitFor(`${stands} === '-30px'`, 'Coach to stand in its step on Overview');
      else need((await p.evaluate(stands)) === '0px', `${await view()}: Coach stands where Overview put it`);
      const whole = await at('pause');
      need((await at('start')).h === 0, `${await view()}: Finish shows before a pause`);
      need(whole.h >= 72 && whole.w >= 360 && !(await over(['pause'])), `${await view()}: Pause is ${whole.w} by ${whole.h} px; over it: ${await over(['pause'])}`);
      if (mobile) await press('pause', 60); else await p.evaluate(`document.getElementById('pause').click()`);
      await is('riding paused', 'a tap on Pause');
      const [a, b] = [await at('pause'), await at('start')];
      need(a.h === whole.h && a.top === whole.top, `${await view()}: the bar moved as it split`);
      need(Math.abs(a.w - b.w) < 1 && a.h === b.h && a.top === b.top && Math.abs(a.right - b.left) < 1, `${await view()}: the halves don't join (${JSON.stringify([a, b])})`);
      need(a.h >= 72 && a.w >= 140, `${await view()}: Resume is ${a.w} by ${a.h} px`);
      need(!(await over(['pause', 'start'])), `${await view()}: something lies over ${await over(['pause', 'start'])}`);
      looked.push(await view());
      if (mobile) { await brush('a brush on Finish', 200); await press('pause', 60); } else await p.evaluate(`document.getElementById('pause').click()`);
      await is('riding', 'a tap on Resume');
      await effort();
    }
    if (mobile) {
      await press('pause', 800); await is('riding paused', 'a held Pause, lifted');
      await press('start', 1100, await at('pause')); await is('riding paused', 'a hold on Finish that slid onto Resume');
      const s = await at('start');
      // two fingers down and up in one go: a wait between them is one this process can be held up in
      const brush = [touch('touchStart', [s]), touch('touchStart', [s, { x: s.x + 40, y: s.y }]), touch('touchEnd', [])];
      await Promise.all(brush); await wait(1100); await is('riding paused', 'two fingers brushing Finish');
      await press('start', 1100, { x: s.left - 20, y: s.y }); await is('stopped paused', 'a hold on Finish that rolled 20 px off');
    } else await p.evaluate(`document.getElementById('start').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))`);
    await p.waitFor(`document.body.dataset.riding === 'false'`, 'the ride to stop');
    // by key: Enter pauses, held on Stop it ends the ride and starts no other
    await wait(1100);
    await ride();
    const key = async (id, ms) => {
      await p.evaluate(`document.getElementById('${id}').focus()`);
      const k = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' };
      await p.send('Input.dispatchKeyEvent', { type: 'keyDown', ...k });
      for (let t = 0; t < ms; t += 100) { await wait(100); await p.send('Input.dispatchKeyEvent', { type: 'keyDown', autoRepeat: true, ...k }); }
      await p.send('Input.dispatchKeyEvent', { type: 'keyUp', ...k });
      await wait(60);
    };
    await key('pause', 0); await is('riding paused', 'Enter on Pause');
    await key('pause', 0); await is('riding', 'Enter on Resume');
    await key('pause', 0);
    await key('start', 1400); await is('stopped paused', 'Enter held on Finish');
    need(looked.length >= 9, `only ${looked.join(', ')} were looked at`);
    return { views: looked };
  },
};
