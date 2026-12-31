/**
 * Every screen of a workout, looked at the way the lifter sees it (ADR 0077): at most 13 words on a set or a rest and one line under it, and
 * nothing cut off or closer to one edge than the other, at every window size, for a lift that is new and one they know.
 * Written after a "Ready?" ran off the right edge of one screen the old check never opened: this one opens each kind.
 */
import { worldSource } from '../rehearse/world.js';
import { notebook } from '../pieces/note.mjs';
import { MISSED } from './taps.mjs';

/** The most words on a set or rest screen. Not counted: numbers and their units, what a button says, an answer they asked for, what is written on a picture (the weight to get, the bench), the one line at the foot of a rest, and how to hold the weight, which was that line until the three steps took its place. */
export const MOST_WORDS = 13;
/** A set is just the lift: on a laptop or a TV its name, weight, reps and one quiet cue stand where the rest had them (lift-frame.css, his own pick on Dec 26); and which set it is, its number, last time's on the bar and one line under the floor (live-ui.js captionFor), this long at most. In a rest only: the next lift in at most three points, all at once before a new lift, each this short. */
export const STEP_WORDS = 5;
/** A lesson's line (src/strength/lesson/) takes the steps' place the first time a lift is done: one at a time, no longer than its own test allows (test/strength/lesson.test.js). */
export const LESSON_WORDS = 10;
export const SAY_WORDS = 9;
/** The line at the foot of a rest: read in one look, a question with what to say back included. */
export const FOOT_WORDS = 16;
/** The two edges may differ by this, px of the window. */
const EVEN = 12;

/** Page code: what is on the workout's screen now: { words, cut, left, right }. */
export const LOOK = `(() => {
  const root = document.documentElement; const W = root.clientWidth, H = root.clientHeight;
  const live = document.getElementById('live');
  const off = (e) => { for (let n = e; n && n !== document.body; n = n.parentElement) { const s = getComputedStyle(n); if (s.visibility === 'hidden' || s.clipPath === 'inset(50%)') return true; } return false; };
  const seen = (e) => e.getClientRects().length > 0 && !off(e);
  const texts = []; const walk = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) if (n.textContent.trim() && !n.parentElement.closest('[hidden]') && seen(n.parentElement)) texts.push(n);
  const words = texts.filter((n) => !n.parentElement.closest('button, #talk, #coach-said, #ask, #ask-box, #load-pick, #can-say, #foot, .st-hold, .st-bench, .st-bench-say, .st-demo-fig, .st-pose-pic, .st-count-in, .st-steps-3, #set-say, #set-last, .st-buddy[data-tell="heard"], #live[data-screen="set"] > :is(#label, #target, #exercise, #set-togo, #set-what, #set-cue, .st-bar)')).map((n) => n.textContent).concat([...document.querySelectorAll('main *')].filter((e) => !e.closest('[hidden], .st-load-mark, #live[data-screen="set"] > #label') && seen(e)).map((e) => getComputedStyle(e, '::before').content).filter((c) => /^".*[a-z]/i.test(c))).flatMap((t) => t.match(/[A-Za-z][A-Za-z\\u2019'-]*/g) ?? []).filter((w) => !/^(reps?|lb|min|s|am|pm)$/i.test(w));
  /** The figure's ink, but for the floor under it, a place it walks past (passage.js) and the stroke behind a weight: the square it is drawn in is mostly air, and may reach past an edge. */
  const drawn = (svg) => { if (svg.matches('.st-turned')) return svg.closest('.st-stage').getBoundingClientRect(); /* seen from the feet the shins run out of the picture on purpose */ const all = [...svg.querySelectorAll('path, circle, ellipse, line, polyline, polygon')].filter((e) => !e.closest('defs, clipPath, mask, .st-goes-by, [opacity]')).map((e) => e.getBoundingClientRect()).filter((b) => b.width > 1 && b.height > 6); const [left, top, right, bottom] = [Math.min(...all.map((b) => b.left)), Math.min(...all.map((b) => b.top)), Math.max(...all.map((b) => b.right)), Math.max(...all.map((b) => b.bottom))]; return { left, top, right, bottom, width: right - left, height: bottom - top }; };
  const boxes = [...texts.map((n) => { const r = document.createRange(); r.selectNodeContents(n); return [n.textContent.trim(), r.getBoundingClientRect(), n.parentElement]; }), ...[...document.querySelectorAll('main button, main svg')].filter((e) => !e.closest('[hidden]') && seen(e)).map((e) => [e.id || e.textContent.trim().slice(0, 20) || 'picture', e.closest('#demo-fig') ? drawn(e) : e.getBoundingClientRect(), e])].filter(([, b]) => b.width > 1);
  /** Past the window, or past a parent that cuts what sticks out. A line of text has air round its letters. */
  const cut = boxes.filter(([, b, e]) => { let [l, r, t, m] = [0, W, 0, H]; for (let n = e.parentElement; n && n !== document.body; n = n.parentElement) if (getComputedStyle(n).overflowX !== 'visible' && !n.closest('svg')) { const p = n.getBoundingClientRect(); [l, r, t, m] = [Math.max(l, p.left), Math.min(r, p.right), Math.max(t, p.top), Math.min(m, p.bottom)]; } const air = e.tagName === 'BUTTON' ? 1 : b.height * 0.2; return b.left < l - 5 || b.right > r + 1 || b.top < t - air || b.bottom > m + air; }).map(([w]) => w);
  /** The edges, with the buttons that step back while the microphone works (hands-free.js): their room is still theirs. */
  const across = boxes.filter(([, , e]) => !e.closest('#demo-fig')).map(([, b]) => b).concat([...live.querySelectorAll('button')].map((e) => e.getBoundingClientRect()).filter((b) => b.width > 1));
  /** Something else lies over it: a word nobody can read. */
  const under = texts.filter((n) => !n.parentElement.closest('svg')).filter((n) => { const r = document.createRange(); r.selectNodeContents(n); const b = r.getBoundingClientRect(); const e = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); if (!e || e.contains(n) || n.parentElement.contains(e)) return false; for (let x = e; x && !x.contains(n); x = x.parentElement) if (!/^(transparent|rgba\\(.*, 0\\))$/.test(getComputedStyle(x).backgroundColor)) return true; return false; }).map((n) => n.textContent.trim());
  /** Two lines of words in one place: neither can be read. A big number's box is taller than the number, so half of the taller one has to be covered. */
  const plain = texts.filter((n) => !n.parentElement.closest('svg')).map((n) => { const r = document.createRange(); r.selectNodeContents(n); return [n, [...r.getClientRects()]]; });
  const twice = plain.flatMap(([n, a], i) => plain.slice(i + 1).filter(([m, b]) => !n.parentElement.contains(m) && !m.parentElement.contains(n) && a.some((p) => b.some((q) => Math.min(p.right, q.right) - Math.max(p.left, q.left) > 6 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 0.45 * Math.max(p.height, q.height)))).map(([m]) => n.textContent.trim() + ' / ' + m.textContent.trim()));
  const steps = [...document.querySelectorAll('#steps:not([hidden]) li:not(.st-avoid)')].map((e) => e.textContent), avoid = [...document.querySelectorAll('#steps:not([hidden]) .st-avoid')].map((e) => e.textContent);
  /** The step at the foot and on the list at once: the same words twice. */
  const foots = plain.filter(([n]) => n.parentElement.closest('#foot')).map(([n]) => n.textContent.trim());
  for (const [n] of plain) if (n.parentElement.closest('#steps') && foots.includes(n.textContent.trim())) twice.push('twice: ' + n.textContent.trim());
  const lit = [...document.querySelectorAll('#steps:not([hidden]) li[data-on="true"]')].filter(seen).length;
  /** Each of the lift's three short steps stays on one line. A lesson's line (src/strength/lesson/) stands there alone and bigger, in the narrow column beside the figure: four at most. Cut off is still cut off. */
  const lesson = Boolean(document.querySelector('#steps').dataset.tone);
  const most = lesson ? 5 : live.dataset.beside === 'true' && getComputedStyle(live).gridTemplateAreas.includes('steps') ? 3 : matchMedia('(orientation: portrait) and (max-width: 599px)').matches ? 2 : 1; // left of the lifter they have a column; upright on a phone each is a button for a thumb, two beside each other
  const lines = [...document.querySelectorAll('#steps:not([hidden]) li')].filter((e) => seen(e) && (() => { const r = document.createRange(); r.selectNodeContents(e); return r.getClientRects().length > most; })()).length;
  /** Letters over the figure. Its box is a square; the ink in it is what counts. */
  const ink = [...document.querySelectorAll('#demo-fig svg path, #demo-fig svg circle, #demo-fig svg ellipse')].filter((e) => !live.dataset.count && !e.closest('defs, clipPath, mask')).map((e) => e.getBoundingClientRect()).filter((b) => b.width > 2 && b.height > 2 && b.width < W / 3);
  const onto = live.dataset.screen === 'rest' ? texts.filter((n) => n.parentElement.closest('.st-next, #clock, #foot, #ask') && !n.parentElement.closest('svg')).filter((n) => { const r = document.createRange(); r.selectNodeContents(n); const b = r.getBoundingClientRect(); return ink.some((k) => Math.min(b.right, k.right) - Math.max(b.left, k.left) > 6 && Math.min(b.bottom, k.bottom) - Math.max(b.top, k.top) > b.height * 0.3); }).map((n) => n.textContent.trim()) : [];
  /** The one line at the foot of a rest; an answer they asked for may be as long as it is. */
  const foot = document.getElementById('talk').hidden ? document.getElementById('foot').textContent.trim() : '';
  /** The way to end it stays, and Back (strength-places.css, lift-mic.css), or the one button they are behind in a rest on a phone held upright (#ways, lift-phone-rest.css). A question and its answers are no controls, and what the last set is kept as is drawn as a line of text. The − and + beside the weight stay on a laptop and a TV: "Couldn’t change the weight" was a finding of Dec 31. */
  const buttons = [...live.querySelectorAll('button')].filter((e) => !e.closest('[hidden], #finish, #leave, #ways, #ask, #ask-box, #set-was, .st-by-step, .st-load-pick:has(.st-offer)') && seen(e)).map((e) => e.id || e.textContent.trim());
  return { old: [...document.querySelectorAll('[data-drawn]')].filter(seen).length, avoid, say: live.dataset.screen === 'set' ? document.getElementById('set-say').textContent : '', under, twice, onto, lines, lit, lesson, steps, foot, buttons, options: live.dataset.options === 'true', asked: texts.filter((n) => n.parentElement.closest('#ask-box') && !n.parentElement.closest('button')).flatMap((n) => n.textContent.match(/[A-Za-z][A-Za-z\u2019'-]*/g) ?? []), screen: live.dataset.screen + ' ' + (live.dataset.count || '') + (live.dataset.stills === 'true' ? ' new' : '') + (live.dataset.held === 'true' ? ' waiting' : ''), lift: document.getElementById('exercise').textContent || document.querySelector('.st-next-name')?.textContent || '', words, cut, left: Math.round(Math.min(...across.map((b) => b.left))), right: Math.round(W - Math.max(...across.map((b) => b.right))) };
})()`;

const desk = (width, height) => ({ width, height, deviceScaleFactor: 1, mobile: false });
const SIZES = [desk(1000, 700), desk(1280, 744), desk(1512, 860), desk(1920, 1200), desk(2560, 1080), { width: 412, height: 780, deviceScaleFactor: 1, mobile: true }, { width: 780, height: 328, deviceScaleFactor: 1, mobile: true }];

/** What is wrong with a look, in words; [] when nothing is. */
export const faults = (v) => [
  ...(v.asked.length > MOST_WORDS ? [`the coach's question is ${v.asked.length} words: ${v.asked.join(' ')}`] : []), // it has the figure's place, so it is counted by itself
  ...(/^(set|rest)/.test(v.screen) && v.words.length > MOST_WORDS ? [`${v.words.length} words: ${v.words.join(' ')}`] : []),
  ...(v.screen.startsWith('set') && !v.options && v.words.length ? [`words in a set: ${v.words.join(' ')}`] : []),
  ...((v.say ?? '').split(' ').length > SAY_WORDS ? [`a long line in a set: ${v.say}`] : []),
  ...(v.steps.length > 3 || (v.steps.length && !v.screen.startsWith('rest')) || v.steps.some((t) => t.split(' ').length > (v.lesson ? LESSON_WORDS : STEP_WORDS)) ? [`steps: ${v.steps.join(', ')}`] : []),
  ...((v.avoid ?? []).length > 1 || (v.avoid ?? []).some((t) => t.split(' ').length > STEP_WORDS) ? [`to avoid: ${v.avoid.join(', ')}`] : []),
  ...(v.buttons.length && !v.options && /^(set|rest)/.test(v.screen) ? [`buttons while the microphone works: ${v.buttons.join(', ')}`] : []),
  ...(v.lit > 1 ? [`${v.lit} steps lit at once`] : []),
  ...(v.lines ? [`${v.lines} steps on more than one line`] : []),
  ...(v.onto.length ? [`over the lifter: ${v.onto.join(', ')}`] : []),
  ...((v.foot ?? '').split(' ').length > FOOT_WORDS ? [`a long line: ${v.foot}`] : []),
  ...(v.twice?.length ? [`on top of each other: ${v.twice.slice(0, 3).join('; ')}`] : []),
  ...(v.under.length ? [`covered: ${v.under.slice(0, 4).join(', ')}`] : []),
  ...(v.old ? ['the old drawing of a lift is on the screen'] : []),
  ...(v.cut.length ? [`cut off: ${v.cut.join(', ')}`] : []),
  ...(Math.abs(v.left - v.right) > EVEN ? [`${v.left} px from the left edge, ${v.right} from the right`] : []),
];

/** Lifts done often enough that nothing about them is taught any more. */
const known = () => {
  const day = 86400000; const at = Date.now();
  const lifts = ['bodyweight-squat', 'db-bench', 'row', 'incline-press', 'curl'].map((ex) => ({ ex, done: 3 }));
  return { days: 3, lifts: {}, sessions: Array.from({ length: 8 }, (_, k) => ({ dayId: 'easy', at: at - (2 + 2 * k) * day, lifts })) };
};

const walk = (name, store) => ({
  name,
  long: true,
  async run(p, base) {
    const seed = store ? `;if (!localStorage.getItem('domestique:strength:v2')) localStorage.setItem('domestique:strength:v2', ${JSON.stringify(JSON.stringify(store()))});` : '';
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: worldSource({}) + seed });
    await p.go(`${base}strength.html?day=easy`);
    await p.waitFor(`document.documentElement.dataset.ready === 'strength' && window.rehearsal`, 'the lifting page');
    const run = (ms) => p.evaluate(`rehearsal.run(${ms})`);
    const say = (t) => p.evaluate(`rehearsal.ear.say(${JSON.stringify(t)})`);
    const at = () => p.evaluate(`(() => { const l = document.getElementById('live'); return l.hidden ? {} : { ...l.dataset, now: (document.getElementById('exercise').textContent || document.getElementById('next').textContent).slice(0, 40) }; })()`);
    const bad = new Map(); const looked = new Set(); let most = 0; const pieces = notebook();
    const look = async (what) => {
      for (const size of SIZES) {
        await p.send('Emulation.setDeviceMetricsOverride', size);
        await p.send('Emulation.setTouchEmulationEnabled', { enabled: size.mobile });
        await p.evaluate('rehearsal.run(300)');
        const v = await p.evaluate(LOOK);
        if (/^(set|rest)/.test(v.screen)) most = Math.max(most, v.words.length);
        if (size.width === 412 || size.width === 1512) await pieces.look(p, `lifting, ${what}, ${size.width} wide`);
        const missed = size.width === 412 || size.width === 1512 ? await p.evaluate(MISSED) : []; // a tap on what is drawn (taps.mjs)
        for (const f of [...faults(v), ...missed]) { const key = `${what} (${v.screen}, ${v.lift}): ${f}`; bad.set(key, [...(bad.get(key) ?? []), `${size.width}x${size.height}`]); }
      }
    };
    /** One lifter uses the buttons, the other never touches the page after Start: a word does what each button does. */
    const press = async (id, words) => { if (store) await p.evaluate(`document.getElementById('${id}').click()`); else await say(words); await run(store ? 1200 : 2500); };
    /**
     * Said until the page got the whole of it: a word may fall between two sessions of the made-up microphone (world.js), and anyone would say it again. But not at once: what did
     * arrive is still being answered, and a sentence that begins within about a second of it is taken for the rest of the same thought ("should I avoid what should I avoid"),
     * which means nothing to the coach. A sentence that arrived whole has to work the first time.
     */
    const heard = async (words) => {
      for (let i = 0; i < 4; i += 1) {
        const lost = await p.evaluate('rehearsal.ear.lost.length');
        await say(words); await run(2500);
        if (await p.evaluate('rehearsal.ear.lost.length') === lost) return;
        await run(6000);
      }
      throw new Error(`"${words}" fell into a gap of the microphone four times`);
    };
    /** Look once at each kind of moment of each lift. */
    const once = async (key, what) => { if (!looked.has(key)) { looked.add(key); await look(what); } };
    await p.evaluate(`document.getElementById('start').click()`);
    await run(12000);
    for (let i = 0; i < 400; i += 1) {
      const s = await at();
      if (!s.screen) break;
      if (s.screen === 'ready') { await once('ready', 'before the first set'); await say('ready'); await run(1200); }
      else if (s.screen === 'set') {
        await once(`set ${s.now} ${s.count}`, 'a set');
        if (['finished', 'own', ''].includes(s.count)) { if (s.count === 'own') await run(6000); await press('done', 'done'); } else await run(3000);
      } else if (s.screen === 'rest') {
        await once(`rest ${s.now}`, 'a rest');
        if (s.felt === 'true') await once('felt', 'how many more, asked in a rest'); // it comes some seconds in and goes again: met by luck, it was cut off on one run and passed the next
        if (!looked.has('part 3') && await p.evaluate(`document.querySelectorAll('#steps:not([hidden]) li[data-part]').length === 4`)) for (const [n, words] of [[1, 'step two'], [3, 'what should I avoid']]) { // to a part of the lift: tapped, or asked for
          await p.evaluate('rehearsal.held = true'); // he goes on to the next step by himself some seconds later: on a slow machine those passed between the words and the look
          if (store) await p.evaluate(`document.querySelector('#steps li[data-part="${n}"]').click()`); else {
            await heard(words);
          }
          await run(2500);
          const lit = await p.evaluate(`document.querySelector('#steps li[data-on="true"]')?.dataset.part`); if (lit !== String(n)) bad.set(`${words}: line ${lit} is lit, not ${n}${store ? '' : `; the microphone was closed for: ${await p.evaluate("rehearsal.ear.lost.slice(-4).join(' ')")}`}`, ['1512x860']);
          await p.evaluate('rehearsal.held = false');
          await once(`part ${n}`, n === 3 ? 'what to avoid' : 'one step of it');
        }
        if (!looked.has('options')) {
          for (const [id, words] of [['options', 'options'], ['set-was', 'fix last set']]) { await press(id, words); await once(id, id === 'options' ? 'its options' : 'putting a set right'); }
          if (store && await p.evaluate(`document.getElementById('rir-row').children.length === 0`)) { // over too soon, so pressing it asks how many first; answered, the next press opens the numbers
            await p.evaluate(`document.querySelector('#ask-box button').click()`); await run(1200); await press('set-was', '');
          }
          if (store) await p.evaluate(`document.getElementById('rir-row').children[2].click()`); else { await say('two left'); await run(3000); }
        }
        if (s.held === 'true') { await once(`held ${s.now}`, 'waiting for them'); await say('ready'); await run(1200); } else await run(6000);
      } else { await once('last', 'after the last set'); await say('two left'); await run(9000); }
    }
    pieces.keep(store ? 'known' : 'new');
    if (looked.size < 20) throw new Error(`only ${looked.size} moments looked at: the walk stopped early`);
    if (bad.size) throw new Error([...bad].slice(0, 16).map(([f, at]) => `${f} [${at.join(' ')}]`).join('\n'));
    return { looked: looked.size, sizes: SIZES.length, most };
  },
});

export const liftScreensScenario = walk('every lifting screen: a dozen words, nothing cut, lifts still new');
export const liftScreensKnownScenario = walk('every lifting screen: a dozen words, nothing cut, lifts they know', known);

/** Page code: with "show me again" up (src/strength/peek-ui.js; here only its place, there is no 3D), what lies on or over "Set done", the button pressed when tired: '' when nothing does. */
const OVER_DONE = `(() => { const live = document.getElementById('live'), box = document.getElementById('peek'), done = document.getElementById('done'), say = box.querySelector('.st-peek-say'), was = [box.hidden, live.dataset.peek];
  box.hidden = false; live.dataset.peek = 'true'; say.textContent = 'knee just off the floor';
  const d = done.getBoundingClientRect(), over = new Set(), at = [.02, .1, .25, .5, .75, .9, .98]; if (!d.width || d.right > innerWidth + 1 || d.bottom > innerHeight + 1) over.add('it is not in the window');
  for (const x of at) for (const y of at) { if (Math.abs(x - .5) > .4 && Math.abs(y - .5) > .2) continue; /* its corners are round: what is behind them shows */ const e = document.elementFromPoint(d.x + d.width * x, d.y + d.height * y); if (e && !done.contains(e)) over.add(e.id || e.className || e.tagName); }
  for (const e of [box.querySelector('.st-peek-fig'), say]) { const b = e.getBoundingClientRect(); if (!b.width) over.add('the replay is not there'); if (Math.min(b.right, d.right) - Math.max(b.x, d.x) > 0 && Math.min(b.bottom, d.bottom) - Math.max(b.y, d.y) > 0) over.add(e.className); }
  [box.hidden] = was; if (was[1] === undefined) delete live.dataset.peek; else live.dataset.peek = was[1]; say.textContent = ''; return [...over].join(', '); })()`;

/** The microphone runs the screen while it works, and never strands anyone when it stops (hands-free.js). */
export const liftHandsScenario = {
  name: 'no buttons while the microphone works, and back at once when it dies',
  async run(p, base) {
    // always the same time of day, one with wide figures in it: "Done by 10:48" once took a line more than "Done by 9:40", and this passed or failed by the hour it ran at
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `if (location.protocol.startsWith('http') && !sessionStorage.getItem('rehearsal:clock')) sessionStorage.setItem('rehearsal:clock', new Date(new Date().setHours(34, 26, 0, 0)).getTime());` });
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: worldSource({}) });
    await p.go(`${base}strength.html?day=easy`);
    await p.waitFor(`document.documentElement.dataset.ready === 'strength' && window.rehearsal`, 'the lifting page');
    const run = (ms) => p.evaluate(`rehearsal.run(${ms})`);
    const say = async (t) => { await p.evaluate(`rehearsal.ear.say(${JSON.stringify(t)})`); await run(4000); };
    const is = (s) => p.evaluate(`document.getElementById('live').dataset.screen === '${s}'`);
    const intoSet = async () => { for (let k = 0; k < 14 && !(await is('set')); k += 1) await say(await p.evaluate(`!document.getElementById('ask-box').hidden`) ? 'no' : 'ready'); };
    const look = async () => { await new Promise((ok) => setTimeout(ok, 350)); return p.evaluate(LOOK); }; // they fade
    const must = (ok, why) => { if (!ok) throw new Error(why); };
    const place = () => p.evaluate(`(() => { const b = document.getElementById('stage').getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map(Math.round).join(); })()`);
    const rows = () => p.evaluate(`[...document.querySelectorAll('#live > *, #live .st-bar > *, #left')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility === 'visible').map((e) => { const b = e.getBoundingClientRect(); return (e.id || e.className) + ' ' + [b.x, b.y, b.width, b.height].map(Math.round).join() + (e.children.length ? '' : ' "' + e.textContent.trim().slice(0, 40) + '"'); }).join(' | ')`);
    let inSet = 0, covered = null;
    for (const size of [SIZES[2], SIZES[5], SIZES[6]]) {
      const shown = size;
      await p.send('Emulation.setDeviceMetricsOverride', size);
      await p.send('Emulation.setTouchEmulationEnabled', { enabled: size.mobile });
      await run(300);
      if (size === SIZES[2]) { await p.evaluate(`document.getElementById('start').click()`); await run(12000); }
      for (const screen of ['set', 'rest']) {
        if (screen === 'set') await intoSet(); else {
          const lost = await p.evaluate('rehearsal.ear.lost.length');
          await say('done');
          if (await p.evaluate('rehearsal.ear.lost.length') > lost) await say('done'); // it fell between two sessions of the microphone (world.js), at 3 of 124 moments of a set: anyone would say it once more. A word the page did get still has to work the first time
        }
        must(await is(screen), `not in a ${screen}`);
        for (let k = 0; k < 4 && await p.evaluate(`Boolean(document.querySelector('#ask-box[data-kind="coach"]:not([hidden])'))`); k += 1) await say('yes'); // a question has its answers to tap (buddy-asks.js), and is gone once it is answered
        // a rest has its line of text under the floor, so the lifter is a little smaller there: never by more than this
        const size = await p.evaluate(`document.querySelector('#demo-fig svg').getBoundingClientRect().height`);
        if (screen === 'set') inSet = size; else must(Math.abs(size - inSet) < inSet * 0.15, `the lifter is ${Math.round(inSet)} px in the set and ${Math.round(size)} in the rest, on ${await p.evaluate('innerWidth + "x" + innerHeight')}: ${await rows()}`);
        const none = await look();
        must(!none.buttons.length, `${screen}: ${none.buttons.join(', ')} drawn while it listens`);
        must(await p.evaluate(`(() => { const ways = document.getElementById('ways'), e = ways.getClientRects().length ? ways : document.getElementById('finish'), b = e.getBoundingClientRect(); return getComputedStyle(e).visibility === 'visible' && e.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)); })()`), `${screen}: no way to end it in sight`);
        const before = await place();
        await p.evaluate(`dispatchEvent(new PointerEvent('pointermove'))`);
        await run(300);
        const near = await look();
        must(near.buttons.includes(screen === 'set' ? 'done' : 'skip'), `${screen}: a touch brings back only ${near.buttons.join(', ')}`);
        must(await place() === before, `${screen}: the picture moved when the buttons came back`);
        if (screen === 'set' && !covered) { // laptop, TV and phone, once each
          covered = [];
          for (const s of [...SIZES, desk(1920, 1080), desk(3840, 2160)]) { await p.send('Emulation.setDeviceMetricsOverride', s); await p.send('Emulation.setTouchEmulationEnabled', { enabled: s.mobile }); await p.evaluate(`dispatchEvent(new PointerEvent('pointermove'))`); /* the buttons go after seven seconds, and a slow machine needs longer for nine sizes */ await run(100); const over = await p.evaluate(OVER_DONE); if (over) covered.push(`${s.width}x${s.height}: ${over}`); }
          must(!covered.length, `"Set done" is covered while the replay is up: ${covered.join('; ')}`);
          await p.send('Emulation.setDeviceMetricsOverride', SIZES[2]); const low = (px) => p.evaluate(`document.getElementById('peek').style.marginBottom = '${px}'`);
          await low('4px'); must(await p.evaluate(OVER_DONE), 'the replay down where it touched the button on Dec 27, and this check says nothing'); await low('');
          await p.send('Emulation.setDeviceMetricsOverride', shown); await p.send('Emulation.setTouchEmulationEnabled', { enabled: shown.mobile }); await run(100);
        }
        const sizes = await p.evaluate(`[...document.querySelectorAll('#rest-ctl button')].filter((b) => b.getClientRects().length).map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)].join('x'); })`);
        const wide = sizes.map((s) => Number(s.split('x')[0])), least = Math.min(...wide);
        must(new Set(sizes.map((s) => s.split('x')[1])).size === 1 && wide.every((w) => w === least || w > 2 * least), `${screen}: buttons of different sizes: ${sizes.join(' ')}`); // one of them may have a row to itself
        await run(7000);
        must(!(await look()).buttons.length, `${screen}: they stay after the touch`);
        // a line it leaves alone: the microphone says so, also in a set (mic-look.js)
        for (let k = 0; k < 40 && await p.evaluate(`document.getElementById('buddy-bar').dataset.state === 'talking'`); k += 1) await run(500); // not over the coach's own words: how long its rest line is depends on the lift
        await p.evaluate(`rehearsal.ear.say('did you see where the keys went')`);
        await run(3400); // seven words, then quiet
        must(await p.evaluate(`document.getElementById('buddy-mic').dataset.sign === 'missed' || getComputedStyle(document.getElementById('buddy-state')).visibility === 'visible'`), `${screen}: a line was left alone, and nothing says so`);
        await run(9000);
        await say('options');
        must(await p.evaluate(`!document.getElementById('can-say').hidden && document.getElementById('can-say').children.length > 4`), `${screen}: "options" lists nothing`);
        const listed = faults(await look());
        must(!listed.length, `${screen}, options: ${listed.join('; ')}`);
        await run(10000);
        must(await p.evaluate(`document.getElementById('can-say').hidden`), `${screen}: the list stays`);
      }
    }
    await intoSet();
    await p.evaluate(`rehearsal.ear.die()`);
    await run(1000);
    must((await look()).buttons.includes('done'), 'the microphone died and there is no way to end the set');
    await p.evaluate(`document.getElementById('done').click()`);
    await run(9000);
    must((await look()).buttons.includes('skip'), 'no buttons in the rest after the microphone died');
    return { sizes: 3 };
  },
};

/** The page loads again in the middle, and nobody is near the laptop: it goes on, listening, where Chrome already allows that. */
const must = (ok, why) => { if (!ok) throw new Error(why); };
export const liftReloadScenario = {
  name: 'a page that loads again in the middle of a lift goes on by itself',
  async run(p, base) {
    const page = `${base}strength.html?day=easy`;
    const ready = `document.documentElement.dataset.ready === 'strength' && window.rehearsal`;
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `${worldSource({ killed: true })};navigator.permissions.query = async ({ name }) => ({ state: name === 'microphone' ? (sessionStorage.getItem('mic') ?? 'granted') : 'prompt' });` });
    const run = (ms) => p.evaluate(`rehearsal.run(${ms})`);
    const say = (t) => p.evaluate(`rehearsal.ear.say(${JSON.stringify(t)})`);
    const at = () => p.evaluate(`({ open: Boolean(document.getElementById('open-go').getClientRects().length), live: !document.getElementById('live').hidden, words: document.getElementById('open-lift').innerText, ...document.getElementById('live').dataset, done: document.querySelectorAll('#track [data-at="done"]').length })`);
    // the page before this one held the workout by a lock of the browser's own (one-tab.js), and Chrome lets go of it in its own time, not in the made-up clock's: 1500 ms of that can pass in five real ones, and then the page rightly still waited (1 run in 30, Dec 30)
    const free = `navigator.locks.query().then(({ held }) => !document.getElementById('live').hidden || !held.some((l) => l.name.startsWith('one-lift-one-tab')))`;
    const load = async () => { await p.go(page); await p.waitFor(ready, 'the lifting page'); await p.waitFor(free, 'Chrome to let go of the page before'); await run(1500); };
    await load();
    await p.evaluate(`document.getElementById('start').click()`);
    await run(12000);
    for (let i = 0; i < 6 && (await at()).screen !== 'set'; i += 1) { await say('ready'); await run(3000); }
    must((await at()).screen === 'set', 'the first set never came');
    await run(60000);
    await say('done');
    await run(3000);
    const before = await at();
    must(before.screen === 'rest' && before.done === 1, `after one set: ${JSON.stringify(before)}`);
    await load();
    const after = await at();
    must(after.live && !after.open && after.screen === 'rest' && after.done === 1, `loaded again, it doesn't go on: ${JSON.stringify(after)}`);
    await run(4000);
    const lost = () => p.evaluate('rehearsal.ear.lost.length'), had = await lost();
    await say('ready');
    await run(1500);
    if (await lost() > had) { await say('ready'); await run(1500); } // it fell between two sessions of the microphone (world.js): anyone would say it once more
    must((await at()).screen === 'set', '"ready" after the reload is not heard');
    // the microphone not allowed any more: one tap, and a line that says what it does
    await p.evaluate(`sessionStorage.setItem('mic', 'prompt')`);
    await load();
    const waits = await at();
    must(waits.open && !waits.live && /Carry on/.test(waits.words) && /microphone/.test(waits.words), `without the microphone it should wait for a tap, and say so: ${JSON.stringify(waits)}`);
    // another tab: never two coaches at once
    await p.evaluate(`sessionStorage.clear()`);
    await load();
    must((await at()).open, 'a second tab started the lift again by itself');
    await p.evaluate(`localStorage.clear(); sessionStorage.clear()`);
    return { sets: after.done };
  },
};
