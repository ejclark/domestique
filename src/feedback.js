/**
 * Quick feedback after a show ride: a light usability test the tester runs
 * on the phone they were just handed.
 *
 * Three or four tasks, each a task from the frozen bank (test/ux/tasks.json),
 * so a live answer lines up with the blind-rider scores for the same task.
 * For each the tester says done or not done and how easy it was (the Single
 * Ease Question, 1 very hard to 7 very easy), then answers one open
 * question. Answers stay on the phone (localStorage) and go out only when
 * the owner copies or shares them: one JSON record whose `rows` are
 * docs/ux-scores.csv lines (method `live`), ready to append (docs/demo.md).
 * Nothing is sent to any server.
 *
 * feedbackRecord and saveFeedback are pure and tested
 * (test/acceptance/s2.test.js); setupFeedback wires the sheet.
 */

import { watchDialog } from './close-reasons.js';
import { phone } from './saved.js';
import { K } from './saved-keys.js';
import { action, actionNode } from './kit/press/button.js';
import { group, options } from './kit/pick/pick.js';
import { tick } from './kit/switch/switch.js';
import { copyBox, field } from './kit/type/field.js';

/** Where the sessions are kept on the phone. */
export const FEEDBACK_KEY = K.feedback;

/** docs/ux-scores.csv's columns (tools/ux-eval/score.mjs CSV_HEADER; a test keeps them equal). */
const CSV_HEADER = 'date,commit,task,persona,pass,ease,method';

/** The tasks, each a bank task id with the ask worded for someone who just watched the show. */
export const FEEDBACK_TASKS = [
  { id: 'live-04', ask: 'During the ride: could you tell what was coming next, and when?' },
  { id: 'live-01', ask: 'During the ride: could you tell if the rider was doing what was asked?' },
  { id: 'sum-02', ask: 'On the summary: find what this ride trained.' },
  { id: 'sum-01', ask: 'On the summary: find how hard the ride was and when you\u2019d be recovered.' },
];

/** The one open question. */
export const OPEN_QUESTION = 'What would make you use this?';

/** The Single Ease Question's ends, as the scale is labelled. */
const EASE_ENDS = ['Very hard', 'Very easy'];

/**
 * One feedback session as a record the scored loop takes.
 * @param {{answers: Object<string, {done?: boolean, ease?: number}>, open?: string, trains?: boolean,
 *   date: string, commit: string}} o
 *   trains: the tester trains with power or heart-rate zones (the bank's owner persona) or not (new)
 * @returns {{format: string, date: string, commit: string, method: string, persona: string, header: string,
 *   rows: string[], tasks: object[], open: string}}
 */
export function feedbackRecord({ answers, open = '', trains = false, date, commit: build }) {
  const commit = String(build).trim().split(/[\s,]+/)[0] || 'unknown'; // the footer's "11085eb 2026-12-19T14:55Z": the sha alone
  const persona = trains ? 'owner' : 'new';
  const tasks = FEEDBACK_TASKS.filter((t) => typeof answers[t.id]?.done === 'boolean').map((t) => {
    const e = Number(answers[t.id].ease);
    return { id: t.id, ask: t.ask, done: answers[t.id].done, ease: Number.isFinite(e) && e > 0 ? Math.max(1, Math.min(7, Math.round(e))) : null };
  });
  const rows = tasks.map((t) => [date, commit, t.id, persona, t.done ? 1 : 0, t.ease ?? '', 'live'].join(','));
  return { format: 'domestique-feedback/1', date, commit, method: 'live', persona, header: CSV_HEADER, rows, tasks, open: String(open).trim() };
}

/**
 * Keep a session on the phone, after any kept before.
 * @param {{getItem: Function, setItem: Function}} storage
 * @param {object} record
 * @returns {object[]} every session kept
 */
export function saveFeedback(storage, record) {
  let all = [];
  try {
    all = JSON.parse(storage.getItem(FEEDBACK_KEY)) ?? [];
  } catch {
    /* bad JSON: start a new list */
  }
  if (!Array.isArray(all)) all = [];
  all.push(record);
  storage.setItem(FEEDBACK_KEY, JSON.stringify(all));
  return all;
}

/** Today as YYYY-MM-DD on the phone's clock. */
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** The sheet's markup: a row per task, the open question, then save. */
function sheetHtml() {
  const ease = (id) => options({ name: `ease-${id}` }, Array.from({ length: 7 }, (_, i) => ({ value: i + 1, words: `<span>${i + 1}</span>` })));
  const rows = FEEDBACK_TASKS.map((t) => `<fieldset class="fb-task" data-id="${t.id}"><legend>${t.ask}</legend>
    <div class="fb-done" ${group({ named: 'Done or not' })}>${options({ name: `done-${t.id}` }, [{ value: 1, words: '<span>Done</span>' }, { value: 0, words: '<span>Not done</span>' }])}</div>
    <div class="fb-ease" ${group({ named: 'How easy was it, 1 very hard to 7 very easy' })}>${ease(t.id)}</div>
    <small class="fb-ends"><span>${EASE_ENDS[0]}</span><span>${EASE_ENDS[1]}</span></small></fieldset>`).join('');
  return `<form method="dialog" class="fb-form">
    <h2>Quick feedback</h2>
    <p class="fb-lead">Try each one on this phone, then mark it. For the summary ones, tap Back to the summary; your marks stay. About a minute, and answers stay on this phone.</p>
    ${rows}
    ${field([OPEN_QUESTION], { kind: 'long', name: 'open', rows: 2, row: { class: 'fb-open' } })}
    ${tick(['', ' I train with power or heart-rate zones'], { name: 'trains', row: { class: 'fb-trains' } })}
    <div class="fb-actions">${action('Back to the summary', { does: 'open', type: 'submit', value: 'back', class: 'fb-quiet' })}${action('Save answers', { does: 'save', type: 'submit', value: 'save', class: 'fb-save' })}</div>
  </form>
  <div class="fb-out" hidden>
    <h2>Thanks, saved on this phone</h2>
    <p class="fb-lead">Send these to the owner: Share or Copy. Nothing was sent anywhere.</p>
    ${copyBox({ named: 'Your answers as text', class: 'fb-json', rows: 6 })}
    <div class="fb-actions">${action('Copy', { does: 'send', type: 'button', class: 'fb-copy' })}${action('Share', { does: 'send', type: 'button', class: 'fb-share' })}${action('Done', { does: 'open', type: 'button', class: 'fb-close fb-quiet' })}</div>
  </div>`;
}

/** Read the form into feedbackRecord's answers. */
function readForm(form) {
  const answers = {};
  for (const t of FEEDBACK_TASKS) {
    const done = form.querySelector(`input[name="done-${t.id}"]:checked`)?.value;
    const ease = form.querySelector(`input[name="ease-${t.id}"]:checked`)?.value;
    if (done !== undefined) answers[t.id] = { done: done === '1', ease: ease ? Number(ease) : null };
  }
  return { answers, open: form.elements.open.value, trains: form.elements.trains.checked };
}

/**
 * Wire the sheet: after a show ride (show.js sets data-show="done") the
 * summary offers it; saving keeps the session and shows the JSON to copy
 * or share in one tap.
 */
function setupFeedback() {
  const $ = (id) => document.getElementById(id);
  const body = document.body;
  const dialog = document.createElement('dialog');
  dialog.id = 'feedback';
  dialog.className = 'fb-sheet';
  dialog.innerHTML = sheetHtml();
  body.appendChild(dialog);
  const form = dialog.querySelector('.fb-form');
  const out = dialog.querySelector('.fb-out');
  const json = dialog.querySelector('.fb-json');
  const watch = watchDialog(dialog, 'feedback'); // why it closed (close-reasons.js); recording only

  const offer = actionNode('Quick feedback: 4 short tasks, about a minute', { does: 'open', id: 'feedback-open', type: 'button', class: 'fb-offer', hidden: true });
  $('summary')?.prepend(offer);

  // marks stay while the tester goes back to look at the summary; a saved sheet starts fresh for the next tester
  const open = () => {
    if (form.hidden) form.reset();
    form.hidden = false;
    out.hidden = true;
    dialog.showModal ? dialog.showModal() : dialog.setAttribute('open', '');
    watch.opened();
  };
  offer.addEventListener('click', open);
  form.addEventListener('submit', (e) => {
    const why = e.submitter?.value;
    if (why !== 'save') {
      watch.because('close-button'); // "Back to the summary" closes the dialog (method="dialog"), marks kept
      return;
    }
    e.preventDefault();
    const rec = feedbackRecord({ ...readForm(form), date: today(), commit: $('version')?.textContent?.trim() || 'unknown' });
    saveFeedback(phone, rec);
    json.value = JSON.stringify(rec, null, 2);
    form.hidden = true;
    out.hidden = false;
    offer.textContent = 'Feedback saved. Add another tester';
  });
  dialog.querySelector('.fb-copy').addEventListener('click', async (e) => {
    try {
      await navigator.clipboard.writeText(json.value);
      e.target.textContent = 'Copied';
    } catch {
      json.select(); // no clipboard access: selected, ready for the phone's own Copy
    }
  });
  const share = dialog.querySelector('.fb-share');
  if (!navigator.share) share.hidden = true;
  share.addEventListener('click', () => navigator.share?.({ title: 'Domestique feedback', text: json.value }).catch(() => {}));
  dialog.querySelector('.fb-close').addEventListener('click', () => {
    watch.because('close-button');
    return dialog.close?.() ?? dialog.removeAttribute('open');
  });

  // only a show ride's summary offers it; a real ride's summary stays as it was
  new MutationObserver(() => {
    offer.hidden = body.dataset.show !== 'done';
  }).observe(body, { attributes: true, attributeFilter: ['data-show', 'data-riding'] });
}

if (globalThis.document?.getElementById('summary')) setupFeedback();
