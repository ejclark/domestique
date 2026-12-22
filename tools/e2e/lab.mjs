/**
 * The Lab as a mode (ADR 0064), pressed as a rider would on a practice ride: four steps from Overview to the Lab stop, which
 * fits above Pause; a tap on a tile switches that experiment on; the beaker opens the list over any ride view; a quick
 * choice stands right above Pause on every view; and through all of it Pause stays where it was. A phone whose rides open
 * on Dial keeps Dial.
 */
const need = (ok, why) => { if (!ok) throw new Error(why); };

export const labScenario = {
  name: 'the Lab, a mode over every ride view',
  long: true,
  async run(p, base, device) {
    const mobile = device?.metrics.mobile ?? true;
    const open = async (seed) => {
      p.doing = `opening the page ${seed ? 'again' : ''}`;
      await p.go(`${base}ride.html`);
      await p.evaluate(`localStorage.clear(); ${seed}`);
      await p.go(`${base}ride.html`);
      await p.waitFor(`document.readyState === 'complete' && Boolean(document.querySelector('#lab-tiles input'))`, 'the page');
      await p.evaluate(`document.getElementById('demo-workout').click()`);
      await p.waitFor(`document.body.dataset.riding === 'true'`, 'the practice ride');
    };
    const view = () => p.evaluate(`document.body.dataset.lens || document.body.dataset.view`);
    const box = (sel) => p.evaluate(`(() => { const r = document.querySelector('${sel}').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, top: r.top, bottom: r.bottom, left: r.left, right: r.right, h: r.height, w: r.width }; })()`);
    /** Whatever is still rising into place is drawn a little small and high: end it, then look. */
    const still = () => p.evaluate(`(async () => { const frames = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))); await frames(); for (const a of document.getAnimations()) if (Number.isFinite(a.effect.getComputedTiming().endTime)) a.finish(); await frames(); })()`);
    /** A finger on the middle of it, wherever the page says that is. */
    const tap = async (sel) => {
      p.doing = `${sel} on ${await view()}`;
      const { x, y } = await box(sel);
      const hit = await p.evaluate(`(() => { const e = document.elementFromPoint(${x}, ${y}); const t = document.querySelector('${sel}'); return Boolean(e) && (t.contains(e) || e.contains(t)); })()`);
      need(hit, `${await view()}: something lies over ${sel}`);
      if (mobile) { await p.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 0 }] }); await p.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
      else for (const type of ['mousePressed', 'mouseReleased']) await p.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    };
    const next = async () => { await tap('[data-view-step="1"]'); await still(); return view(); };

    // first, before any finger touches the page: once one has, leaving a ride asks a question, and that holds the whole browser
    await open(`localStorage.setItem('ride-coach:view', 'dial'); localStorage.setItem('ride-coach:view-first', 'overview')`);
    need((await view()) === 'dial', `a phone on Dial opened on ${await view()}`);
    for (const step of ['1', '-1']) await p.evaluate(`document.querySelector('[data-view-step="${step}"]').click()`);
    need((await view()) === 'dial', 'Dial left the line of a phone that was on it');

    await open('');
    await still();
    const pause = await box('#pause');
    const held = async (when) => { await still(); const now = await box('#pause'); need(Math.abs(now.top - pause.top) < 0.5 && now.h === pause.h, `${when}: Pause moved from ${pause.top} to ${now.top}`); };
    const line = [await view()];
    while (line.length < 5) line.push(await next());
    need(line.join() === 'overview,heart,pwr,data,lab', `the swipe line is ${line.join(', ')}`);
    await held('on the Lab stop');
    const fit = await p.evaluate(`(() => { const e = document.getElementById('lab-view'); return { over: e.scrollHeight - e.clientHeight, bottom: document.getElementById('lab-views').getBoundingClientRect().bottom }; })()`);
    if (mobile) need(fit.over <= 1 && fit.bottom <= pause.top, `the Lab stop is ${fit.over} px too tall`);
    const cut = await p.evaluate(`[...document.querySelectorAll('#lab-view b, #lab-view .lb-h, #lab-view small')].filter((e) => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => e.textContent)`);
    need(!cut.length, `cut off on the Lab stop: ${cut}`);

    // one tap on the tile, anywhere on it, and the Lab is on with that one
    await tap('.lb-tile:has([data-lab="pivots"]) svg');
    await p.waitFor(`document.body.dataset.lab === 'on' && document.body.dataset.labPivots === 'on'`, 'the tap to switch it on');
    await tap('.lb-tile:has([data-lab="trial"]) b');
    await tap('[data-add-view="dial"]');
    await p.waitFor(`document.querySelector('[data-add-view="dial"]').getAttribute('aria-pressed') === 'true'`, 'Dial to be added');

    // back along the longer line; on each view the beaker opens the list, and a choice stands right above Pause
    const seen = [];
    for (;;) {
      const at = await view();
      seen.push(at);
      const beaker = await box('#lab-open .beaker'); const name = await box('[data-view-pill][aria-selected="true"]');
      need(beaker.w >= 20 && beaker.left > name.left && beaker.right < name.right, `${at}: the beaker is not over the name`);
      await tap('#lab-open');
      await p.waitFor(`document.getElementById('lab-now').getClientRects().length === 1`, 'the list');
      await held(`${at}, the list open`);
      const list = await p.evaluate(`(() => { const e = document.getElementById('lab-now'); return { over: e.scrollHeight - e.clientHeight, on: [...e.querySelectorAll('[data-lab]:checked')].map((x) => x.dataset.lab).join() }; })()`);
      need(!mobile || list.over <= 1, `${at}: the list is ${list.over} px too tall`);
      need(list.on === 'pivots,trial', `${at}: the list shows ${list.on || 'nothing'} on`);
      if (seen.length === 1) await p.waitFor(`/\\d+ (W|bpm)/.test(document.getElementById('lab-live').textContent)`, 'the rider\\u2019s numbers under the list');
      await tap('#lab-done');
      await p.waitFor(`document.getElementById('lab-now').getClientRects().length === 0`, 'the list to shut');
      need((await view()) === at, `${at}: the list left the rider on ${await view()}`);
      await p.evaluate(`document.getElementById('pivot').hidden = false; document.body.dataset.pivot = 'on'; document.getElementById('pivot-title').textContent = 'Reserve almost empty'; document.getElementById('pivot-a').textContent = 'Rest now'; document.getElementById('pivot-b').textContent = 'Push on'`);
      await held(`${at}, a choice up`);
      const choice = await box('#pivot'); const strip = await box('#talk-bar');
      const under = strip.h ? strip.top : pause.top; // the coach's strip, when it is up, stands between the two
      need(choice.h > 80 && choice.bottom <= under && choice.bottom > under - 24, `${at}: the choice (${choice.top} to ${choice.bottom}) is not right above ${strip.h ? 'the strip' : 'Pause'} (${under})`);
      await p.evaluate(`document.getElementById('pivot').hidden = true; document.body.dataset.pivot = 'off'`);
      await tap('[data-view-step="-1"]');
      await still();
      if ((await view()) === at) break;
    }
    need(seen.join() === 'lab,data,dial,power,pwr,heart,overview', `going back passed ${seen.join(', ')}`);

    // the switch over them all: off, and the ride is the clean app again
    await tap('#lab-open');
    await tap('.lb-all');
    await p.waitFor(`document.body.dataset.lab === 'off' && document.body.dataset.labPivots === 'off' && document.body.dataset.labTrial === 'off'`, 'the Lab to go off');
    await tap('#lab-done');
    await next();
    await next();
    need((await next()) === 'dial', 'the Power trial is still in the line with the Lab off');

    return { line, seen };
  },
};
