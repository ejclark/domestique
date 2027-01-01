/**
 * The Lab in Settings (ADR 0068), pressed as a rider would. A phone from before, left on the Lab stop, opens on Overview with
 * what it had on. Settings, Experiments: a row opens that experiment's page, its switch turns it on, and the phone's Back
 * lands on Settings with Experiments still open. Then a practice ride: on every view the beaker stands beside the name and
 * the name is in the same spot with it on and off (Eric, Dec 23); a tap opens what is on, and Back, on the screen or the
 * phone, shuts it; a quick choice stands right above Pause; Pause never moves; and with nothing on there is no beaker.
 */
const need = (ok, why) => { if (!ok) throw new Error(why); };

/** A phone as the version before left it: on the Lab stop, two experiments and new bests on, Bars and Dial added, a workout that ended 3% easier. */
const BEFORE = {
  'ride-coach:view': 'lab', 'ride-coach:view-first': 'overview', 'ride-coach:lab-mode': 'on', 'ride-coach:lab': '{"pivots":true,"records":true,"trial":false,"carry":false}',
  'domestique:views-added': '["focus","dial"]', 'ride-coach:plan': 'vo2', 'ride-coach:level:vo2': '0.97', 'domestique:entry': 'setup',
};

export const labScenario = {
  name: 'the Lab, in Settings and on the ride',
  long: true,
  async run(p, base, device) {
    const mobile = device?.metrics.mobile ?? true;
    const view = () => p.evaluate(`document.body.dataset.lens || document.body.dataset.view`);
    const box = (sel) => p.evaluate(`(() => { const r = document.querySelector('${sel}').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, top: r.top, bottom: r.bottom, left: r.left, right: r.right, h: r.height, w: r.width }; })()`);
    /** Whatever is still rising into place is drawn a little small and high: end it, then look. */
    const still = () => p.evaluate(`(async () => { const frames = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))); await frames(); for (const a of document.getAnimations()) if (Number.isFinite(a.effect.getComputedTiming().endTime)) a.finish(); await frames(); })()`);
    /** A finger on the middle of it, wherever the page says that is. */
    const tap = async (sel) => {
      p.doing = `${sel} on ${await view()}`;
      await p.evaluate(`{ const r = document.querySelector('${sel}').getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) document.querySelector('${sel}').scrollIntoView({ block: 'center' }); }`);
      const { x, y } = await box(sel);
      const hit = await p.evaluate(`(() => { const e = document.elementFromPoint(${x}, ${y}); const t = document.querySelector('${sel}'); return Boolean(e) && (t.contains(e) || e.contains(t)); })()`);
      need(hit, `${await view()}: something lies over ${sel}`);
      if (mobile) { await p.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 0 }] }); await p.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
      else for (const type of ['mousePressed', 'mouseReleased']) await p.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    };
    const page = (name) => p.waitFor(`document.body.dataset.page === '${name}'`, `the page ${name}`);

    p.doing = 'opening the page';
    await p.go(`${base}ride.html`);
    await p.evaluate(`localStorage.clear(); for (const [k, v] of Object.entries(${JSON.stringify(BEFORE)})) localStorage.setItem(k, v)`);
    await p.go(`${base}ride.html`);
    await p.waitFor(`document.readyState === 'complete' && document.querySelectorAll('#lab-list .xp-row').length > 0`, 'the page');
    need((await view()) === 'overview', `a phone left on the Lab stop opened on ${await view()}`);

    // the workout asks where to start, and the watts follow the answer
    const watts = () => p.evaluate(`document.getElementById('wk-target-main').textContent`);
    const planned = await watts();
    await tap('[data-carry="yes"]');
    await p.waitFor(`document.querySelector('[data-carry="yes"]').checked`, 'the answer to show');
    need((await watts()) !== planned, `3% easier, and it still says ${planned}`);
    await tap('[data-carry="no"]');
    await p.waitFor(`document.getElementById('wk-target-main').textContent === '${planned}'`, 'the planned watts again');

    // the way there: Menu, Settings, Experiments, one of them
    await tap('.menu-go');
    await page('menu');
    await tap('.menu-row[href="#prefs"]');
    await page('prefs');
    await tap('#set-lab > summary');
    await p.waitFor(`document.getElementById('set-lab').open`, 'Experiments to open');
    const rows = await p.evaluate(`[...document.querySelectorAll('#lab-list .xp-row')].map((r) => r.dataset.xp + ' ' + r.querySelector('em').textContent).join()`);
    need(rows === 'pivots On,trial Off,link Off,partner Off', `Experiments says ${rows}`);
    await tap('.xp-row[data-xp="trial"]');
    await page('try-trial');
    need((await p.evaluate(`[...document.querySelectorAll('.xp-card')].filter((c) => c.checkVisibility()).map((c) => c.dataset.xp).join()`)) === 'trial', 'the page shows another experiment, or none');
    await tap('.xp-card[data-xp="trial"] input');
    await p.waitFor(`document.body.dataset.labTrial === 'on'`, 'Stamina to go on');
    await p.evaluate(`history.back()`);
    await page('prefs');
    const back = await p.evaluate(`(() => { const d = document.getElementById('set-lab'), r = document.querySelector('.xp-row[data-xp="trial"]'), b = r.getBoundingClientRect(); return { open: d.open, says: r.querySelector('em').textContent, seen: b.top >= 0 && b.bottom <= innerHeight }; })()`);
    need(back.open && back.says === 'On' && back.seen, `Back from an experiment left Settings at ${JSON.stringify(back)}`);
    // an experiment's own address leads back to Settings too
    await p.evaluate(`history.replaceState(null, '', '#try-link'); dispatchEvent(new HashChangeEvent('hashchange'))`);
    await page('try-link');
    need(!(await p.evaluate(`document.getElementById('link').closest('details').checkVisibility()`)), 'Ride with a friend shows, with nothing in it');
    await tap('#link-first');
    await p.waitFor(`document.getElementById('link-host').checkVisibility()`, 'the way to link two phones');
    await tap('.xp-card[data-xp="link"] input');
    await p.waitFor(`document.body.dataset.labLink === 'off'`, 'Friend\\u2019s phone to go off again');
    await tap('#page-back');
    await page('prefs');
    // the two groups beside it: a screen to add, and what the coach says
    await tap('#set-lab > summary');
    await tap('#set-screens > summary');
    need((await p.evaluate(`[...document.querySelectorAll('#screen-list input')].map((i) => i.dataset.addView + ' ' + i.checked).join()`)) === 'dial true,lap false,all false', 'Ride screens does not show what this phone had');
    await tap('[data-add-view="lap"]');
    await tap('#set-screens > summary');
    await tap('#set-says > summary');
    need((await p.evaluate(`[...document.querySelectorAll('#says-list input')].map((i) => i.checked).join()`)) === 'true,true,true,false,true', 'What the coach says lost new bests, or another');
    await tap('[data-says="minute"]');
    await p.waitFor(`document.getElementById('cue-sec').value === '60'`, 'the status cue to come on');
    await tap('[data-says="minute"]');
    await p.waitFor(`document.getElementById('cue-sec').value === '0'`, 'the status cue to go off');

    p.doing = 'the ride';
    await p.evaluate(`document.getElementById('demo-workout').click()`);
    await p.waitFor(`document.body.dataset.riding === 'true'`, 'the practice ride');
    await still();
    const pause = await box('#pause');
    const held = async (when) => { await still(); const now = await box('#pause'); need(Math.abs(now.top - pause.top) < 0.5 && now.h === pause.h, `${when}: Pause moved from ${pause.top} to ${now.top}`); };
    /** The name's own letters, not its button. */
    const name = () => p.evaluate(`(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector('[data-view-pill]:is([aria-current="true"], [aria-selected="true"])').lastChild); const { left, top, width, height } = r.getBoundingClientRect(); return { left, top, width, height }; })()`);
    const shut = (how) => p.waitFor(`document.getElementById('lab-now').getClientRects().length === 0 && !history.state?.labList`, `the list to shut by ${how}`);
    const seen = [];
    for (;;) {
      const at = await view();
      seen.push(at);
      // the beaker: beside the name, clear of the arrow, and the name never moves for it
      const [on, beaker, arrow] = [await name(), await box('[data-view-pill]:is([aria-current="true"], [aria-selected="true"]) .beaker'), await box('[data-view-step="-1"]')];
      need(beaker.w >= 18 && beaker.right <= on.left && on.left - beaker.right <= 8 && beaker.left >= arrow.right && Math.abs(beaker.y - (on.top + on.height / 2)) <= 2, `${at}: the beaker (${beaker.left} to ${beaker.right}) is not between the arrow (${arrow.right}) and the name (${on.left})`);
      await p.evaluate(`document.body.dataset.lab = 'off'`);
      const off = await name();
      need(!(await p.evaluate(`[...document.querySelectorAll('.views .beaker, #lab-open')].some((e) => e.checkVisibility())`)), `${at}: a beaker with nothing on`);
      await p.evaluate(`document.body.dataset.lab = 'on'`);
      need(JSON.stringify(on) === JSON.stringify(off), `${at}: the name is at ${JSON.stringify(off)}, and at ${JSON.stringify(on)} with the beaker`);
      await tap('#lab-open');
      await p.waitFor(`document.getElementById('lab-now').getClientRects().length === 1`, 'the list');
      await held(`${at}, the list open`);
      const list = await p.evaluate(`(() => { const e = document.getElementById('lab-now'); return { over: e.scrollHeight - e.clientHeight, on: [...e.querySelectorAll('[data-lab]')].map((x) => x.dataset.lab + ' ' + x.checked).join() }; })()`);
      need(!mobile || list.over <= 1, `${at}: the list is ${list.over} px too tall`);
      need(list.on === 'pivots true,trial true', `${at}: the list holds ${list.on || 'nothing'}`);
      if (seen.length === 1) await p.waitFor(`/\\d+ (W|bpm)/.test(document.getElementById('lab-live').textContent)`, 'the rider\\u2019s numbers under the list');
      if (seen.length % 2) { await tap('#lab-back'); await shut('its Back'); } else { await p.evaluate(`history.back()`); await shut('the phone\\u2019s Back'); }
      need((await view()) === at && (await p.evaluate(`document.body.dataset.riding`)) === 'true', `${at}: the list left the rider on ${await view()}`);
      await p.evaluate(`document.getElementById('pivot').hidden = false; document.body.dataset.pivot = 'on'; document.getElementById('pivot-title').textContent = 'Reserve almost empty'; document.getElementById('pivot-a').textContent = 'Rest now'; document.getElementById('pivot-b').textContent = 'Push on'`);
      await held(`${at}, a choice up`);
      const choice = await box('#pivot'); const strip = await box('#talk-bar');
      const under = strip.h ? strip.top : pause.top; // the coach's strip, when it is up, stands between the two
      need(choice.h > 80 && choice.bottom <= under && choice.bottom > under - 24, `${at}: the choice (${choice.top} to ${choice.bottom}) is not right above ${strip.h ? 'the strip' : 'Pause'} (${under})`);
      await p.evaluate(`document.getElementById('pivot').hidden = true; document.body.dataset.pivot = 'off'`);
      if (await p.evaluate(`document.querySelector('[data-view-step="1"]').disabled`)) break;
      await tap('[data-view-step="1"]');
      await still();
    }
    need(seen.join() === 'overview,heart,pwr,power,dial,lap,data' || seen.join() === 'overview,pwr,power,heart,dial,lap,data', `the swipe line is ${seen.join(', ')}`);

    // Stamina switched off on its own screen: the rider is on Power, and the row is still there to take it back
    await p.evaluate(`{ const back = document.querySelector('[data-view-step="-1"]'); while (document.body.dataset.lens !== 'power') back.click(); }`);
    await still();
    await tap('#lab-open');
    await tap('#lab-rows .lb-row:has([data-lab="trial"])');
    await p.waitFor(`document.body.dataset.labTrial === 'off' && document.body.dataset.lens === 'pwr'`, 'Power in place of Stamina');
    await tap('#lab-rows .lb-row:has([data-lab="trial"])');
    await p.waitFor(`document.body.dataset.labTrial === 'on'`, 'Stamina to come back');
    await tap('#lab-back');
    await shut('its Back');

    // both off from the list: the rows stay to be switched on again, and once it is shut there is no beaker and no Stamina
    await tap('#lab-open');
    for (const id of ['pivots', 'trial']) await tap(`#lab-rows .lb-row:has([data-lab="${id}"])`);
    await p.waitFor(`document.body.dataset.lab === 'off'`, 'the last one to go off');
    need((await p.evaluate(`[...document.querySelectorAll('#lab-rows input')].map((i) => i.checked).join()`)) === 'false,false', 'a row left the list as it was switched off');
    await tap('#lab-back');
    await shut('its Back');
    need(!(await p.evaluate(`document.getElementById('lab-open').checkVisibility()`)), 'a beaker with nothing on');
    const left = await p.evaluate(`(() => { const back = document.querySelector('[data-view-step="-1"]'); const line = []; for (;;) { line.push(document.body.dataset.lens); if (back.disabled) return line.join(); back.click(); } })()`);
    need(!left.split(',').includes('power'), `Stamina is still in the line: ${left}`);
    return { seen };
  },
};
