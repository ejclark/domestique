/**
 * What is typed, set, switched and picked is what is kept (src/kit/type, number, switch, pick; ADR 0149). In a real browser, by finger and by key, on a phone that has saved things from before:
 *   first the screen shows what was saved before this version; then every box gets something else, the page is loaded anew, and it has to say the same again;
 *   a number that can't be brings the old one back with words beside it; arrows move inside a group, one thing stays picked, and Tab goes past it.
 *   node tools/look/ask.mts run tools/e2e/run.mts --only "is what is kept" --pieces        node tools/look/ask.mts run tools/e2e/sets-plants.mts puts faults in: each has to be seen
 * Not seen: a file picked, keys (they are tested by asking their owners), the boxes of a later step of dinner, and lifting's own lists that come up in a workout (lift-weights.mts).
 */
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const CODES = { Tab: 9, Enter: 13, Space: 32, ArrowRight: 39, ArrowLeft: 37 };
const MOST_MS = 100000;
const DINER = { votes: {}, sec: 0 };
/** Made up, in the shape that versions before this one wrote. */
const KEPT = {
  'ride-coach:coach': JSON.stringify({ mode: 'power', bands: { hr: [120, 140], power: [150, 180] }, anchors: { hr: 191, power: 233, lthr: 164 }, anchorsAt: {} }), 'ride-coach:cue-sec': '45', 'ride-coach:plan': 'tempo', 'ride-coach:cal-mph': '18.5', 'ride-coach:cal-watts': '150', 'ride-coach:auto-lap': '3', 'ride-coach:lab': '{"trial":true,"link":true}',
  'domestique:weight': '{"value":70,"unit":"kg"}', 'ride-coach:rider-name': 'Ada', 'ride-coach:says': '{"records":true}', 'domestique:views-added': '["lap"]', 'domestique:week': JSON.stringify({ lift: { days: [1, 4], at: '07:30', weekend: '' }, ride: { days: [2], at: '', weekend: '' }, work: { days: [], from: '', to: '', back: '' }, set: true }),
  'domestique:dinner': JSON.stringify({ v: 1, step: 'never', who: 0, i: 0, solo: false, players: [{ ...DINER, name: 'Ada', never: ['mushrooms'], meat: 'some' }, { ...DINER, name: 'Bo', never: [], meat: 'any' }], picks: null, got: [], sides: {}, touched: false, mood: 'any', time: 'plan', bags: {}, places: [], deals: false, way: 'delivery', spot: 0, crave: null, kind: {}, hot: {}, dip: {} }),
};
/** Where, its address, what those before this version had there (the box, what it says), and what keeps it where a button does. */
export const PLACES = [
  ['the ride\'s settings', 'ride.html#prefs', { '#ftp': '233', '#max-hr': '191', '#lthr': '164', '#coach-mode': 'power', '#band-low': '150', '#cue-sec': '45', '#weight': '70', '#weight-unit': 'kg', '#auto-lap': '3', '#cal-mph': '18.5', '[data-says="records"]': 'true', '[data-says="minute"]': 'true', '[data-add-view="lap"]': 'true' }],
  ['the workout', 'ride.html', { '#wk-cards [data-plan="tempo"]': 'true', '#wk-cards [data-plan="vo2"]': 'false' }, `document.getElementById('setup-bike').click(); document.getElementById('wk-more').click()`],
  ['two riders', 'ride.html#try-link', { '#link-name': 'Ada' }, `document.getElementById('link-name').closest('details').open = true`],
  ['your usual week', 'today.html#week', { '[data-kind="lift"][data-day="1"]': 'true', '[data-kind="lift"][data-day="2"]': 'false', '[data-kind="ride"][data-day="2"]': 'true', '#wk-lift-at': '07:30' }, '', `#week-form [type="submit"]`],
  ['dinner', 'dinner.html', { '#x-mushrooms': 'true', '#m-some': 'true', '#m-any': 'false' }],
  ['lifting\'s settings', 'strength.html#settings', { '[name="days"][value="4"]': 'true', '[name="phase"][value="lean"]': 'true', '#short': 'true', '[data-kit="ezBar"]': '20' }, `document.getElementById('kit').open = true`, '', { 'domestique:strength:v2': JSON.stringify({ days: 4, phase: 'lean', short: true, kit: { ezBar: 20 } }) }],
];
/** In-page. A box is told by its id or its own marks, so that a screen drawn anew still has it. */
const EYES = `(() => {
  const OURS = 'atom.field atom.number atom.switch atom.tick atom.pick'.split(' ');
  const key = (e) => e.id ? '#' + e.id : e.localName + Object.entries(e.dataset).filter(([k]) => k !== 'part').map(([k, v]) => '[data-' + k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()) + '="' + v + '"]').join('') + (e.type === 'radio' ? '[name="' + e.name + '"][value="' + e.value + '"]' : '');
  const face = (e) => e.closest('label') ?? e, up = (e) => { const f = e.closest('label.opt') ?? e; return f.checkVisibility({ visibilityProperty: true }) && f.getBoundingClientRect().width > 0; };
  const says = (e) => ['checkbox', 'radio'].includes(e.type) ? String(e.checked) : e.value, all = () => [...document.querySelectorAll('input, select, textarea')].filter((e) => OURS.includes(e.dataset.part) && up(e) && !e.disabled && e.type !== 'password' && e.type !== 'date');
  const name = (e) => (e.getAttribute('aria-label') || face(e).querySelector('b')?.innerText || [...face(e).querySelectorAll('small')].reduce((t, s) => t.replace(s.innerText, ''), face(e).innerText) || e.id).replace(/\\s+/g, ' ').trim().slice(0, 40);
  window.__sets = {
    list: () => all().map((e) => ({ key: key(e), part: e.dataset.part.slice(5), tag: e.localName, type: e.type, group: e.type === 'radio' ? e.name : '', words: name(e), min: e.min, max: e.max })),
    of: (k) => { const e = document.querySelector(k); if (!e) return null; const on = e.type === 'radio' ? [...document.getElementsByName(e.name)].filter((x) => x.checked).length : 1, line = document.getElementById(e.getAttribute('aria-describedby')); return { there: up(e), says: says(e), on, words: name(e), at: document.activeElement === e, wrong: e.getAttribute('aria-invalid') === 'true' && line && line.checkVisibility() ? line.innerText : '' }; },
    all: () => Object.fromEntries(all().map((e) => [key(e), says(e)])),
    where: (k) => { const e = document.querySelector(k), f = e?.closest('label.opt') ?? e; if (!f) return null; f.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = f.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, hit = document.elementFromPoint(x, y); return { x, y, ours: hit === e || Boolean(hit && f.contains(hit)), h: r.height }; },
    to: (k) => { const e = document.querySelector(k); e?.focus(); return Boolean(e) && document.activeElement === e; },
    at: () => { const a = document.activeElement; return !a || a === document.body ? null : { key: key(a), group: a.type === 'radio' ? a.name : '' }; },
    put: (k, v) => { const e = document.querySelector(k); e.focus(); e.value = v; for (const t of ['input', 'change']) e.dispatchEvent(new Event(t, { bubbles: true })); },
  }; return true; })()`;

export const setsScenario = {
  name: 'what is typed, set and picked is what is kept',
  async run(p, base, device, o = {}) {
    if (device && !device.metrics.mobile) return { skipped: 'the same on every size' };
    let late; const cut = new Promise((_, no) => { late = setTimeout(() => no(new Error(`no end after ${MOST_MS / 1000} s, at ${p.doing}`)), MOST_MS); });
    const bad = []; try { return await Promise.race([setsScenario.walk(p, base, o, bad), cut]); } catch (e) { if (!e.found && bad.length) e.message = `${e.message}\nbefore that: ${bad.join('\n')}`; throw e; } finally { clearTimeout(late); }
  },
  /** plant: put into every page once it stands. */
  async walk(p, base, { plant = '', places = PLACES }: { plant?: string; places?: any } = {}, bad = []) {
    const no = (ok, why) => { if (!ok) bad.push(`${p.doing}: ${why}`); return ok; }, met: Loose = {};
    const press = async (key) => { const text = { Enter: '\r', Space: ' ' }[key], ev = { key: key === 'Space' ? ' ' : key, code: key, windowsVirtualKeyCode: CODES[key] }; await p.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...ev, ...(text && { text }) }); await p.send('Input.dispatchKeyEvent', { type: 'keyUp', ...ev }); await wait(40); };
    const ask = (what, ...a) => p.evaluate(`window.__sets.${what}(${a.map((x) => JSON.stringify(x)).join(', ')})`);
    const until = async (look, ok) => { let v; for (let i = 0; i < 25; i += 1) { v = await look(); if (ok(v)) return v; await wait(60); } return v; };
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `if (location.protocol.startsWith('http')) { addEventListener('beforeunload', (e) => e.stopImmediatePropagation()); if (!sessionStorage.getItem('__put')) { sessionStorage.setItem('__put', '1'); localStorage.clear(); for (const [k, v] of Object.entries(${JSON.stringify(KEPT)})) localStorage.setItem(k, v); } if (localStorage.getItem('domestique:strength:warm-up') === '') localStorage.setItem('domestique:strength:warm-up', '1'); }` }); // switched on here, it stays on: run.mts would put an empty one off again (NO_WARM_UP); 1 is one that ended long ago
    const go = async (where, at, further = '') => {
      const url = `${base}${at}`; p.doing = where;
      if ((await p.evaluate('window.__old = 1, location.href')).split('#')[0] === url.split('#')[0]) { await p.evaluate(`history.replaceState(null, '', ${JSON.stringify(url)})`); await p.send('Page.reload'); } else await p.go(url);
      await p.waitFor(`!window.__old && document.readyState === 'complete' && document.querySelectorAll('input, button').length > 0`, where); await wait(400);
      await p.evaluate(`for (const d of document.querySelectorAll('.settings details')) d.open = true; ${further}; ${plant}; ${EYES}`); await wait(further ? 400 : 100);
    };
    /** Pressed where it is drawn, as a finger would. */
    const tap = async (k) => { const at = await ask('where', k); if (!no(at, 'is not there to press') || !no(at.ours, 'something else lies on it')) return false; for (const type of ['mousePressed', 'mouseReleased']) await p.send('Input.dispatchMouseEvent', { type, x: at.x, y: at.y, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1 }); await wait(40); return true; };
    const type = async (k, v) => { await ask('to', k); await p.evaluate(`document.activeElement.select?.()`); await p.send('Input.insertText', { text: v }); await press('Enter'); await p.evaluate(`document.activeElement?.blur?.()`); await wait(30); };
    for (const [where, at, before, further, save, kept] of places) {
      if (kept) { await p.go(`${base}devices.html`); await p.evaluate(`for (const [k, v] of Object.entries(${JSON.stringify(kept)})) localStorage.setItem(k, v)`); } // here: with a plan, the usual week asks less
      await go(where, at, further);
      for (const [k, v] of Object.entries(before)) { p.doing = `${where}, saved before this version`; const now = await ask('of', k); no(now?.says === v, `${k} was ${v}, and the screen says ${now?.says}`); }
      const groups = new Set(), set: Loose = {};
      const here = await ask('list'); no(here.length, 'nothing to type in, set or pick is on the screen');
      for (const b of here) {
        p.doing = `${where}, "${b.words}"`; met[b.part] = (met[b.part] ?? 0) + 1;
        const was = await ask('of', b.key); if (!was?.there) { (met.gone ??= []).push(b.key); continue; } // another choice took it off the screen
        if (b.type === 'checkbox') {
          if (await tap(b.key)) { const now = await until(() => ask('of', b.key), (s) => s?.says !== was.says); no(now?.says !== was.says, 'pressed, and it stays as it was'); no(now?.words.replace(/^[^\p{L}\d]+/u, '') === was.words.replace(/^[^\p{L}\d]+/u, ''), `its words change with its state: "${was.words}", "${now?.words}"`); }
          await ask('to', b.key); await press('Space'); const back = await until(() => ask('of', b.key), (s) => s?.says === was.says); no(back?.says === was.says && back.at, back?.at ? 'Space doesn\'t turn it back' : 'the place is lost after Space'); if (!b.key.includes('data-lab')) await press('Space'); // an experiment left off takes the boxes under it away
          set[b.key] = (await ask('of', b.key))?.says;
        } else if (b.type === 'radio') {
          if (groups.has(b.group)) continue; groups.add(b.group);
          const all = (await ask('list')).filter((x) => x.group === b.group); p.doing = `${where}, the group "${b.group}"`; met.groups = (met.groups ?? 0) + 1;
          const on = async () => (await Promise.all(all.map((x) => ask('of', x.key)))).findIndex((s) => s?.says === 'true');
          const start = Math.max(0, await on()); await ask('to', all[start].key); await press('ArrowRight'); const next = (start + 1) % all.length;
          const moved = await until(on, (i) => i === next); no(moved === next, 'the arrow doesn\'t pick the next one'); const stands = await ask('of', all[next].key); no(stands?.on === 1, `${stands?.on} are picked at once`); no(stands?.at, 'the place is lost after an arrow');
          await press('Tab'); no((await ask('at'))?.group !== b.group, 'Tab stays in the group');
          const last = all[(next + 1) % all.length]; if (further?.includes('wk-more')) await p.evaluate(`if (document.body.dataset.wk !== 'open') document.getElementById('wk-more').click()`);
          if (await tap(last.key)) { const now = await until(() => ask('of', last.key), (s) => s?.says === 'true'); no(now?.says === 'true' && now.on === 1, 'pressed, and it isn\'t the one that is picked');
            let end = last; if (all.length === 2 && at.startsWith('strength')) { await ask('to', last.key); await press('ArrowRight'); end = all[next]; } // of two, the last is the one it began with: one not kept would look right (elsewhere such a pair changes the numbers beside it)
            set[end.key] = 'true'; }
        } else if (b.tag === 'select') { const other = await p.evaluate(`[...document.querySelector(${JSON.stringify(b.key)}).options].map((o) => o.value).find((v) => v !== ${JSON.stringify(was.says)} && v !== 'off')`); await ask('put', b.key, other); no((await ask('of', b.key)).says === other, `set to ${other}, and it says something else`);
        } else if (b.part === 'number') {
          const from = (await ask('of', b.key)).says; await type(b.key, String(Number(b.max) * 10 + 9)); const now = await until(() => ask('of', b.key), (s) => s?.wrong); no(now?.says === from, `${Number(b.max) * 10 + 9} can't be, and it says ${now?.says}, not ${from}`); no(now?.wrong, 'says nothing about a number that can\'t be');
          const to = String((from === '' ? Number(b.min) : Number(from)) + (Number(from) + 1 <= Number(b.max) && b.key !== '#band-low' ? (b.key === '#cue-sec' ? 5 : 1) : -1)); await type(b.key, to); const then = await ask('of', b.key); if (!['#auto-lap', '#cue-sec'].includes(b.key)) set[b.key] = to; /* those two have a unit and a switch that change them */ no(then?.says === to && !then.wrong, `${to} is fine, and it says ${then?.says}${then?.wrong ? ` and "${then.wrong}"` : ''}`);
        } else if (b.type === 'time') { await ask('put', b.key, '18:45'); } else { await type(b.key, 'Grace'); const now = (await ask('of', b.key)).says; no(now === 'Grace', `"Grace" is typed, and it says "${now}"`); }
      }
      p.doing = `${where}, loaded anew`; await ask('at'); const left = await ask('all'); for (const [k, v] of Object.entries(set)) if (k in left) no(left[k] === v, `${k} said ${v}, and went back to ${left[k]} by itself`);
      if (save) { await p.evaluate(`document.querySelector(${JSON.stringify(save)}).click()`); await wait(300); }
      await go(where, at, further); const again = await ask('all');
      for (const [k, v] of Object.entries(left)) if (k !== '#icu-athlete') no( // kept when he presses Connect
        again[k] === v, `${k} said ${v}, and after loading it says ${again[k]}`);
    }
    if (places === PLACES) for (const [part, least] of Object.entries({ number: 9, switch: 8, pick: 30, field: 5, tick: 8, groups: 5 })) if ((met[part] ?? 0) < least) bad.push(`only ${met[part] ?? 0} of ${part} met, ${least} before: does a screen no longer show what it did?`);
    if (bad.length) throw Object.assign(new Error(bad.join('\n')), { found: true });
    return met;
  },
};
