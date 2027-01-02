/**
 * Deploy shots of a workout on the lifting page (strength.html), at the size the page gets on the owner's phone with
 * Chrome's address bar showing (PAGE_HEIGHT), because a workout is one screen that doesn't scroll. The page runs as it
 * is, on the harness's held clock: the taps are real clicks, and the microphone and Claude are stand-ins, so the gym
 * buddy can be photographed in each of its states. Made-up numbers only.
 *
 * lift-today (the whole start screen), lift-body (the body map, back picked), lift-ready (set up, waiting for "ready"), lift-set, lift-rest (a check-in open),
 * lift-remark (something said about the app, in a rest), lift-next (answered: what's next), lift-bar (a loaded bar),
 * lift-last (the last check-in), lift-done (the summary), lift-watch (the watch's reps came in, one set to check), lift-taps and lift-taps-rest (the buddy off).
 * Then every set and rest of each day is walked with the buddy on: a screen that scrolls, or a lift drawn too small to
 * read, fails lift-taps with the lift's name, so a longer name or line can't push Done off the phone unseen.
 * The easy day and day A are walked again with the phone on its side, as a TV mirrors it (strength-wide.css).
 */
import { LOOK, MOST_WORDS } from '../e2e/lift-screens.mts';
import { VIEWPORT } from '../pixel-eval/shoot.mts';
import { PAGE_HEIGHT } from '../e2e/devices.mts';
import { strengthFit } from '../../test/strength/watch-fit.ts'; // a made-up watch file

export const LIFT_SCREENS = ['lift-today', 'lift-body', 'lift-ready', 'lift-set', 'lift-rest', 'lift-remark', 'lift-next', 'lift-bar', 'lift-last', 'lift-done', 'lift-watch', 'lift-taps', 'lift-taps-rest'];
/** A key that was never one: it only makes the buddy try to chat, and the stand-in answers. */
const FAKE_KEY = 'sk-ant-made-up';
export const liftStorage = (buddy) => ({ 'domestique:strength:warm-up': 'off', 'ride-coach:claude': FAKE_KEY, 'ride-coach:icu': JSON.stringify({ athlete: '0', key: 'made-up' }), 'domestique:strength:v2': JSON.stringify({ buddy, gearSeen: true, usual: { at: 1, weights: { bench: 20 } }, startAt: Date.UTC(2026, 11, 14, 14) }) });

/** A microphone that hears what __hear() is given, a Claude that has nothing to add, and an intervals.icu that has the watch's file once __watch is set. */
const STAND_INS = `(() => {
  const recs = [];
  window.SpeechRecognition = window.webkitSpeechRecognition = class { constructor() { recs.push(this); } start() { this.onstart?.({}); } abort() {} };
  window.__hear = (words, isFinal = true) => recs.at(-1)?.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: words, confidence: 0.9 }], { isFinal })] });
  const real = window.fetch.bind(window);
  const icu = () => ({ ok: true, status: 200, json: async () => (window.__watch ? [window.__watch.act] : []), arrayBuffer: async () => Uint8Array.from(window.__watch.file).buffer });
  window.fetch = async (url, o) => (String(url).includes('api.anthropic.com') ? new Promise(() => {}) : String(url).includes('intervals.icu') ? icu() : real(url, o));
})();`;

/** Tap through the workout, on the held clock, until \`until\` (a page expression) is true. */
const TO = (until, each = '') => `(async () => {
  const $ = (id) => document.getElementById(id);
  const seen = (id) => $(id) && !$(id).hidden && $(id).getClientRects().length > 0;
  for (let n = 0; n < 120; n++) {
    if (${until}) return true;
    ${each}
    if (seen('ask') && !seen('rest')) $('rir-row').children[2]?.click();
    else $($('live').dataset.screen === 'rest' ? 'skip' : 'done').click(); // by the screen's name: with the buddy listening the buttons aren't there to see
    await __px.advance(800);
  }
  throw new Error('never reached: ' + ${JSON.stringify(until)} + '; it stood at ' + ['label', 'exercise', 'ask-box', 'next', 'wait'].map((id) => $(id)?.textContent.trim().slice(0, 60)).filter(Boolean).join(' / '));
})()`;
const LABEL = "$('label').textContent";
/** The second lift of day A's first pair. */
const ROW = "/row/.test($('exercise').textContent)";

/** The lift is drawn at least this tall, CSS px: to follow in a set; in a rest it only says which lift comes next. */
const MIN_FIG = 130;
const MIN_REST_FIG = 60;
/** Notes each screen that doesn't fit, by what it shows. Only the one-screen template (ADR 0040) promises to. */
const FITS = `{ const look = ${LOOK}; if (/^(set|rest)/.test(look.screen) && look.words.length > ${MOST_WORDS}) (window.__tight ??= []).push(look.lift + ', ' + look.screen + ': ' + look.words.length + ' words: ' + look.words.join(' '));
  const live = $('live'); const fig = seen('demo-fig') ? $('demo-fig').clientHeight : ${MIN_FIG};
  const page = document.documentElement.scrollHeight - innerHeight; // what the page adds under the workout counts too (lesson 152)
  const strip = $('buddy-bar'), room = strip && !strip.hidden && getComputedStyle($('done')).position === 'absolute' ? strip.getBoundingClientRect().bottom - live.getBoundingClientRect().bottom : 0; // on a phone the buttons stand in the microphone's strip, under the workout (lift-strip.css)
  if ($('track') && !live.hidden && (page > 1 || scrollY > 0 || live.scrollHeight > live.clientHeight + room + 1 || live.scrollWidth > live.clientWidth + 1 || fig < (/rest|checkin/.test(live.dataset.screen) ? ${MIN_REST_FIG} : ${MIN_FIG})))
    (window.__tight ??= []).push(($('exercise').textContent || $('next').textContent) + ' ' + $('label').textContent + ' (' + Math.max(live.scrollHeight - live.clientHeight - room, page) + ' px over, ' + (live.scrollWidth - live.clientWidth) + ' px wide, picture ' + fig + ' px)'); }`;

/** The phone on its side: its 412 px less Android's status bar (28) and Chrome's address bar (56). */
const SIDEWAYS = { ...VIEWPORT, width: VIEWPORT.height, height: 328, screenOrientation: { type: 'landscapePrimary', angle: 90 } };

async function open(t, base, metrics = { ...VIEWPORT, height: PAGE_HEIGHT }) {
  await t.size(metrics);
  await t.inject(STAND_INS);
  if ((await t.go(`${base}strength.html`)) === 'missing') return false;
  for (let i = 0; i < 50 && !(await t.evaluate("document.documentElement.dataset.ready === 'strength'").catch(() => false)); i++) await new Promise((r) => setTimeout(r, 200));
  await t.evaluate('window.__px.hold()');
  return true;
}

/** Is it asking what hurts? "Ready" is no answer to that. */
const HURTS = "/Anything hurting/.test(document.getElementById('ask-box')?.textContent ?? '')";

/** The workout talked through with the buddy. */
export async function liftJob(t, base) {
  const out: Loose = {};
  if (!(await open(t, base))) return out;
  const wait = (ms) => t.evaluate(`window.__px.advance(${ms})`);
  const hear = (words, ms, final = true) => t.evaluate(`(__hear(${JSON.stringify(words)}, ${final}), window.__px.advance(${ms}))`);
  out['lift-today'] = await t.shot('main');
  if (await t.evaluate("(document.getElementById('body-row')?.click(), document.getElementById('body-back')?.click(), !!document.getElementById('body-row'))")) {
    await wait(1000); // a whole second, so the made-up watch file below rounds as it did
    out['lift-body'] = await t.shot();
    await t.evaluate("document.getElementById('body-close').click()");
  }
  await t.evaluate("document.getElementById('start').click()");
  await wait(20000);
  out['lift-ready'] = await t.shot();
  if (await t.evaluate(HURTS)) await hear('no', 12000);
  await hear('ready', 2500);
  await t.evaluate(TO(`/^Set 2 of 3/.test(${LABEL}) && ${ROW}`));
  await wait(12000);
  out['lift-set'] = await t.shot();
  await t.evaluate("document.getElementById('done').click()");
  await wait(21000);
  out['lift-rest'] = await t.shot();
  await hear('the picture on the row has the bench a bit too low for me', 2000);
  out['lift-remark'] = await t.shot();
  await wait(6000);
  await t.evaluate("(document.getElementById('set-was')?.click(), (document.getElementById('rir-row').children[2] ?? document.querySelector('#ask-box button')).click())"); // the question opens on a tap (ADR 0077), or stands there already
  await wait(1500);
  out['lift-next'] = await t.shot();
  await t.evaluate(TO("/EZ-bar/.test($('exercise').textContent)"));
  await wait(12000);
  out['lift-bar'] = await t.shot();
  await t.evaluate(TO(`/Last set done/.test(${LABEL})`));
  await wait(9000);
  out['lift-last'] = await t.shot();
  await t.evaluate("document.getElementById('rir-row').children[2].click()");
  await wait(9000);
  out['lift-done'] = await t.shot();
  // the watch counted 3 on the first working set, and what was logged on the rest
  const log = await t.evaluate("JSON.parse(localStorage.getItem('domestique:strength:v2')).watched?.log ?? null");
  if (!log) return out; // a checkout from before the watch
  const odd = log.findIndex((r) => r.kind === 'work');
  const file = [...strengthFit(log.map((r, i) => ({ start: r.t - 700, sec: 1, reps: i === odd ? 3 : r.reps })))];
  await t.evaluate(`(async () => {
    const { at, end } = JSON.parse(localStorage.getItem('domestique:strength:v2')).watched;
    window.__watch = { act: { id: 'i1', type: 'Workout', source: 'GARMIN_CONNECT', start_date: new Date(at).toISOString(), elapsed_time: (end - at) / 1000 }, file: ${JSON.stringify(file)} };
    [...document.querySelectorAll('#watch-sum button')].find((b) => b.textContent === 'Look now').click();
    await __px.advance(2000);
    document.getElementById('watch-sum').scrollIntoView({ block: 'start', behavior: 'instant' });
  })()`);
  out['lift-watch'] = await t.shot();
  return out;
}

/** The same screens by taps alone, the buddy off. */
export async function liftTapsJob(t, base) {
  const out: Loose = {};
  if (!(await open(t, base))) return out;
  await t.evaluate("(async () => { document.getElementById('start').click(); await window.__px.advance(1000); document.querySelector('#ask-box button')?.click(); await window.__px.advance(2500); })()"); // "Anything hurting?" No
  await t.evaluate(TO(`/^Set 1 of 3/.test(${LABEL})`)); // the first working set: its weight is a guess, and it says so
  await t.evaluate('window.__px.advance(3000)');
  out['lift-taps'] = await t.shot();
  await t.evaluate(TO(`/^Set 1 of 3/.test(${LABEL}) && ${ROW}`));
  await t.evaluate("(document.getElementById('done').click(), window.__px.advance(20000))");
  out['lift-taps-rest'] = await t.shot();
  const tight = [];
  const days = ['Easy day', 'Day A', 'Day B', 'Day C', 'Bench and rows', 'Thighs and calves', 'Incline and curls', 'Hips and core', 'Bonus'];
  for (const [day, side] of [...days.map((d): [day: string, side?: typeof SIDEWAYS] => [d]), ...['Easy day', 'Day A', 'Bench and rows', 'Thighs and calves', 'Incline and curls', 'Hips and core', 'Bonus'].map((d): [day: string, side?: typeof SIDEWAYS] => [d, SIDEWAYS])]) {
    await open(t, base, side);
    await t.evaluate("(document.getElementById('open-lift')?.hidden === false && (document.getElementById('open-drop').click(), document.getElementById('sure-go').click()), true)"); // the one photographed before it was left open: Start is only for somebody with none
    if (/ and /.test(day) && !(await t.evaluate("([...document.querySelectorAll('#days :is(label, button)')].find((b) => b.textContent.startsWith('4'))?.click(), true)"))) continue; // a checkout from before the four short days
    if (!(await t.evaluate(`[...document.querySelectorAll('#week button')].some((b) => b.textContent.includes('${day}'))`))) continue;
    await t.evaluate(`(async () => {
      [...document.querySelectorAll('#week button')].find((b) => b.textContent.includes('${day}')).click();
      { const other = document.getElementById('day-do'); if (other?.checkVisibility()) other.click(); } // not today's: taken into today
      document.getElementById('buddy-row')?.click(); // on
      document.getElementById('start').click();
      await __px.advance(20000);
      if (${HURTS}) { __hear('no'); await __px.advance(12000); }
      __hear('ready');
      await __px.advance(2500);
    })()`);
    await t.evaluate(TO("!$('summary').hidden", FITS));
    tight.push(...(await t.evaluate('window.__tight ?? []')).map((x) => `${day}${side ? ', phone sideways' : ''}: ${x}`));
  }
  if (tight.length) throw new Error(`does not fit one screen: ${tight.join('; ')}`);
  return out;
}
