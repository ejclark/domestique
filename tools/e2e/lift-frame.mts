/**
 * One frame for a whole workout on a laptop or a TV (lift-frame.css): where the number, the bar, the name and the lifter really stand, set after set, in every
 * lift of the easy day, and at the end, measured in the browser. Once with the 3D lifter's own page and size for a TV, once for the laptop.
 */
import { worldSource } from '../rehearse/world.ts';
import { fresh } from './lift-mic.mts';
import { K } from '../../src/saved-keys.ts';

/** px of the window two places may differ by: a hair of rounding in a zoomed page, and its letters twice that. */
const SAME = 1.5;
const must = (ok, why) => { if (!ok) throw new Error(why); };

/** Page code: the places on screen now, px. */
/** Where things stand, once what is on its way has arrived: the number grows for a moment at each rep. */
const PLACES = `(() => { const mid = (n) => n && { ...n, y: (n.y + n.b) / 2 }; /* a line of text by its middle: its box is as high as its line */ for (const a of document.getAnimations()) if (Number.isFinite(a.effect?.getComputedTiming().endTime)) a.finish(); const b = (q) => { const e = [...document.querySelectorAll(q)].find((x) => x.getClientRects().length); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, r: r.right, b: r.bottom }; };
  const live = document.getElementById('live'), end = !document.getElementById('summary').hidden;
  return { screen: end ? 'end' : live.dataset.screen, count: live.dataset.count, tall: (end ? document.getElementById('summary') : live).dataset.tall, big: live.dataset.screen === 'set' ? parseFloat(getComputedStyle(document.querySelector('#target .st-n')).fontSize) : 0, reps: Number(document.querySelector('#target .st-n')?.textContent ?? 0), lift: document.getElementById('exercise').textContent,
    number: mid(b(end ? '#sum-title' : live.dataset.screen === 'rest' ? '#clock' : '#target .st-n')), bar: b(live.dataset.screen === 'rest' ? '.st-rest-line' : '#set-line'), name: mid(b(live.dataset.screen === 'rest' ? '.st-next-name' : '#set-togo')), him: b('#stage'), menu: end ? b('#sum-menu') : null, high: innerHeight, marks: b(end ? '#sum-track' : '#track'), mic: b('#buddy-mic'), still: !document.getElementById('still').hidden && document.getElementById('still-title').textContent, line: document.getElementById('sum-line').textContent, page: document.documentElement.scrollHeight - innerHeight, wide: innerWidth }; })()`;

export const liftFrameScenario = {
  name: 'one frame for a whole workout: nothing changes places from set to set to the end',
  long: true,
  async run(p, base) {
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: worldSource({}) });
    const run = (ms) => p.evaluate(`rehearsal.run(${ms})`), say = (t) => p.evaluate(`rehearsal.ear.say(${JSON.stringify(t)})`);
    let sets = 0, rests = 0;
    for (const [width, height] of [[1512, 860], [1920, 1080]]) {
      await p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      await fresh(p, base);
      await p.evaluate(`document.getElementById('start').click()`);
      await run(12000);
      let first = null, box: Loose = {}, end = null; // his box goes by the lift: one for the short names, one for the rest
      for (let i = 0; i < 500 && !end; i += 1) {
        const v = await p.evaluate(PLACES);
        if (v.screen === 'end') { end = v; break; }
        if (v.still) must(false, `${width}: it stopped by itself in ${v.lift}, ${v.screen} ${v.count}: ${v.still}. ${await p.evaluate('JSON.stringify([rehearsal.says.slice(-14), rehearsal.heard.slice(-14)])')}`);
        if (v.screen === 'set') {
          first ??= v; box[v.tall] ??= v.him; sets += 1;
          for (const k of ['number', 'bar', 'name', 'mic']) must(v[k] && Math.abs(v[k].x - first[k].x) <= SAME && Math.abs(v[k].y - first[k].y) <= SAME * 2, `${width}: the ${k} moved in ${v.lift} (${v.count}): ${JSON.stringify(v[k])}, first ${JSON.stringify(first[k])}`);
          for (const k of ['x', 'y', 'r', 'b']) must(Math.abs(v.him[k] - box[v.tall][k]) <= SAME, `${width}: his box moved in ${v.lift}`);
          must(v.big >= 60, `${width}: the count is ${v.big} px high in ${v.lift}`);
          must(v.name.r <= v.wide, `${v.lift} runs off the screen`);
          if (['finished', 'own', ''].includes(v.count) || v.reps >= 15) { // a set of as many as they can has no last rep
            await say('done'); await run(2500); } else await run(3000);
        } else if (v.screen === 'rest') { // the clock, its bar, the next lift and he stand where the set has its own
          rests += 1;
          if (first) for (const k of ['number', 'bar', 'name', 'mic']) must(v[k] && Math.abs(v[k].x - first[k].x) <= SAME * 3 && Math.abs(v[k].y - first[k].y) <= SAME * 8, `${width}: the ${k} moved in the rest before ${v.lift || 'the next lift'}: ${JSON.stringify(v[k])}, in the set ${JSON.stringify(first[k])}`);
          box[v.tall] ??= v.him;
          for (const k of ['x', 'y', 'r', 'b']) must(v.him && Math.abs(v.him[k] - box[v.tall][k]) <= SAME, `${width}: his box moved in a rest: ${JSON.stringify(v.him)}, in the set ${JSON.stringify(box[v.tall])}`);
          if (i % 2) { await say('ready'); await run(2500); } else await run(5000);
        } else if (v.screen === 'ready' || i % 2) { await say('ready'); await run(2500); } else await run(5000);
      }
      must(end, `${width}: the workout never ended`);
      must(end.menu && end.menu.x >= end.wide * 0.38 && end.menu.r <= end.wide && end.menu.b <= end.high, `${width}: the day's pictures don't stand whole on his side of the frame: ${JSON.stringify(end.menu)}`); // three fifths of the screen (finish/recap.ts)
      must(Math.abs(end.number.x - first.number.x) <= SAME * 3, `${width}: the end begins ${end.number.x} px in, the sets ${first.number.x}`);
      must(end.line && end.page <= 1, `${width}: ${end.line ? 'the page round the end scrolls' : 'no line of result'}`);
      if (width === 1512) { // the page loads again: the same end, its pictures and its line in it (done-again.ts)
        await p.evaluate(`(() => { const d = JSON.parse(sessionStorage.getItem('${K.liftDone}')); d.log.filter((r) => r.kind === 'work').forEach((r, i) => { r.reps = 13 - i % 4; r.unsure = true; }); sessionStorage.setItem('${K.liftDone}', JSON.stringify(d)); })()`); // no two sets alike, as real ones are, and nobody said how many: "13?, 12?, 11?"
        await p.send('Page.reload'); await new Promise((ok) => setTimeout(ok, 500));
        await p.waitFor(`document.documentElement.dataset.ready === 'strength' && window.rehearsal`, 'the page again'); await run(1500);
        const again = await p.evaluate(PLACES);
        must(again.screen === 'end' && again.menu && again.line === end.line, `loaded again, the end is another one: ${JSON.stringify([again.screen, again.menu, again.line, end.line])}`);
        const out = await p.evaluate(`[...document.querySelectorAll('#sum-menu > li')].flatMap((li) => { const end = li.getBoundingClientRect().right + 8, r = document.createRange(); return [...li.querySelectorAll('.st-tile-name, .st-tile-dose, .st-tile-load')].filter((n) => { r.selectNodeContents(n); return Math.max(r.getBoundingClientRect().right, n.getBoundingClientRect().right) > end; }).map((n) => n.textContent.trim()); })`); // the next picture begins 28 px on
        must(again.menu.b <= again.high && !out.length, `sets that differ don't fit on their tiles: ${JSON.stringify([out, again.menu, again.high])}`);
      }
    }
    return { sets, rests };
  },
};
