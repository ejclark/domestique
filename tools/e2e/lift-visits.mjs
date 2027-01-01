/**
 * "Oh, I'm not sure what jumps into this" (Eric, Dec 27, of the screen with what is left of a workout). Opening Lifting does, whichever way: from the front
 * door, by a bookmark, after a refresh, and in place of the first screen, never after it. Later leaves it open and starts nothing; ending it is for good (ADR 0109).
 */
const must = (ok, why) => { if (!ok) throw new Error(why); };
const KEY = 'domestique:strength:v2';
const READY = `document.documentElement.dataset.ready === 'strength'`;
const shown = (id) => `Boolean(document.getElementById('${id}')?.checkVisibility({ visibilityProperty: true }))`;

export const liftVisitsScenario = {
  name: 'a workout left halfway: every way into Lifting lands on what is left',
  async run(p, base) {
    // half an hour ago, or as early as today is old: a workout begun in the evening before would be open just the same
    await p.go(`${base}strength.html`);
    await p.waitFor(READY, 'the lifting page');
    await p.evaluate(`(async () => {
      const { resolveDay } = await import('./src/strength/program.js'), { DEFAULT_KIT } = await import('./src/strength/library.js');
      const { items, name } = resolveDay('f3a', { kit: DEFAULT_KIT }), at = Date.now() - 30 * 60000;
      const log = items.slice(0, 2).flatMap((it) => Array.from({ length: it.sets }, (_, k) => ({ kind: 'work', ex: it.ex, set: k + 1, reps: it.reps, weight: it.weight, rir: 2 })));
      const said = { dayId: 'f3a', name, at, coached: true, minutes: 15, setsDone: log.length, setsPlanned: items.reduce((n, it) => n + it.sets, 0), reps: 60, upCount: 0, lifts: items.map((it, i) => ({ ex: it.ex, name: it.ex, done: i < 2 ? it.sets : 0, sets: '', nextText: '' })) };
      localStorage.setItem('${KEY}', JSON.stringify({ days: 3, startAt: at, planAt: at, buddy: false, watch: false, gearSeen: true, usual: { at: 1, weights: {} }, lifts: {}, sessions: [said], forRows: [{ at, items, log, end: at + 900000 }] }));
    })()`);
    // what stands on the page at each drawing until it has settled: the first screen, once it has words, must not flash by before it
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.firsts = []; (function look() { const t = document.getElementById('today-title')?.textContent; if (t && ${shown('today-title')}) firsts.push(t); if (${shown('left-title')}) firsts.push(''); requestAnimationFrame(look); })();` });
    const lands = async (how) => {
      await p.waitFor(READY, `the lifting page, ${how}`);
      await p.waitFor(shown('left-title'), `${how}: what is left`);
      const { title, go, flash } = await p.evaluate(`({ title: document.getElementById('left-title').textContent, go: ${shown('left-go')}, flash: firsts.find(Boolean) ?? '' })`);
      must(/^\d+ left$/.test(title) && go, `${how}: it says "${title}"${go ? '' : ', with no way on'}`);
      must(!flash, `${how}: "${flash}" showed before it`);
    };
    const refresh = async () => { await p.evaluate(`document.documentElement.dataset.ready = ''`); await p.send('Page.reload'); };
    await p.go(`${base}index.html`);
    await p.waitFor(`document.querySelector('a[href$="strength.html"]')`, 'the front door');
    await p.tap('a[href$="strength.html"]');
    await lands('from the front door');
    await refresh(); await lands('after a refresh'); await p.letters();
    const { width, height } = await p.evaluate('({ width: innerWidth, height: innerHeight })');
    for (const [name, w, h, mobile] of [['a phone', 412, 785, true], ['a phone on its side', 785, 360, true], ['a laptop', 1512, 860, false], ['a TV', 1920, 1080, false]]) { // each name on one line, inside its tile (Eric, Dec 27)
      await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
      await p.evaluate('new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))');
      const bad = await p.evaluate(`[...document.querySelectorAll('#left-menu li')].flatMap((li) => {
        const b = li.querySelector('.st-tile-name b'), r = document.createRange(); r.selectNodeContents(b);
        const lines = new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size, over = Math.round(r.getBoundingClientRect().right - li.getBoundingClientRect().right), px = parseFloat(getComputedStyle(b).fontSize);
        return [lines > 1 && b.textContent + ' is on ' + lines + ' lines', over > 0 && b.textContent + ' runs ' + over + ' px out', px < 14 && b.textContent + ' is ' + px.toFixed(1) + ' px small'].filter(Boolean);
      })`);
      must(!bad.length, `on ${name}: ${bad.slice(0, 3).join(', ')}`);
    }
    await p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
    await p.go(`${base}apps.html`); await p.go(`${base}strength.html`); await lands('by a bookmark');

    const kept = `localStorage.getItem('${KEY}')`, was = await p.evaluate(kept);
    await p.tap('#left-later');
    const at = await p.evaluate(`({ row: ${shown('left-row')} && document.getElementById('left-row').innerText.replace(/\\s+/g, ' ').trim(), over: ${shown('left-title')}, live: ${shown('live')}, line: ${shown('front-line')} && document.getElementById('front-line').innerText })`);
    must(/left in .* Open (today|through tomorrow)$/.test(at.row) && !at.over && !at.live && /^\d+ sets? left/.test(at.line), `Later: ${JSON.stringify(at)}`);
    must(await p.evaluate(kept) === was, 'Later wrote something down');
    const big = await p.evaluate(`document.getElementById('start').innerText.replace(/\\s+/g, ' ').trim()`);
    const spills = await p.evaluate(`['start', 'start-day'].filter((id) => { const b = document.getElementById(id); return b.checkVisibility() && (b.scrollHeight > b.clientHeight + 1 || b.scrollWidth > b.clientWidth + 1); }).join()`);
    must(!spills, `after Later the words spill out of ${spills}`);
    must(/^Carry on \S/.test(big), `after Later the big button says: ${big}`); // it began another workout, with the unfinished one a line above it
    await p.tap('#left-row'); await p.waitFor(shown('left-title'), 'back from the row');
    await p.tap('#left-later'); await p.tap('#front-line'); await p.waitFor(shown('left-title'), 'back from the line on top');
    await p.tap('#left-later'); await refresh(); await lands('opened again after Later');

    await p.tap('#left-end'); await p.waitFor(shown('sure-title'), 'the question before it ends');
    await p.tap('#sure-stay'); must(await p.evaluate(shown('left-title')), 'kept open, and it is gone');
    await p.tap('#left-end'); await p.waitFor(shown('sure-title'), 'the question before it ends');
    await p.tap('#sure-go'); await p.waitFor(shown('today-title'), 'the first screen');
    must(!(await p.evaluate(`${shown('left-title')} || ${shown('left-row')}`)), 'ended, and still offered');
    await refresh(); await p.waitFor(READY, 'the page after it ended'); await p.waitFor(shown('today-title'), 'the first screen again');
    must(!(await p.evaluate(shown('left-row'))), 'ended, and back after a refresh');
    return { ways: 4 };
  },
};
