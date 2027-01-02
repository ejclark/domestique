/**
 * Keeping an open page up to date (ADR 0051): a phone keeps a page open for days, running the version it loaded.
 *
 * Coming back to the app, or opening it, picks up a newer version by itself: the page reloads if nothing would be lost
 * and the rider hasn't touched it yet. Any other time a newer version shows as a button, "New version ready",
 * so a page never changes under a finger. During a ride or a lift, practice ones too, nothing shows and nothing
 * reloads; the page looks again the moment it ends. The one exception is a ride its rider has paused: a newer version is
 * offered there once every file of it has been fetched, and the ride comes back to the same second (swap.ts, ADR 0061).
 * While he rides, Pause, which is where it is taken, says that one waits. No sound: nothing is wanted of him now, and a
 * sound for that is one he learns to ignore (Eric, Dec 22: "listen to the research on that one"). The coach says it once he pauses.
 *
 * Why Eric's phone stayed silent on Dec 22: a look during a practice ride was skipped and nothing looked when it ended;
 * a look that failed (a phone waking has no signal for a second) waited three minutes for the next; and the version
 * said to be running was read from the site, not from the page, so an old page could take itself for the new one.
 */
import { tab } from './saved.ts';
import { K } from './saved-keys.ts';

export const LOOK_MS = 180000;
/** A look that failed is tried again this soon. */
export const RETRY_MS = [3000, 12000, 30000];
/** A version found later than this after coming back is offered, not taken: the rider is reading by now. */
export const BACK_MS = 5000;
/** Over a pause it looks this often: a fix may be on its way. */
export const PAUSED_LOOK_MS = 10000;
/** Riding, a fix may be on its way too: one small file asked for this often, and a new version's files once. */
export const RIDING_LOOK_MS = 30000;
/** News in the button's place stands this long before a newer version may take it. */
export const NEWS_MS = 8000;
const TRIED = K.updatedTo;

/** The commit this very page was built from: the build stamps it on its style sheets (build-site.sh); 'dev' from source. */
export function pageBuild(doc: Document) {
  const href = doc.querySelector?.('link[rel="stylesheet"][href*="?v="]')?.getAttribute('href') ?? '';
  return /\?v=([0-9a-f]+)/.exec(href)?.[1] ?? 'dev';
}

/** "b763aa4 2026-12-22T16:22Z" -> its commit. @param version version.json's text */
const commitOf = (version: string|null) => (version ?? '').split(' ')[0];

/**
 * What to do about the version now live.
 * @param s
 *   running, live: commits; active: a ride or lift is on; paused: the rider has paused it; whole: every file of the live version is there; back: the app was just opened or came back, untouched;
 *   held: something here would be lost (a stopped ride, connected sensors, a form); tried: the version last reloaded for
 * */
export function updateStep({ running, live, active, paused = false, whole = false, back, held, tried }: {running: string, live: string|null, active: boolean, paused?: boolean, whole?: boolean, back: boolean, held: boolean, tried: string|null}): 'nothing'|'offer'|'reload' {
  if (!live || running === 'dev' || live === running) return 'nothing';
  if (active) return paused && whole ? 'offer' : 'nothing';
  return back && !held && tried !== live ? 'reload' : 'offer'; // reloaded for it once already: the site still hands out the old page, so don't go round
}

/** The build in words a person can read out: "Build b763aa4 · Dec 22, 10:22 AM". The time shows only for the version live now. */
export function buildLine(running, version, { locale, timeZone }: { locale?: any; timeZone?: any } = {}) {
  const at = commitOf(version) === running ? Date.parse((version ?? '').split(' ')[1] ?? '') : NaN;
  const when = Number.isFinite(at) ? ` \u00b7 ${new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone }).format(at)}` : '';
  return `Build ${running}${when}`;
}

/** The build, everywhere the page says which one it is. */
function showBuild(doc: Document, line: string) {
  for (const el of doc.querySelectorAll?.('[data-build]') ?? []) el.textContent = line;
}

/** Is the rider in the middle of typing or answering something? */
const answering = (doc) => Boolean(doc.querySelector?.('dialog[open]')) || /^(INPUT|TEXTAREA|SELECT)$/.test(doc.activeElement?.tagName ?? '');

/**
 * @typedef {{isPaused: () => boolean, canLeave?: () => boolean, onReady?: (on: boolean) => void, whole: (sha: string) => Promise<boolean>, goesOn?: (told: object) => boolean, words: () => [string, string], onOffer: () => void, onTake: (by: 'tap'|'voice') => boolean}} PauseHooks
 *   for a ride that can be left and come back to (swap.ts). canLeave: is this one such a ride; onReady: a newer version waits for the next pause, or no longer does; whole: is every file of this version there; goesOn: can it carry this ride (form.ts), or does it wait for the end; words: for the button;
 *   onOffer: a version is offered, once each; onTake: put the ride away and load the page again, or false when it can't
 * @param o
 *   place: who decides when it shows, on a page with other notes (src/kit/say/notes.ts); without it, it is there when it is wanted
 *   isActive: a ride or lift is on; isHeld: this page holds something a reload would lose
 * @returns look: call it when a ride
 *   or lift ends, pauses or goes on; take: the offer over a pause, accepted (false with none up); stay: the ride went on before the page had loaded again; tell: news in its place, until a tap or Resume
 */
export type PauseHooks = {isPaused: () => boolean, canLeave?: () => boolean, onReady?: (on: boolean) => void, whole: (sha: string) => Promise<boolean>, goesOn?: (told: Loose) => boolean, words: () => [string, string], onOffer: () => void, onTake: (by: 'tap'|'voice') => boolean};
export function setupUpdateNote({ isActive = () => false, pause = null, isHeld = () => false, fetchImpl = (...a: Parameters<typeof fetch>) => fetch(...a), doc = document, win = globalThis, storage = tab, reload = () => location.reload(), later = setTimeout, clock = Date.now, place = (b) => { doc.getElementById('update-note').hidden = !b; } }: {isActive?: () => boolean, pause?: PauseHooks|null, isHeld?: () => boolean, fetchImpl?: typeof fetch, doc?: Document, win?: Pick<Window, 'addEventListener'>, storage?: KeepsShelf, reload?: () => void, later?: typeof setTimeout, clock?: () => number, place?: (btn: HTMLElement|null, o: {asked: boolean}) => void} = {}): {look: () => Promise<void>, opened: Promise<void>, take: (by: 'tap'|'voice') => boolean, stay: () => void, tell: (words: [string, string]) => void} {
  const running = pageBuild(doc);
  const btn = doc.getElementById('update-note');
  let version = null; // version.json's text, once read
  let backAt = null; // when the rider came back, until they touch the page
  let tries = 0;
  const plain = btn.textContent;
  let up = false; // on offer, whether or not another note stands before it
  const stand = (on, now = false) => { up = on; place(on ? btn : null, { asked: now }); };
  let over = false; // a paused ride is on the screen
  let whole = null; // the last version known to be all there
  let walk = null; // the one being fetched: { live, done }, one at a time, or a slow signal carries several
  let offered = null; // the last one offered over a pause
  let news = null; // said in the button's place: { words, at }
  let taken = false;
  let marked = false; // the ride's screen says that one waits for a pause
  const paused = () => Boolean(pause && isActive() && pause.isPaused());
  const riding = () => Boolean(pause && isActive() && !pause.isPaused() && (pause.canLeave?.() ?? true));
  /** Over a pause: a bold line with a smaller one under it. */
  const put = ([bold, line]: [string, string]) => {
    const small = doc.createElement('small');
    small.textContent = line;
    btn.replaceChildren(bold, ' ', small); // the space keeps a screen reader from running them together
  };
  const show = () => showBuild(doc, buildLine(running, version));
  const act = () => {
    const live = commitOf(version); // '' before it was read
    const back = backAt !== null && clock() - backAt < BACK_MS;
    if (taken) return;
    if (over !== paused()) {
      over = !over;
      if (!over) [news, btn.textContent] = [null, plain];
    }
    const step = updateStep({ running, live, active: isActive(), paused: over, whole: whole === live, back, held: isHeld() || answering(doc), tried: storage?.getItem(TRIED) ?? null });
    const fresh = over && step === 'offer' && offered !== live && !(news && clock() - news.at < NEWS_MS);
    if (fresh) [news, offered] = [null, live];
    const on = step === 'offer' || Boolean(news);
    if (over && on) put(news?.words ?? pause.words());
    stand(on, Boolean(news) || fresh); // what the coach is saying at this moment is what shows
    if (fresh) pause.onOffer();
    tellRider(live);
    if (step !== 'reload') return;
    storage?.setItem(TRIED, live);
    reload();
  };
  /** Riding: nothing to answer and nothing in the way, only a mark. */
  const tellRider = (live: string|null) => {
    const ready = Boolean(pause && isActive() && live && live !== running && running !== 'dev' && whole === live);
    if (ready !== marked) pause?.onReady?.(marked = ready);
  };
  const look = async () => {
    if (doc.hidden || (isActive() && !paused() && !riding())) return act();
    try {
      const res = await fetchImpl('version.json', { cache: 'no-store' });
      if (!res.ok) throw new Error(String(res.status));
      const told = await res.json();
      version = told.version ?? null;
      tries = 0;
      show();
      const live = commitOf(version);
      if ((paused() || riding()) && live && live !== running && running !== 'dev' && whole !== live && (pause.goesOn?.(told) ?? true)) {
        if (walk?.live !== live) walk = { live, done: pause.whole(live) };
        const mine = walk;
        const all = await mine.done;
        if (walk === mine) walk = null;
        if (all) whole = live;
      }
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
  /** A tap or a word, whichever comes first; the other finds it done. */
  const take = (by) => {
    if (taken || !paused() || !up || offered === null || offered !== whole) return false;
    news = null;
    taken = pause.onTake(by);
    if (taken) put(['Updating…', 'Your ride is kept.']);
    return true;
  };
  const stay = () => {
    taken = false;
    act();
  };
  const tell = (w) => {
    news = w && { words: w, at: clock() };
    act();
  };
  btn.addEventListener('click', () => {
    if (news && paused()) return tell(null); // read: what is under it shows
    if (paused()) return void take('tap');
    btn.textContent = 'Updating…';
    reload();
  });
  doc.addEventListener('visibilitychange', back);
  doc.addEventListener('pointerdown', () => { backAt = null; }, { capture: true, passive: true });
  win.addEventListener?.('pageshow', (e) => { if (e.persisted) back(); });
  win.addEventListener?.('online', look);
  if (pause) setInterval(() => paused() && look(), PAUSED_LOOK_MS);
  if (pause) setInterval(() => riding() && look(), RIDING_LOOK_MS);
  setInterval(look, LOOK_MS);
  show();
  return { look, opened: back(), take, stay, tell };
}
