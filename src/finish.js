/**
 * The finish screen (ADR 0045): what Stop opens, in place of the start screen with the summary far below it. It answers
 * "am I done, is it saved, did it count?" at a glance: one lead number (the ride's time) over the ride's own shape,
 * three numbers under it, Test or Ride already picked, and one main button. The whole summary is a tap away.
 *
 * finishModel and finishHtml are pure; setupFinish puts them on the page.
 */
import { shareModel } from './share-card.js';

/** Stop can be taken back this long: long enough for an accident noticed late, short enough to be the same ride. Our pick. */
export const KEEP_RIDING_MS = 10 * 60000;
/** Taps this soon after the screen opens are the finger that held Stop, not a choice. */
const GRACE_MS = 700;

const STATUS = { saving: 'Saving…', saved: 'Saved', failed: 'Not saved yet', none: 'Nothing to save' };
const COUNTS = { ride: 'Counts toward your records', test: 'Kept apart from your records' };

/**
 * @param {{sum: object, samples: object[], ftp: number, maxHr: number, kind: 'test'|'ride', state: 'saving'|'saved'|'failed'|'none',
 *   canResume?: boolean, talked?: boolean, copied?: boolean}} o
 *   state none: no sensor sent a reading; talked: the coach's report has something in it
 */
export function finishModel({ sum, samples, ftp, maxHr, kind, state, canResume = false, talked = false, copied = false }) {
  const hrs = samples.filter((s) => !s.held && s.hr > 0).map((s) => s.hr);
  const load = sum.tss ?? sum.hrLoad?.value ?? null;
  const facts = [
    Number.isFinite(sum.avgW) && [`${sum.avgW} W`, 'avg power'],
    hrs.length && [`${Math.round(hrs.reduce((a, b) => a + b, 0) / hrs.length)} bpm`, 'avg heart rate'],
    load !== null && [String(load), 'load'],
  ].filter(Boolean);
  const shape = samples.length ? shareModel({ sum, samples, ftp, maxHr, date: new Date(samples[0].t) }) : { bars: [], by: '' };
  const none = state === 'none';
  return {
    state, kind, canResume, talked, copied, facts,
    status: STATUS[state],
    title: sum.title ?? (kind === 'test' ? 'Test' : 'Ride'),
    time: sum.moving,
    // a ride shorter than the picture has slices has gaps in it that nobody rode
    bars: none ? [] : shape.bars.map((b) => b.h).filter((h) => h || samples.length >= shape.bars.length),
    by: shape.by === 'power' ? 'power' : 'hr',
    note: none ? 'No sensor sent a reading.' : state === 'failed' ? 'It is still on this phone and will be tried again.' : COUNTS[kind],
    main: state === 'failed' ? 'file' : kind === 'test' && talked && !copied ? 'copy' : 'done',
  };
}

const WORDS = { done: 'Done', copy: 'Copy report', file: 'Save the file', resume: 'Keep riding', story: 'How it went' };
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** The ride's shape: one bar a slice, power (or heart rate) over its own top. */
function shapeSvg({ bars, by }) {
  if (!bars.some(Boolean)) return '';
  const w = 100 / bars.length;
  const rects = bars.map((h, i) => (h ? `<rect x="${(i * w).toFixed(2)}" y="${(30 - h * 30).toFixed(2)}" width="${(w * 0.72).toFixed(2)}" height="${(h * 30).toFixed(2)}"/>` : '')).join('');
  return `<svg class="fin-shape" data-by="${by}" viewBox="0 0 100 30" preserveAspectRatio="none" role="img" aria-label="Your ${by === 'power' ? 'power' : 'heart rate'}, start to end">${rects}</svg>`;
}

/** The Ride or Test switch, on the finish screen and on a reopened ride. @param {'test'|'ride'} kind */
export function kindHtml(kind, note = COUNTS[kind]) {
  const b = (k, word) => `<button type="button" data-finish-kind="${k}" aria-pressed="${k === kind}">${word}</button>`;
  return `<div class="fin-kind" role="group" aria-label="What was this?">${b('ride', 'Ride')}${b('test', 'Test')}</div><p class="fin-note">${note}</p>`;
}

/** @param {ReturnType<typeof finishModel>} m */
export function finishHtml(m) {
  const act = (a, cls = 'fin-act') => `<button type="button" class="${cls}" data-finish-act="${a}">${WORDS[a]}</button>`;
  const more = [m.main !== 'done' && 'done', m.canResume && 'resume', m.state !== 'none' && 'story', m.talked && m.main !== 'copy' && 'copy'].filter(Boolean);
  return `<p class="fin-status" data-state="${m.state}" role="status">${m.status}</p>
    <h2 class="fin-title">${esc(m.title)}</h2>
    <p class="fin-time"><b>${m.time}</b><span>riding time</span></p>
    ${shapeSvg(m)}
    <ul class="fin-facts">${m.facts.map(([v, k]) => `<li><b>${v}</b><span>${k}</span></li>`).join('')}</ul>
    ${m.state === 'saving' || m.state === 'saved' ? kindHtml(m.kind, m.note) : `<p class="fin-note">${m.note}</p>`}
    ${act(m.main, 'fin-main')}
    <div class="fin-more">${more.map((a) => act(a)).join('')}</div>`;
}

/**
 * The screen on the page. body[data-finish] is "card" (this alone) or "story" (this, then the whole summary).
 * @param {{onKind: (kind: 'test'|'ride') => void, onResume: () => void, onFile: () => void, onCopy: () => Promise<boolean>}} o
 *   onCopy resolves false when the phone wouldn't copy and the words are shown to copy by hand
 */
export function setupFinish({ onKind, onResume, onFile, onCopy }) {
  const box = document.getElementById('finish');
  let shown = null; // finishModel's input
  let openedAt = 0;
  let expiry = null;
  const draw = () => {
    const { finishAct, finishKind } = box.contains(document.activeElement) ? document.activeElement.dataset : {};
    box.innerHTML = finishHtml(finishModel(shown));
    // a redraw keeps a keyboard or screen-reader user where they were
    const at = finishKind ? `[data-finish-kind="${finishKind}"]` : finishAct ? `[data-finish-act="${finishAct}"]` : null;
    if (at) box.querySelector(at)?.focus();
  };
  const view = (v) => {
    if (v) document.body.dataset.finish = v;
    else delete document.body.dataset.finish;
    box.hidden = !v;
  };
  const story = () => {
    view('story');
    document.getElementById('summary').scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const close = () => {
    clearTimeout(expiry);
    shown = null;
    view(null);
  };
  const acts = {
    done: () => {
      close();
      document.getElementById('summary').hidden = true; // it is in Past rides now
      scrollTo({ top: 0, behavior: 'instant' });
    },
    resume: onResume,
    file: onFile,
    story,
    copy: async () => {
      const ok = await onCopy();
      if (!shown) return;
      if (!ok) return void story();
      set({ copied: true });
      box.querySelector('.fin-status').textContent = 'Copied. Paste it into the chat.';
    },
  };
  const set = (change) => {
    if (!shown) return;
    shown = { ...shown, ...change };
    draw();
  };
  box.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !shown || Date.now() - openedAt < GRACE_MS) return;
    const { finishAct, finishKind } = b.dataset;
    if (finishAct) acts[finishAct]();
    else if (finishKind && finishKind !== shown.kind) {
      set({ kind: finishKind });
      onKind(finishKind);
    }
  });
  return {
    /** @param {Parameters<typeof finishModel>[0]} o */
    open(o) {
      shown = o;
      openedAt = Date.now();
      draw();
      view('card');
      scrollTo({ top: 0, behavior: 'instant' });
      clearTimeout(expiry);
      if (o.canResume) expiry = setTimeout(() => set({ canResume: false }), KEEP_RIDING_MS);
    },
    set,
    close,
  };
}
