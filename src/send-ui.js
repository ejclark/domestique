/**
 * Send feedback, on the page (ADR 0053): what the rider said on a ride as one list, a box to add to it, and one button
 * that sends all of it together. Every comment shows as the exact line that would go before it can go. The noise comes
 * off with a tap on its cross or by voice ("drop two"). The invite link's welcome is here too.
 *
 * Paused in the middle of a ride, the same list and the same button lie above the bar with Resume in it (Eric, Dec 22: "if my
 * feedback exposes a bug ... why not queue that up"), so a fix can start while he rides. GitHub opens in a tab of its
 * own; the ride waits, paused, in this one.
 */
import { AUTO_KEY, LOOK, NOTES_KEY, WHERE, changes, issueUrl, loadInvite, readInvite, saveInvite, shareText, stateLine } from './send-note.js';
import { spoken } from './send-voice.js';
import { deafLine, listenOnce } from './listen-once.js';

export const WELCOME = 'You\'re invited to ride with the coach and send feedback. Feedback goes on a public list on GitHub: only the short line you see or hear. The app never adds your name, your ride or the conversation.';
export const REPLACES = 'This takes the place of the invite you have now.';
export const BROKEN = "That invite link isn't whole. Ask for it again. You can ride without it.";
/** With no invite there is no way to post without an account, so say what each button needs. */
export const NO_INVITE = 'FYI, this is public. Send opens GitHub once with all of it filled in, to post from your own account. No account? Share it with whoever showed you the app.';
/** While the phone listens here: the words that do something, since anything else is a comment. */
export const LISTENING = 'Listening. Say a comment, “drop 2” or “send it all”.';
/** Chrome opens a new page only on a tap. */
export const NEEDS_TAP = 'Tap Send: GitHub only opens on a tap.';

/** The box's count, in words. @param {number} n @returns {string} '' when nothing waits for the rider */
export const countLine = (n) => (n ? `${n} to look at` : '');

/** The one button, which says how much goes. @param {number} n */
export const sendWord = (n) => (n > 1 ? `Send all ${n}` : 'Send');
/** On the pause's button. @param {number} n */
export const pauseWord = (n) => (n > 1 ? `Send ${n} notes` : 'Send this note');
/** Under it: who can read it, and what to do in GitHub's tab. @param {boolean} invited it goes by itself, with no page to post it on */
export const pauseSays = (invited) => (invited ? 'This is public.' : 'This is public. GitHub opens with it filled in: post it there, then come back.');
/** The most notes a pause writes out; the rest are counted. */
const PAUSE_LINES = 3;
const things = (n) => `${n} comment${n === 1 ? '' : 's'}`;

const make = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};

/**
 * @param {{outbox: import('./send-note.js').Outbox, storage: Storage, onWaiting?: (n: number) => void, onPauseSend?: (n: number) => void}} o onWaiting: how many are left for the rider; onPauseSend: he sent them over a pause
 * @returns {{waiting: () => number, open: () => void, rideOn: () => void}} waiting: notes the rider hasn't decided on; open: the box, in view; rideOn: the pause is over
 */
export function setupSend({ outbox, storage, onWaiting = () => {}, onPauseSend = () => {} }) {
  const $ = (id) => document.getElementById(id);
  const el = Object.fromEntries(['box', 'count', 'text', 'go', 'share', 'mic', 'where', 'said', 'auto', 'auto-row', 'list', 'gone', 'leave'].map((k) => [k, $(`send-${k}`)]));
  if (Object.values(el).some((e) => !e)) return { waiting: () => 0, open() {}, rideOn() {} };
  const Recognition = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
  const invited = () => Boolean(outbox.door()); // it can go by itself: signed in, or with an invite
  const rows = () => [...el.list.querySelectorAll('textarea')];
  let typing = false; // a line is being changed in place
  let undo = null; // puts the last dropped one back
  let ear = null; // the phone is listening here

  const act = (textContent, on, className = '') => {
    const b = make('button', { type: 'button', textContent, className });
    b.addEventListener('click', on);
    return b;
  };
  const label = () => { el.go.textContent = sendWord(rows().length + (el.text.value.trim() ? 1 : 0)); };
  const putBack = () => {
    undo?.();
    undo = null;
    el.said.textContent = '';
  };
  const drop = (ids) => {
    const backs = ids.map((id) => outbox.drop(id)).reverse(); // last out, first back, so each lands where it was
    undo = () => backs.forEach((back) => back());
    el.said.replaceChildren(`Dropped ${ids.length > 1 ? things(ids.length) : 'it'}. `, act('Undo', putBack, 'linkish'));
  };

  /**
   * What is in the boxes becomes what would go: an emptied line is dropped, a typed one joins the list.
   * @returns {boolean} true when something personal came out of one, so the rider looks before it goes
   */
  const settle = () => {
    let look = false;
    for (const t of rows()) {
      if (!t.value.trim()) outbox.drop(t.dataset.id);
      else if (outbox.reword(t.dataset.id, t.value)) look ||= changes(t.value);
    }
    if (el.text.value.trim()) {
      look ||= changes(el.text.value);
      if (outbox.addAll(el.text.value).length) el.text.value = '';
    }
    draw(true);
    return look;
  };

  /** All of it, out by the door this phone has. @param {boolean} tapped */
  const send = (tapped) => {
    if (settle()) return LOOK;
    if (!outbox.toReview().length) return 'Say or type a few words first.';
    undo = null;
    if (invited()) {
      while (outbox.bundle()); // one issue, or a second for a very long ride
      outbox.flush();
      return '';
    }
    if (!tapped && navigator.userActivation?.isActive === false) return NEEDS_TAP;
    const got = outbox.bundle();
    window.open(issueUrl(got), '_blank', 'noopener'); // the page can't see whether it was posted there, so it stays below until they clear it
    return got.left ? `GitHub's page holds ${got.lines.length} at a time. Post those, then send the other ${got.left} from here.` : `GitHub has ${got.lines.length > 1 ? 'all of it' : 'your line'} filled in. Post it there.`;
  };

  /** One comment still the rider's: its line to change, and a cross to drop it. */
  const row = (n, i) => {
    const words = make('textarea', { value: n.line, rows: 1, maxLength: 240 });
    words.dataset.id = n.id;
    words.setAttribute('aria-label', `Comment ${i + 1}, as it goes out`);
    words.addEventListener('change', () => { // no redraw: it comes just before a tap on Send, whose button must still be there
      typing = true;
      outbox.reword(n.id, words.value);
      typing = false;
    });
    const x = act('✕', () => drop([n.id]), 'send-side');
    x.setAttribute('aria-label', `Drop comment ${i + 1}`);
    const li = make('li', {}, make('b', { textContent: String(i + 1) }), words, x);
    if (n.state === 'refused') li.append(make('small', { textContent: stateLine(n) }));
    li.dataset.state = n.state;
    return li;
  };

  /** What went together, what became of it, and what can still be done about it. */
  const parcel = (all) => {
    const [n] = all;
    const lines = all.map((x) => x.line);
    const clear = () => all.forEach((x) => outbox.drop(x.id));
    const acts = [
      n.state === 'opened' && n.via !== 'share' && act('Open again', () => window.open(issueUrl({ lines, build: all.at(-1).build }), '_blank', 'noopener')),
      n.state === 'sent' && act('Take it back', async (e) => {
        e.target.disabled = true;
        if (!(await outbox.takeBack(n.id))) {
          e.target.disabled = false;
          el.said.textContent = "Couldn't take it back just now. Check your signal and try again.";
        }
      }),
      n.state !== 'sent' && act(n.state === 'ready' ? 'Drop' : 'Clear', clear),
    ].filter(Boolean);
    const what = all.length > 1 ? make('details', {}, make('summary', { textContent: things(all.length) }), make('ol', {}, ...lines.map((l) => make('li', { textContent: l })))) : make('p', { textContent: n.line });
    const li = make('li', {}, what, make('small', { textContent: stateLine(n) }), make('div', { className: 'send-row' }, ...acts));
    li.dataset.state = n.state;
    return li;
  };

  let handed = null; // sent over this pause: { all, said }, until Resume
  /** Over a pause: what waits, one button for it, and afterwards what became of it. The page shows it only while a ride is paused (send.css). */
  const drawPause = (mine) => {
    const card = $('pause-notes');
    if (!card) return;
    card.hidden = !mine.length && !handed;
    if (mine.length) {
      const go = act(pauseWord(mine.length), () => {
        const n = mine.length;
        const said = send(true);
        handed = { all: outbox.notes.filter((x) => mine.some((y) => y.id === x.id)), said };
        if (said !== LOOK) onPauseSend(n);
        draw(true);
      }, 'send-go');
      const lines = mine.slice(-PAUSE_LINES).map((x) => make('li', { textContent: x.line }));
      const more = mine.length - lines.length;
      card.replaceChildren(...[make('ul', {}, ...lines), more > 0 && make('small', { textContent: `and ${more} more` }), go, make('small', { textContent: handed?.said === LOOK ? LOOK : pauseSays(invited()) })].filter(Boolean));
    } else if (handed) {
      const [first] = handed.all.map((x) => outbox.find(x.id)).filter(Boolean);
      const again = first?.state === 'opened' && act('Open again', () => window.open(issueUrl({ lines: handed.all.map((x) => x.line), build: handed.all.at(-1).build }), '_blank', 'noopener'));
      card.replaceChildren(...[make('small', { textContent: first ? stateLine(first) : handed.said }), again].filter(Boolean));
    }
  };

  const draw = (now = false) => {
    drawPause(outbox.toReview());
    if (typing) return;
    const [mine, yes] = [outbox.toReview(), invited()];
    el.count.textContent = countLine(mine.length);
    el.count.hidden = !mine.length;
    const link = $('sum-notes'); // a practice ride ends on its summary, not the finish screen
    if (link) {
      link.hidden = !mine.length;
      link.textContent = `Your feedback (${mine.length})`;
    }
    el.where.textContent = yes ? WHERE : NO_INVITE;
    el.share.hidden = yes || !navigator.share;
    el.mic.hidden = !Recognition;
    el['auto-row'].hidden = !yes;
    el.leave.hidden = !loadInvite(storage);
    el.auto.checked = outbox.auto();
    if (now || document.activeElement?.tagName !== 'TEXTAREA' || !el.list.contains(document.activeElement)) el.list.replaceChildren(...mine.map(row));
    const went = outbox.notes.filter((x) => !['held', 'review', 'refused'].includes(x.state));
    el.gone.replaceChildren(...went.filter((x, i) => !x.ride || went.findIndex((y) => y.ride === x.ride) === i).reverse().map((x) => parcel(outbox.mates(x))));
    label();
    onWaiting(mine.length);
  };

  /** One line heard, done or added. @returns {boolean} keep listening? */
  const hear = (text) => {
    const mine = outbox.toReview();
    const got = spoken(text, mine.length);
    el.said.textContent = LISTENING;
    if (got.act === 'stop') return false;
    if (got.act === 'send') {
      el.said.textContent = send(false);
      return false;
    }
    if (got.act === 'undo') putBack();
    else if (got.act === 'drop') drop(got.at.map((i) => mine[i].id));
    else if (got.act === 'add') {
      outbox.addAll(got.text);
      if (changes(got.text)) el.said.textContent = LOOK;
    } else el.said.textContent = got.at ? `There is no number ${got.at}. ${LISTENING}` : `I heard “${text}”. Say a little more.`;
    return true;
  };

  /** Listen line after line until the rider stops talking, says so, or taps again. */
  const listen = async () => {
    if (ear) return void ear.stop();
    settle();
    el.mic.setAttribute('aria-pressed', 'true');
    el.said.textContent = LISTENING;
    for (let on = true, first = true; on; first = false) {
      let stopped = false;
      const turn = listenOnce({ Recognition, onWords: (t) => { el.text.value = t; label(); } });
      let taken = false; // Send took the words as they stood in the box
      ear = { stop: (sent = false) => { stopped = true; taken = sent; turn.stop(); } };
      const r = await turn.done;
      if (taken) break;
      el.text.value = '';
      on = r.text ? hear(r.text) && !stopped : false;
      if (!r.text && (first || r.error !== 'no-speech') && !stopped) el.said.textContent = deafLine(r.error);
      else if (el.said.textContent === LISTENING && !on) el.said.textContent = '';
    }
    ear = null;
    el.mic.setAttribute('aria-pressed', 'false');
    label();
  };

  el.text.addEventListener('input', label);
  el.mic.addEventListener('click', listen);
  el.go.addEventListener('click', () => {
    if (ear && spoken(el.text.value, 1).act !== 'add') el.text.value = ''; // "send it all", said and tapped
    ear?.stop(true);
    el.said.textContent = send(true);
  });
  el.share.addEventListener('click', async () => {
    if (settle()) return void (el.said.textContent = LOOK);
    const mine = outbox.toReview();
    if (!mine.length) return void (el.said.textContent = 'Say or type a few words first.');
    try {
      await navigator.share({ title: 'Domestique feedback', text: shareText({ lines: mine.map((n) => n.line), build: mine.at(-1).build }) });
      outbox.bundle({ via: 'share' });
      el.said.textContent = '';
    } catch { /* closed without picking an app: it all stays */ }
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
  outbox.onChange = () => draw();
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
    rideOn() {
      if (!handed) return;
      handed = null;
      draw();
    },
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
