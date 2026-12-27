/**
 * One open ride (ADR 0046): what Stop opens, and what the app opens on while a ride waits, in place of the start screen
 * with the summary far below it. One lead number (the ride's time) over the ride's own shape, three numbers under it,
 * and what becomes of it: Save keeps it, Resume carries it on, Discard throws it away. Length never decides: a
 * five-minute cool-down counts as much as an hour. The whole summary is a tap away.
 *
 * finishModel, finishHtml and noteHtml are pure; setupFinish puts them on the page.
 */
import { shareModel } from './share-card.js';
import { dayLabel, clockLabel } from './format.js';
import { drawOnly } from './home/follow.js';

/** Taps this soon after the screen opens are the finger that held Stop, not a choice; this soon after it closes, the second half of a double tap. */
export const GRACE_MS = 700;
/** Was that a moment ago? A phone that has set its clock back since can't say, and must not swallow every tap until the old time comes round. @param {number} at @param {number} [now] */
export const justNow = (at, now = Date.now()) => now >= at && now - at < GRACE_MS;

/**
 * @param {{sum: object, samples: object[], ftp: number, maxHr: number, waited?: boolean, talked?: boolean, copied?: boolean, notes?: number, asked?: string[], lead?: 'hr'|'power', timeZone?: string}} o
 *   waited: the page closed on it, so the app opens with it; talked: the coach's report has something in it; notes: feedback from the ride the rider hasn't decided on;
 *   asked: what the coach's questions showed (quiz-lines.js)
 */
export function finishModel({ sum, samples, ftp, maxHr, waited = false, talked = false, copied = false, notes = 0, asked = [], lead = 'hr', timeZone }) {
  const hrs = samples.filter((s) => !s.held && s.hr > 0).map((s) => s.hr);
  const read = hrs.length > 0 || samples.some((s) => s.watts > 0);
  const load = sum.tss ?? sum.hrLoad?.value ?? null;
  const at = samples[0]?.t;
  const shape = read ? shareModel({ sum, samples, ftp, maxHr, date: new Date(at) }) : { bars: [], by: '' };
  const power = Number.isFinite(sum.avgW) && [`${sum.avgW} W`, 'avg power'];
  const heart = hrs.length > 0 && [`${Math.round(hrs.reduce((a, b) => a + b, 0) / hrs.length)} bpm`, 'avg heart rate'];
  return {
    read, waited, talked, copied, notes, asked: asked ?? [],
    status: copied ? 'Copied. Now paste it where you want to send it.' : !read ? 'No sensor sent a reading' : waited ? 'Left open' : 'Stopped',
    title: waited ? `${dayLabel(at, timeZone, { weekday: true })}, ${clockLabel(at, timeZone)}` : sum.title ?? 'Your ride',
    time: sum.moving,
    // a ride shorter than the picture has slices has gaps in it that nobody rode
    bars: shape.bars.map((b) => b.h).filter((h) => h || samples.length >= shape.bars.length),
    by: shape.by === 'power' ? 'power' : 'hr',
    facts: [
      ...(lead === 'power' ? [power, heart] : [heart, power]), // heart rate first, unless the ride was coached by power
      read && load !== null && [String(load), 'load'],
    ].filter(Boolean),
    main: waited ? 'resume' : !read && talked && !copied ? 'copy' : 'done',
  };
}

/** What each button does, in its own word, so no line has to explain them. With no reading there is nothing to save or discard: Done only leaves. */
const WORDS = { done: 'Save ride', copy: 'Copy report', resume: 'Resume', discard: 'Discard', story: 'How it went', notes: 'Your feedback' };
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** The ride's shape: one bar a slice, power (or heart rate) over its own top. */
function shapeSvg({ bars, by }) {
  if (!bars.some(Boolean)) return '';
  const w = 100 / bars.length;
  const rects = bars.map((h, i) => (h ? `<rect x="${(i * w).toFixed(2)}" y="${(30 - h * 30).toFixed(2)}" width="${(w * 0.72).toFixed(2)}" height="${(h * 30).toFixed(2)}"/>` : '')).join('');
  return `<svg class="fin-shape" data-by="${by}" viewBox="0 0 100 30" preserveAspectRatio="none" role="img" aria-label="Your ${by === 'power' ? 'power' : 'heart rate'}, start to end">${rects}</svg>`;
}

/** @param {ReturnType<typeof finishModel>} m */
export function finishHtml(m) {
  const act = (a, cls = 'fin-act') => `<button type="button" class="${cls}" data-finish-act="${a}">${a === 'done' && !m.read ? 'Done' : WORDS[a]}${a === 'notes' ? ` (${m.notes})` : ''}</button>`;
  const more = ['done', 'resume', m.read && 'discard', m.read && 'story', m.notes > 0 && 'notes', m.talked && 'copy'].filter((a) => a && a !== m.main);
  return `<p class="fin-status" data-waited="${m.waited}" role="status">${m.status}</p>
    <h2 class="fin-title">${esc(m.title)}</h2>
    <p class="fin-time"><b>${m.time}</b><span>riding time</span></p>
    ${shapeSvg(m)}
    <ul class="fin-facts">${m.facts.map(([v, k]) => `<li><b>${v}</b><span>${k}</span></li>`).join('')}</ul>
    ${m.asked.length ? `<p class="fin-asked">${esc(m.asked.join(' '))}</p>` : ''}
    ${m.read ? '<p class="fin-only" data-only hidden>Rides are kept in this browser only. <a href="devices.html">Sign in to keep a copy</a></p>' : ''}
    <div class="fin-acts">${act(m.main, 'fin-main')}
    <div class="fin-more" data-n="${more.length}">${more.map((a) => act(a)).join('')}</div></div>`;
}

/**
 * The line on the start screen after the choice, with the one tap that may be wanted next.
 * @param {'saved'|'failed'|'unkept'|'discarded'} what unkept: part of it is only in this page @param {string} time the ride's time
 */
export function noteHtml(what, time) {
  const [text, act, word] = {
    saved: [`${time} ride saved.`, 'see', 'See it'],
    failed: [`${time} ride not saved yet. It's still on this phone and will be tried again.`, 'file', 'Save the file'],
    unkept: [`${time} ride is not saved: this phone is out of room. Save the file before you close this page.`, 'file', 'Save the file'],
    discarded: [`${time} ride discarded.`, 'undo', 'Undo'],
  }[what];
  return `<p data-what="${what}">${text}</p><button type="button" data-note-act="${act}">${word}</button>`;
}

/**
 * The screen and the line on the page. body[data-finish] is "card" (the screen alone), "story" (the whole summary under it) or "notes" (the ride's feedback under it).
 * @param {{onDone: () => void, onResume: () => void, onDiscard: () => void, onUndo: () => void, onSee: () => void, onFile: () => void, onCopy: () => Promise<boolean>, onNotes?: () => void}} o
 *   onCopy resolves false when the phone wouldn't copy and the words are shown to copy by hand
 */
export function setupFinish({ onDone, onResume, onDiscard, onUndo, onSee, onFile, onCopy, onNotes = () => {} }) {
  const $ = (id) => document.getElementById(id);
  const [box, note] = [$('finish'), $('ride-note')];
  let shown = null; // finishModel's input
  let openedAt = 0;
  let leftAt = 0;
  const draw = () => {
    const had = box.contains(document.activeElement) ? document.activeElement.dataset.finishAct : null;
    box.innerHTML = finishHtml(finishModel(shown));
    drawOnly(); // whether anybody copies it
    if (had) box.querySelector(`[data-finish-act="${had}"]`)?.focus(); // a redraw keeps a keyboard or screen-reader user where they were
  };
  const view = (v) => {
    if (v) document.body.dataset.finish = v;
    else delete document.body.dataset.finish;
    box.hidden = !v;
  };
  const story = () => {
    view('story');
    $('summary').hidden = false;
    $('summary').scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const close = () => {
    shown = null;
    view(null);
    note.hidden = true;
  };
  const leave = (then) => () => {
    leftAt = Date.now();
    close();
    $('summary').hidden = true;
    scrollTo({ top: 0, behavior: 'instant' });
    then();
    leftAt = Date.now(); // again: a phone busy putting the ride away hears a second tap only now
  };
  const acts = {
    done: leave(onDone),
    discard: leave(onDiscard),
    resume: () => {
      leftAt = Date.now();
      onResume();
      leftAt = Date.now();
    },
    story,
    notes: () => {
      view('notes');
      onNotes();
    },
    copy: async () => {
      const ok = await onCopy();
      if (!shown) return;
      if (!ok) return void story();
      shown = { ...shown, copied: true };
      draw();
    },
  };
  // Start ride comes up right under these buttons: the second half of a double tap on New ride started a ride nobody asked for (Dec 22)
  document.addEventListener('click', (e) => {
    if (!justNow(leftAt)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, { capture: true });
  box.addEventListener('click', (e) => {
    const act = e.target.closest('button')?.dataset.finishAct;
    if (act && shown && !justNow(openedAt)) acts[act]();
  });
  note.addEventListener('click', (e) => {
    const act = e.target.closest('button')?.dataset.noteAct;
    if (!act) return;
    if (act !== 'file') note.hidden = true;
    ({ undo: onUndo, see: onSee, file: onFile })[act]();
  });
  return {
    /** @param {Parameters<typeof finishModel>[0]} o */
    open(o) {
      shown = o;
      openedAt = Date.now();
      note.hidden = true;
      draw();
      view('card');
      scrollTo({ top: 0, behavior: 'instant' });
    },
    /** @param {Parameters<typeof noteHtml>[0]} what @param {string} time */
    say(what, time) {
      note.innerHTML = noteHtml(what, time);
      note.hidden = false;
    },
    /** Feedback was sent, dropped or added below: its button keeps count. @param {number} n */
    waiting(n) {
      if (!shown || (shown.notes ?? 0) === n) return;
      shown = { ...shown, notes: n };
      draw();
    },
    close,
    /** Discard from elsewhere on the page: the button at the end of the summary. */
    discard: () => shown && acts.discard(),
  };
}
