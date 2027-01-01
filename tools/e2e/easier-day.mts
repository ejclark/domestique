/**
 * A day to go easy on, pressed as a rider would (ADR 0150). A made-up phone: five hard intervals picked days ago, and a week of low heart
 * rate variability. Today and the ride page both have the recovery spin; "Ride 5 × 3 min VO2 instead" gives the hard one back in one press
 * from either page, it holds through a reload, and a later pick isn't undone by the address he came in on.
 */
const need = (ok, why) => { if (!ok) throw new Error(why); };
const WEEK = { set: true, ride: { days: [0, 1, 2, 3, 4, 5, 6], at: '', weekend: '' }, lift: { days: [], at: '', weekend: '' }, work: { days: [], from: '', to: '', back: '' } };
/** Saved on the page itself, so the nights are counted back from its own today. */
const SEED = `{ localStorage.clear();
  const day = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((x) => String(x).padStart(2, '0')).join('-'); };
  const wellness = Array.from({ length: 60 }, (_, n) => ({ day: day(n), hrv: n < 7 ? 34 : 55 + (n % 5), rhr: 50, sleepSecs: 24600, sleepScore: 75 })).reverse();
  const read = { ok: true, at: Date.now(), ftp: 200, wellness };
  for (const [k, v] of Object.entries({ 'ride-coach:plan': 'vo2', 'domestique:entry': 'setup', 'domestique:week': ${JSON.stringify(JSON.stringify(WEEK))}, 'ride-coach:icu-last': JSON.stringify({ read, good: read }) })) localStorage.setItem(k, v); }`;

export const easierDayScenario = {
  name: 'a day to go easy on',
  async run(p, base) {
    const on = () => p.evaluate(`document.querySelector('#wk-cards [data-plan]:checked').dataset.plan`);
    const shown = (plan) => p.waitFor(`document.querySelector('#wk-cards [data-plan]:checked')?.dataset.plan === '${plan}'`, `the ride page on ${plan}`);
    const press = async (sel) => {
      p.doing = `pressing ${sel}`;
      // a person presses what stands still. On Jan 1 a press came to nothing twice in a dozen releases, on a page still coming in; if it does again, it says where it landed
      await p.evaluate(`document.querySelector('${sel}').scrollIntoView({ block: 'center', behavior: 'instant' })`);
      const where = `(() => { const r = document.querySelector('${sel}')?.getBoundingClientRect(); return r ? [r.left, r.top].map(Math.round).join() : ''; })()`;
      for (let i = 0, was = ''; i < 60; i += 1) { const now = await p.evaluate(where); if (now && now === was) break; was = now; await new Promise((ok) => setTimeout(ok, 120)); }
      await p.evaluate(`window.landed = ''; document.addEventListener('click', (e) => { window.landed ||= e.target.closest('${sel}') ? 'on it' : (e.target.id || e.target.className || e.target.tagName) + ', and it stands at ' + ${where}; }, { capture: true, once: true })`);
      const at = await p.evaluate(`(() => { const e = document.querySelector('${sel}'); const r = e.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; const hit = document.elementFromPoint(x, y); return { x, y, free: e.contains(hit), tall: r.height }; })()`);
      need(at.free, `something lies over ${sel}`);
      need(at.tall >= 44, `${sel} is ${at.tall} px tall`);
      for (const type of ['mousePressed', 'mouseReleased']) await p.send('Input.dispatchMouseEvent', { type, x: at.x, y: at.y, button: 'left', clickCount: 1 });
      const landed = await p.evaluate('window.landed').catch(() => undefined); // undefined: the press opened another page
      need(landed === undefined || landed === 'on it', `the press on ${sel} at ${Math.round(at.x)},${Math.round(at.y)} landed on ${landed || 'nothing'}`);
    };

    p.doing = 'opening Today';
    await p.go(`${base}today.html`);
    await p.evaluate(SEED);
    await p.go(`${base}today.html`);
    await p.waitFor(`document.querySelector('.td-other')`, 'the other ride on Today');
    const card = await p.evaluate(`document.querySelector('.td-lead').textContent`);
    need(/30 min recovery spin: your HRV is low/.test(card), `Today says: ${card}`);

    p.doing = 'the ride page, by its own button';
    await p.go(`${base}ride.html`);
    await shown('recovery');
    need(await p.evaluate(`!document.getElementById('wk-other').hidden && /your HRV is low/.test(document.getElementById('wk-other').textContent)`), 'the ride page does not say why');
    const easy = await p.evaluate(`document.getElementById('wk-target-main').textContent`);
    await press('#wk-other [data-other]');
    await shown('vo2');
    await p.waitFor(`document.getElementById('wk-other').hidden && document.getElementById('wk-target-main').textContent !== ${JSON.stringify(easy)}`, 'the offer to go and the target to follow');
    await p.go(`${base}ride.html`);
    await shown('vo2');

    p.doing = 'last night coming in while he looks at the ride';
    await p.evaluate(SEED);
    await p.evaluate(`sessionStorage.setItem('walk-nights', localStorage.getItem('ride-coach:icu-last')); localStorage.removeItem('ride-coach:icu-last')`);
    await p.go(`${base}ride.html`);
    await shown('vo2');
    await p.evaluate(`localStorage.setItem('ride-coach:icu-last', sessionStorage.getItem('walk-nights')); dispatchEvent(new Event('domestique:read'))`);
    await p.waitFor(`/Just in: your HRV is low/.test(document.getElementById('wk-other').textContent)`, 'the offer of the easy ride');
    need((await on()) === 'vo2', 'the ride changed by itself');
    // drawn again with nothing new, the button is the same one: swapped for a copy between finger down and finger up, it loses the press (Jan 1)
    await p.evaluate(`document.querySelector('#wk-other [data-new]').same = true; dispatchEvent(new Event('domestique:read'))`);
    await new Promise((ok) => setTimeout(ok, 300));
    need(await p.evaluate(`document.querySelector('#wk-other [data-new]')?.same === true`), 'the button was swapped for a copy of itself');
    await press('#wk-other [data-new]');
    await shown('recovery');
    await p.waitFor(`/Ride 5 × 3 min VO2 instead/.test(document.getElementById('wk-other').textContent)`, 'the way back to the hard one');

    p.doing = 'from Today, in one press';
    await p.evaluate(SEED);
    await p.go(`${base}today.html`);
    await p.waitFor(`document.querySelector('.td-other')`, 'the other ride on Today again');
    await press('.td-other');
    await p.waitFor(`location.pathname.endsWith('ride.html') && document.readyState === 'complete'`, 'the ride page');
    await shown('vo2');
    need(!(await p.evaluate('location.search')).includes('pick'), 'the address still picks the ride');
    await p.evaluate(`document.getElementById('wk-more').click(); document.querySelector('[data-plan="endurance"]').click(); window.before = true; location.reload()`);
    await p.waitFor(`!window.before && document.readyState === 'complete'`, 'the page loaded again'); // the old page shows his pick too, and was asked while it went away
    await shown('endurance');
    need((await on()) === 'endurance', 'a reload took his later pick back');
  },
};
