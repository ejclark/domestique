/**
 * Send feedback, on the page (ADR 0053): the box where a rider types some, the list of what they said on a ride, and
 * the invite link's welcome. Every note shows as the exact line that would go, beside where it goes, before it can go.
 */
import { AUTO_KEY, LOOK, NOTES_KEY, WHERE, changes, cleanLine, issueUrl, loadInvite, readInvite, saveInvite, shareText, stateLine } from './send-note.js';

export const WELCOME = 'You\'re invited to ride with the coach and send feedback. Feedback goes on a public list on GitHub: only the short line you see or hear. The app never adds your name, your ride or the conversation.';
export const REPLACES = 'This takes the place of the invite you have now.';
export const BROKEN = "That invite link isn't whole. Ask for it again. You can ride without it.";
/** With no invite there is no way to post without an account, so say what each button needs. */
export const NO_INVITE = 'FYI, this is public. Send opens GitHub with your line filled in, to post from your own account. No account? Share it with whoever showed you the app.';

/** The box's count, in words. @param {number} n @returns {string} '' when nothing waits for the rider */
export const countLine = (n) => (n ? `${n} to look at` : '');

const make = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};

/**
 * @param {{outbox: import('./send-note.js').Outbox, storage: Storage, version?: () => string}} o
 * @returns {{waiting: () => number, open: () => void}} waiting: notes the rider hasn't decided on; open: the box, in view
 */
export function setupSend({ outbox, storage, version = () => 'dev' }) {
  const $ = (id) => document.getElementById(id);
  const el = Object.fromEntries(['box', 'count', 'text', 'go', 'share', 'where', 'said', 'auto', 'auto-row', 'list', 'leave'].map((k) => [k, $(`send-${k}`)]));
  if (Object.values(el).some((e) => !e)) return { waiting: () => 0, open() {} };
  const invited = () => Boolean(loadInvite(storage));
  const build = () => String(version()).split(' ')[0];
  let typing = false; // a line is being changed in place

  /** Out by the door this phone has. */
  const send = (n) => {
    if (!invited()) {
      window.open(issueUrl(n), '_blank', 'noopener');
      outbox.set(n.id, { state: 'opened' }); // the page can't see whether it was posted there, so the line stays until they clear it
      return 'GitHub has your line filled in. Post it there.';
    }
    outbox.set(n.id, { state: 'ready', why: undefined });
    outbox.flush();
    return '';
  };
  const share = async (n) => {
    try {
      await navigator.share({ title: 'Domestique feedback', text: shareText(n) });
      return true;
    } catch {
      return false;
    }
  };

  /** One note: its line, what became of it, and what the rider can do about it. */
  const row = (n) => {
    const mine = ['review', 'refused', 'opened'].includes(n.state);
    const words = mine ? make('textarea', { value: n.line, rows: 2, maxLength: 240 }) : make('p', { textContent: n.line });
    if (mine) {
      words.setAttribute('aria-label', 'This line goes out');
      words.addEventListener('change', () => { // no redraw: it comes just before a tap on Send, whose button must still be there
        typing = true;
        if (!outbox.reword(n.id, words.value)) words.value = n.line;
        typing = false;
      });
    }
    const act = (textContent, on, className = '') => {
      const b = make('button', { type: 'button', textContent, className });
      b.addEventListener('click', on);
      return b;
    };
    const acts = [
      mine && act(n.state === 'opened' ? 'Open again' : 'Send', () => {
        const look = changes(words.value);
        outbox.reword(n.id, words.value);
        el.said.textContent = look ? LOOK : send(outbox.find(n.id));
      }, 'send-go'),
      mine && !invited() && navigator.share && act('Share', () => share({ ...n, line: cleanLine(words.value) })),
      n.state === 'sent' && act('Take it back', async (e) => {
        e.target.disabled = true;
        if (!(await outbox.takeBack(n.id))) {
          e.target.disabled = false;
          el.said.textContent = "Couldn't take it back just now. Check your signal and try again.";
        }
      }),
      n.state !== 'sent' && act(['review', 'refused', 'ready'].includes(n.state) ? 'Drop' : 'Clear', () => outbox.drop(n.id)),
    ].filter(Boolean);
    const li = make('li', {}, words, make('small', { textContent: stateLine(n) }), make('div', { className: 'send-row' }, ...acts));
    li.dataset.state = n.state;
    return li;
  };

  const draw = () => {
    if (typing) return;
    const [n, yes] = [outbox.toReview().length, invited()];
    el.count.textContent = countLine(n);
    el.count.hidden = !n;
    el.where.textContent = yes ? WHERE : NO_INVITE;
    el.share.hidden = yes || !navigator.share;
    el['auto-row'].hidden = el.leave.hidden = !yes;
    el.auto.checked = outbox.auto();
    if (!el.list.contains(document.activeElement) || document.activeElement.tagName !== 'TEXTAREA') el.list.replaceChildren(...outbox.notes.filter((x) => x.state !== 'held').reverse().map(row));
  };

  el.go.addEventListener('click', () => {
    const look = changes(el.text.value);
    const n = outbox.add(el.text.value, { state: 'review' });
    if (!n) return void (el.said.textContent = 'Type a few words first.');
    el.text.value = '';
    el.said.textContent = look ? LOOK : send(n); // changed: it waits in the list below for a second tap
  });
  el.share.addEventListener('click', async () => {
    const line = cleanLine(el.text.value);
    if (!line) return void (el.said.textContent = 'Type a few words first.');
    if (await share({ line, build: build() })) el.said.textContent = 'Handed to the app you picked.';
  });
  el.auto.addEventListener('change', () => {
    if (el.auto.checked) storage.setItem(AUTO_KEY, 'on');
    else storage.removeItem(AUTO_KEY);
  });
  el.leave.addEventListener('click', () => {
    saveInvite(storage, null);
    storage.removeItem(AUTO_KEY);
    outbox.hold();
  });
  outbox.onChange = draw;
  addEventListener('online', () => outbox.flush());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) outbox.flush(); });
  addEventListener('storage', (e) => { // another tab changed them
    if (e.key !== NOTES_KEY) return;
    outbox.sync();
    draw();
  });

  welcome({ storage, draw });
  draw();
  outbox.flush();
  return {
    waiting: () => outbox.toReview().length,
    open() {
      el.box.open = true; // on the finish screen; from the menu it is a page (start-pages.js)
      el.box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
  };
}

/** Opened from an invite link: say what joining means, and keep it only on a tap. The code leaves the address bar at once,
 * a damaged one too. A second invite sends to someone else's list, so it says so and "Send as I ride" is asked again. */
function welcome({ storage, draw }) {
  const invite = readInvite(location.hash);
  const note = document.getElementById('invite-note');
  if (!location.hash.startsWith('#invite=') || !note) return;
  history.replaceState(null, '', location.pathname + location.search);
  if (!invite) {
    note.replaceChildren(make('p', { textContent: BROKEN }));
    note.hidden = false;
    return;
  }
  const kept = loadInvite(storage);
  if (kept?.relay === invite.relay && kept.code === invite.code) return;
  const yes = make('button', { type: 'button', className: 'send-go', textContent: "I'm in" });
  const no = make('button', { type: 'button', textContent: 'No thanks' });
  yes.addEventListener('click', () => {
    if (kept) storage.removeItem(AUTO_KEY);
    saveInvite(storage, invite);
    note.hidden = true;
    draw();
  });
  no.addEventListener('click', () => { note.hidden = true; });
  note.replaceChildren(make('p', { textContent: kept ? `${WELCOME} ${REPLACES}` : WELCOME }), make('div', { className: 'send-row' }, yes, no));
  note.hidden = false;
}
