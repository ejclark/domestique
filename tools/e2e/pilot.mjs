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
const SETUP = `localStorage.setItem('ride-coach:claude', 'sk-ant-fake-not-real')`;
const open = async (p, url, ready) => {
  await p.go(url);
  await p.waitFor(`location.href === ${JSON.stringify(url)} && window.rehearsal && ${ready}`, 'the page');
};
const clean = async (p) => {
  const { errors, outside } = await p.evaluate('({ errors: rehearsal.errors, outside: rehearsal.outside })');
  check(!errors.length, `page error: ${errors[0]}`);
  check(!outside.length, `it asked ${outside[0]} for something`);
};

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
    const left = await p.evaluate(`/\\d+ of 22/.exec(document.getElementById('progress').textContent)?.[0]`);
    check(one.sets === 6 && /^[56] /.test(left), `the lifter got ${left} sets done`);
    check(one.log.some(([, , said]) => /, 20 pounds/.test(said)), `a first weight could not be raised by voice: ${one.log.map((l) => l[2]).slice(0, 12).join(' / ')}`);

    await open(p, `${page}?back`, ready); // the phone closed the page, with no warning
    await p.evaluate('rehearsal.run(240000)'); // four minutes away
    const says = await p.evaluate(`document.getElementById('open-lift')?.innerText ?? 'the start screen, with every set gone'`);
    check(/still open/.test(says) && says.includes(left), `after the page closed at ${left} sets it shows: ${says}`);
    check(await p.evaluate(`!document.getElementById('start').getClientRects().length`), 'Start can be tapped over an open lift');
    await p.tap('#open-go');
    const two = await p.evaluate(`(window.lifterSets = 6, (${lifter})({ maxMin: 45 }))`);
    check(two.over, `the lift never finished (${two.sets} sets, timed out: ${two.timedOut})`);
    const { sessions } = await p.evaluate(`JSON.parse(localStorage.getItem('domestique:strength:v2'))`);
    check(sessions.length === 1 && sessions[0].setsDone === 22, `saved ${sessions.length} lifts, ${sessions[0]?.setsDone} of 22 sets`);
    check(sessions[0].minutes < 45, `the four minutes away counted: ${sessions[0].minutes} min`);
    check((await p.evaluate(`localStorage.getItem('domestique:strength:open')`)) === null, 'a saved lift is still open');
    await clean(p);
    return { sets: sessions[0].setsDone, minutes: sessions[0].minutes };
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
    await open(p, base, ready);
    await p.evaluate(`${SETUP}; localStorage.setItem('ride-coach:plan', 'threshold'); localStorage.setItem('ride-coach:coach', JSON.stringify({ mode: 'power', anchors: { hr: 190, power: 200, lthr: 173 } }))`);
    await open(p, `${base}?go`, ready);
    await run(1500);
    await p.evaluate(`document.getElementById('setup-bike')?.click(); rehearsal.ble.hr = 88; rehearsal.ble.watts = 0`);
    for (const kind of ['hr', 'power']) {
      await p.tap(`#connect-${kind}`);
      await run(2500);
    }
    await p.tap('#start');
    // the ride's few questions (ADR 0054): the first by voice, the hard one by tap, and what is on the strip is big enough
    const answers = [['on the trainer, or', 'on the trainer'], ['How long is left', 'about eight minutes'], ['How hard is this', { tap: -1 }], ['feel most', 'my legs are burning']];
    const one = await ride({ min: 26, script: [{ at: 690, say: 'lap' }], answers });
    const asked = (log) => log.filter(([, who, said]) => who === 'it says' && /^(How long is left|How hard is this|What do you feel)|out on the road\?$/.test(said)).map(([, , said]) => said.split(' ').slice(0, 3).join(' '));
    check(asked(one.log).join(', ') === 'Quick question to, How long is, How hard is, How long is, What do you', `the questions came as: ${asked(one.log).join(', ')}`);
    check(one.log.some(([, who, said]) => who === 'I tap' && said === '10'), `the answers to tap were not up: ${JSON.stringify(one.log.filter(([, who]) => who === 'I tap'))}`);
    check(one.log.some(([, who, said]) => who === 'it says' && /^Lap 1/.test(said)), 'no lap by voice');

    await open(p, `${base}?back`, ready); // the phone closed the page in interval 2 of 3, with no warning
    await run(60000);
    await p.waitFor(`document.querySelector('[data-finish-act="resume"]')?.getClientRects().length`, 'the open ride');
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
    check(/^You answered 5 of 5 questions, 2 by tap\./.test(lines), `the finish screen says of the questions: "${lines}"`);
    const kept = await p.evaluate(`JSON.parse(localStorage.getItem('ride-coach:talk-log')).flatMap((s) => s.lines.filter(([, type]) => type === 'question' || type === 'rest').map(([, type, d]) => type === 'rest' ? 'rest' : d.result))`);
    check(kept.filter((k) => k === 'answered').length === 6 && kept.includes('rest'), `the report holds: ${kept.join(', ')}`);
    await p.tap('[data-finish-act="done"]');
    await run(3000);
    await p.waitFor(`document.querySelectorAll('#history li').length === 1`, 'the ride in Past rides');
    await clean(p);
    return { minutes, said: back.said, asked: lines };
  },
};
