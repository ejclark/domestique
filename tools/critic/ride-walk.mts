/**
 * What the made-up rider does on a walk of the ride page (walk.mts): one ride from the first look at the page to the ride
 * saved, taken through every state a real ride passes, not only the tidy ones: on target and off it, a question answered
 * and one asked, hushed, an interval beginning (as a moving strip), each sensor lost and back, paused, finished, saved.
 *
 * The rider rides what the coach last asked for, as anyone would who listens, so a line of the coach's is judged against a
 * rider who does the job. Works on old versions of the page too: a control that isn't there is stepped over.
 */

/** In the page: legs that ride what was last said, a heart that follows, and what is asked and ridden right now for whoever reads the walk. */
function legs(heartUrl) {
  const r = window.rehearsal;
  const b = r.ble;
  const me = window.walkRider = { aim: null, off: 0, band: '', lost: {} as Record<string, string> };
  let body = null;
  let step = null;
  import(heartUrl).then((m) => { body = m.bodyOf({ hr: 190, power: 200, lthr: 173 }); step = m.heartStep; });
  let read = 0;
  let hr = 88;
  window.setInterval(() => {
    for (; read < r.says.length; read += 1) {
      const t = r.says[read].text;
      if (/ in \d+ seconds[,.]/.test(t)) continue; // a heads-up is not yet the change
      const band = /(\d+) to (\d+) watts/.exec(t);
      const top = /under (\d+) watts/i.exec(t);
      if (band) Object.assign(me, { aim: (Number(band[1]) + Number(band[2])) / 2, band: `${band[1]} to ${band[2]} W` });
      else if (top && /\bRest\b/.test(t)) Object.assign(me, { aim: Number(top[1]) - 15, band: `under ${top[1]} W` });
    }
    const off = document.body.dataset.paused === 'true';
    const to = off || me.aim === null ? 0 : Math.max(0, me.aim + me.off + 5 * Math.sin(r.sec() / 3));
    if (me.lost.power === undefined) b.watts = Math.round(b.watts + (to - b.watts) * 0.35);
    b.rpm = off || to === 0 ? 0 : 84 + (r.sec() % 5);
    if (step) hr = step(hr, { watts: b.watts ?? to, sec: r.sec(), body });
    if (me.lost.hr === undefined) b.hr = Math.round(hr);
  }, 1000);
  /** One line on the ride as it stands, put beside whatever the coach says. */
  window.walkNow = () => (document.body.dataset.riding === 'true' ? `riding ${b.watts ?? 'unknown'} W${me.band ? `, asked for ${me.band}` : ''}, heart ${b.hr ?? 'unknown'}` : '');
}

/** @param w the walk's own tools (walk.mts) */
export async function RIDE(w: Loose) {
  const { p, url, pass, take, add, sec, settle } = w;
  const shows = (sel) => p.evaluate(`Boolean(document.querySelector(${JSON.stringify(sel)})?.getClientRects().length)`);
  const tap = async (sel, what) => {
    if (!await shows(sel)) return false;
    add({ s: await sec(), who: 'I TAP', what });
    await p.tap(sel);
    return true;
  };
  /** Said when the microphone is open: Chrome closes it for a moment after 8 quiet seconds, and that moment is not what we judge here. */
  const say = async (line) => { await pass(12, { until: 'rehearsal.ear.open && !speechSynthesis.speaking' }); await p.evaluate(`rehearsal.ear.say(${JSON.stringify(line)})`); };
  const note = async (what) => add({ s: await sec(), who: 'MEANWHILE', what });
  /** Pictures close together: something that moves can't be judged from one. */
  const strip = async (why, n, gap) => { for (let i = 1; i <= n; i += 1) { await take(`${why}, ${i} of ${n}, ${gap} s apart`); if (i < n) await pass(gap); } };
  const spoken = (re) => `${re}.test(rehearsal.says.at(-1)?.text ?? '')`;
  const quiet = '!speechSynthesis.speaking';
  const hold = (sel, ms) => p.evaluate(`(async () => { const b = document.querySelector(${JSON.stringify(sel)}); if (!b) return; const o = { bubbles: true, cancelable: true, pointerId: 1 }; b.dispatchEvent(new PointerEvent('pointerdown', o)); await rehearsal.run(${ms}); b.dispatchEvent(new PointerEvent('pointerup', o)); b.dispatchEvent(new MouseEvent('click', o)); })()`);

  await p.go(`${url}ride.html`);
  await p.waitFor('document.readyState === "complete"', 'the ride page');
  await p.evaluate(`localStorage.setItem('ride-coach:claude', 'sk-ant-fake-not-real'), localStorage.setItem('ride-coach:plan', 'vo2'), localStorage.setItem('ride-coach:coach', JSON.stringify({ mode: 'power', anchors: { hr: 190, power: 200, lthr: 173 } })), localStorage.setItem('domestique:views-added', '["dial","lap","all"]')`);
  await p.go(`${url}ride.html?go`);
  await p.waitFor('document.readyState === "complete" && location.search === "?go"', 'the ride page again');
  await settle();
  await p.evaluate(`rehearsal.claude.reply = () => 'Hold it here. You are in the middle of your target.'`);

  // before the ride
  await pass(3);
  await take('the page as it opens');
  await tap('#setup-bike', 'Set up my bike');
  await pass(2);
  const screens = await p.evaluate('Math.round(10 * document.documentElement.scrollHeight / innerHeight) / 10');
  add({ s: await sec(), who: 'NOTE', what: `This page is ${screens} screens tall.` });
  for (let i = 0; i < Math.min(4, Math.ceil(screens)); i += 1) {
    await p.evaluate(`scrollTo(0, ${i} * innerHeight * 0.92)`);
    await pass(1);
    await take(screens > 1 ? `getting ready, screen ${i + 1} down` : 'getting ready');
  }
  await p.evaluate('scrollTo(0, 0)');
  if (await tap('#wk-more', 'Change (the workout)')) { await pass(2); await take('choosing a workout'); await tap('#wk-more', 'the same button again'); await pass(1); }
  if (await tap('.menu-go', 'Menu')) {
    await pass(2);
    await take('the menu');
    if (await tap('#menu a[href="#prefs"]', 'Settings')) { await pass(2); await take('Settings'); await tap('#page-back', 'Back'); await pass(1); }
    await tap('#page-back', 'Back');
    await pass(1);
  }
  await p.evaluate('scrollTo(0, 0); rehearsal.ble.hr = 88; rehearsal.ble.watts = 0');
  for (const [k, name] of [['hr', 'Heart rate strap'], ['power', 'Power pedals']]) { await tap(`#connect-${k}`, name); await pass(3); }
  await take('both sensors on');

  // the warm-up: every view, a question each way, hushed, a strap that drops out
  await p.evaluate(`(${legs})(new URL('src/heart-model.js', location.href).href)`);
  if (!await tap('#start', 'Start ride')) throw new Error('the walk found no Start (tools/critic/ride-walk.mts)');
  const start = await sec();
  const at = async (s, until?) => { const left = start + s - (await sec()); if (left > 0) await pass(left, until ? { until } : {}); };
  await at(35);
  await take('riding on target, the first view', { spoilt: true });
  if (await pass(20, { until: `document.getElementById('talk-bar')?.dataset.strip === 'asks'` })) { await pass(3); await take('the coach has asked something'); await say('on the trainer'); await pass(6); }
  await at(75);
  for (let i = 0; i < 8; i += 1) {
    const from = await p.evaluate(`document.querySelector('[data-view-pill]:is([aria-current="true"], [aria-selected="true"]), [data-view-pill].on')?.textContent ?? document.body.dataset.lens ?? ''`);
    if (!await shows('[data-view-step="1"]') || await p.evaluate(`document.querySelector('[data-view-step="1"]').disabled`)) break;
    if (!await tap('[data-view-step="1"]', 'the arrow to the next view')) break;
    await pass(9);
    const now = await p.evaluate(`document.querySelector('[data-view-pill]:is([aria-current="true"], [aria-selected="true"]), [data-view-pill].on')?.textContent ?? document.body.dataset.lens ?? ''`);
    if (now === from && i) break;
    await take(`the next view, riding on target`);
  }
  for (let i = 0; i < 9 && await shows('[data-view-step="-1"]') && !await p.evaluate(`document.querySelector('[data-view-step="-1"]').disabled`); i += 1) { await p.tap('[data-view-step="-1"]'); await pass(2); }
  add({ s: await sec(), who: 'I TAP', what: 'the arrows back to the first view' });
  if (await tap('#effort-tap', '±')) { await pass(2); await take('after I tapped ±'); await tap('#effort-tap', '± again'); await pass(1); }
  await pass(8);
  await say('how long is left in this one');
  await pass(1.75);
  await strip('just after I asked the coach how long is left', 3, 1);
  await pass(8);
  await say('should I ease off a little');
  await pass(14);
  await say('stop talking');
  await pass(5);
  await take('after I told the coach to stop talking');
  await pass(15);
  if (!await tap('#gear-voice', 'the megaphone')) await say('talk to me');
  await pass(10);
  await note('the heart rate strap stops sending');
  await p.evaluate(`walkRider.lost.hr = 1; rehearsal.ble.hr = null`);
  await pass(22);
  await take('the strap has been silent for 22 seconds');
  await p.evaluate(`delete walkRider.lost.hr`);
  await note('the strap is back');
  await pass(20);
  await note('I drift: my legs give about 45 watts too little');
  await p.evaluate(`walkRider.off = -45`);
  await pass(40, { until: spoken('/^(Push|Pick)/') });
  await pass(2);
  await take('under the target, the coach has just said so');
  await p.evaluate(`walkRider.off = 0`);

  // into the first interval, and through it
  await pass(700, { until: spoken('/Interval 1 .*in \\d+ seconds/') });
  await strip('the interval is about to begin', 4, 5);
  await pass(35);
  await take('working, on target');
  if (await tap('#pause', 'Pause')) { await pass(4); await take('paused in the interval'); await pass(20); await tap('#pause', 'Resume'); await pass(3); await take('just after Resume'); }
  await pass(12);
  await note('the pedals drop out');
  await p.evaluate(`walkRider.lost.power = 1; rehearsal.ble.watts = null`);
  await pass(22);
  await take('no power for 22 seconds, in the interval');
  await p.evaluate(`rehearsal.ble.watts = 200; delete walkRider.lost.power`);
  await note('the pedals are back');
  await pass(10);
  await note('I overcook it: about 35 watts too much');
  await p.evaluate(`walkRider.off = 35`);
  await pass(40, { until: spoken('/^Ease/') });
  await pass(2);
  await take('over the target, the coach has just said so');
  await p.evaluate(`walkRider.off = 0`);
  await pass(200, { until: spoken('/^Rest\\./') });
  await pass(9);
  await take('resting');
  await pass(200, { until: spoken('/^Go\\./') });
  await pass(20);
  await take('the second interval');

  // the end
  await tap('#pause', 'Pause');
  await pass(3);
  add({ s: await sec(), who: 'I HOLD', what: 'the button to finish, for just over a second' });
  await hold('#start', 1200);
  await pass(4);
  await take('the ride is over');
  const save = await p.evaluate(`document.querySelector('[data-finish-act="done"]')?.textContent.trim() ?? ''`);
  if (await tap('[data-finish-act="done"]', save)) { await pass(4); await take(`after ${save}`); }
  if (!await p.evaluate(quiet)) await pass(10);
}
