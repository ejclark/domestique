/**
 * Feedback on its way out of the phone (ADR 0053): one short line a rider has read or heard first, and where it goes.
 * The conversation, the ride's numbers and the key never come through here: a note is its line, the app's version and an
 * id made for it. Notes wait in this phone's storage until they are sent, so a dropped signal loses nothing.
 *
 * Three doors. Signed in to the home online (ADR 0067), a note goes through it. With an invite link from whoever runs the app, a note goes to a small relay (tools/feedback/relay.gs),
 * which files it as a public GitHub issue, so the sender needs no account and the page holds no secret. With none,
 * the page opens GitHub with the note filled in, or the phone's share sheet, and the rider presses send there.
 */
import { redact } from './shape.js';
import { K } from './saved.js';
import { signedIn } from './home/sync.js';
import { WHERE as AT } from './home/where.js';

export const REPO = 'ejclark/domestique';
export const NOTES_KEY = K.sendNotes;
export const INVITE_KEY = K.invite;
/** "Send as I ride", chosen by the rider; until then every note waits for a look after the ride. */
export const AUTO_KEY = K.sendAuto;
/** The longest line that leaves the phone. */
export const LINE_MAX = 240;
/** The most comments in one issue (the relay and the gate hold to it too); a longer ride makes a second one. */
export const RIDE_MAX = 40;
/**
 * The longest filled-in GitHub address, counted as it stands inside another address: signed out, GitHub hands it on to its
 * sign-in page that way. Tried Dec 22, 2026: 8,100 characters open, 9,000 are refused, and signed out 8,100 loses the words.
 */
export const URL_MAX = 7500;
/** Finished ones kept on the phone, so the rider can see what became of them. One that hasn't gone is never trimmed. */
const KEEP = 30;
const TIMEOUT_MS = 20000;
/** With no signal, how long until the next try. Coming back online or to the page tries at once. */
export const RETRY_MS = 60000;

/** Where a note goes, in words, wherever one can be sent. */
export const WHERE = 'FYI, this is public: anyone can read it, even if you take it back. Only the words above and the app version go, so leave out names and anything personal.';
/** Shown when something was taken out, so nobody sends words they haven't seen. */
export const LOOK = 'I took out what looked personal. This is what would go: check it, then tap Send.';

/** A phone number: ten digits or more ending in four together, or the short local form. Watts, times and intervals aren't. @param {string} t */
const isPhone = (t) => (t.replace(/\D/g, '').length >= 10 && /\d{4}$/.test(t)) || /^\d{3}[-. ]\d{4}$/.test(t);
const WHO = 'wife|husband|partner|son|daughter|kid|brother|sister|mom|mum|dad|mother|father|friend|buddy|neighbou?r|boss|manager|co-?worker|colleague|doctor|physio|trainer|dr|mr|mrs|ms';
/**
 * What gives a person away, by the words around it: a name after "my name is" or "my neighbour", a sign-off, a handle, a
 * street address. A name with nothing beside it can't be told from any other word, so the rider still looks first.
 */
const PERSONAL = [
  [/\b(my name(?: is|'s|s)) (?!\[)[\p{L}'-]+(?: \p{Lu}[\p{L}'-]+)?/giu, '$1 [name]'],
  [new RegExp(`\\b((?:${WHO})(?:\\.|,| is| named| called)?) \\p{Lu}[\\p{Ll}'-]+(?: \\p{Lu}[\\p{Ll}'-]+)?`, 'gu'), '$1 [name]'],
  [new RegExp(`\\b((?:${WHO.replace(/\b\w/g, (c) => c.toUpperCase())})(?:\\.|,)?) \\p{Lu}[\\p{Ll}'-]+(?: \\p{Lu}[\\p{Ll}'-]+)?`, 'gu'), '$1 [name]'],
  [/\b([Ii]'m|[Ii] am|[Tt]his is) \p{Lu}\p{Ll}+(?: \p{Lu}\p{Ll}+)?(?=[,.!]|$| from\b| here\b| in\b)/gu, '$1 [name]'],
  [/\b([Tt]hanks|[Cc]heers|[Rr]egards|[Bb]est),? \p{Lu}\p{Ll}+(?: \p{Lu}\p{Ll}+)?[.!]?$/gu, '$1, [name]'],
  [/(^|[\s(])@[\w.-]{2,}/g, '$1[name]'],
  [/\b\d{1,5} (?:\p{Lu}[\p{L}'.-]* ){1,3}(?:Street|St|Avenue|Ave|Road|Rd|Lane|Ln|Drive|Dr|Court|Ct|Boulevard|Blvd|Way|Place|Pl)\b\.?/gu, '[address]'],
  [/\b\d{1,5} (?!minutes?\b|seconds?\b|miles?\b|km\b|laps?\b|watts?\b)(?:\p{L}+ )?(?:street|avenue|boulevard)\b/giu, '[address]'],
];

/** @param {string} text one line, as it was typed or said */
const oneLine = (text) => String(text ?? '').replace(/\s+/g, ' ').trim();

/** One line with no key, address, link, phone number or name we can tell is one, however long. @param {string} text @returns {string} */
function clean(text) {
  const plain = String(text ?? '').replace(/\p{Cf}+/gu, '').replace(/\p{Cc}+/gu, ' ').replace(/[`<>]/g, '').replace(/’/g, "'"); // hidden ones go without a gap, or half a key could slip past
  const safe = redact(plain).replace(/\b(https?:\/\/|www\.)\S+|\b[\w-]+(\.[\w-]+)*\.[a-z]{2,}\/\S*|\b[\w-]+\.(com|net|org|io|dev|app|ai|co)\b/gi, '[link]')
    .replace(/\+?\(?\d[\d ().-]{5,}\d/g, (t) => (isPhone(t) ? '[number]' : t));
  return oneLine(PERSONAL.reduce((t, [re, to]) => t.replace(re, to), oneLine(safe)));
}

/** A line fit to go out: clean, and not endless. @param {string} text @returns {string} */
export function cleanLine(text) {
  const one = clean(text);
  return one.length <= LINE_MAX ? one : `${one.slice(0, LINE_MAX - 1).replace(/\s+\S*$/, '')}…`;
}

/** The same, with nothing cut off: words too long for one line go on in the next. @param {string} text @returns {string[]} */
export function linesOf(text) {
  const out = [];
  for (const word of clean(text).split(' ').filter(Boolean)) {
    if (out.length && out.at(-1).length + 1 + word.length <= LINE_MAX) out[out.length - 1] += ` ${word}`;
    else out.push(cleanLine(word));
  }
  return out;
}

/** Would the line that goes differ from these words? Then the rider sees it first. @param {string} text */
export const changes = (text) => clean(text) !== oneLine(text).replace(/’/g, "'");

/** The invite in a link's "#invite=<relay id>.<code>", or null. After the #, so no server's log ever sees it. @param {string} hash */
export function readInvite(hash) {
  const m = /^#invite=([\w-]{20,120})\.([\w-]{6,40})(?:[.,;:!)]*|&.*)$/.exec(String(hash ?? '')); // a chat app may leave a full stop on it
  return m ? { relay: m[1], code: m[2] } : null;
}

/** @param {Storage} storage @returns {{relay: string, code: string}|null} */
export function loadInvite(storage) {
  return readInvite(`#invite=${storage.getItem(INVITE_KEY) ?? ''}`);
}
/** @param {Storage} storage @param {{relay: string, code: string}|null} i null forgets it */
export function saveInvite(storage, i) {
  if (i) storage.setItem(INVITE_KEY, `${i.relay}.${i.code}`);
  else storage.removeItem(INVITE_KEY);
}

/**
 * The way a note can go by itself from this phone, or null: the home online for someone signed in, else the invite's relay.
 * @param {Storage} storage @param {{home: string|null, notes?: boolean}} [at] @returns {{home: string, token: string}|{relay: string, code: string}|null}
 */
export function doorOf(storage, at = AT) {
  const me = at.home && at.notes ? signedIn(storage) : null;
  return me ? { home: at.home, token: me.token } : loadInvite(storage);
}

/** Google's address for the relay: the only host an invite can point at. @param {string} id */
export const relayUrl = (id) => `https://script.google.com/macros/s/${id}/exec`;

/** Numbered, so a comment can be pointed at: "drop 2", "comments 2 and 4 are one problem". @param {string[]} lines */
const numbered = (lines) => lines.map((l, i) => `${i + 1}. ${l}`).join('\n');

/**
 * GitHub's own new-issue page filled in: the rider sees it there and presses the button. One comment uses the short form,
 * more go as one ride's list. @param {{lines: string[], build: string}} n
 */
export function issueUrl({ lines, build }) {
  const [form, title, words] = lines.length > 1 ? ['ride.yml', `Ride feedback: ${lines.length} comments`, numbered(lines)] : ['feedback.yml', `Feedback: ${lines[0].slice(0, 60)}`, lines[0]];
  return `https://github.com/${REPO}/issues/new?${new URLSearchParams({ template: form, title, feedback: words, version: build })}`;
}

/** How many of these, from the first, one issue can carry: always at least one. @param {string[]} lines @param {string} build @param {{relay?: boolean}} [o] */
export function fits(lines, build, { relay = false } = {}) {
  let n = Math.min(lines.length, RIDE_MAX);
  while (!relay && n > 1 && encodeURIComponent(issueUrl({ lines: lines.slice(0, n), build })).length > URL_MAX) n -= 1;
  return n;
}

/** The words for the share sheet. @param {{lines: string[], build: string}} n */
export const shareText = ({ lines, build }) => (lines.length > 1 ? `Domestique ride feedback (version ${build}):\n${numbered(lines)}` : `Domestique feedback: ${lines[0]} (version ${build})`);

const REFUSED = { out: 'This phone was signed out, so it didn’t go. Tap Send to post it yourself, or sign in again at the top of the front door.', code: 'That invite link no longer works. Ask for a new one.', full: "Today's feedback list is full. It will be tried again tomorrow.", bad: "It couldn't be taken as it is. Shorten it and send it again." };

/**
 * What a note is waiting for, or what became of it, in words.
 * @param {{state: string, n?: number, why?: string}} n
 */
export function stateLine(n) {
  if (n.state === 'sent') return `Sent, number ${n.n} on the list.`;
  if (n.state === 'back') return 'Taken back: closed on the list. The line can still be read there.';
  if (n.state === 'opened' && n.via === 'share') return 'Handed to the app you picked.';
  if (n.state === 'opened') return "Opened in GitHub. It's only sent if you posted it there.";
  if (n.state === 'ready') return n.why === 'full' ? REFUSED.full : n.why === 'later' ? "The list can't be reached just now. It goes by itself later." : 'Waiting for signal. It goes by itself.';
  if (n.state === 'refused') return REFUSED[n.why] ?? REFUSED.bad;
  return 'Not sent. Yours to send or drop.';
}

/**
 * The notes on this phone. States: held (just read back, may be dropped), review (the rider sends it after the ride),
 * ready (going out, or waiting for signal), sent, refused, back (sent, then taken back), opened (handed to GitHub's own page).
 * Notes sent together carry the same `ride`: one issue, so they go, land and are taken back as one.
 * The phone's storage is the one record: two tabs of the app share it, so each change starts from what is there now.
 */
export class Outbox {
  /** @param {{storage: Storage, build?: () => string, fetchImpl?: typeof fetch, now?: () => number, makeId?: () => string, onChange?: () => void, setTimer?: Function}} o */
  constructor({ storage, build = () => 'dev', fetchImpl = (...a) => globalThis.fetch(...a), now = () => Date.now(), makeId = () => crypto.randomUUID(), onChange = () => {}, setTimer = (f, ms) => { const h = setTimeout(f, ms); h.unref?.(); }, at = AT }) {
    Object.assign(this, { at, storage, build, fetchImpl, now, makeId, onChange, setTimer });
    this.busy = false;
    this.notes = [];
    this.sync();
    // one still held when the page closed was never confirmed by silence, so the rider looks at it
    if (this.notes.some((n) => n.state === 'held')) {
      this.notes = this.notes.map((n) => (n.state === 'held' ? { ...n, state: 'review' } : n));
      this.save();
    }
  }

  /** What the phone holds now, another tab's notes too. */
  sync() {
    if (this.unsaved) return; // the phone wouldn't store them: what is on this page is all there is
    try {
      const kept = JSON.parse(this.storage.getItem(NOTES_KEY)) ?? [];
      this.notes = (Array.isArray(kept) ? kept : []).filter((n) => n?.id && n.line);
    } catch {
      this.notes = []; // unreadable: start again
    }
  }

  /** The way out this phone has, or null (doorOf). */
  door() { return doorOf(this.storage, this.at); }

  /** May notes go by themselves? Only signed in or with an invite, and the rider's own yes. */
  auto() { return Boolean(this.door()) && this.storage.getItem(AUTO_KEY) === 'on'; }

  save() {
    const over = this.notes.filter((n) => ['sent', 'back'].includes(n.state)).slice(0, -KEEP);
    this.notes = this.notes.filter((n) => !over.includes(n));
    try {
      this.storage.setItem(NOTES_KEY, JSON.stringify(this.notes));
      this.unsaved = false;
    } catch {
      this.unsaved = true; // full storage: still on screen until the page closes
    }
    this.onChange();
  }

  /** @param {string} line @param {{state?: 'held'|'review'|'ready', id?: string, ride?: string}} [o] id: its own, when the same words could be handed over twice; ride: what goes with it. @returns {object|null} null when nothing is left to send */
  add(line, { state = 'review', id = this.makeId(), ride } = {}) {
    const text = cleanLine(line);
    if (!/\p{L}{2}/u.test(text)) return null;
    this.sync();
    const note = { id, ...(ride && { ride }), line: text, state, at: this.now(), build: String(this.build()).split(' ')[0] };
    this.notes.push(note);
    this.save();
    return note;
  }

  /** Every word of it, in as many lines as it takes. @param {string} text @param {{state?: string}} [o] @returns {object[]} */
  addAll(text, o) { return linesOf(text).map((l) => this.add(l, o)).filter(Boolean); }

  find(id) {
    this.sync();
    return this.notes.find((n) => n.id === id);
  }

  /** The notes that went with this one, itself too. @param {object} n */
  mates(n) { return n.ride ? this.notes.filter((x) => x.ride === n.ride) : [n]; }

  /**
   * Everything that waits for the rider, as one issue: on its way with an invite, else handed to GitHub's page.
   * @param {{via?: 'share'}} [o] @returns {{lines: string[], build: string, left: number}|null} left: more than one issue can
   *   carry, still waiting here; null when nothing waits
   */
  bundle({ via } = {}) {
    const all = this.toReview();
    if (!all.length) return null;
    const relay = !via && Boolean(this.door());
    const { build } = all.at(-1);
    const going = all.slice(0, via ? all.length : fits(all.map((n) => n.line), build, { relay }));
    const ride = this.makeId();
    going.forEach((n) => Object.assign(n, { ride, state: relay ? 'ready' : 'opened', why: undefined, via }));
    this.save();
    return { lines: going.map((n) => n.line), build, left: all.length - going.length };
  }

  /** @param {string} id @param {object} change */
  set(id, change) {
    const n = this.find(id);
    if (!n) return;
    Object.assign(n, change);
    this.save();
  }

  /** Better words for a note not sent yet. @param {string} id @param {string} line @returns {boolean} false when nothing is left to send */
  reword(id, line) {
    const text = cleanLine(line);
    if (!this.find(id) || !/\p{L}{2}/u.test(text)) return false;
    this.set(id, { line: text });
    return true;
  }

  /** Off the phone; a sent one is taken back first (takeBack). @param {string} id @returns {() => void} puts it back where it was */
  drop(id) {
    this.sync();
    const at = this.notes.findIndex((n) => n.id === id);
    const [gone] = at < 0 ? [] : this.notes.splice(at, 1);
    this.save();
    return () => {
      if (!gone || this.find(id)) return;
      this.notes.splice(at, 0, gone);
      this.save();
    };
  }

  /** Still the rider's to look at. */
  toReview() {
    this.sync();
    return this.notes.filter((n) => n.state === 'review' || n.state === 'refused');
  }

  /** The invite is gone: nothing goes by itself any more, so what was going waits for the rider. */
  hold() {
    this.sync();
    this.notes = this.notes.map((n) => (n.state === 'ready' ? { ...n, state: 'review', why: undefined } : n));
    this.save();
  }

  /** Send everything that is ready, one at a time, one made ready meanwhile too. Safe to call at any time. */
  async flush() {
    const invite = this.door();
    if (this.busy) return;
    if (!invite) return void (this.next(new Set()) && this.hold()); // signed out since: the rider sends it
    this.busy = true;
    const tried = new Set();
    try {
      for (let n; (n = this.next(tried));) {
        const all = this.mates(n);
        const key = n.ride ?? n.id;
        const mark = (change) => all.forEach((x) => this.set(x.id, change));
        all.forEach((x) => tried.add(x.id));
        const r = await this.post(invite, { op: 'add', id: key, ...(all.length > 1 ? { lines: all.map((x) => x.line) } : { line: n.line }), build: all.at(-1).build });
        if (r.ok && !all.some((x) => this.find(x.id))) await this.post(invite, { op: 'back', id: key }); // dropped while it was on its way
        else if (r.ok) mark({ state: 'sent', n: r.n, why: undefined });
        else if (REFUSED[r.why] && r.why !== 'full') mark({ state: 'refused', why: r.why });
        else {
          mark({ why: r.why }); // no signal, a full day, or GitHub is down: the rest would fare the same
          if (r.why !== 'full') this.setTimer(() => this.flush(), RETRY_MS);
          break;
        }
      }
    } finally {
      this.busy = false;
    }
  }

  /** @param {Set<string>} tried @returns {object|undefined} the next one to go, as it stands now */
  next(tried) {
    this.sync();
    return this.notes.find((n) => n.state === 'ready' && !tried.has(n.id));
  }

  /** Close a sent note on the list, and what went with it; one that hasn't gone is dropped. @param {string} id @returns {Promise<boolean>} */
  async takeBack(id) {
    const [n, invite] = [this.find(id), this.door()];
    const all = n ? this.mates(n) : [];
    if (n?.state === 'ready') {
      all.forEach((x) => this.drop(x.id));
      return true;
    }
    if (n?.state !== 'sent' || !invite) return false;
    const r = await this.post(invite, { op: 'back', id: n.ride ?? id });
    if (r.ok) all.forEach((x) => this.set(x.id, { state: 'back' }));
    return Boolean(r.ok);
  }

  /** text/plain keeps it a simple request, which Google's web apps need. The id lets the relay drop a repeat. */
  async post({ relay, code, home, token }, body) {
    try {
      if (home) {
        const res = await this.fetchImpl(`${home}/note`, { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(body), credentials: 'omit', signal: AbortSignal.timeout(TIMEOUT_MS) });
        if (res.status === 401) {
          if (signedIn(this.storage)?.token === token) this.storage.removeItem(K.homeSignIn); // so the next Send opens GitHub
          return { ok: false, why: 'out' };
        }
        const r = await res.json();
        return r?.ok === true || typeof r?.why === 'string' ? r : {};
      }
      const res = await this.fetchImpl(relayUrl(relay), { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ v: 1, code, ...body }), signal: AbortSignal.timeout(TIMEOUT_MS) });
      const r = await res.json();
      return r?.ok === true || typeof r?.why === 'string' ? r : {};
    } catch {
      return {};
    }
  }
}
