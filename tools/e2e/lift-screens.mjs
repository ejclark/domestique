/**
 * Every screen of a workout, looked at the way the lifter sees it (ADR 0077): at most a dozen words on a set or a rest, and
 * nothing cut off or closer to one edge than the other, at every window size, for a lift that is new and one they know.
 * Written after a "Ready?" ran off the right edge of one screen the old check never opened: this one opens each kind.
 */
import { worldSource } from '../rehearse/world.js';

/** The most words on a set or rest screen. Not counted: numbers and their units, what a button says, and an answer they asked for. */
export const MOST_WORDS = 12;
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
  const words = texts.filter((n) => !n.parentElement.closest('button, #talk, #coach-said, #ask, #load-pick, .st-demo-fig, .st-still-pic, .st-count-in')).flatMap((n) => n.textContent.match(/[A-Za-z][A-Za-z\\u2019'-]*/g) ?? []).filter((w) => !/^(reps?|lb|min|s|am|pm)$/i.test(w));
  const boxes = [...texts.map((n) => { const r = document.createRange(); r.selectNodeContents(n); return [n.textContent.trim(), r.getBoundingClientRect(), n.parentElement]; }), ...[...document.querySelectorAll('main button, main svg')].filter((e) => !e.closest('[hidden]') && seen(e)).map((e) => [e.id || e.textContent.trim().slice(0, 20) || 'picture', e.getBoundingClientRect(), e])].filter(([, b]) => b.width > 1);
  /** Past the window, or past a parent that cuts what sticks out. A line of text has air round its letters. */
  const cut = boxes.filter(([, b, e]) => { let [l, r, t, m] = [0, W, 0, H]; for (let n = e.parentElement; n && n !== document.body; n = n.parentElement) if (getComputedStyle(n).overflowX !== 'visible' && !n.closest('svg')) { const p = n.getBoundingClientRect(); [l, r, t, m] = [Math.max(l, p.left), Math.min(r, p.right), Math.max(t, p.top), Math.min(m, p.bottom)]; } const air = e.tagName === 'BUTTON' ? 1 : b.height * 0.2; return b.left < l - 5 || b.right > r + 1 || b.top < t - air || b.bottom > m + air; }).map(([w]) => w);
  return { screen: live.dataset.screen + ' ' + (live.dataset.count || '') + (live.dataset.stills === 'true' ? ' new' : '') + (live.dataset.held === 'true' ? ' waiting' : ''), lift: document.getElementById('exercise').textContent || document.querySelector('.st-next-name')?.textContent || '', words, cut, left: Math.round(Math.min(...boxes.map(([, b]) => b.left))), right: Math.round(W - Math.max(...boxes.map(([, b]) => b.right))) };
})()`;

const desk = (width, height) => ({ width, height, deviceScaleFactor: 1, mobile: false });
const SIZES = [desk(1000, 700), desk(1280, 744), desk(1512, 860), desk(1920, 1200), desk(2560, 1080), { width: 412, height: 780, deviceScaleFactor: 1, mobile: true }, { width: 780, height: 328, deviceScaleFactor: 1, mobile: true }];

/** What is wrong with a look, in words; [] when nothing is. */
export const faults = (v) => [
  ...(/^(set|rest)/.test(v.screen) && v.words.length > MOST_WORDS ? [`${v.words.length} words: ${v.words.join(' ')}`] : []),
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
    const bad = new Map(); const looked = new Set(); let most = 0;
    const look = async (what) => {
      for (const size of SIZES) {
        await p.send('Emulation.setDeviceMetricsOverride', size);
        await p.send('Emulation.setTouchEmulationEnabled', { enabled: size.mobile });
        await p.evaluate('rehearsal.run(300)');
        const v = await p.evaluate(LOOK);
        if (/^(set|rest)/.test(v.screen)) most = Math.max(most, v.words.length);
        for (const f of faults(v)) { const key = `${what} (${v.screen}, ${v.lift}): ${f}`; bad.set(key, [...(bad.get(key) ?? []), `${size.width}x${size.height}`]); }
      }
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
        if (s.count === 'finished' || !s.count) { await p.evaluate(`document.getElementById('done').click()`); await run(1200); } else await run(3000);
      } else if (s.screen === 'rest') {
        await once(`rest ${s.now}`, 'a rest');
        if (!looked.has('options')) {
          for (const id of ['options', 'set-was']) { await p.evaluate(`document.getElementById('${id}').click()`); await run(900); await once(id, id === 'options' ? 'its options' : 'putting a set right'); }
          await p.evaluate(`document.getElementById('rir-row').children[2].click()`);
        }
        if (s.held === 'true') { await once(`held ${s.now}`, 'waiting for them'); await say('ready'); await run(1200); } else await run(6000);
      } else { await once('last', 'after the last set'); await say('two left'); await run(9000); }
    }
    if (looked.size < 20) throw new Error(`only ${looked.size} moments looked at: the walk stopped early`);
    if (bad.size) throw new Error([...bad].slice(0, 16).map(([f, at]) => `${f} [${at.join(' ')}]`).join('\n'));
    return { looked: looked.size, sizes: SIZES.length, most };
  },
});

export const liftScreensScenario = walk('every lifting screen: a dozen words, nothing cut, lifts still new');
export const liftScreensKnownScenario = walk('every lifting screen: a dozen words, nothing cut, lifts they know', known);
