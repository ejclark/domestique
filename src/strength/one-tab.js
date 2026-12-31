/**
 * One workout, one tab: two pages counting the same lift would both save it. The page that starts or carries on takes it, and
 * a page it was on until then lets go; its sets are written down already (open-lift.js). Nothing leaves the browser.
 * A busy or sleeping tab answers late. So the page that takes a lift also holds a browser lock, which the browser itself can tell of
 * without that tab: while one is held elsewhere, a page that asks waits for the answer instead of starting the same workout.
 */
const NAME = 'one-lift-one-tab';
/** How long another tab has to say that the workout is on there, ms: with no lock held elsewhere, and with one. */
const ANSWER_MS = 150, LATE_MS = 5000;

/** @param {{on: () => boolean, letGo: () => void, locks?: LockManager}} o on: is a real workout on in this page */
export function oneTab({ on, letGo, locks = globalThis.navigator?.locks }) {
  const line = globalThis.BroadcastChannel ? new BroadcastChannel(NAME) : null, mine = `${NAME}:${Math.random()}`;
  let heard = null, free = null;
  line?.unref?.(); // Node's own: it would keep the tests running
  const hold = () => { if (!free && locks) locks.request(mine, () => new Promise((ok) => { free = ok; })).catch(() => {}); };
  const release = () => { free?.(); free = null; };
  /** Does another tab hold one? A tab that is closed holds none. */
  const held = async () => { try { return (await locks.query()).held.some((l) => l.name.startsWith(`${NAME}:`) && l.name !== mine); } catch { return false; } };
  if (line) line.onmessage = ({ data }) => {
    if (data === 'mine') { if (on()) letGo(); release(); }
    if (data === 'who') if (on()) line.postMessage('here'); else release(); // it was on here once: nobody has to wait for this page
    if (data === 'here') heard?.(true);
  };
  return {
    take: () => { line?.postMessage('mine'); hold(); },
    /** Is it on in another tab? One that never answers may well have it. @returns {Promise<boolean>} */
    elsewhere: () => (line ? new Promise((ok) => {
      heard = ok; line.postMessage('who'); let waited = 0;
      const look = async () => { waited += ANSWER_MS; if (!locks || !(await held())) ok(false); else if (waited >= LATE_MS) ok(true); else setTimeout(look, ANSWER_MS); };
      setTimeout(look, ANSWER_MS);
    }) : Promise.resolve(false)),
  };
}
