/**
 * The workout report's buttons (ADR 0038): copy it, share it, read it first, delete it here. By itself it goes to the lifter's private account
 * and nowhere else (report-out.ts); a tap puts it on the clipboard or opens Android's share sheet, and the lifter picks where it goes. Same
 * manners as the ride's (talk-report-ui.ts), with the last workout first.
 */
import { copyBoxNode } from '../kit/type/field.ts';
import { reportText, tally } from './buddy-log.ts';
import { actionNode } from '../kit/press/button.ts';
import { saidNode, say } from '../kit/say/said.ts';

export const HOLDS = "It holds your words as they were heard, other people's if the microphone caught them, what I said, your sets, and how fast the figure came up. If you're signed in, it goes to your private account by itself when the workout is over, without what sounds like it's about your body and what Claude answered. Anywhere else, only when you tap. Deleting it here leaves the copy in your account, which goes with the account. Your key is never in it.";
const WIPE = 'Delete from this device';
const SURE = 'Tap again to delete';
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const make = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};

/** The line over the buttons. */
export function reportLine(workouts: Loose[]) {
  const n = tally(workouts);
  return `Everything said in ${n.workouts > 1 ? `your last ${n.workouts} workouts` : 'your last workout'}.`;
}

/**
 * @param o sent: what went out by itself (report-out.ts); away: it is in the account, or on its way there, so nobody needs the Copy beside Done; quick: the same Copy, beside Done where the report itself is further down (lift-frame.css)
 * @returns redraw after the log changes
 */
export function mountReport(host: HTMLElement|null, { log, env, sent = () => '', away = () => false, onChange = () => {}, quick = null }: {log: import('./buddy-log.ts').BuddyLog, env: () => {build: string, userAgent?: string, key?: string|null}, sent?: () => string, away?: () => boolean, onChange?: () => void, quick?: HTMLElement|null}): () => void {
  if (!host) return () => {};
  const text = () => reportText(log.workouts, { ...env(), now: Date.now() });
  const about = make('p', { className: 'st-sub' });
  const said = saidNode('', { class: 'st-sub' });
  const copy = actionNode('Copy report', { does: 'send', type: 'button', class: 'st-ghost st-wide' });
  const share = actionNode('Share', { does: 'send', type: 'button', class: 'st-ghost', hidden: !globalThis.navigator?.share });
  const wipe = actionNode(WIPE, { does: 'delete', type: 'button', class: 'st-ghost' });
  const box = copyBoxNode({ named: 'The report', class: 'st-report-text', rows: 8 });
  const read = make('details', {}, make('summary', { textContent: 'Read it first' }), box);
  host.replaceChildren(make('h2', { textContent: 'Report for the chat' }), about, copy, make('div', { className: 'st-row' }, share, wipe), said, make('p', { className: 'st-sub', textContent: HOLDS }), read);

  const toClipboard = async () => {
    try {
      await navigator.clipboard.writeText(text());
      say(said, 'Copied. Paste it into the chat.', { again: true });
      return true;
    } catch {
      box.value = text();
      read.open = true;
      box.focus?.();
      box.select?.();
      say(said, "Couldn't copy here. It's selected below, so copy it by hand.", { again: true });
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
      say(said, 'Handed to the app you picked.', { again: true });
    } catch (err) {
      if (err?.name !== 'AbortError') say(said, "Couldn't open the share sheet. Use Copy report instead.", { again: true });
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
    if (quick) { quick.hidden = host.hidden || away(); quick.textContent = 'Copy report'; }
    say(said, log.saved ? '' : "This device's storage is full, so copy it before you leave the page.");
    wipe.textContent = WIPE;
    read.open = false;
    about.textContent = [reportLine(log.workouts), sent()].filter(Boolean).join(' ');
  }
  draw();
  return draw;
}
