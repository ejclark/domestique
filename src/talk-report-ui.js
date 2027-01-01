/**
 * The report's buttons (ADR 0036): copy it, share it with Android's own share sheet, read it first, or delete it.
 * Shown in Settings under the listening check, and on the ride's summary when there was talk in it, there with no delete
 * of its own: Discard takes the ride and its report together (Eric, Dec 22). Nothing is
 * sent by the app: a tap puts it on the clipboard or opens the share sheet, and the rider picks where it goes.
 */
import { actionNode } from './kit/press/button.js';
import { saidNode, say } from './kit/say/said.js';
import { reportText, tally } from './talk-log.js';

/** What the report holds, said before the buttons. */
export const HOLDS = "It holds your words as the phone heard them, other people's if the microphone caught them, the coach's replies and your ride numbers. The report stays on this phone and leaves only when you tap; what you say on a ride goes to your private account too, if you're signed in. A saved ride keeps its part until you discard the ride. Your key is never in it.";

const make = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};
/** Names what goes: at the foot of a past ride, "Delete it" read as deleting the ride (Eric, Dec 22). */
const WIPE = 'Delete report';
const SURE = 'Tap again to delete';
const count = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

/**
 * @param {HTMLElement|null} host @param {{log: import('./talk-log.js').TalkLog|{sessions: object[], past?: boolean}, env: () => object, sent?: () => string, onChange?: () => void, wipes?: boolean}} o sent: what went to their account by itself (words-out.js); wipes: offer to delete the report; log.past: it is one past ride's own
 * @returns {(() => void) & {copy?: () => Promise<boolean>}} redraw after the log changes; copy: what the Copy button does (the finish screen's too)
 */
export function mountReport(host, { log, env, sent = () => '', onChange = () => {}, wipes = true }) {
  if (!host) return () => {};
  const text = () => reportText(log.sessions, { ...env(), now: Date.now() });
  const about = make('p', { className: 'hint' });
  const said = saidNode('', { class: 'hint' });
  const copy = actionNode('Copy report', { does: 'send', type: 'button', class: 'talk-copy' });
  const share = actionNode('Share report', { does: 'send', type: 'button', hidden: !navigator.share });
  const wipe = actionNode(WIPE, { does: 'delete', type: 'button' });
  const box = make('textarea', { readOnly: true, rows: 8, className: 'talk-report-text' });
  box.setAttribute('aria-label', 'The report');
  const read = make('details', {}, make('summary', { textContent: 'Read it first' }), box);
  host.replaceChildren(make('p', { className: 'icu-h', textContent: 'Report of what the coach heard' }), about, make('p', { className: 'hint', textContent: HOLDS }), make('div', { className: 'icu-row' }, copy, share, ...(wipes ? [wipe] : [])), said, read);

  const byHand = () => {
    box.value = text();
    read.open = true;
    box.focus();
    box.select();
  };
  /** @returns {Promise<boolean>} false when the phone wouldn't, and the words are selected to copy by hand */
  const copyIt = async () => {
    try {
      await navigator.clipboard.writeText(text());
      say(said, 'Copied. Now paste it where you want to send it.', { again: true });
      return true;
    } catch {
      byHand();
      say(said, "Couldn't copy here. It's selected below, so copy it by hand.", { again: true });
      return false;
    }
  };
  copy.addEventListener('click', copyIt);
  share.addEventListener('click', async () => {
    try {
      await navigator.share({ title: 'Domestique coach talk', text: text() });
      say(said, 'Handed to the app you picked.', { again: true });
    } catch (err) {
      if (err?.name !== 'AbortError') say(said, "Couldn't open the share sheet. Use Copy report instead.", { again: true });
    }
  });
  wipe.addEventListener('click', () => {
    if (wipe.textContent !== SURE) return void (wipe.textContent = SURE); // it sits beside Copy, and there is no undo
    log.clear();
    onChange();
  });
  read.addEventListener('toggle', () => { if (read.open) box.value = text(); });

  return Object.assign(() => {
    host.hidden = !log.sessions.length;
    say(said, '');
    wipe.textContent = WIPE;
    read.open = false;
    const heard = log.sessions.reduce((n, s) => n + tally(s).heard, 0);
    about.textContent = `${count(heard, 'line')} heard ${log.past ? 'on this ride' : `in your last ${log.sessions.length === 1 ? 'check or ride' : `${log.sessions.length} checks and rides`}`}.`;
  }, { copy: copyIt });
}
