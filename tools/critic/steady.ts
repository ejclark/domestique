/**
 * The same page, walked twice, gives the same walk (walk.mts). Our clock is turned by hand (tools/rehearse/world.ts), but four things ran on the machine's own: styles that fade and move, what watches for a size, what comes
 * from the disk or the server, and the page's timers while it loaded. On Dec 31 nine walks of one version of the ride page gave eight texts, and a page nobody had changed asked for a paid reader.
 * Here a step of our clock waits for what is under way, and every style moves by our clock.
 */

/** Who watches for a size: whom it tells, and each element with the size it had. */
type Watches = ResizeObserver & { fn: ResizeObserverCallback, on: Map<Element, string> };
/** In the page, before the made-up world: it has to meet the browser's own timers and fetch. */
export function steady() {
  const chan = new MessageChannel(), waits = [], later = window.setTimeout.bind(window), frame = window.requestAnimationFrame.bind(window), real = performance.now.bind(performance);
  chan.port1.onmessage = () => waits.shift()?.();
  const turn = () => new Promise((ok) => { waits.push(ok); chan.port2.postMessage(0); });
  const open = new Set();
  const hold = (p) => { open.add(p); const done = () => open.delete(p); p.then(done, done); return p; };
  const slow = (on, name) => { const own = on?.[name]; if (own) on[name] = function (...a) { return hold(own.apply(this, a)); }; };
  slow(window, 'fetch');
  for (const n of ['json', 'text', 'arrayBuffer', 'blob']) slow(Response.prototype, n);
  for (const n of ['digest', 'sign', 'verify', 'importKey']) slow(window.SubtleCrypto?.prototype, n);
  for (const n of ['open', 'match', 'keys', 'has', 'delete']) slow(window.CacheStorage?.prototype, n);
  for (const n of ['match', 'put', 'add', 'keys']) slow(window.Cache?.prototype, n);
  const ends = (o, ...names) => { open.add(o); const done = () => open.delete(o); for (const n of names) o.addEventListener(n, done); return o; };
  const openDb = IDBFactory.prototype.open, begin = IDBDatabase.prototype.transaction;
  IDBFactory.prototype.open = function (...a) { return ends(openDb.apply(this, a), 'success', 'error', 'blocked'); };
  IDBDatabase.prototype.transaction = function (...a) { return ends(begin.apply(this, a), 'complete', 'error', 'abort'); };

  const moving = new Map(); // a style that moves -> when our clock first saw it
  const endOf = (a) => a.effect?.getComputedTiming().endTime;
  let over = false; // one came to its end, and nobody has heard of it yet
  /** Every style that moves stands where our clock says. */
  const move = () => {
    const now = window.rehearsal.now();
    for (const a of document.getAnimations()) {
      if (!moving.has(a)) { if (a.playState !== 'running') continue; moving.set(a, now); a.pause(); }
      const end = endOf(a), at = (now - moving.get(a)) * Math.abs(a.playbackRate || 1);
      if (Number.isFinite(end) && at >= end) { moving.delete(a); a.finish(); over = true; } else a.currentTime = at;
    }
    for (const a of moving.keys()) if (a.playState === 'idle' || a.playState === 'finished') moving.delete(a);
  };
  // a fade that begins while nobody turns the clock, on loading or after a tap, waits at its beginning: a short one was over before our clock had moved
  const pin = () => { if (window.rehearsal) move(); frame(pin); };
  frame(pin);
  /** Who watches for a size hears of it at our step, not at the machine's next frame: a frame takes 16 ms, and a ride has eight thousand steps. */
  const watched = new Set<Watches>();
  window.ResizeObserver = class {
    declare fn: Watches['fn']; declare on: Watches['on'];
    constructor(fn) { this.fn = fn; this.on = new Map(); watched.add(this); }
    observe(e) { this.on.set(e, ''); }
    unobserve(e) { this.on.delete(e); }
    disconnect() { this.on.clear(); }
  };
  const measure = () => {
    for (const w of watched) {
      const list = [];
      for (const [e, was] of w.on) { const r = e.getBoundingClientRect(), is = `${r.width}x${r.height}`; if (is !== was) { w.on.set(e, is); list.push({ target: e, contentRect: r }); } }
      if (list.length) w.fn(list, w);
    }
  };
  let tapped = false; // what opens on a tap is fetched, read and run: give the machine a moment before our clock goes on
  for (const n of ['click', 'submit']) window.addEventListener(n, () => { tapped = true; Promise.resolve().then(move); turn().then(move); }, true); // and what it sets moving is held at once: a busy machine's next frame came after a short fade was over
  let changed = 0;
  new MutationObserver(() => { changed += 1; }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  const calm = async () => { const from = real(); for (let was = -1, n = 0; n < 5 && real() - from < 2000;) { n = was === changed && !open.size ? n + 1 : 0; was = changed; await new Promise((ok) => { later(ok, 25); }); } };
  const still = async () => {
    const from = real();
    for (let quiet = 0; quiet < 8;) {
      await turn();
      quiet = open.size ? 0 : quiet + 1;
      if (open.size) await new Promise((ok) => { later(ok, 1); });
      if (real() - from > 4000) { window.steadyLate = (window.steadyLate ?? 0) + open.size; open.clear(); return; } // it may never come, like a line kept open: nobody waits for that one again
    }
  };
  window.steady = {
    async step() {
      if (tapped) { tapped = false; await calm(); }
      await still();
      for (let n = 0; n < 3; n += 1) {
        measure();
        move();
        if (!over) break;
        over = false;
        await new Promise<void>((ok) => { frame(() => ok()); later(ok, 100); }); // what waits for a fade to end hears of it with the next frame
        await still();
      }
    },
    /** Styles take effect now, and not whenever the machine draws next: a change there and back is then no change, every time. */
    now: move,
    /** For a picture: a fade is over, an endless one at its beginning. */
    rest() { for (const a of [...moving.keys()]) if (Number.isFinite(endOf(a))) { moving.delete(a); a.finish(); } else { a.currentTime = 0; moving.set(a, window.rehearsal.now()); } },
  };
}
