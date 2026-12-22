/**
 * Pause and Stop, pressed on every ride view with a finger (DevTools touch events, so the page's own hit testing,
 * capture and clicks run): a tap pauses and resumes, a held Pause pauses once, a brush on Stop and a slide off it do
 * nothing, a second finger changes nothing, and a hold ends the ride. Then the same by key. What only Android itself
 * does with a long press is tools/touch's job.
 */
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const need = (ok, why) => { if (!ok) throw new Error(why); };

export const rideBarScenario = {
  name: 'pause and stop, every view',
  long: true,
  async run(p, base, device) {
    const mobile = device?.metrics.mobile ?? true;
    await p.go(base);
    await p.evaluate(`localStorage.setItem('ride-coach:lab', '{"partner":true}')`); // a group ride, so the Riders view is there too
    await p.go(base);
    await p.waitFor(`document.readyState === 'complete' && Boolean(document.getElementById('demo'))`, 'the page');
    const ride = async () => {
      await p.evaluate(`document.getElementById('demo').click()`);
      await p.waitFor(`document.body.dataset.riding === 'true'`, 'the practice ride');
    };
    await ride();
    const at = (id) => p.evaluate(`(() => { const r = document.getElementById('${id}').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, top: r.top, bottom: r.bottom, left: r.left, right: r.right }; })()`);
    const state = () => p.evaluate(`(document.body.dataset.riding === 'true' ? 'riding' : 'stopped') + (document.body.dataset.paused === 'true' ? ' paused' : '')`);
    const is = async (want, what) => { const got = await state(); need(got === want, `${await view()}: ${what}: ${got}, not ${want}`); };
    const view = () => p.evaluate(`(document.body.dataset.view + ' ' + (document.body.dataset.lens ?? '')).trim()`);
    const touch = (type, points) => p.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(({ x, y }, id) => ({ x, y, id })) });
    /** A finger down on a button, optionally sliding somewhere else, then up. */
    const press = async (id, ms, slide) => {
      const from = await at(id);
      await touch('touchStart', [from]);
      if (slide) { await wait(150); await touch('touchMove', [slide]); }
      await wait(ms);
      await touch('touchEnd', []);
      await wait(60);
    };
    const settled = () => p.waitFor(`document.querySelector('.controls').getAnimations({ subtree: true }).concat(document.querySelector('main.ride').getAnimations()).every((a) => a.playState !== 'running')`, 'the view to settle');
    const looked = [];
    for (;;) {
      if (looked.length) {
        const was = await view();
        await p.evaluate(`document.querySelector('[data-view-step="1"]').click()`);
        if ((await view()) === was) break; // the last view
      }
      await settled(); // a view rises into place
      const [a, b] = [await at('pause'), await at('start')];
      need(Math.abs(a.w - b.w) < 1 && a.h === b.h && a.top === b.top && Math.abs(a.right - b.left) < 1, `${await view()}: the halves don't join (${JSON.stringify([a, b])})`);
      need(a.h >= 72 && a.w >= 140, `${await view()}: Pause is ${a.w} by ${a.h} px`);
      const over = await p.evaluate(`['pause', 'start'].flatMap((id) => { const r = document.getElementById(id).getBoundingClientRect(); return [[4, 38], [r.width - 5, 38], [r.width / 2, 3], [r.width / 2, r.height - 4]].map(([x, y]) => [id, x, y, document.elementFromPoint(r.left + x, r.top + y)]).filter(([, , , e]) => e?.closest('button')?.id !== id).map(([, x, y, e]) => id + ' at ' + x + ',' + y + ': ' + (e?.id || e?.className || e?.nodeName)); }).join('; ')`);
      need(!over, `${await view()}: something lies over ${over}`);
      looked.push(await view());
      if (!mobile) continue;
      await press('pause', 60); await is('riding paused', 'a tap on Pause');
      await press('pause', 60); await is('riding', 'a tap on Resume');
      await press('start', 200); await is('riding', 'a brush on Stop');
    }
    if (mobile) {
      await press('pause', 800); await is('riding paused', 'a held Pause, lifted');
      await press('pause', 60); await is('riding', 'Resume after a held Pause');
      await press('start', 1100, await at('pause')); await is('riding', 'a hold on Stop that slid onto Pause');
      const s = await at('start');
      await touch('touchStart', [s]); await wait(150);
      await touch('touchStart', [s, { x: s.x + 40, y: s.y }]); await wait(150);
      await touch('touchEnd', []); await wait(1100); await is('riding', 'two fingers brushing Stop');
      await press('start', 1100, { x: s.left - 20, y: s.y }); await is('stopped', 'a hold on Stop that rolled 20 px off');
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
    await key('start', 1400); await is('stopped', 'Enter held on Stop');
    need(looked.length >= 11, `only ${looked.join(', ')} were looked at`);
    return { views: looked };
  },
};
