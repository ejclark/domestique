/**
 * What the made-up lifter and rider do on a walk (walk.mjs). Ordinary people: they look before they start, open the help
 * once, ask one question, forget to say they are done once, and go off to do something in a rest.
 */
const text = (id) => `(document.getElementById('${id}')?.textContent ?? '').replace(/\\s+/g, ' ').trim()`;
const shown = (id) => `Boolean(document.getElementById('${id}')?.getClientRects().length)`;
const quiet = '!speechSynthesis.speaking';

/** Four pictures a second apart in one strip: a drawing that moves can't be judged from one. */
async function motion({ p, pass, take }, why, n = 4) {
  for (let i = 0; i < n; i += 1) { await take(`${why}, ${i + 1} of ${n}, a second apart`); await pass(1); }
}

/** A lifting workout by voice. @param {object} w the walk's own tools */
export async function LIFT(w) {
  const { p, url, pass, take, add, sec, settle, minutes, onLaptop } = w;
  const say = async (line) => { await p.evaluate(`rehearsal.ear.say(${JSON.stringify(onLaptop ? `coach, ${line}` : line)})`); await pass(2); };
  /** Only what a person could tap: the driver would press a hidden button too, and the readers then report a fault nobody can have. */
  const tap = async (id, what) => {
    if (!await p.evaluate(shown(id))) return false;
    add({ s: await sec(), who: 'I TAP', what: what ?? await p.evaluate(text(id)) });
    await p.tap(`#${id}`);
    return true;
  };
  await p.go(`${url}strength.html?day=easy`);
  await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the lifting page');
  await settle();
  const from = await sec();
  await pass(2);
  await take('the page as it opens');
  // looking round before the first workout, as anyone would: how a lift is done, what the plan asks
  for (const [opens, by, closes, why] of [['tech', "[...document.querySelectorAll('#lead button, #plan button')]", 'tech-close', 'how to do the first lift'], ['usual', "[document.getElementById('settings-row'), document.getElementById('usual-row')]", 'usual-close', 'the weights it asks about']]) {
    let named = '';
    for (let i = 0; i < 40 && !await p.evaluate(shown(opens)); i += 1) {
      const now = await p.evaluate(`(() => { const b = ${by}[${i}]; if (!b?.getClientRects().length) return ''; b.scrollIntoView({ block: 'center' }); const said = (b.getAttribute('aria-label') ?? b.textContent).replace(/\\s+/g, ' ').trim().slice(0, 60); b.click(); return said; })()`);
      if (now) { named = now; await pass(1); }
    }
    if (!await p.evaluate(shown(opens))) throw new Error(`the walk could not open "${opens}" (tools/critic/scripts.mjs)`);
    add({ s: await sec(), who: 'I TAP', what: named });
    await pass(2);
    await take(why);
    await pass(4);
    await tap(closes);
    await pass(1);
  }
  if (await p.evaluate(shown('settings-panel'))) await tap('settings-row');
  await p.evaluate('scrollTo(0, 0)');
  await pass(1);
  if (!await tap('start')) throw new Error('the walk found no Start button (tools/critic/scripts.mjs)');
  await pass(3);
  await take('after Start');
  const end = from + minutes * 60;
  const on = (what) => p.evaluate(`[...document.querySelectorAll('#live button, #live p, #live h2')].some((e) => e.getClientRects().length && e.checkVisibility() && ${what}.test(e.textContent))`);
  const go = `/ready/i.test(${text('wait')}) || [...document.querySelectorAll('#live button')].some((e) => e.textContent.trim() === "I'm ready" && e.getClientRects().length)`; // it waits for my word
  let heard = 0;
  /** Answer what the coach asked just now, as anyone would: nothing hurts, no idea what I usually lift, yes I did them all. */
  const answer = async () => {
    const said = await p.evaluate(`rehearsal.says.slice(${heard}).map((x) => x.text).join(' ')`);
    heard = await p.evaluate('rehearsal.says.length');
    for (const [ask, reply] of [[/hurting/i, 'no'], [/usually lift/i, 'start light'], [/\bAll \d+\?|did you (get|do) (them )?all/i, 'yes'], [/minutes behind/i, 'keep going']]) if (ask.test(said)) { await take('the coach asks something'); await pass(25, { until: quiet }); await pass(1); await say(reply); return true; }
    return false;
  };
  const seen = new Set();
  let sets = 0;
  let key = '';
  while ((await sec()) < end && await p.evaluate(shown('live'))) {
    if (await answer()) continue;
    const at = await p.evaluate(`document.getElementById('live').dataset.screen`);
    const now = await p.evaluate(`document.getElementById('live').dataset.screen + '|' + ${text('exercise')} + '|' + ${text('label')} + '|' + ${text('next')}`);
    if (now === key) { await pass(5, { until: `document.getElementById('live').dataset.screen !== '${at}'` }); if (at === 'ready' || await p.evaluate(go)) await say('ready'); continue; }
    key = now;
    if (at === 'ready') { await pass(20); await say('ready'); await pass(1); continue; }
    if (at === 'set') {
      sets += 1;
      const lift = await p.evaluate(text('exercise'));
      const was = await p.evaluate(`document.getElementById('live').dataset.screen + ${text('label')} + ${text('exercise')}`);
      await pass(1);
      const first = !seen.has(lift);
      seen.add(lift);
      if (sets === 1) {
        await motion(w, 'the set, moving');
        const button = await tap('how');
        if (!button) await say('show me'); // hands free, no buttons on a set: he asks
        await pass(2);
        if (!await p.evaluate(shown('tech'))) { await take('after asking how'); await pass(8); if (button) await tap('how'); await pass(2); } // shown in place first, the whole sheet on the second tap
        if (await p.evaluate(shown('tech'))) {
          const size = await p.evaluate(`(() => { const s = document.getElementById('tech'); const c = document.getElementById('tech-cards'); return { down: Math.round(10 * Math.max(s.scrollHeight, document.documentElement.scrollHeight) / innerHeight) / 10, across: Math.round(10 * c.scrollWidth / c.clientWidth) / 10, words: s.innerText.split(/\\s+/).length }; })()`);
          await take('the whole page on how to do it');
          add({ s: await sec(), who: 'NOTE', what: `This page is ${size.down} screens tall, its row of cards is ${size.across} screens wide, and it holds ${size.words} words.` });
          await pass(15);
          await tap('tech-done');
          await pass(1);
        }
      } else if (first || sets < 4) await take('the set');
      const reps = Number(/\d+/.exec(await p.evaluate(text('target')))?.[0] ?? 10);
      if (sets === 3) { await pass(150); await take('still in the set: I finished a while ago and forgot to say so'); }
      else await pass(reps * 3.5);
      await say('done');
      await pass(3);
      for (let again = 0; again < 2 && await p.evaluate(`document.getElementById('live').dataset.screen + ${text('label')} + ${text('exercise')}`) === was; again += 1) { await pass(5); await say('done'); } // nobody answers: say it once more, as anyone would
      continue;
    }
    if (at === 'rest' || at === 'checkin') {
      await pass(3);
      await take(`the ${at === 'rest' ? 'rest' : 'last question'}`, { spoilt: sets === 1 });
      await pass(25, { until: `/left|tank|many more/.test(rehearsal.says.at(-1)?.text ?? '') && ${quiet}` });
      if (await on(/left in the tank|many more/i) || await p.evaluate(`/left in|tank|many more/.test(rehearsal.says.at(-1)?.text ?? '')`)) await say('two left'); // only when asked: said into the blue it would go to the stand-in brain
      if (sets === 1) { await pass(4); await say("what's next and why"); await pass(3); await take("just after the coach's answer"); await pass(6); await take('six seconds later'); }
      await pass(12);
      if (await answer()) continue;
      if (at === 'rest') await pass(110, { until: `(${go}) || document.getElementById('live').dataset.screen !== 'rest'` });
      if (await p.evaluate(go)) { await pass(6); await take('ready to start'); await pass(25, { until: quiet }); await pass(1); await say('ready'); }
      else await pass(90, { until: `document.getElementById('live').dataset.screen !== 'rest'` });
    }
  }
  await take('where I stopped');
  // enough for today: end it, read what it says about the workout, and go back to where it began
  for (const [line, wait] of [['end workout', 6], ['yes', 8]]) if (await p.evaluate(shown('live'))) { await say(line); await pass(wait, { until: shown('summary') }); }
  if (!await p.evaluate(shown('summary'))) throw new Error('the walk could not end the workout (tools/critic/scripts.mjs)');
  await pass(3);
  await take('the workout is over');
  await pass(10);
  await tap('again');
  await pass(2);
  await take('back at the start page, one workout done');
}

/** A ride on made-up sensors: the start page top to bottom, both sensors on, a few minutes with the coach, every view once, a question, a pause. */
export async function RIDE(w) {
  const { p, url, pass, take, add, sec, settle, minutes } = w;
  const tap = async (sel, what) => {
    if (!await p.evaluate(`Boolean(document.querySelector(${JSON.stringify(sel)})?.getClientRects().length)`)) return false;
    add({ s: await sec(), who: 'I TAP', what });
    await p.tap(sel);
    return true;
  };
  await p.go(`${url}ride.html`);
  await p.waitFor('document.readyState === "complete"', 'the ride page');
  await p.evaluate(`localStorage.setItem('ride-coach:claude', 'sk-ant-fake-not-real'), localStorage.setItem('ride-coach:plan', 'vo2'), localStorage.setItem('ride-coach:coach', JSON.stringify({ mode: 'power', anchors: { hr: 190, power: 200, lthr: 173 } }))`);
  await p.go(`${url}ride.html?go`);
  await p.waitFor('document.readyState === "complete" && location.search === "?go"', 'the ride page again');
  await settle();
  const from = await sec();
  await p.evaluate(`rehearsal.claude.reply = () => 'About eight minutes. You are a little above it, so come down a touch.'`);
  await pass(3);
  await take('the page as it opens');
  await tap('#setup-bike', 'Set up my bike');
  await pass(2);
  const screens = await p.evaluate('Math.round(10 * document.documentElement.scrollHeight / innerHeight) / 10');
  add({ s: await sec(), who: 'NOTE', what: `This page is ${screens} screens tall.` });
  for (let i = 0; i < Math.min(5, Math.ceil(screens)); i += 1) {
    await p.evaluate(`scrollTo(0, ${i} * innerHeight * 0.92)`);
    await pass(2);
    await take(`the start page, screen ${i + 1} down`);
  }
  await p.evaluate('scrollTo(0, 0); rehearsal.ble.hr = 88; rehearsal.ble.watts = 0');
  for (const [k, name] of [['hr', 'Heart rate strap'], ['power', 'Power pedals']]) { await tap(`#connect-${k}`, name); await pass(3); }
  await take('both sensors on');
  await tap('#start', 'Start ride');
  // legs and a heart that follow, 1 s at a time
  await p.evaluate(`window.setInterval(() => { const b = rehearsal.ble; const go = rehearsal.sec() % 240 < 150 ? 185 : 105; const off = document.body.dataset.paused === 'true'; b.watts = off ? 0 : Math.round(b.watts + (go - b.watts) * 0.3 + 5 * Math.sin(rehearsal.sec())); b.rpm = off ? 0 : 84 + rehearsal.sec() % 5; b.hr = Math.round(b.hr + ((off ? 110 : go * 0.55 + 62) - b.hr) * 0.03); }, 1000)`);
  await pass(20);
  await take('riding, the first view');
  const views = await p.evaluate(`[...document.querySelectorAll('[data-view-pill]')].length`);
  await pass(40);
  await take('riding, a minute in', { spoilt: true });
  for (let i = 0; i < Math.min(views, 6); i += 1) {
    if (!await tap('[data-view-step="1"]', 'the arrow to the next view')) break;
    await pass(12);
    await take('the next view');
  }
  await p.evaluate(`rehearsal.ear.say('how long is left in this one')`);
  await pass(7);
  await take('after asking the coach something');
  await pass(8);
  await p.evaluate(`rehearsal.ear.say('be quiet for a bit')`);
  await pass(6);
  await take('after asking for quiet');
  await pass(Math.max(20, from + minutes * 60 - (await sec())), {});
  await take('later in the workout');
  await tap('#pause', 'Pause');
  await pass(5);
  await take('paused');
}
