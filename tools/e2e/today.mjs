/** The Today page, tapped through: it asks for the week, then leads with the lift, opens it, and steps back out. */
const lead = `document.querySelector('.td-top')`;
const tap = (p, sel) => p.evaluate(`document.querySelector(${JSON.stringify(sel)}).click()`);

export const todayScenario = {
  name: 'today page',
  async run(p, base) {
    await p.go(`${base}today.html`);
    await p.waitFor(`document.querySelector('.td-ask')`, 'the question about the usual week');
    await tap(p, '[data-open="week"]');
    await p.waitFor(`document.getElementById('week-form')`, 'the usual week');
    const day = await p.evaluate('(new Date().getDay() + 6) % 7');
    await tap(p, `[data-kind="lift"][data-day="${day}"]`);
    await tap(p, '#week-form .td-go');
    await p.waitFor(`/^Lift, any time/.test(${lead}?.textContent ?? '')`, 'the lift, leading');
    const kept = await p.evaluate('Object.keys(localStorage).join()');
    if (kept !== 'domestique:week') throw new Error(`the page kept more than the usual week: ${kept}`);
    await tap(p, '.td-top');
    await p.waitFor(`location.hash === '#one-lift' && document.querySelector('.td-one')`, 'the lift on its own');
    const view = await p.evaluate(`({ h: innerHeight, page: document.documentElement.scrollHeight, button: document.querySelector('.td-one > .td-go').getBoundingClientRect().bottom })`);
    if (view.page > view.h || view.button > view.h) throw new Error(`one thing runs past the phone (${JSON.stringify(view)})`);
    await p.evaluate('history.back()');
    await p.waitFor(`!location.hash && ${lead}`, 'the day again, by the back gesture');
    await tap(p, 'a.td-go');
    await p.waitFor(`location.pathname.endsWith('/strength.html') && document.readyState === 'complete'`, 'the lifting page');
    return view;
  },
};
