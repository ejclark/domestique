/**
 * Added to the lifting page by the laptop's own server (serve.mjs, ADR 0075); the public site never has it. Two jobs, and
 * neither touches the workout: bring a change in when it can't get in the way, and copy the lifts to the laptop's disk.
 *
 * A real workout is done on the version it began with: a change waits for the start screen. In practice a change to the looks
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

/** The start screen, or a rest with nobody talking and nothing open over it. @param {boolean} [rests] a rest will do */
function free(rests = true) {
  if (document.body.dataset.sheet || document.querySelector('.st-sheet:not([hidden])')) return false;
  if (!$('pick').hidden) return true;
  if (!rests) return false;
  if ($('live').hidden || $('live').dataset.screen !== 'rest' || !$('demo-tag').hidden) return false;
  return $('buddy-bar').hidden || !['hearing', 'thinking', 'talking', 'feedback'].includes($('buddy-bar').dataset.state);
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

/** M: the microphone off and on. The buttons go on working. */
const deaf = () => !$('buddy-bar').hidden && $('buddy-mic').dataset.state === 'off';
addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() !== 'm' || e.metaKey || e.ctrlKey || e.altKey || e.repeat || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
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
    if (!$('pick').hidden) break;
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
      if (n.changed.length && !js.length && (practice || !$('pick').hidden)) restyle(n.changed, n.version);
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

// On a laptop the start screen is one screen that doesn't scroll, and the way to sign in is at the page's foot (strength-start.css): here it stands beside the app's name
document.head.append(Object.assign(document.createElement('style'), { textContent: `@media (orientation: landscape) { html:has(.st-lift #pick:not([hidden], [data-more="true"], [data-open="true"])) body.st-lift > p[data-home] {
  position: fixed; top: 14px; left: 140px; z-index: 5; width: auto; margin: 0;
  & a { min-height: 40px; padding: 2px 9px; gap: 6px; } & svg { width: 20px; } & a[data-state="out"] svg { display: none; }
} }` }));
if (practice) {
  const tag = Object.assign(document.createElement('p'), { id: 'practice', textContent: 'Practice: nothing is saved' });
  tag.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99;margin:0;padding:4px 10px;border-radius:8px;font-size:14px;pointer-events:none;background:var(--panel-solid);color:var(--text)';
  document.body.append(tag);
  document.head.append(Object.assign(document.createElement('style'), { textContent: 'body:has(:is(#live, #summary):not([hidden])) > #practice { display: none } #sum-title::before { content: "Practice: nothing is saved"; display: block; font: 600 15px/1.6 var(--font-text); letter-spacing: 0; color: var(--muted) }' })); // it would sit on a button there, and on the coach's words at the end
}
follow();
try {
  saved = await import('/src/saved.js');
  back();
  copy();
} catch (err) {
  console.error('local: the page is broken for now', err);
}
