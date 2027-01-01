/**
 * "When I hit back, it basically takes me to the top of the screen each time instead of preserving the spot that I've scrolled at" (Eric, Dec 30, in the gym on 65cc0ff, where this fails).
 * Down Lifting's first screen on a phone, into each screen it opens, and out again by the phone's Back (a swipe is the same step) and by the screen's own button: what was tapped stands where it stood.
 * Also with the page loaded again in between, and with something above it that comes in late.
 *   node tools/look/ask.mts run tools/e2e/run.mts --only "comes back to the spot"
 */
const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
const READY = `document.documentElement.dataset.ready === 'strength'`;
/** What opens a screen, and that screen's own way out. */
const DOORS = [
  ['the last lift', `[...document.querySelectorAll('#plan .st-tile-go')].at(-1)`, `[...document.querySelectorAll('#front-back, #tech-done')].find((b) => b.checkVisibility())`],
  ['the week', `document.getElementById('week-row')`, `document.getElementById('week-close')`, '#settings'], // far down Plan
  ['settings', `document.getElementById('settings-row')`, `document.getElementById('settings-close')`],
  ['progress', `document.getElementById('progress-row')`, `document.getElementById('progress-close')`],
  ['the body', `document.getElementById('body-row')`, `document.getElementById('body-close')`],
  ['the gear', `document.getElementById('gear-row')`, `document.getElementById('gear-close')`],
];
/** As far off as a finger's width of screen would notice, px. */
const NEAR = 4;

export const liftBackScenario = {
  name: 'Back comes back to the spot, from every lifting screen',
  async run(p, base) {
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `if (location.protocol.startsWith('http') && !localStorage.getItem('domestique:strength:v2')) localStorage.setItem('domestique:strength:v2', JSON.stringify({ startAt: Date.now() - 9 * 864e5, buddy: false, gearSeen: true, usual: { at: 0, weights: {} }, sessions: [{ name: 'Day A', at: Date.now() - 3 * 864e5, minutes: 30 }] }))` });
    const bad = [], stood        = {};
    for (const [width, height] of [[412, 785], [360, 640]]) {
      await p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
      if (width === 412) await p.go(`${base}strength.html?look=f3a`); else { await p.evaluate(`document.documentElement.dataset.ready = ''; scrollTo(0, 0)`); await p.send('Page.reload'); } // a reload: this Chrome may not come back to an address once a film has played (run.mts go)
      await p.waitFor(READY, 'the lifting page'); await wait(300);
      /** In by a tap, out by `way`; how far what was tapped moved on the screen. */
      const trip = async (name, door, close, way, from = '') => {
        const page = from ? 'settings-panel' : 'pick'; if (from) { await p.evaluate(`document.getElementById('settings-row').click()`); await p.waitFor(`location.hash === '${from}'`, 'Plan'); await wait(300); }
        p.doing = `${name} at ${width}, ${way}`;
        const at = () => p.evaluate(`(() => { const d = ${door}, r = d?.getBoundingClientRect(); return { hash: location.hash, up: Boolean(d?.checkVisibility()), top: Math.round(r?.top ?? NaN), y: Math.round(scrollY) }; })()`);
        await p.evaluate(`(${door}).scrollIntoView({ block: 'center', behavior: 'instant' })`);
        if ((await at()).y < 100) await p.evaluate(`scrollTo({ top: 160, behavior: 'instant' })`); // the first screen itself: some way down it
        await wait(120);
        const was = await at();
        await p.evaluate(`(${door}).click()`);
        await p.waitFor(`location.hash.length > 1 && location.hash !== '${from}'`, `${name} to open`); await wait(500);
        if (way === 'loaded again') { await p.evaluate(`document.documentElement.dataset.ready = ''`); await p.send('Page.reload'); await p.waitFor(READY, `${name}, loaded again`); await wait(300); }
        // 'late above' counts its quarter second in the page: the spot is held for a second or so (spot.ts), and from out here a busy machine once took longer than that to say it
        if (way === 'late above') await p.evaluate(`new Promise((ok) => { history.back(); const late = () => { document.getElementById('pick').prepend(Object.assign(document.createElement('div'), { id: 'late', style: 'height: 180px' })); ok(); }, look = () => (location.hash === '' && document.getElementById('pick').checkVisibility() ? setTimeout(late, 250) : requestAnimationFrame(look)); requestAnimationFrame(look); })`);
        else if (way === 'its own button') await p.evaluate(`(${close}).click()`); else await p.evaluate('history.back()');
        await p.waitFor(`location.hash === '${from}' && document.getElementById('${page}').checkVisibility()`, `the screen it came from again after ${name}`);
        await wait(600);
        const now = await at(), off = Math.abs(now.top - was.top);
        if (!(off <= NEAR)) bad.push(`${width} wide, ${name}, ${way}: ${off} px off (scrolled ${was.y}, came back to ${now.y})`);
        await p.evaluate(`document.getElementById('late')?.remove()`);
        (stood[width] ??= []).push(now.y); if (from) { await p.evaluate('history.back()'); await p.waitFor(`location.hash === ''`, 'the first screen'); await wait(300); }
      };
      for (const [name, door, close, from] of DOORS) {
        if (!from && !(await p.evaluate(`Boolean((${door})?.checkVisibility())`))) { bad.push(`${width} wide: nothing opens ${name}`); continue; }
        for (const way of ['Back', 'its own button', ...(['the last lift', 'settings'].includes(name) ? ['loaded again', 'late above'] : [])]) await trip(name, door, close, way, from);
      }
      // two in: the lift large, a link to its how-to, and out twice
      const [, door] = DOORS[0];
      await p.evaluate(`scrollTo({ top: 160, behavior: 'instant' })`); await wait(120);
      const y = await p.evaluate('Math.round(scrollY)');
      await p.evaluate(`(${door}).click()`); await p.waitFor(`location.hash.length > 1`, 'the lift'); await wait(500);
      if (await p.evaluate(`location.hash.startsWith('#lift-')`)) { await p.evaluate(`location.hash = location.hash.replace('#lift-', '#how-')`); await p.waitFor(`!document.getElementById('tech').hidden`, 'its how-to'); await wait(300); await p.evaluate('history.back()'); await wait(400); }
      await p.evaluate('history.back()'); await wait(700);
      const back = await p.evaluate('({ y: Math.round(scrollY), hash: location.hash })');
      if (back.hash || Math.abs(back.y - y) > NEAR) bad.push(`${width} wide, two screens in and out: from ${y} to ${JSON.stringify(back)}`);
      // held, but never against a finger
      await p.evaluate(`document.getElementById('settings-row').scrollIntoView({ block: 'center', behavior: 'instant' }); document.getElementById('settings-row').click()`); await wait(300);
      await p.evaluate(`history.back()`); await p.waitFor(`location.hash === ''`, 'the first screen'); await wait(60);
      await p.evaluate(`dispatchEvent(new PointerEvent('pointerdown')); scrollTo({ top: 10, behavior: 'instant' })`); await wait(300);
      if ((await p.evaluate('scrollY')) > 14) bad.push(`${width} wide: it pulls the page back under a finger`);
    }
    if (bad.length) throw new Error(bad.slice(0, 6).join('; ') + (bad.length > 6 ? `; and ${bad.length - 6} more` : ''));
    return { stood };
  },
};
