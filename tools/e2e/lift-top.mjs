/**
 * What shares a place on the lifting screens and must not lie on top of each other, in a real Chrome at a laptop's, a TV's and a sideways phone's size:
 * "Made-up workout" and the strip of sets, "The voice stopped" and "Set done", the words that open the options and the line at the
 * foot of a rest (how to get a lost microphone back, and that strip: lift-mic.mjs). And the tails of the letters in a rest's last line, which the page's end cut off:
 * every line a rest can have there, with the buttons up and without. And on a phone held upright, how far a question reaches up over the lifter's feet.
 *   node tools/look/ask.mjs run tools/e2e/run.mjs --only "nothing lies over" --shots "{out}"
 */
import { writeFileSync } from 'node:fs';
import { worldSource } from '../rehearse/world.js';
import { fresh } from './lift-mic.mjs';

const must = (ok, why) => { if (!ok) throw new Error(why); };
const SIZES = [['laptop', 1440, 813, false], ['small laptop', 1280, 648, false], ['TV', 1920, 1080, false], ['phone on its side', 780, 328, true]];
/** The last: how far up from the foot of his picture a question may reach, in % of its height. His shoes begin there; on a small phone the picture is half as high, and the longest line covers them. */
const UPRIGHT = [['phone', 412, 780, true, 7], ['small phone', 360, 640, true, 13]];
/** Page code: the tap that takes the workout on: no to a question, then Done or Ready. */
const TAP = `(() => { const can = (e) => e && !e.closest('[hidden]') && !e.disabled && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden'; ([...document.querySelectorAll('#ask-box:not([hidden]) .st-ask-ways button')].filter(can).pop() ?? ['done', 'skip'].map((id) => document.getElementById(id)).find(can))?.click(); })()`;
/** Page code: every line that can stand at the foot of a rest, one after the other: is each whole, on the page and clear of the buttons? */
const FOOT = (base) => `(async () => {
  const { drawFoot, setupLines } = await import('${base}src/strength/live-ui.js'), { EXERCISES } = await import('${base}src/strength/library.js'), { DOWN_SAY } = await import('${base}src/strength/put-down.js');
  const live = document.getElementById('live'), foot = document.getElementById('foot'), ctl = document.getElementById('rest-ctl'), out = [];
  const ids = Object.keys(EXERCISES), lines = new Set([DOWN_SAY, ...ids.flatMap((ex) => setupLines({ ex: ids[ids[0] === ex ? 1 : 0], load: 'each', weight: 10 }, { ex, load: EXERCISES[ex].load, weight: 45 }, true))]);
  const pen = document.createElement('canvas').getContext('2d');
  for (const up of [true, false]) {
    live.dataset.buttons = String(up); ctl.hidden = !up;
    for (const say of lines) {
      drawFoot(foot, { say, hint: '', aside: '' });
      const b = foot.firstChild, look = getComputedStyle(b), end = document.createElement('i'); end.style.display = 'inline-block'; b.append(end);
      pen.font = look.fontWeight + ' ' + look.fontSize + ' ' + look.fontFamily;
      const zoom = live.currentCSSZoom || 1, page = live.getBoundingClientRect(), r = document.createRange(); r.selectNodeContents(b); const words = r.getBoundingClientRect(), hit = ctl.hidden ? null : [...ctl.querySelectorAll('button')].map((x) => x.getBoundingClientRect()).find((q) => q.width && Math.min(q.right, words.right) - Math.max(q.left, words.left) > 1 && Math.min(q.bottom, words.bottom) - Math.max(q.top, words.top) > 4);
      const low = end.getBoundingClientRect().bottom + pen.measureText('gjpqy').actualBoundingBoxDescent * zoom - Math.min(page.bottom, innerHeight), side = words.right - Math.min(page.right, innerWidth);
      const what = '"' + say + '"' + (up ? ', the buttons up' : '');
      if (low > 0) out.push(what + ' ends ' + low.toFixed(1) + ' px under the page');
      if (side > 0) out.push(what + ' runs ' + side.toFixed(1) + ' px off the page');
      if (hit) out.push(what + ' lies over a button');
    }
  }
  drawFoot(foot, { say: DOWN_SAY, hint: '', aside: '' }); live.dataset.buttons = 'true'; ctl.hidden = false;
  return { n: lines.size, out };
})()`;
/** Page code: every question a rest can have, drawn by the page: how far up over him does each reach? */
const QUESTIONS = (base) => `(async () => {
  const { askBox } = await import('${base}src/strength/ask-ui.js'), { limitLine, limitChoice, limitButtons } = await import('${base}src/strength/limits-live.js'), { LESSONS } = await import('${base}src/strength/lesson/lines.js'), { liftName } = await import('${base}src/strength/buddy-words.js'), { AREAS } = await import('${base}src/strength/areas.js'), { EXERCISES } = await import('${base}src/strength/library.js');
  const longest = (a) => a.toSorted((x, y) => y.length - x.length)[0], names = Object.keys(EXERCISES).map((ex) => liftName({ ex })), lift = longest(names), area = Object.keys(AREAS).toSorted((a, b) => AREAS[b].name.length - AREAS[a].name.length)[0];
  const raise = { lift, area, by: 'incline press', day: 'Wednesday', to: 52.5, toSay: '52.5', from: 37.5, fromSay: '37.5', now: 42.5, safe: 42.5, safeSay: '42.5' };
  const all = [...['jump', 'again', 'big', 'day', 'plan'].flatMap((why) => [{ ...raise, why }, { ...raise, why, lift: 'Bench press', creep: true }]), { why: 'hard', area, to: null, extra: { word: 'calf raises' } }, { why: 'more', to: null, extra: { word: 'calf raises' } }].map((o) => [o.why, { line: limitLine(o), choice: limitChoice(o), buttons: limitButtons(o) }]);
  all.push(['all', { kind: 'coach', plain: true, line: 'Last set: all 12?', say: 'Say “yes” or “I got eight”', buttons: [['y', 'Yes, all 12'], ['n', 'No, fewer']] }], ['left', { kind: 'coach', plain: true, line: 'Last set: how many more could you have done?', say: 'Say “two”', buttons: ['0', '1', '2', '3', '4+'].map((x) => [x, x]) }]);
  for (const [ex, l] of Object.entries(LESSONS)) if (l.felt) all.push(['felt', { plain: true, line: liftName({ ex }) + ': felt where?', buttons: [...l.felt.map((f) => [f.id, f.name]), ['u', 'Not sure']] }]);
  const live = document.getElementById('live'), draw = askBox(document.getElementById('ask-box'), { onPick() {}, onWipe() {} }), him = document.getElementById('stage').getBoundingClientRect(), out = [];
  live.dataset.buttons = 'true'; for (const id of ['load-pick', 'ask', 'steps', 'lift-ctl']) document.getElementById(id).hidden = true;
  for (const [why, q] of all) {
    draw(q);
    const box = document.getElementById('ask-box'), r = document.createRange(); r.selectNodeContents(box.querySelector('.st-ask-line')); const px = him.bottom - r.getBoundingClientRect().top;
    const small = [...box.querySelectorAll('button')].filter((b) => { const k = b.getBoundingClientRect(); return k.height < 44 || k.right > innerWidth || b.scrollWidth > b.clientWidth + 1; }).map((b) => b.textContent);
    out.push({ why, line: q.line, px: Math.round(px), over: Math.round(100 * px / him.height), small });
  }
  draw(all.find(([why]) => why === 'plan')[1]);
  return out;
})()`;
/** Page code: the ink of words, or the box of anything else; null where it can't be seen. */
const BOX = `const boxOf = (id, words) => { const e = document.getElementById(id); if (!e || e.closest('[hidden]') || getComputedStyle(e).visibility === 'hidden' || !e.getClientRects().length) return null; const r = document.createRange(); r.selectNodeContents(e); const b = (words ? r : e).getBoundingClientRect(); return b.width < 2 ? null : b; };`;
/** @param {string} a @param {string} b ids; do they touch, in px, or 0 */
const touch = (a, b) => `(() => { ${BOX} const p = boxOf('${a}', true), q = boxOf('${b}', false); if (!p || !q) return 0; const w = Math.min(p.right, q.right) - Math.max(p.left, q.left), h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top); return w > 0 && h > 0 ? Math.round(Math.min(w, h)) || 1 : 0; })()`;
const seen = (id) => `(() => { ${BOX} return Boolean(boxOf('${id}', false)); })()`;

export const liftTopScenario = {
  name: 'nothing lies over anything else at the edges of a set and a rest',
  async run(p, base) {
    const bad = [];
    for (const [size, width, height, mobile] of SIZES) {
      const say = (why) => bad.push(`${size}: ${why}`);
      const shot = async (n) => { if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/top-${`${size}-${n}`.replace(/[^a-z0-9]+/gi, '-')}.png`, Buffer.from((await p.shot({ format: 'png' })).data, 'base64')); };
      await p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
      await p.send('Emulation.setTouchEmulationEnabled', { enabled: mobile });
      await p.go(`${base}apps.html`);
      await p.go(`${base}strength.html#demo`);
      await p.waitFor(`document.getElementById('live').dataset.screen === 'ready' || document.getElementById('live').dataset.screen === 'set'`, 'the made-up workout');
      await p.letters(); // the machine's own, while ours were on their way, are wider: "Made-up workout" ran 10 px into the strip for that moment (issue 277)
      const tag = async (when) => {
        must(await p.evaluate(seen('demo-tag')), `${size}, ${when}: nothing says it is made up`);
        for (const id of ['track', 'left', 'finish']) if (await p.evaluate(touch('demo-tag', id))) say(`${when}: "Made-up workout" lies over ${id}`);
      };
      await tag('before the first set');
      await p.waitFor(`document.getElementById('live').dataset.screen === 'set'`, 'its first set');
      await p.evaluate(`(() => { const n = document.getElementById('voice-note'); n.hidden = false; n.textContent = 'The voice stopped. Tap any button to wake it.'; })()`);
      await tag('in a set');
      for (const id of ['done', 'set-line', 'track']) if (await p.evaluate(touch('voice-note', id))) say(`in a set: "The voice stopped" lies over ${id}`);
      await shot('set');
      // put back where they stood on Dec 28, this check has to say so
      const old = await p.evaluate(`(() => { const css = document.createElement('style'); css.textContent = '.st-lift #live#live#live .st-bar > .st-time { max-width: none; margin-right: auto; } #live#live#live > #voice-note { margin: 0; }'; document.head.append(css); const out = [${touch('demo-tag', 'track')}, ${touch('voice-note', 'done')}]; css.remove(); return out; })()`);
      if (!mobile) must(old.every(Boolean), `${size}: the old places lie over each other, and this check says nothing: ${old}`);
      await p.evaluate(`(() => { document.getElementById('voice-note').hidden = true; document.getElementById('done').click(); })()`);
      await p.waitFor(`document.getElementById('live').dataset.screen === 'rest'`, 'its first rest');
      await tag('in a rest');
      // two lines at the foot (a sideways phone gives them one): is the lower one's ink inside the page?
      const low = mobile ? 0 : await p.evaluate(`(() => { const f = document.getElementById('foot'), live = document.getElementById('live'); f.hidden = false; f.dataset.long = 'lines'; f.dataset.aside = 'false';
        f.innerHTML = '<b>How many more good reps could you have done? Say a number.<i style="display:inline-block"></i></b>';
        const pen = document.createElement('canvas').getContext('2d'), look = getComputedStyle(f.firstChild); pen.font = look.fontWeight + ' ' + look.fontSize + ' ' + look.fontFamily;
        return f.querySelector('i').getBoundingClientRect().bottom + pen.measureText('gjpqy').actualBoundingBoxDescent * (live.currentCSSZoom || 1) - live.getBoundingClientRect().bottom; })()`); // under the last line's own foot, how far down its longest tail goes
      if (low > 0) say(`the last line of a rest ends ${low.toFixed(1)} px under the page`);
      await shot('rest-foot');
      if (await p.evaluate(`(() => { const e = document.getElementById('can-say'); e.innerHTML = '<span class="st-key">Say</span>'; e.hidden = false; const f = document.getElementById('foot'); f.hidden = false; const both = ${seen('foot')} && ${seen('can-say')}; return both; })()`)) say('the line at the foot stands behind the words that open the options');
      await shot('rest-can-say');
    }
    // a real rest with its buttons up, as when the microphone is blocked: each line it can have at its foot, and upright each question
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: worldSource({}) });
    for (const [size, width, height, mobile, floor] of [...SIZES, ...UPRIGHT]) {
      const shot = async (n) => { if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/top-${n}-${width}.png`, Buffer.from((await p.shot({ format: 'png' })).data, 'base64')); };
      await p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
      await p.send('Emulation.setTouchEmulationEnabled', { enabled: mobile });
      await fresh(p, base); await p.letters();
      await p.evaluate(`rehearsal.ear.die(); document.getElementById('start').click()`);
      const on = () => p.evaluate(`document.getElementById('live').dataset.screen`);
      for (let i = 0; i < 40 && await on() !== 'rest'; i += 1) { await p.evaluate(TAP); await p.evaluate('rehearsal.run(2000)'); }
      must(await on() === 'rest', `${size}: no rest by tap, it is a ${await on()}`);
      await p.evaluate('rehearsal.run(12000)'); // the microphone's warning has been read
      if (floor) {
        for (const q of await p.evaluate(QUESTIONS(base))) {
          if (q.over > floor) bad.push(`${size}: "${q.line}" reaches ${q.over}% up over the lifter, ${q.px} px`);
          if (q.small.length) bad.push(`${size}: "${q.line}": an answer too small or cut: ${q.small.join(', ')}`);
        }
        await shot('question');
      } else {
        const feet = await p.evaluate(FOOT(base));
        must(feet.n > 20, `${size}: only ${feet.n} lines for the foot of a rest`);
        bad.push(...feet.out.map((o) => `${size}: ${o}`));
        await shot('line');
      }
    }
    must(!bad.length, `${bad.length}: ${bad.join('; ')}`);
    return { sizes: SIZES.length + UPRIGHT.length };
  },
};
