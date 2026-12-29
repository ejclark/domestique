/**
 * The workout report's buttons (ADR 0038): copy it, share it, read it first, delete it. Nothing is sent by the app:
 * a tap puts it on the clipboard or opens Android's share sheet, and the lifter picks where it goes. Same manners as
 * the ride's (talk-report-ui.js), with the feedback counted, since that is what the report is for.
 */
import { reportText, tally } from './buddy-log.js';
import { notesWord } from './still-ui.js';

export const HOLDS = "It holds your words as they were heard, other people's if the microphone caught them, what I said, your sets, and how fast the figure came up. It stays on this device until you tap. Your key is never in it.";
export const UNSURE = 'This may be out of a song. Should it go on the public list?';
const SURE = 'Tap again to delete';
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const make = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};

/** The line over the buttons. @param {object[]} workouts */
export function reportLine(workouts) {
  const n = tally(workouts);
  const last = workouts.at(-1)?.feedback.length ?? 0;
  return `${last ? `${count(last, 'piece')} of feedback from your last workout, whole.` : 'No feedback in your last workout, but everything said is here.'}${n.workouts > 1 ? ` The last ${n.workouts} workouts are in it.` : ''}`;
}

/**
 * @param {HTMLElement|null} host @param {{log: import('./buddy-log.js').BuddyLog, env: () => object, sent?: () => string, held?: () => {words: string, send: () => void, keep: () => void}[], onChange?: () => void, quick?: HTMLElement|null}} o sent: what went out by itself, held: what waits for a yes (send-remarks.js); quick: the same Copy, beside Done where the report itself is further down (lift-frame.css)
 * @returns {() => void} redraw after the log changes
 */
export function mountReport(host, { log, env, sent = () => '', held = () => [], onChange = () => {}, quick = null }) {
  if (!host) return () => {};
  const text = () => reportText(log.workouts, { ...env(), now: Date.now() });
  const about = make('p', { className: 'st-sub' });
  const asking = make('div', {});
  /** One that may be out of a song: what anyone would read of it, and a yes or a no. */
  const ask = ({ words, send, keep }) => {
    const button = (textContent, on) => { const b = make('button', { type: 'button', className: 'st-ghost', textContent }); b.addEventListener('click', () => { on(); draw(); onChange(); }); return b; };
    return make('div', {}, make('p', { className: 'st-sub', textContent: `${UNSURE} “${words}”` }), make('div', { className: 'st-row' }, button('Send it', send), button('Keep it here', keep)));
  };
  const said = make('p', { className: 'st-sub' });
  said.setAttribute('role', 'status');
  const copy = make('button', { type: 'button', className: 'st-ghost st-wide', textContent: 'Copy report' });
  const share = make('button', { type: 'button', className: 'st-ghost', textContent: 'Share', hidden: !globalThis.navigator?.share });
  const wipe = make('button', { type: 'button', className: 'st-ghost', textContent: 'Delete report' });
  const box = make('textarea', { readOnly: true, rows: 8, className: 'st-report-text' });
  box.setAttribute('aria-label', 'The report');
  const read = make('details', {}, make('summary', { textContent: 'Read it first' }), box);
  host.replaceChildren(make('h2', { textContent: 'Report for the chat' }), about, asking, copy, make('div', { className: 'st-row' }, share, wipe), said, make('p', { className: 'st-sub', textContent: HOLDS }), read);

  const toClipboard = async () => {
    try {
      await navigator.clipboard.writeText(text());
      said.textContent = 'Copied. Paste it into the chat.';
      return true;
    } catch {
      box.value = text();
      read.open = true;
      box.focus?.();
      box.select?.();
      said.textContent = "Couldn't copy here. It's selected below, so copy it by hand.";
      return false;
    }
  };
  copy.addEventListener('click', toClipboard);
  quick?.addEventListener('click', async () => {
    if (await toClipboard()) quick.textContent = 'Copied, now paste it';
    else host.scrollIntoView?.({ behavior: 'smooth' }); // where it can be done by hand
  });
  share.addEventListener('click', async () => {
    try {
      await navigator.share({ title: 'Domestique gym report', text: text() });
      said.textContent = 'Handed to the app you picked.';
    } catch (err) {
      if (err?.name !== 'AbortError') said.textContent = "Couldn't open the share sheet. Use Copy report instead.";
    }
  });
  wipe.addEventListener('click', () => {
    if (wipe.textContent !== SURE) return void (wipe.textContent = SURE); // it sits near Copy, and there is no undo
    log.clear();
    draw();
    onChange();
  });
  read.addEventListener('toggle', () => { if (read.open) box.value = text(); });
  function draw() {
    host.hidden = !log.workouts.length;
    if (quick) { quick.hidden = host.hidden; const n = log.workouts.at(-1)?.feedback.length ?? 0; quick.textContent = n ? `Copy report, ${notesWord(n)} in it` : 'Copy report'; }
    said.textContent = log.saved ? '' : "This device's storage is full, so copy it before you leave the page.";
    wipe.textContent = 'Delete report';
    read.open = false;
    asking.replaceChildren(...held().map(ask));
    about.textContent = [reportLine(log.workouts), sent()].filter(Boolean).join(' ');
  }
  draw();
  return draw;
}
