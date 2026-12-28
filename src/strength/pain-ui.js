/**
 * "Save pain notes with your workouts?" on the page (ADR 0112): asked once, on the way out of the finish screen, never in a workout; and the switch in
 * Plan settings, with a way to take the stored ones out again. The words and the rules: pain-notes.js. By voice it is the coach's question (buddy.js).
 */
import { dropPain, painStored } from './lift-rows.js';
import { PAIN } from './pain-notes.js';

const $ = (id) => document.getElementById(id);

/**
 * @param {{store: import('./store.js').StrengthStore, rows: ReturnType<typeof import('../saved.js').records>, copies: () => boolean, onYes: (pain: number) => void, onAsk?: () => void, now?: () => number}} o
 *   copies: does what is said go to an account from here? onYes: this workout counts too; onAsk: it is on the screen, so the coach may ask it out loud
 */
export function wirePain({ store, rows, copies, onYes, onAsk = () => {}, now = () => Date.now() }) {
  let due = false; // they spoke of it in the workout that just ended
  let then = () => {};
  const open = () => due && !store.data.pain && copies();
  function choose(yes) {
    const pain = yes ? now() : -now();
    store.setPrefs({ pain });
    due = false;
    if (yes) onYes(pain);
    draw();
    if ($('pain-ask').hidden) return;
    $('pain-ask').hidden = true; // answered out loud while it was up, too
    then();
  }
  async function draw(said = '') {
    const on = store.data.pain > 0;
    $('pain').checked = on;
    $('pain-line').replaceChildren(Object.assign(document.createElement('b'), { textContent: PAIN.name }), Object.assign(document.createElement('span'), { textContent: on ? PAIN.on : PAIN.off }));
    $('pain-said').textContent = said;
    const some = !on && await painStored(rows);
    $('pain-wipe').hidden = !some || store.data.pain > 0;
    if (!$('pain-wipe').hidden) $('pain-said').textContent = PAIN.left;
  }
  $('pain-title').textContent = PAIN.ask;
  $('pain-why').textContent = PAIN.why;
  $('pain-later').textContent = PAIN.later;
  $('pain-yes').textContent = PAIN.yes;
  $('pain-no').textContent = PAIN.no;
  $('pain-wipe').textContent = PAIN.wipe;
  $('pain-yes').addEventListener('click', () => choose(true));
  $('pain-no').addEventListener('click', () => choose(false));
  $('pain').addEventListener('change', (e) => { store.setPrefs({ pain: e.target.checked ? now() : -now() }); draw(); });
  $('pain-wipe').addEventListener('click', async () => { $('pain-wipe').disabled = true; await dropPain(rows, now()); $('pain-wipe').disabled = false; draw(PAIN.wiped); });
  return {
    draw, open, choose,
    /** A workout is over. @param {boolean} spoke */
    ended: (spoke) => { due = spoke; },
    /** On the way out of the finish screen: the question first, if it is still open. @param {() => void} go */
    before(go) {
      if (!open()) return go();
      then = go;
      $('summary').hidden = true;
      $('pain-ask').hidden = false;
      $('pain-title').focus?.();
      onAsk();
    },
  };
}
