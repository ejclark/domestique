/**
 * One whole lift and one whole ride, start to saved, as a rider would do them: the coach talking, the rider answering
 * by voice, and the phone closing the page midway. The world around the page is made up (tools/rehearse/world.js: a clock turned
 * by hand, a voice, a microphone, a strap and pedals, a stand-in for Claude), so 40 minutes takes about 15 s. Each of
 * these used to lose something real: the lift its sets, the ride its workout and both sensors (rehearsal, Dec 22).
 */
import { worldSource } from '../rehearse/world.js';
import { lifter } from '../rehearse/lifter.js';
import { rider } from '../rehearse/rider.js';

const check = (ok, why) => {
  if (!ok) throw new Error(why);
};
/** The rider's own settings before the first tap; the key is a stand-in and reaches nobody. */
const SETUP = `localStorage.setItem('ride-coach:claude', 'sk-ant-fake-not-real'); localStorage.setItem('domestique:strength:v2', JSON.stringify({ usual: { at: Date.now(), weights: {} } }))`; // asked before what they usually lift
const open = async (p, url, ready) => {
  await p.go(url);
  await p.waitFor(`location.href === ${JSON.stringify(url)} && window.rehearsal && ${ready}`, 'the page');
};
const clean = async (p) => {
  const { errors, outside } = await p.evaluate('({ errors: rehearsal.errors, outside: rehearsal.outside })');
  check(!errors.length, `page error: ${errors[0]}`);
  check(!outside.length, `it asked ${outside[0]} for something`);
};

/** Where a rehearsal that got stuck stands. */
const STOOD = `(() => { const $ = (id) => document.getElementById(id); return [location.hash, ...['pick', 'live', 'summary', 'still', 'sure', 'tech', 'ask-box'].filter((id) => !$(id).hidden), JSON.stringify($('live').dataset), $('clock').textContent, $('foot').textContent, $('steps').textContent, speechSynthesis.speaking ? 'still speaking' : ''].join(' ').slice(0, 700); })()`;

export const liftScenario = {
  name: 'a whole lift, closed midway',
  long: true,
  async run(p, base) {
    const page = `${base}strength.html`;
    const ready = `document.documentElement.dataset.ready === 'strength'`;
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: worldSource({ killed: true }) });
    await open(p, page, ready);
    await p.evaluate(SETUP);
    await open(p, `${page}?go`, ready);
    await p.tap('#start');
    const plan = { '0:rest': ['make it 20 pounds'] }; // the first guess was too light: said before the first set
    const one = await p.evaluate(`(${lifter})(${JSON.stringify({ stopAt: 6, plan, maxMin: 30 })})`);
    const left = await p.evaluate(`document.querySelectorAll('#track [data-at="done"]:not([data-warm])').length`); // the marks along the top, one a set; a warm-up's own don't count
    check(one.sets === 6 && (left === 5 || left === 6), `the lifter got ${left} of ${one.sets} sets done, the microphone missed: ${(await p.evaluate("rehearsal.ear.lost.join(' ')")) || 'nothing'} (${await p.evaluate(STOOD)}${one.over ? ', the workout left the screen' : one.timedOut ? ', half an hour on' : ''}): ${one.log.slice(-14).map((l) => l.join(" ")).join(" / ")}`);
    check(one.log.some(([, , said]) => /, 20 pounds/.test(said)), `a first weight could not be raised by voice: ${one.log.map((l) => l[2]).slice(0, 12).join(' / ')}`);

    await open(p, `${page}?back`, ready); // the phone closed the page, with no warning
    await p.evaluate('rehearsal.run(240000)'); // four minutes away
    const says = await p.evaluate(`document.getElementById('open-lift')?.innerText ?? 'the start screen, with every set gone'`);
    // The sixth set can land between reading the count and the page closing: never fewer than it showed, never more than he did.
    const kept = Number(/(\d+) of 22/.exec(says)?.[1]);
    check(/still open/.test(says) && kept >= left && kept <= one.sets, `after the page closed at ${left} sets it shows: ${says}`);
    check(await p.evaluate(`!document.getElementById('start').getClientRects().length`), 'Start can be tapped over an open lift');
    await p.tap('#open-go');
    const two = await p.evaluate(`(window.lifterSets = 6, (${lifter})({ maxMin: 45 }))`);
    check(two.over, `the lift never finished (${two.sets} sets, timed out: ${two.timedOut})`);
    const { sessions } = await p.evaluate(`JSON.parse(localStorage.getItem('domestique:strength:v2'))`);
    check(sessions.length === 1 && sessions[0].setsDone === 22, `saved ${sessions.length} lifts, ${sessions[0]?.setsDone} of 22 sets`);
    check(sessions[0].minutes < 45, `the four minutes away counted: ${sessions[0].minutes} min`);
    check((await p.evaluate(`localStorage.getItem('domestique:strength:open')`)) === null, 'a saved lift is still open');
    await clean(p);
    return { sets: sessions[0].setsDone, minutes: sessions[0].minutes, missed: [...one.log, ...two.log].filter(([, who]) => who === 'the microphone was closed').map((l) => l[2]) }; // said into a closed microphone, and said again
  },
};

export const rideScenario = {
  name: 'a whole ride, closed midway',
  long: true,
  async run(p, base) {
    // started, not only loaded: on a busy machine the start ran past the minute away, and Resume was tapped while it still ignores a lifting finger
    const ready = `window.started === true`;
    const run = (ms) => p.evaluate(`rehearsal.run(${ms})`);
    const ride = (o) => p.evaluate(`(${rider})(${JSON.stringify(o)})`);
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: worldSource({ killed: true }) });
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.addEventListener('domestique:booted', () => { window.started = true; })` });
    await open(p, `${base}ride.html`, ready);
    await p.evaluate(`${SETUP}; localStorage.setItem('ride-coach:plan', 'threshold'); localStorage.setItem('ride-coach:coach', JSON.stringify({ mode: 'power', anchors: { hr: 190, power: 200, lthr: 173 } }))`);
    await open(p, `${base}ride.html?go`, ready);
    await run(1500);
    await p.evaluate(`document.getElementById('setup-bike')?.click(); rehearsal.ble.hr = 88; rehearsal.ble.watts = 0`);
    for (const kind of ['hr', 'power']) {
      await p.tap(`#connect-${kind}`);
      await run(2500);
    }
    await p.tap('#start');
    // the ride's few questions (ADR 0054): the first by voice, the hard one by tap, and what is on the strip is big enough
    // and those about new features (ADR 0058), on what is left of the easy stretches
    const answers = [['How did getting set up', { tap: 1 }], ['got in the way', 'the text was too small'], ['How did', 'that worked fine'], ['How are my push', { tap: 0 }], ['on the trainer, or', 'on the trainer'], ['How long is left', 'about eight minutes'], ['How hard is this', { tap: -1 }], ['feel most', 'my legs are burning']];
    const one = await ride({ min: 26, script: [{ at: 690, open: true, say: 'lap' }, { at: 1000, open: true, say: "how's my power" }], answers });
    const asked = (log) => log.filter(([, who, said]) => who === 'it says' && /^(How long is left|How hard is this|What do you feel)|out on the road\?$/.test(said)).map(([, , said]) => said.split(' ').slice(0, 3).join(' '));
    check(asked(one.log).join(', ') === 'Are you on, How long is, How hard is, How long is, What do you', `the questions came as: ${asked(one.log).join(', ')}`);
    check(one.log.some(([, who, said]) => who === 'I tap' && said === '10'), `the answers to tap were not up: ${JSON.stringify(one.log.filter(([, who]) => who === 'I tap'))}`);
    check(one.log.some(([, who, said]) => who === 'it says' && /^Lap 1/.test(said)), 'no lap by voice');

    await open(p, `${base}ride.html?back`, ready); // the phone closed the page in interval 2 of 3, with no warning
    await run(60000);
    await p.waitFor(`document.querySelector('[data-finish-act="resume"]')?.getClientRects().length`, 'the open ride');
    await p.tap('[data-finish-act="copy"]'); // its report is there before Resume or Save (Eric, Dec 22)
    await run(500);
    check(/^\S+ heard .*"text":"lap"/m.test(await p.evaluate('rehearsal.copied ?? ""')), 'after the page closed, Copy report does not hold the lap from before it');
    await p.tap('[data-finish-act="resume"]');
    await run(3000);
    const back = await p.evaluate(`({ said: rehearsal.says.map((s) => s.text).join(' '), type: document.body.dataset.wtype ?? null, taps: [...document.querySelectorAll('#platform-note [data-note]')].map((b) => b.dataset.note) })`);
    check(/Interval 2 of 3/.test(back.said) && back.type === 'threshold', `Resume lost the workout: "${back.said}"`);
    const stop = `(async () => { const b = document.getElementById('start'); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1 })); await rehearsal.run(1500); b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 })); await rehearsal.run(2000); })()`;
    await p.evaluate(stop); // stopped again before connecting, and back: the buttons must still be there
    await p.tap('[data-finish-act="resume"]');
    await run(3000);
    check(await p.evaluate(`Boolean(document.querySelector('#platform-note [data-note="power"]')?.getClientRects().length)`), 'after Stop and Resume there is no way to connect a sensor');
    for (const kind of ['power', 'hr']) {
      check(back.taps.includes(kind), `no way on the ride screen to connect ${kind} again`);
      await p.tap(`#platform-note [data-note="${kind}"]`);
      await run(2500);
    }
    check(!(await p.evaluate(`[...document.querySelectorAll('#platform-note [data-note="power"], #platform-note [data-note="hr"]')].some((b) => b.getClientRects().length)`)), 'a connected sensor still asks for a tap');
    const two = await ride({ min: 24, answers });
    check(asked(two.log).join(', ') === 'How hard is', `after Resume the questions came as: ${asked(two.log).join(', ')}`);
    check(two.log.some(([, , said]) => /averaged \d+ watts/.test(said)), 'interval 2 ended with no word on it');
    await p.evaluate(stop);
    const minutes = await p.evaluate(`Number(/(\\d+):\\d\\d/.exec(document.getElementById('finish').innerText)?.[1])`);
    check(minutes >= 49, `the ride kept ${minutes} of its 50 minutes`);
    const lines = await p.evaluate(`document.querySelector('.fin-asked')?.innerText ?? ''`);
    check(/^You answered 5 of 5 questions, 2 by tap\..* New features: .*1 to fix/.test(lines), `the finish screen says of the questions: "${lines}"`);
    const kept = await p.evaluate(`JSON.parse(localStorage.getItem('ride-coach:talk-log')).flatMap((s) => s.lines.filter(([, type]) => type === 'question' || type === 'rest').map(([, type, d]) => type === 'rest' ? 'rest' : d.result))`);
    check(kept.filter((k) => k === 'answered').length === 6 && kept.includes('rest'), `the report holds: ${kept.join(', ')}`);
    await p.tap('[data-finish-act="copy"]');
    // closed, resumed, stopped and resumed again: one ride, one report, and still there if the page is loaded again before Save
    const whole = (copied, when) => check(copied?.match(/^## \d+ ride /gm)?.length === 1 && /"text":"lap"/.test(copied) && /"the text was too small"/.test(copied) && copied.match(/^\S+ resumed /gm)?.length === 2, `${when} the report is not one whole ride: ${copied?.match(/^## .*|^\S+ resumed .*/gm)?.join(' / ')}`);
    whole(await p.evaluate('rehearsal.copied'), 'at the finish');
    const end = await p.evaluate(`rehearsal.copied.split('## New features')[1] ?? ''`);
    check(/Caused friction:\n- The new start screen: "the text was too small"/.test(end) && /Still untried:/.test(end), `the report ends with: ${end}`);
    // discarded, the ride's part of the report goes too; Undo brings both back
    const reports = () => p.evaluate(`(JSON.parse(localStorage.getItem('ride-coach:talk-log')) ?? []).filter((s) => s.kind === 'ride').length`);
    const had = await reports();
    await p.tap('[data-finish-act="discard"]');
    await run(1500);
    check(had > 0 && (await reports()) === 0, `Discard left ${await reports()} of the ride's ${had} reports`);
    await p.tap('[data-note-act="undo"]');
    await run(1500);
    check((await reports()) === had, 'Undo did not bring the report back');
    await open(p, `${base}ride.html?again`, ready);
    await run(1500);
    await p.waitFor(`document.querySelector('[data-finish-act="copy"]')?.getClientRects().length`, 'Copy report after the page was loaded again');
    await p.tap('[data-finish-act="copy"]');
    await run(500);
    whole(await p.evaluate('rehearsal.copied'), 'loaded again before Save,');
    await p.tap('[data-finish-act="done"]');
    await run(3000);
    await p.waitFor(`document.querySelectorAll('#history li').length === 1`, 'the ride in Past rides');
    // and its report stays with it: both sides of the closed page, whole
    await p.evaluate(`document.querySelector('#history .history-ride').click()`);
    await run(1500);
    await p.evaluate(`document.querySelector('#sum-talk .talk-copy').click()`);
    await run(500);
    const its = await p.evaluate(`({ shown: !document.getElementById('sum-talk').hidden, says: document.getElementById('sum-talk').innerText, copied: rehearsal.copied })`);
    check(/^answers: \d+, half within \d+\.\d s of the last word/m.test(its.copied), 'the report does not say how long the answers took');
    check(its.shown && /heard on this ride/.test(its.says) && its.copied.match(/^## \d+ ride /gm)?.length === had && /"the text was too small"/.test(its.copied), `the saved ride's own report: ${its.says.slice(0, 200)}`);
    await clean(p);
    return { minutes, said: back.said, asked: lines };
  },
};

/** Hush (src/hush.js): a real ride quieted by tap and by voice, with the one line that still gets through; and a practice ride, quiet from its first line. */
export const hushScenario = {
  name: 'hush the coach (mock)',
  long: true,
  async run(p, base) {
    const ready = `window.started === true`;
    const run = (ms) => p.evaluate(`rehearsal.run(${ms})`);
    const said = () => p.evaluate(`rehearsal.says.map((s) => s.text)`);
    const voice = () => p.evaluate(`document.getElementById('gear-voice').dataset.state`);
    // said again when the microphone was between two sessions and lost it, as a rider would; then `at` that very moment, all by the page's clock
    const say = (text, until, at = '') => p.evaluate(`(async () => { for (let i = 0; i < 4; i++) { rehearsal.ear.say(${JSON.stringify(text)}); for (let n = 0; n < 60; n++) { await rehearsal.run(100); if (${until}) { ${at}; return true; } } } return false; })()`);
    const hushed = `document.getElementById('gear-voice').dataset.state === 'off'`;
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: worldSource({ killed: true }) });
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.addEventListener('domestique:booted', () => { window.started = true; })` });
    await open(p, `${base}ride.html`, ready);
    await p.evaluate(`${SETUP}; localStorage.setItem('ride-coach:plan', 'threshold'); localStorage.setItem('ride-coach:coach', JSON.stringify({ mode: 'power', anchors: { hr: 185, power: 210, lthr: 168 } }))`);
    await open(p, `${base}ride.html?go`, ready);
    await run(1500);
    await p.evaluate(`document.getElementById('setup-bike')?.click(); Object.assign(rehearsal.ble, { hr: 120, watts: 110, rpm: 85 })`);
    for (const kind of ['hr', 'power']) {
      await p.tap(`#connect-${kind}`);
      await run(2500);
    }
    await p.tap('#start');
    await run(1000);
    check((await said()).length > 0 && (await voice()) === 'on', 'a real ride did not start with the coach talking');
    await p.tap('#gear-voice');
    await run(500);
    const n = (await said()).length;
    check((await voice()) === 'off' && !(await p.evaluate('speechSynthesis.speaking')), 'one tap did not stop it');
    await p.evaluate('rehearsal.ble.watts = 70');
    await run(14 * 60000); // well under target, through the warm-up and into the first interval, so there is plenty to say
    check((await said()).length === n, `hushed, it said: ${(await said()).slice(n).join(' / ')}`);
    check(/Interval 1/.test(await p.evaluate(`document.getElementById('cluster-view').textContent`)), 'no interval began, so there was nothing to hush');
    await p.evaluate(`Object.assign(rehearsal.ble, { hr: 180, watts: 200 })`);
    await run(4 * 60000);
    const hot = (await said()).slice(n);
    check(hot.length === 1 && /your max/.test(hot[0]), `near max heart rate, hushed, it said ${hot.length} lines: ${hot.join(' / ')}`);
    await p.evaluate(`Object.assign(rehearsal.ble, { hr: 140, watts: 150 })`);
    await run(20000);
    await say('coach talk to me', `!(${hushed})`);
    await run(4000);
    check((await said()).slice(n + 1).some((x) => /^I'm back\./.test(x)) && (await voice()) === 'on', `"talk to me" brought back: ${(await said()).slice(n + 1).join(' / ')}`);
    await run(8000);
    // the mic's sign lasts a second or so: every one it gives is kept, so a slow machine looks at what was shown, not at what is left
    await p.evaluate(`(() => { window.micSigns = []; const m = document.getElementById('gear-mic'); new MutationObserver(() => m.dataset.sign && micSigns.push(m.dataset.sign)).observe(m, { attributeFilter: ['data-sign'] }); })()`);
    check(await say('quiet', hushed, `window.micWas = document.getElementById('gear-mic').dataset.state`), '"quiet" did not hush it');
    const shown = JSON.parse(await p.evaluate(`JSON.stringify([micWas, ...micSigns])`));
    check(shown[0] === 'on' && shown.includes('you'), `hushed, the mic does not show that it is on, or that it heard him: ${shown.join(' ')}`);
    await run(4000);
    await p.evaluate(`(document.getElementById('gear-voice').click(), document.getElementById('gear-voice').click())`); // a bouncy finger: two taps in one place
    await run(3000);
    check((await voice()) === 'on', 'a tap on the crossed-out megaphone did not bring it back, or its bouncy second half hushed it again');
    const back = (await said()).length;
    check(await say('stop talking', hushed, `document.getElementById('gear-voice').click()`), '"stop talking" did not hush it');
    await run(500);
    check((await voice()) === 'off', 'a tap aimed at Hush, landing just after the word was heard, undid it');
    await run(4000);
    const wrote = `/^Heart rate \\d+/.test(document.getElementById('talk-said').textContent) && document.getElementById('talk-bar').dataset.strip === 'says'`;
    check((await say("what's my heart rate", wrote)) && !(await said()).slice(back).some((x) => /^Heart rate/.test(x)), 'a question to a hushed coach is not answered in writing');
    const log = await p.evaluate(`localStorage.getItem('ride-coach:talk-log')`);
    check(['"hushed","by":"tap"', '"back","by":"voice"', '"hushed","by":"voice"'].every((w) => log.includes(w)), 'the report does not say how it was hushed');

    await p.evaluate(`localStorage.clear()`); // a phone with no key and no open ride
    await open(p, `${base}ride.html?practice`, ready);
    await run(1500);
    await p.evaluate(`document.getElementById('demo-workout').click()`);
    await run(60000);
    check((await said()).length === 0 && (await voice()) === 'off', `a practice ride said: ${(await said()).join(' / ')}`);
    check(await p.evaluate(`document.getElementById('gear-voice').getClientRects().length > 0`), 'a practice ride with no key is silent, with nothing to tap to hear the coach');
    await clean(p);
    return { hot: hot[0] };
  },
};
