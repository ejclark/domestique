/**
 * Keeping an open page up to date (ADR 0051): a phone keeps a page open for days, running the version it loaded.
 *
 * Coming back to the app, or opening it, picks up a newer version by itself: the page reloads if nothing would be lost
 * and the rider hasn't touched it yet. Any other time a newer version shows as a button, "New version ready",
 * so a page never changes under a finger. During a ride or a lift, practice ones too, nothing shows and nothing
 * reloads; the page looks again the moment it ends.
 *
 * Why Eric's phone stayed silent on Dec 22: a look during a practice ride was skipped and nothing looked when it ended;
 * a look that failed (a phone waking has no signal for a second) waited three minutes for the next; and the version
 * said to be running was read from the site, not from the page, so an old page could take itself for the new one.
 */
export const LOOK_MS = 180000;
/** A look that failed is tried again this soon. */
export const RETRY_MS = [3000, 12000, 30000];
/** A version found later than this after coming back is offered, not taken: the rider is reading by now. */
export const BACK_MS = 5000;
const TRIED = 'domestique:updated-to';

/** The commit this very page was built from: the build stamps it on its style sheets (build-site.sh); 'dev' from source. @param {Document} doc */
export function pageBuild(doc) {
  const href = doc.querySelector?.('link[rel="stylesheet"][href*="?v="]')?.getAttribute('href') ?? '';
  return /\?v=([0-9a-f]+)/.exec(href)?.[1] ?? 'dev';
}

/** "b763aa4 2026-12-22T16:22Z" -> its commit. @param {string|null} version version.json's text */
const commitOf = (version) => (version ?? '').split(' ')[0];

/**
 * What to do about the version now live.
 * @param {{running: string, live: string|null, active: boolean, back: boolean, held: boolean, tried: string|null}} s
 *   running, live: commits; active: a ride or lift is on; back: the app was just opened or came back, untouched;
 *   held: something here would be lost (a stopped ride, connected sensors, a form); tried: the version last reloaded for
 * @returns {'nothing'|'offer'|'reload'}
 */
export function updateStep({ running, live, active, back, held, tried }) {
  if (active || !live || running === 'dev' || live === running) return 'nothing';
  return back && !held && tried !== live ? 'reload' : 'offer'; // reloaded for it once already: the site still hands out the old page, so don't go round
}

/** The build in words a person can read out: "Build b763aa4 · Dec 22, 10:22 AM". The time shows only for the version live now. */
export function buildLine(running, version, { locale, timeZone } = {}) {
  const at = commitOf(version) === running ? Date.parse((version ?? '').split(' ')[1] ?? '') : NaN;
  const when = Number.isFinite(at) ? ` \u00b7 ${new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone }).format(at)}` : '';
  return `Build ${running}${when}`;
}

/** Is the rider in the middle of typing or answering something? */
const answering = (doc) => Boolean(doc.querySelector?.('dialog[open]')) || /^(INPUT|TEXTAREA|SELECT)$/.test(doc.activeElement?.tagName ?? '');

/**
 * @param {{isActive?: () => boolean, isHeld?: () => boolean, fetchImpl?: typeof fetch, doc?: Document, win?: Window, storage?: Storage, reload?: () => void, later?: typeof setTimeout, clock?: () => number}} o
 *   isActive: a ride or lift is on; isHeld: this page holds something a reload would lose
 * @returns {{look: () => Promise<void>, opened: Promise<void>}} look: call it when a ride or lift ends
 */
export function setupUpdateNote({ isActive = () => false, isHeld = () => false, fetchImpl = (...a) => fetch(...a), doc = document, win = globalThis, storage = globalThis.sessionStorage, reload = () => location.reload(), later = setTimeout, clock = Date.now } = {}) {
  const running = pageBuild(doc);
  const btn = doc.getElementById('update-note');
  let version = null; // version.json's text, once read
  let backAt = null; // when the rider came back, until they touch the page
  let tries = 0;
  const show = () => {
    for (const el of doc.querySelectorAll?.('[data-build]') ?? []) el.textContent = buildLine(running, version);
  };
  const act = () => {
    const live = commitOf(version) || null;
    const back = backAt !== null && clock() - backAt < BACK_MS;
    const step = updateStep({ running, live, active: isActive(), back, held: isHeld() || answering(doc), tried: storage?.getItem(TRIED) ?? null });
    btn.hidden = step !== 'offer';
    if (step !== 'reload') return;
    storage?.setItem(TRIED, live);
    reload();
  };
  const look = async () => {
    if (doc.hidden || isActive()) return act();
    try {
      const res = await fetchImpl('version.json', { cache: 'no-store' });
      if (!res.ok) throw new Error(String(res.status));
      version = (await res.json()).version ?? null;
      tries = 0;
      show();
    } catch {
      if (tries < RETRY_MS.length) later(look, RETRY_MS[tries++]); // no signal yet; after these, the next regular look
    }
    act();
  };
  const back = () => {
    if (doc.hidden) return undefined;
    backAt = clock();
    tries = 0;
    return look();
  };
  btn.addEventListener('click', () => {
    btn.textContent = 'Updating…';
    reload();
  });
  doc.addEventListener('visibilitychange', back);
  doc.addEventListener('pointerdown', () => { backAt = null; }, { capture: true, passive: true });
  win.addEventListener?.('pageshow', (e) => { if (e.persisted) back(); });
  win.addEventListener?.('online', look);
  setInterval(look, LOOK_MS);
  show();
  return { look, opened: back() };
}
