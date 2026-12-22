/** The front door, tapped through (ADR 0057): one app and back, then the example day leading from the ride to the lift. */
const text = (sel) => `document.querySelector(${JSON.stringify(sel)})?.textContent ?? ''`;
const at = (page) => `location.pathname.endsWith('/${page}') && document.readyState === 'complete'`;

export const appsScenario = {
  name: 'front door',
  async run(p, base) {
    /** The demo from where we stand, cut short: what matters here is that it starts by itself and says where to go next. */
    const ride = async (from) => {
      await p.waitFor(`${at('')} && location.search.includes('from=${from}')`, 'the ride page');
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
    await p.go(base); // the link that gets shared: a phone it doesn't know lands on the front door
    await p.waitFor(`document.querySelectorAll('#apps a').length > 1`, 'the apps');
    const wide = await p.evaluate('document.documentElement.scrollWidth - innerWidth');
    if (wide > 0) throw new Error(`the page is ${wide} px too wide`);
    await p.tap('.ap-big a');
    await ride('apps');
    await p.waitFor(`${at('apps.html')} && document.querySelector('.ap-tour')`, 'the apps again');
    await p.tap('.ap-tour');
    await p.waitFor(`/^Ride now/.test(${text('.td-top')})`, 'the example day, with the ride leading');
    await p.tap('a.td-go');
    await ride('tour');
    await p.waitFor(`/^Lift/.test(${text('.td-top')}) && document.querySelector('.td-ok[data-open="ride"]')`, 'the ride ticked and the lift leading');
    await p.tap('a.td-go');
    await p.waitFor(`${at('strength.html')} && document.querySelector('#pick .fr-bar a')?.getClientRects().length`, 'the lifting page, with the way back');
    await p.tap('#pick .fr-bar a');
    await p.waitFor(at('today.html'), 'the example day again');
    await p.go(`${base}today.html`);
    await p.waitFor(`document.querySelector('.td-links a')`, 'their own Today');
    await p.tap('.td-links a');
    await p.waitFor(`${at('')} && document.body.dataset.entry`, 'the ride page they asked for, not the front door again');
    await p.evaluate(`localStorage.setItem('ride-coach:device:hr', 'px-hr')`);
    await p.go(base);
    await p.waitFor(`${at('')} && document.body.dataset.entry === 'ride'`, 'the ride page, for a rider it knows');
    const kept = await p.evaluate(`localStorage.getItem('domestique:week')`);
    if (kept) throw new Error('the example day was saved on the visitor’s phone');
    return { wide };
  },
};
