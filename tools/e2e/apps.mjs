/** The front door, tapped through (ADR 0057): one app and back, then the example day leading from the ride to the lift. */
const text = (sel) => `document.querySelector(${JSON.stringify(sel)})?.textContent ?? ''`;
const at = (page) => `location.pathname.endsWith('/${page}') && document.readyState === 'complete'`;

export const appsScenario = {
  name: 'front door',
  async run(p, base) {
    /** The demo from where we stand, cut short: what matters here is that it starts by itself and says where to go next. */
    const ride = async () => {
      await p.waitFor(`${at('ride.html')} && document.querySelector('.fr-home')`, 'the ride page');
      // the tap on the page before may count or not: both ways end in a ride
      await p.waitFor(`document.body.dataset.riding === 'true' || document.querySelector('.fr-over:not([hidden]) [data-from="start"]')`, 'the ride, or its start button');
      if (await p.evaluate(`document.body.dataset.riding !== 'true'`)) await p.tap('.fr-over [data-from="start"]');
      await p.waitFor(`document.body.dataset.riding === 'true' && /how hard you push/.test(${text('#show-note')})`, 'the ride, with its numbers explained');
      await p.waitFor(`document.querySelector('.cl-dial')?.getClientRects().length`, 'the gauge the tile showed');
      await p.evaluate(`document.getElementById('start').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))`); // hold Stop
      await p.waitFor(`document.querySelector('.fr-over:not([hidden]) a.fr-go')`, 'what comes next');
      const left = await p.evaluate(`new Promise((ok) => setTimeout(() => ok({ search: location.search, view: localStorage.getItem('ride-coach:view'), up: !document.querySelector('.fr-over').hidden }), 400))`);
      if (/play/.test(left.search)) throw new Error('Back would start the demo again');
      if (left.view !== 'overview') throw new Error(`the demo left the ride page on ${left.view}`);
      if (!left.up) throw new Error('what comes next did not stay up');
      await p.tap('.fr-over a.fr-go');
    };
    await p.go(base); // the link that gets shared
    await p.waitFor(`document.querySelectorAll('#apps a').length > 1`, 'the apps');
    const wide = await p.evaluate('document.documentElement.scrollWidth - innerWidth');
    if (wide > 0) throw new Error(`the page is ${wide} px too wide`);
    // riding leads (ADR 0057): the big button is first, on the first screen, taller and in larger type than the demo's link
    const lead = await p.evaluate(`(() => { const of = (s) => { const e = document.querySelector(s); const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, h: r.height, type: parseFloat(getComputedStyle(e).fontSize), href: e.closest('a').getAttribute('href') }; };
      return { ride: of('.ap-big .ap-go'), demo: of('.ap-big .ap-demo'), screen: innerHeight }; })()`);
    if (lead.ride.href !== 'ride.html' || lead.ride.bottom > lead.demo.top || lead.ride.h <= lead.demo.h || lead.ride.type <= lead.demo.type || lead.demo.h < 48 || lead.demo.bottom > lead.screen) throw new Error(`the demo outranks riding, or is out of reach: ${JSON.stringify(lead)}`);
    // Ride, Lifting and Dinner whole on a Pixel's first screen, and on a short one, day and night (Eric's front door, Dec 27)
    for (const height of [815, 732]) {
      await p.send('Emulation.setDeviceMetricsOverride', { width: 412, height, deviceScaleFactor: 2, mobile: true });
      for (const theme of ['day', 'night']) {
        const cut = await p.evaluate(`(() => { const r = document.documentElement; const was = r.dataset.theme; r.dataset.theme = '${theme}'; const out = [...document.querySelectorAll('#apps .ap-tile')].slice(0, 3).map((e) => Math.round(innerHeight - e.getBoundingClientRect().bottom)); r.dataset.theme = was; return out; })()`);
        if (cut.length < 3 || cut.some((left) => left < 0)) throw new Error(`by ${theme}, 412x${height}: a door is cut off, room left under each: ${cut}`);
      }
    }
    for (const spot of ['.ap-big .ap-go', '.ap-big .ap-pic']) { // the button, and the tile around it
      await p.tap(spot);
      await p.waitFor(`${at('ride.html')} && !location.search && document.body.dataset.entry && document.querySelector('.fr-home')`, 'their own ride page');
      if (await p.evaluate(`document.body.dataset.riding === 'true'`)) throw new Error('a demo started by itself');
      const first = await p.evaluate(`[...document.querySelectorAll('#fork button')].find((b) => b.getClientRects().length)?.id`);
      if (first !== 'setup-bike') throw new Error(`a first visit leads with #${first}, not their own bike`);
      await p.tap('.fr-home');
      await p.waitFor(`${at('')} && document.querySelector('.ap-big')`, 'the apps, back from the ride page');
    }
    await p.tap('.ap-big .ap-demo');
    await ride();
    await p.waitFor(`${at('')} && document.querySelector('.ap-pair')`, 'the apps again');
    await p.tap('.ap-pair [href$="from=tour"]');
    await p.waitFor(`/^Ride now/.test(${text('.td-top')})`, 'the example day, with the ride leading');
    await p.tap('a.td-go');
    await ride();
    await p.waitFor(`/^Lift/.test(${text('.td-top')}) && document.querySelector('.td-ok[data-open="ride"]')`, 'the ride ticked and the lift leading');
    await p.tap('a.td-go');
    await p.waitFor(`${at('strength.html')} && document.querySelector('#pick .fr-bar a:not(.fr-home)')?.getClientRects().length`, 'the lifting page, with the way back');
    await p.tap('#pick .fr-bar a:not(.fr-home)');
    await p.waitFor(at('today.html'), 'the example day again');
    await p.tap('.fr-home');
    await p.waitFor(`${at('')} && document.querySelector('.ap-pair')`, 'the apps once more');
    await p.tap('.ap-pair [href="today.html"]');
    await p.waitFor(`${at('today.html')} && !location.search && !document.body.dataset.example && document.querySelector('.td-links a')`, 'their own Today, from its tile');
    await p.tap('.td-links a');
    await p.waitFor(`${at('ride.html')} && document.body.dataset.entry`, 'the ride page they asked for');
    await p.evaluate(`localStorage.setItem('ride-coach:device:hr', 'px-hr')`); // a rider it knows gets the same list: nothing guesses who is asking
    for (const page of ['ride.html', 'strength.html', 'today.html', 'dinner.html']) {
      await p.go(`${base}${page}`);
      await p.waitFor(`document.querySelector('.fr-home')?.getClientRects().length`, `the way home on ${page}`);
      const box = await p.evaluate(`(() => { const r = document.querySelector('.fr-home').getBoundingClientRect(); const menu = document.querySelector('.menu-go')?.getBoundingClientRect(); return { top: r.top - (menu ? menu.top - 16 : 0), right: r.right, wide: document.documentElement.scrollWidth - innerWidth, w: innerWidth }; })()`);
      if (Math.abs(box.top) > 40 || box.right > box.w || box.wide > 0) throw new Error(`the way home is out of place on ${page}: ${JSON.stringify(box)}`);
      await p.tap('.fr-home');
      await p.waitFor(`${at('')} && document.querySelector('.ap-pair')`, 'the apps');
    }
    const kept = await p.evaluate(`localStorage.getItem('domestique:week')`);
    if (kept) throw new Error('the example day was saved on the visitor’s phone');
    return { wide };
  },
};
