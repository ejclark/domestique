/**
 * The same page, walked twice, gives the same walk (walk.mjs). Our clock is turned by hand (tools/rehearse/world.js), but four things ran on the machine's own: styles that fade and move, what watches for a size, what comes
 * from the disk or the server, and the page's timers while it loaded. On Dec 31 nine walks of one version of the ride page gave eight texts, and a page nobody had changed asked for a paid reader.
 * Here a step of our clock waits for what is under way, and every style moves by our clock.
 */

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
  /** Every style that moves stands where our clock says. @returns {boolean} whether one came to its end */
  const move = () => {
    const now = window.rehearsal.now();
    let ended = false;
    for (const a of document.getAnimations()) {
      if (!moving.has(a)) { if (a.playState !== 'running') continue; moving.set(a, now); a.pause(); }
      const end = endOf(a), at = (now - moving.get(a)) * Math.abs(a.playbackRate || 1);
      if (Number.isFinite(end) && at >= end) { moving.delete(a); a.finish(); ended = true; } else a.currentTime = at;
    }
    for (const a of moving.keys()) if (a.playState === 'idle' || a.playState === 'finished') moving.delete(a);
    return ended;
  };
  // a fade that begins while nobody turns the clock, on loading or after a tap, waits at its beginning: a short one was over before our clock had moved
  const pin = () => { if (window.rehearsal) move(); frame(pin); };
  frame(pin);
  // a frame takes 16 ms, and most steps change nothing: only after a change does anybody who watches for sizes have something to hear
  let changed = true;
  new MutationObserver(() => { changed = true; }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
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
      await still();
      for (let n = 0; n < 3; n += 1) {
        const ended = move();
        if (!ended && !changed) break;
        changed = false;
        await new Promise((ok) => { frame(() => ok()); later(ok, 100); }); // what watches for sizes, and what waits for a fade to end, hear of it now
        await still();
        if (!ended) break;
      }
    },
    /** For a picture: a fade is over, an endless one at its beginning. */
    rest() { for (const a of [...moving.keys()]) if (Number.isFinite(endOf(a))) { moving.delete(a); a.finish(); } else { a.currentTime = 0; moving.set(a, window.rehearsal.now()); } },
  };
}
