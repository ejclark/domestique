/**
 * What shares a place on the lifting screens and must not lie on top of each other, in a real Chrome at a laptop's, a TV's and a sideways phone's size:
 * "Made-up workout" and the strip of sets, "The voice stopped" and "Set done", how to get a lost microphone back and the strip, the words that open the
 * options and the line at the foot of a rest. And the tails of the letters in a rest's last line, which the page's end cut off.
 *   node tools/look/ask.mjs run tools/e2e/run.mjs --only "nothing lies over" --shots "{out}"
 */
import { writeFileSync } from 'node:fs';

const must = (ok, why) => { if (!ok) throw new Error(why); };
const SIZES = [['laptop', 1440, 813, false], ['TV', 1920, 1080, false], ['phone on its side', 780, 328, true]];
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
      await p.go('about:blank');
      await p.go(`${base}strength.html#demo`);
      await p.waitFor(`document.getElementById('live').dataset.screen === 'ready' || document.getElementById('live').dataset.screen === 'set'`, 'the made-up workout');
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
      // the words of a lost microphone, on the real page's own elements: what the state looks like, not how it comes about (lift-mic.mjs does that)
      await p.evaluate(`(() => { const b = document.getElementById('buddy-bar'); b.hidden = false; b.dataset.state = 'trouble'; b.dataset.tell = ''; for (const e of b.querySelectorAll('.st-note-key, .st-hears')) { e.hidden = false; e.dataset.off = 'true'; } document.getElementById('buddy-state').textContent = 'Mic blocked. Allow it for this page in Chrome.'; document.getElementById('demo-tag').hidden = true; })()`);
      if (await p.evaluate(touch('buddy-state', 'track'))) say('"Mic blocked" lies over the strip of sets');
      if (await p.evaluate(touch('buddy-state', 'left'))) say('"Mic blocked" lies over the time');
      if (size === 'laptop') must(await p.evaluate(`(() => { const t = document.getElementById('track'); t.style.visibility = 'visible'; const n = ${touch('buddy-state', 'track')}; t.style.visibility = ''; return n; })()`), '"Mic blocked" over the strip, and this check says nothing');
      await shot('set-mic-blocked');
      await p.evaluate(`(() => { const b = document.getElementById('buddy-bar'); b.hidden = true; delete b.dataset.state; document.getElementById('demo-tag').hidden = false; document.getElementById('voice-note').hidden = true; document.getElementById('done').click(); })()`);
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
    must(!bad.length, bad.join('; '));
    return { sizes: SIZES.length };
  },
};
