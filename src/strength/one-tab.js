/**
 * One workout, one tab: two pages counting the same lift would both save it. The page that starts or carries on takes it, and
 * a page it was on until then lets go; its sets are written down already (open-lift.js). Nothing leaves the browser.
 */
const NAME = 'one-lift-one-tab';
/** How long another tab has to say that the workout is on there, ms. */
const ANSWER_MS = 150;

/** @param {{on: () => boolean, letGo: () => void}} o on: is a real workout on in this page */
export function oneTab({ on, letGo }) {
  const line = globalThis.BroadcastChannel ? new BroadcastChannel(NAME) : null;
  let heard = null;
  line?.unref?.(); // Node's own: it would keep the tests running
  if (line) line.onmessage = ({ data }) => {
    if (data === 'mine' && on()) letGo();
    if (data === 'who' && on()) line.postMessage('here');
    if (data === 'here') heard?.(true);
  };
  return {
    take: () => line?.postMessage('mine'),
    /** Is it on in another tab? @returns {Promise<boolean>} */
    elsewhere: () => (line ? new Promise((ok) => { heard = ok; line.postMessage('who'); setTimeout(() => ok(false), ANSWER_MS); }) : Promise.resolve(false)),
  };
}
