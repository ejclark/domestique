/**
 * Everything that opens and shuts does both, and leaves the place where it was (src/kit/open, ADR 0146). By key and by finger, in a real browser:
 *   a fold: says what stands, opens, shuts; a panel: what its button names is there when it says so and gone when it doesn't, Escape shuts it, the place comes back from inside;
 *   a box: the place goes in, nothing behind it can be reached, Escape shuts it, the place is back where it was opened, and a drag that slips off it shuts nothing.
 *   node tools/look/ask.mts run tools/e2e/run.mts --only "opens and shuts" --pieces        node tools/look/ask.mts run tools/e2e/opens-plants.mts puts faults in: each has to be seen
 * Not seen: the phone's own Back (the browser brings it to a dialog as it does Escape), a fold that only a finished ride or a later step of dinner shows, and how an opening moves. By key, tools/e2e/by-keys.mts presses what opens a box on more screens.
 */
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const CODES = { Tab: 9, Enter: 13, Escape: 27, Space: 32 };
const MOST_MS = 100000;
/** Where the folds and panels are met, and how to get further in. */
export const PLACES = [
  ['the ride\'s start', 'ride.html', `document.getElementById('setup-bike').click()`], ['the ride\'s settings', 'ride.html#prefs', ''], ['the ride\'s samples', 'ride.html#build', ''], ['two riders', 'ride.html#try-link', ''], ['why', 'ride.html#why', ''],
  ['devices', 'devices.html', ''], ['dinner', 'dinner.html', ''],
];
/** In-page. A thing is told by its id or its words, so a screen drawn anew still has it. */
const EYES = `(() => {
  const up = (e) => Boolean(e) && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }), words = (e) => (e.getAttribute('aria-label') || e.innerText || e.id).replace(/\\s+/g, ' ').trim().slice(0, 50);
  const key = (e) => e.id ? '#' + e.id : e.localName + ' ' + words(e), find = (k) => [...document.querySelectorAll('summary, button')].find((e) => key(e) === k && up(e));
  const inner = (e) => e.localName === 'summary' ? [...e.parentElement.children].find((c) => c !== e && c.localName !== 'summary') : document.getElementById(e.getAttribute('aria-controls'));
  window.__opens = {
    list: () => [...document.querySelectorAll('summary, button[aria-expanded]')].filter((e) => up(e) && !e.disabled).map((e) => ({ key: key(e), words: words(e), fold: e.localName === 'summary' })),
    /* open: what it says; there: whether what it names is to be seen; on: whether the place is on it. A panel that is a list with one line left showing counts its lines */
    of: (k) => { const e = find(k); if (!e) return null; const i = inner(e), says = e.localName === 'summary' ? e.parentElement.open : e.getAttribute('aria-expanded') === 'true'; return { says, named: Boolean(i), there: up(i), lines: i ? [...i.querySelectorAll('button, input, a, p, li')].filter(up).length : 0, on: document.activeElement === e || Boolean(says && e.localName !== 'summary' && i?.contains(document.activeElement)), name: words(e), text: e.innerText.trim() }; },
    to: (k) => { const e = find(k); e?.focus(); return Boolean(e) && document.activeElement === e; },
    into: (k) => { const c = [...(inner(find(k))?.querySelectorAll('button, input, a[href], select, textarea') ?? [])].filter((e) => up(e) && !e.disabled); c.at(-1)?.focus(); return c.length > 0 && document.activeElement === c.at(-1); },
    box: () => { const d = document.querySelector('dialog[open]'); if (!d) return null; const r = d.getBoundingClientRect(), a = document.activeElement, back = [...document.querySelectorAll('button, a[href]')].find((e) => !d.contains(e) && e.checkVisibility()); back?.focus(); const reached = back && document.activeElement === back; if (!reached) a?.focus?.(); let touched = false; for (const x of [0.1, 0.5, 0.9]) for (const y of [0.05, 0.5, 0.95]) { const hit = document.elementFromPoint(innerWidth * x, innerHeight * y); if (hit && !d.contains(hit) && hit !== document.documentElement) touched = true; } return { id: d.id || d.className, inside: d.contains(a), reached: Boolean(reached) || touched, named: Boolean(d.getAttribute('aria-label') || document.getElementById(d.getAttribute('aria-labelledby') ?? '')?.textContent.trim()), top: r.top, bottom: r.bottom, left: r.left, right: r.right, h: innerHeight, w: innerWidth }; },
    on: () => { const a = document.activeElement; return !a || a === document.body || !a.checkVisibility() ? '' : key(a); },
  }; return true; })()`;

export const opensScenario = {
  name: 'what opens and shuts does both, and gives the place back',
  async run(p, base, device, o = {}) {
    if (device && !device.metrics.mobile) return { skipped: 'the same on every size' };
    let late; const cut = new Promise((_, no) => { late = setTimeout(() => no(new Error(`no end after ${MOST_MS / 1000} s, at ${p.doing}`)), MOST_MS); });
    const bad = []; try { return await Promise.race([opensScenario.walk(p, base, o, bad), cut]); } catch (e) { if (!e.found && bad.length) e.message = `${e.message}\nbefore that: ${bad.join('\n')}`; throw e; } finally { clearTimeout(late); }
  },
  /** plant: put into every page once it stands; only: one part of the walk. */
  async walk(p, base, { plant = '', places = PLACES, ride = true }: { plant?: string; places?: any; ride?: boolean } = {}, bad = []) {
    const no = (ok, why) => { if (!ok) bad.push(`${p.doing}: ${why}`); return ok; }, seen = { folds: [], panels: [], boxes: [] };
    const press = async (key) => { const text = { Enter: '\r', Space: ' ' }[key], ev = { key: key === 'Space' ? ' ' : key, code: key, windowsVirtualKeyCode: CODES[key] }; await p.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...ev, ...(text && { text }) }); await p.send('Input.dispatchKeyEvent', { type: 'keyUp', ...ev }); await wait(60); };
    const mouse = async (type, x, y) => p.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
    const ask = (what, k?) => p.evaluate(`window.__opens.${what}(${k === undefined ? '' : JSON.stringify(k)})`);
    /** Waits for what should be so, and hands back what is when it never comes. */
    const until = async (look, ok) => { let v; for (let i = 0; i < 25; i += 1) { v = await look(); if (ok(v)) return v; await wait(80); } return v; };
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `if (location.protocol.startsWith('http')) { addEventListener('beforeunload', (e) => e.stopImmediatePropagation()); localStorage.clear(); localStorage.setItem('ride-coach:lab', '{"trial":true,"link":true}'); if (location.search.includes('play=ride')) speechSynthesis.speak = (u) => setTimeout(() => u.onerror?.({ error: 'not-allowed' }), 20); /* no voice without a tap, so the question comes up each time */ }` });
    const go = async (where, at, further = '') => {
      const url = `${base}${at}`; p.doing = where;
      if ((await p.evaluate('window.__old = 1, location.href')).split('#')[0] === url.split('#')[0]) { await p.evaluate(`history.replaceState(null, '', ${JSON.stringify(url)})`); await p.send('Page.reload'); } else await p.go(url);
      await p.waitFor(`!window.__old && document.readyState === 'complete' && document.querySelectorAll('button, summary').length > 0`, where); await wait(400);
      await p.evaluate(`${further}; ${plant}; ${EYES}`); if (further) await wait(700); // what comes up fades in
    };
    /** One opener: a fold or a panel, whichever way it stands. */
    const both = async ({ key, words, fold }, where) => {
      p.doing = `${where}, "${words}"`;
      const was = await ask('of', key); if (!no(was && await ask('to', key), 'the place can\'t be put on it')) return;
      if (!fold && !no(was.named, 'says that it opens something, and doesn\'t name what')) return;
      (fold ? seen.folds : seen.panels).push(words);
      const turned = (a, b) => b && b.says !== a.says && (fold ? b.there === b.says : b.says ? b.there && b.lines >= a.lines : !b.there || b.lines <= a.lines);
      await press('Enter'); const now = await until(() => ask('of', key), (s) => turned(was, s));
      if (!no(turned(was, now), now?.says === was.says ? 'pressed by key, nothing opens or shuts' : `says ${now?.says ? 'open' : 'shut'}, and what it opens is ${now?.there ? 'there' : 'not there'}`)) return;
      no(now.on, 'the place is lost when it is pressed'); no(!now.text || now.name.toLowerCase().includes(now.text.replace(/\s+/g, ' ').slice(0, 20).toLowerCase()), `shows "${now.text}", and is called "${now.name}"`);
      if (!fold) {
        if (!now.says) { await press('Enter'); await until(() => ask('of', key), (s) => s?.says); }
        const inside = await ask('into', key); await press('Escape'); const shut = await until(() => ask('of', key), (s) => s && !s.says);
        no(shut && !shut.says, 'Escape doesn\'t shut it'); if (inside) { const on = await until(() => ask('on'), (x) => x === key); no(on === key || (on && shut?.there), `shut from inside, the place is ${on ? `on ${on}` : 'nowhere'}`); }
      } else { await press('Space'); const back = await until(() => ask('of', key), (s) => turned(now, s)); no(turned(now, back) && back.on, 'doesn\'t go back to how it was'); }
    };
    for (const [where, at, further] of places) { await go(where, at, further); for (const c of await ask('list')) await both(c, where); }

    /** A box that stands: what holds for each, then Escape and the place. back: where that should be. */
    const aBox = async (what, back, edge?) => {
      p.doing = what; const b = await until(() => ask('box'), (x) => x && x.inside); if (!no(b, 'doesn\'t open')) return false;
      seen.boxes.push(what);
      no(b.inside, 'opens, and the place stays outside'); no(!b.reached, 'something behind it can still be pressed'); no(b.named, 'has no name');
      for (let i = 0; i < 6; i += 1) await press('Tab'); const stray = await p.evaluate(`{ const a = document.activeElement; a !== document.body && !a.closest('dialog[open]') }`); no(!stray, 'Tab leaves it');
      if (edge) { // a drag from inside that ends beside it is no tap beside it
        await wait(350); const e = await ask('box'); no(Math.abs(e.left) < 1 && Math.abs(e.right - e.w) < 1 && Math.abs(e.bottom - e.h) < 1 && e.top > 10, `stands at ${[e.left, e.top, e.right, e.bottom].map(Math.round).join(', ')} on ${e.w} x ${e.h}`);
        await mouse('mousePressed', 60, e.top + 12); await mouse('mouseMoved', 60, e.top / 2); await mouse('mouseReleased', 60, e.top / 2); await wait(150); no(await ask('box'), 'a drag that slips off it shuts it');
      }
      await press('Escape'); const gone = await until(() => ask('box'), (x) => !x); if (!no(!gone, 'Escape doesn\'t shut it')) return true;
      const on = await until(() => ask('on'), (x) => x === back); no(!back || on === back, `is shut, and the place is ${on ? `on ${on}` : 'nowhere'}, not on ${back}`); return true;
    };
    if (ride) {
      await go('with a friend', 'ride.html?build#build', `{ const on = document.querySelector('input[data-lab="link"]'); if (!on.checked) on.click(); document.getElementById('link-host').closest('details').open = true; }`);
      await ask('to', '#link-host'); await press('Enter'); await aBox('the sheet for two riders', '#link-host');
      const asked = async () => { await go('before the practice ride', 'ride.html?play=ride'); return no(await until(() => ask('box'), Boolean), 'the question doesn\'t come up'); };
      if (await asked()) { await press('Escape'); no(await until(() => p.evaluate(`!location.pathname.endsWith('ride.html')`).catch(() => false), Boolean), 'Back from the question stays on the ride'); }
      if (await asked()) { await p.evaluate(`document.querySelector('dialog[open]').close(); document.body.dataset.show = 'done'; true`); p.doing = 'after the practice ride'; }
      await aBox('the last screen of the practice ride', '');
      await go('on a ride\'s summary', 'ride.html?sum', `document.getElementById('summary').hidden = false; document.body.dataset.show = 'done'; location.hash = 'ride'`);
      if (no(await until(() => ask('to', '#feedback-open'), Boolean), 'nothing to give feedback with')) { await press('Enter'); await aBox('quick feedback', '#feedback-open'); }
      await go('in a ride', 'ride.html'); await p.evaluate(`document.getElementById('demo').click()`); await p.waitFor(`document.body.dataset.riding === 'true' && document.getElementById('effort-tap').checkVisibility()`, 'the ride'); await wait(5600); // its target shows itself first, and tucks away
      for (const c of (await ask('list')).filter((x) => !x.fold)) await both(c, 'in a ride');
      const adjust = async () => { if (!(await p.evaluate(`document.body.dataset.effort === 'open'`))) { await ask('to', '#effort-tap'); await press('Enter'); } await p.waitFor(`document.body.dataset.effort === 'open'`, 'the step\'s target'); await until(() => ask('to', '#effort-open'), Boolean); await press('Enter'); await until(() => ask('box'), Boolean); };
      await adjust(); await wait(5200); await aBox('Adjust, left open until its bar has gone', '#effort-tap', true);
      p.doing = 'Adjust'; await adjust(); await wait(400); const e = await ask('box'); await mouse('mousePressed', 200, e.top / 2); await mouse('mouseReleased', 200, e.top / 2); no(!(await until(() => ask('box'), (x) => !x)), 'a tap beside it doesn\'t shut it');
      await adjust(); await p.evaluate(`document.getElementById('adjust-done').click()`, { userGesture: true }); no(!(await until(() => ask('box'), (x) => !x)), 'Done doesn\'t shut it');
      await p.evaluate(`for (const id of ['pause', 'start', 'start']) document.getElementById(id).click()`); await wait(300);
      if (places === PLACES && (seen.folds.length < 14 || seen.panels.length < 4 || seen.boxes.length < 4)) bad.push(`only ${Object.entries(seen).map(([k, v]) => `${v.length} ${k} (${v.join(', ')})`).join('; ')} met: is one gone, or no longer from src/kit/open?`);
      await go('the end', 'ride.html');
    }
    if (bad.length) throw Object.assign(new Error(bad.join('\n')), { found: true });
    return seen;
  },
};
