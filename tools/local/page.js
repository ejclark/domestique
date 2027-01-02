/**
 * Added to the lifting page by the laptop's own server (serve.mjs, ADR 0075); the public site never has it. Two jobs, and
 * neither touches the workout: bring a change in when it can't get in the way, and copy the lifts to the laptop's disk.
 *
 * A real workout is done on the version it began with: a change waits for the start screen. Only its looks (style sheets, nothing
 * that counts, times or saves) come in at a rest, and one press brings the old ones back (`newLook`). In practice a change to the looks
 * goes straight in; anything else needs the page loaded again, so it waits for a rest, for the workout to be written down
 * (open-lift.js, every 2 seconds), and then goes back into it by the page's own Resume.
 */
const meta = document.querySelector('meta[name="local-mark"]');
const mark = meta.content;
const practice = Boolean(document.querySelector('meta[name="local-practice"]'));
const BACK = 'domestique:local-back';
const $ = (id) => document.getElementById(id);
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
const ask = (path, body, signal) => fetch(path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-coach-laptop': mark }, body: JSON.stringify(body), signal });

/** On the start screen with no workout on: one that was left for it goes on behind it (src/strength/places.js), and is still a workout. */
const atStart = () => !$('pick').hidden && $('pick').dataset.going !== 'true';

/** The start screen, or a rest with nobody talking and nothing open over it. @param {boolean} [rests] a rest will do */
function free(rests = true) {
  if (document.querySelector('.st-sheet:not([hidden])')) return false;
  if (!$('pick').hidden) return atStart();
  if (!rests) return false;
  if ($('live').hidden || $('live').dataset.screen !== 'rest' || !$('demo-tag').hidden) return false;
  return $('buddy-bar').hidden || !['hearing', 'thinking', 'talking'].includes($('buddy-bar').dataset.state);
}

function note(text) {
  let n = $('local-note');
  if (!text) return void n?.remove();
  if (!n) {
    n = Object.assign(document.createElement('p'), { id: 'local-note' });
    n.setAttribute('role', 'status');
    n.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99;margin:0;padding:6px 12px;border-radius:8px;font-size:16px;pointer-events:none;background:var(--panel-solid);color:var(--text)';
    document.body.append(n);
  }
  n.textContent = text;
}

/** New looks, with nothing loaded again: the old sheet goes once the new one is in. */
function restyle(paths, version) {
  for (const link of document.querySelectorAll('link[rel="stylesheet"]')) {
    const at = new URL(link.href);
    if (at.origin !== location.origin || !paths.includes(at.pathname.slice(1))) continue;
    const fresh = link.cloneNode();
    fresh.href = `${at.pathname}?v=${version}`;
    fresh.onload = () => link.remove();
    fresh.onerror = () => fresh.remove();
    link.after(fresh);
  }
}

/* ---------- new looks in a real workout: at a rest, tried before they stay, and one press to undo ---------- */

/** What a screen can't do without. Shown before and gone after: the new look is wrong. */
const NEEDED = { rest: ['clock', 'next', 'wait', 'skip', 'set-was', 'buddy-bar', 'ask', 'finish'], set: ['label', 'exercise', 'target', 'buddy-bar'] };
const look = { began: new Map(), now: new Map(), refused: false, button: null };

/** On the screen, whole, and, for a button, not under something else. */
function there(id) {
  const e = $(id);
  if (!e?.checkVisibility?.({ opacityProperty: true, visibilityProperty: true })) return false;
  const r = e.getBoundingClientRect();
  if (!r.width || !r.height || r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) return false;
  if (e.tagName !== 'BUTTON') return true;
  const on = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return Boolean(on && (e.contains(on) || on.contains(e)));
}
const shown = () => (NEEDED[$('live').dataset.screen] ?? []).filter(there);

/** The looks this workout began with. They never left the page, so nothing is asked of the server. */
function oldLook(why = '') {
  afterwards([...look.now.keys()]);
  for (const link of look.now.values()) link.remove();
  for (const link of look.began.values()) if (link.sheet) link.sheet.disabled = false;
  look.now.clear();
  look.began.clear();
  look.button?.remove();
  look.button = null;
  look.refused = true;
  if (why) { note(why); setTimeout(() => note(''), 8000); }
}

/** Turned down in this workout, it still comes in once that is over, as every change does. @param {string[]} paths */
async function afterwards(paths) {
  while (!atStart()) await pause(500);
  look.refused = false;
  restyle(paths, Date.now());
}

/** One sheet beside the old one, which is only switched off. @returns {Promise<boolean>} */
function beside(path, version) {
  const from = look.now.get(path) ?? [...document.querySelectorAll('link[rel="stylesheet"]')].find((l) => { const at = new URL(l.href); return at.origin === location.origin && at.pathname.slice(1) === path; });
  if (!from) return Promise.resolve(true); // this page doesn't use it
  const fresh = from.cloneNode();
  fresh.href = `/${path}?v=${version}`;
  return new Promise((ok) => {
    fresh.onload = () => {
      if (look.now.has(path)) from.remove(); else { look.began.set(path, from); from.sheet.disabled = true; }
      look.now.set(path, fresh);
      ok(true);
    };
    fresh.onerror = () => { fresh.remove(); ok(false); };
    from.after(fresh);
  });
}

let looks = null; // what waits for the next rest: { paths, version }
/** Nothing but looks changed while a real workout is on: in at the next rest. More of them meanwhile come in together, once. @param {string[]} paths @param {number} version */
async function newLook(paths, version) {
  if (looks) return void Object.assign(looks, { paths: [...new Set([...looks.paths, ...paths])], version });
  looks = { paths, version };
  while (!free()) await pause(200);
  const now = { ...looks };
  try { await tryLook(now.paths, now.version); } finally {
    const more = looks.version > now.version ? looks : null; // came while this one was being looked at
    looks = null;
    if (more) { await pause(1000); newLook(more.paths, more.version); }
  }
}

/** It stays if what the screen needs is still there after it. */
async function tryLook(paths, version) {
  if (atStart()) return void restyle(paths, version);
  if (owed) return; // code waits as well, and the two may need each other: both come in on the start screen
  if (look.refused) return void (await afterwards(paths));
  const before = shown();
  const all = await Promise.all(paths.map((p) => beside(p, version)));
  await pause(400); // what fades is done
  if (!all.every(Boolean) || !before.every((id) => there(id) || $(id).hidden || $('live').dataset.screen !== 'rest')) return void oldLook('A new look hid something, so the old one is back.');
  if (!look.now.size || look.button) return;
  look.button = Object.assign(document.createElement('button'), { id: 'old-look', type: 'button', textContent: 'Old look back' });
  look.button.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99;min-height:44px;padding:6px 14px;border:1px solid;border-radius:8px;font-size:16px;background:var(--panel-solid);color:var(--text)';
  look.button.addEventListener('click', () => oldLook());
  document.body.append(look.button);
  watchLook();
}

/** While a new look is on: its first set is looked at too, the button stays off the sets, and the start screen settles it. */
async function watchLook() {
  let sets = 0;
  for (let was = 'rest'; look.now.size; await pause(250)) {
    if (atStart()) {
      for (const link of look.began.values()) link.remove();
      look.began.clear();
      look.now.clear();
      look.button?.remove();
      look.button = null;
      return;
    }
    const is = $('live').dataset.screen;
    if (look.button) look.button.hidden = is === 'set'; // O works there
    if (is === 'set' && was !== 'set' && (sets += 1) === 1) {
      await pause(700);
      if ($('live').dataset.screen === 'set' && !['label', 'target'].every(there)) oldLook('A new look hid something, so the old one is back.');
    }
    was = is;
  }
}

/** M: the microphone off and on. O: the old look back. The buttons go on working. */
const deaf = () => !$('buddy-bar').hidden && $('buddy-mic').dataset.state === 'off';
addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (!['m', 'o'].includes(key) || e.metaKey || e.ctrlKey || e.altKey || e.repeat || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  if (key === 'o') return void (look.now.size && oldLook());
  if (!$('buddy-bar').hidden && $('live').hidden === false) $('buddy-mic').click();
});

let owed = false;
let rests = practice;
/** @param {{now?: boolean}} [o] now: the server is a new one and answers this page no more, so a rest has to do */
async function reload({ now = false } = {}) {
  rests ||= now;
  if (owed) return;
  owed = true;
  if (rests) note('A change is ready. It comes in at your next rest.');
  for (;;) {
    while (!free(rests)) await pause(200);
    if (atStart()) break;
    const from = Date.now(); // written down since now, so the last tap is in it
    while (Date.now() - from < 5000 && free() && !(open()?.savedAt >= from)) await pause(50);
    if (free() && open()?.savedAt >= from) {
      sessionStorage.setItem(BACK, deaf() ? 'mic off' : 'mic on');
      break;
    }
  }
  globalThis.localReload = true; // no "leave the workout?" (serve.mjs)
  location.reload();
}

let saved = null;
const open = () => { try { return JSON.parse(saved?.phone.getItem(saved.K.liftOpen)); } catch { return null; } };

/** Back into the workout this script took the page out of, by the page's own button. */
async function back() {
  if (!sessionStorage.getItem(BACK)) return;
  for (let i = 0; i < 100 && document.documentElement.dataset.ready !== 'strength'; i += 1) await pause(50);
  if (document.documentElement.dataset.ready !== 'strength') return; // it didn't start: the next change tries again, and the workout is still written down
  const mic = sessionStorage.getItem(BACK);
  sessionStorage.removeItem(BACK);
  if ($('open-lift').hidden) return;
  $('open-go').click();
  if (mic === 'mic off' && !$('buddy-bar').hidden) $('buddy-mic').click(); // off stays off
}

async function follow() {
  let version = Number(meta.dataset.version);
  for (;;) {
    try {
      const res = await ask('/local/changes', { version });
      if (res.status === 403) return void reload({ now: true }); // the server was started again, and has a new mark
      const n = await res.json();
      n.changed = n.changed.filter((p) => !p.startsWith('docs/')); // the big screen's pictures (docs/picks/) are nothing to a workout
      const js = n.changed.filter((p) => !p.endsWith('.css'));
      if (n.changed.length && !js.length && (practice || atStart())) restyle(n.changed, n.version);
      else if (n.changed.length && !js.length && !owed) newLook(n.changed, n.version);
      else if (n.changed.length) reload();
      version = n.version;
    } catch {
      await pause(1000); // the server is off: the workout goes on, and this waits for it
    }
  }
}

/** Every lift, and the one under way, onto the laptop's disk; again whenever one is saved, and every few seconds for the open one. */
async function copy() {
  const rows = saved.records('lift');
  let had = '';
  let last = '';
  let all = true;
  addEventListener('domestique:kept', () => { all = true; });
  for (;;) {
    const whole = all; // a lift saved while this copy is on its way sets it again, for the next one
    all = false;
    try {
      const lifts = whole && rows ? await rows.all() : [];
      const now = saved.phone.getItem(saved.K.liftOpen) ?? '';
      const send = JSON.stringify(lifts);
      if ((whole && send !== had) || (now && now !== last)) {
        const res = await ask('/local/keep', { lifts, open: now ? JSON.parse(now) : null });
        if (!res.ok) throw new Error(String(res.status));
        if (whole) had = send;
        last = now;
      }
    } catch { all ||= whole; /* tried again */ }
    await pause(5000);
  }
}

// On a laptop the start screen is one screen that doesn't scroll, and the way to sign in is at the page's foot (strength-start.css): here it stands at the foot, under the lifter, who makes room for it; the line about the phone has the same place, and goes first
document.head.append(Object.assign(document.createElement('style'), { textContent: `@media (orientation: landscape) { html:has(.st-lift #pick:not([hidden], [data-more="true"], [data-open="true"])) body.st-lift > p[data-home] {
  position: fixed; bottom: 12px; left: 50%; translate: -50%; z-index: 5; width: auto; margin: 0;
  & a { min-height: 40px; padding: 2px 9px; gap: 6px; } & svg { width: 20px; } & a[data-state="out"] svg { display: none; }
}
body.st-lift:has(#follow:not([hidden])) > p[data-home] { display: none; }
body.st-lift:has(> p[data-home] a) #pick:not([data-more="true"], [data-open="true"]) { & > .st-day-map { align-self: start; margin-top: 82px; } & .st-day-fig img { height: min(330px, calc(100 * var(--dvh, 1dvh) - 164px)); } } }` }));
if (practice) {
  const tag = Object.assign(document.createElement('p'), { id: 'practice', textContent: 'Practice: nothing is saved' });
  tag.style.cssText = 'position:fixed;left:50%;top:4px;translate:-50%;z-index:99;margin:0;padding:3px 10px;border-radius:8px;font-size:14px;pointer-events:none;background:var(--panel-solid);color:var(--text)';
  document.body.append(tag);
  document.head.append(Object.assign(document.createElement('style'), { textContent: 'body:has(:is(#live, #summary):not([hidden])) > #practice { display: none } #summary:not([data-scene="true"]) > #sum-title::before { content: "Practice: nothing is saved"; display: block; font: 600 15px/1.6 var(--font-text); letter-spacing: 0; color: var(--muted) } #summary[data-scene="true"] #sum-at::after { content: "Practice: nothing is saved"; display: block; margin-top: 3px; font: 600 14px/1.2 var(--font-text) }' })); // it would sit on a button there, and on the coach's words at the end
}
if (meta.dataset.behind !== undefined) { // on the start screen only: nobody can walk to the laptop in a workout
  const n = Object.assign(document.createElement('p'), { id: 'local-behind', textContent: 'This update needs a fresh start: in the Terminal window, press Control and C, then start it again.' });
  n.style.cssText = 'position:sticky;top:0;z-index:98;margin:0;padding:10px 16px;font-size:18px;background:var(--panel-solid);color:var(--text)';
  $('pick').prepend(n);
}
follow();
try {
  saved = { ...await import('/src/saved.js'), ...await import('/src/saved-keys.js') };
  back();
  copy();
} catch (err) {
  console.error('local: the page is broken for now', err);
}
