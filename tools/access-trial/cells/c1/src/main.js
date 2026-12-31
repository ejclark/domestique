import '@awesome.me/webawesome/dist/components/button/button.js';
import '@awesome.me/webawesome/dist/components/checkbox/checkbox.js';
import '@awesome.me/webawesome/dist/components/checkbox-group/checkbox-group.js';
import '@awesome.me/webawesome/dist/components/details/details.js';
import '@awesome.me/webawesome/dist/components/dialog/dialog.js';
import '@awesome.me/webawesome/dist/components/icon/icon.js';
import '@awesome.me/webawesome/dist/components/number-input/number-input.js';
import '@awesome.me/webawesome/dist/components/option/option.js';
import '@awesome.me/webawesome/dist/components/radio/radio.js';
import '@awesome.me/webawesome/dist/components/radio-group/radio-group.js';
import '@awesome.me/webawesome/dist/components/select/select.js';
import '@awesome.me/webawesome/dist/components/switch/switch.js';
import '@awesome.me/webawesome/dist/components/toast/toast.js';

const KEY = 'plan';
const DAYS = { 2: { body: 'full body', min: 50 }, 3: { body: 'full body', min: 45 }, 4: { body: 'upper body', min: 40 } };
const GOALS = ['build', 'lean'];
const RESTS = [45, 60, 90, 120, 180];
const TOGGLES = ['shorter', 'supersets', 'count', 'listen'];
const KIT = ['barbell', 'dumbbells', 'bench', 'rack', 'cable', 'pullup', 'ez'];
const LIFTS = ['bench', 'squat', 'deadlift', 'row', 'press', 'curl'];
const EZ = { min: 5, max: 60 };
const MESSAGE_MS = 10_000;

const $ = (id) => document.getElementById(id);

// ---- The plan, and where it is kept ----

const atFirst = () => ({
  days: 3, goal: 'build', shorter: false, supersets: false, count: true, listen: false, rest: 90,
  kit: Object.fromEntries(KIT.map((k) => [k, true])),
  ezLb: 25, usual: {},
});

/** What is kept, with anything missing or damaged replaced by the first choice. */
function load() {
  const plan = atFirst();
  let kept;
  try { kept = JSON.parse(localStorage.getItem(KEY)); } catch { /* unreadable: start fresh */ }
  if (!kept || typeof kept !== 'object') return plan;
  if (Object.hasOwn(DAYS, kept.days)) plan.days = Number(kept.days);
  if (GOALS.includes(kept.goal)) plan.goal = kept.goal;
  if (RESTS.includes(kept.rest)) plan.rest = kept.rest;
  for (const k of TOGGLES) if (typeof kept[k] === 'boolean') plan[k] = kept[k];
  for (const k of KIT) if (typeof kept.kit?.[k] === 'boolean') plan.kit[k] = kept.kit[k];
  if (typeof kept.ezLb === 'number' && !ezProblem(kept.ezLb)) plan.ezLb = kept.ezLb;
  for (const k of LIFTS) if (kept.usual?.[k] > 0) plan.usual[k] = Number(kept.usual[k]);
  return plan;
}

function keep() {
  try { localStorage.setItem(KEY, JSON.stringify(plan)); } catch { /* storage is off: the page still works */ }
}

/** Why a number can't be the EZ bar's weight, or '' when it can. */
function ezProblem(value) {
  const n = Number(value);
  if (value === '' || value == null || Number.isNaN(n)) return `Not kept: type a number from ${EZ.min} to ${EZ.max}.`;
  if (n < EZ.min || n > EZ.max) return `${n} lb is not kept: the bar can weigh ${EZ.min} to ${EZ.max} lb.`;
  if (!Number.isInteger(n * 2)) return `${n} lb is not kept: use steps of 0.5 lb.`;
  return '';
}

let plan = load();
let ezSettled = plan.ezLb; // the last weight that was finished, not one still being typed

// ---- Showing the plan ----

const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };

/** The lines of text that follow from the choices. */
function showTexts() {
  const { body, min } = DAYS[plan.days];
  const minutes = min - (plan.shorter ? 15 : 0) - (plan.supersets ? 5 : 0);
  setText($('next-text'), `${body}, about ${minutes} min, ${plan.shorter ? 10 : 16} sets`);

  setText($('kit-count'), `${KIT.filter((k) => plan.kit[k]).length} of ${KIT.length}`);

  const lifts = Object.keys(plan.usual).length;
  setText($('usual-count'), lifts ? `${lifts} ${lifts === 1 ? 'lift' : 'lifts'} filled in` : 'No lifts filled in yet');
}

/** Sets every control to the plan: on opening, on starting over and on undo. */
function showAll() {
  $('days').value = String(plan.days);
  $('goal').value = plan.goal;
  for (const el of document.querySelectorAll('[data-toggle]')) el.checked = plan[el.dataset.toggle];
  $('rest').value = String(plan.rest);
  for (const el of document.querySelectorAll('[data-kit]')) el.checked = plan.kit[el.dataset.kit];
  $('ez-lb').value = String(plan.ezLb);
  ezSettled = plan.ezLb;
  showError('ez-lb', 'ez-error', '');
  showTexts();
}

function showError(fieldId, errorId, text) {
  const field = $(fieldId);
  setText($(errorId), text);
  field.classList.toggle('wrong', Boolean(text));
  if (text) field.input?.setAttribute('aria-invalid', 'true');
  else field.input?.removeAttribute('aria-invalid');
}

function change(part) {
  Object.assign(plan, part);
  keep();
  showTexts();
}

// ---- The choices ----

$('days').addEventListener('change', () => change({ days: Number($('days').value) }));
$('goal').addEventListener('change', () => change({ goal: $('goal').value }));
$('rest').addEventListener('change', () => change({ rest: Number($('rest').value) }));
for (const el of document.querySelectorAll('[data-toggle]')) {
  el.addEventListener('change', () => change({ [el.dataset.toggle]: el.checked }));
}
for (const el of document.querySelectorAll('[data-kit]')) {
  el.addEventListener('change', () => change({ kit: { ...plan.kit, [el.dataset.kit]: el.checked } }));
}

// Typing "70" passes through a fine "7": while typing, a number that turns out wrong gives back the last finished one.
$('ez-lb').addEventListener('input', () => {
  const typed = $('ez-lb').value;
  const problem = ezProblem(typed);
  change({ ezLb: problem ? ezSettled : Number(typed) });
  // Too much can't come right by typing on; too little may ("3" on the way to "30"), so that waits until it's finished.
  if (!problem) showError('ez-lb', 'ez-error', '');
  else if (Number(typed) > EZ.max) showEzProblem(problem);
});
$('ez-lb').addEventListener('change', () => {
  const problem = ezProblem($('ez-lb').value);
  if (problem) {
    change({ ezLb: ezSettled });
    showEzProblem(problem);
  } else {
    ezSettled = Number($('ez-lb').value);
    change({ ezLb: ezSettled });
    showError('ez-lb', 'ez-error', '');
  }
});
const showEzProblem = (problem) => showError('ez-lb', 'ez-error', `${problem} It is still ${plan.ezLb} lb.`);

// ---- What you usually lift ----

let weightTyped = false;
const showUsualWeight = () => { $('weight').value = String(plan.usual[$('lift').value] ?? ''); };

$('usual-open').addEventListener('click', () => {
  $('lift').value = LIFTS[0];
  weightTyped = false;
  showUsualWeight();
  showError('weight', 'weight-error', '');
  $('usual-box').open = true;
});
$('lift').addEventListener('change', () => {
  // Show what is kept for this lift, unless a weight was already typed for it.
  if (!weightTyped) showUsualWeight();
});
$('weight').addEventListener('input', () => {
  weightTyped = $('weight').value !== '';
  showError('weight', 'weight-error', '');
});
$('usual-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const lb = Number($('weight').value);
  if (!(lb > 0)) {
    showError('weight', 'weight-error', 'Type a weight above 0 lb.');
    $('weight').focus();
    return;
  }
  change({ usual: { ...plan.usual, [$('lift').value]: lb } });
  $('usual-box').open = false;
});

// ---- Start the plan over ----

let before = null; // the plan as it was, from "Start over" until the message with "Undo" is up

$('restart-open').addEventListener('click', () => { $('restart-box').open = true; });
$('restart-yes').addEventListener('click', () => {
  if (before) return; // a second tap while the box closes must not replace what Undo brings back
  before = structuredClone(plan);
  plan = atFirst();
  keep();
  showAll();
  $('restart-box').open = false;
});
$('restart-box').addEventListener('wa-after-hide', (event) => {
  if (event.target !== $('restart-box') || !before) return;
  const undoTo = before;
  before = null;
  showStartedOver(undoTo);
});

let message = null;
async function showStartedOver(undoTo) {
  message?.remove();
  // The part's own clock stops for its close button but not for Undo, so the clock is kept here.
  const item = await $('toast').create(
    '<div class="toast-row"><span>Plan started over</span> <wa-button class="undo" size="s" appearance="outlined">Undo</wa-button></div>',
    { allowHtml: true, variant: 'success', duration: 0 },
  );
  message = item;

  let timer;
  const hold = () => clearTimeout(timer);
  const run = () => { hold(); timer = setTimeout(() => item.hide(), MESSAGE_MS); };
  item.addEventListener('pointerenter', hold);
  item.addEventListener('pointerleave', run);
  item.addEventListener('focusin', hold);
  item.addEventListener('focusout', run);
  item.addEventListener('wa-hide', hold);
  run();

  item.querySelector('.undo').addEventListener('click', () => {
    plan = structuredClone(undoTo);
    keep();
    showAll();
    $('restart-open').focus({ preventScroll: true });
    hold();
    item.hide();
    $('say').textContent = '';
    setTimeout(() => { $('say').textContent = 'Your plan is back'; }, 100);
  }, { once: true });
}

showAll();
