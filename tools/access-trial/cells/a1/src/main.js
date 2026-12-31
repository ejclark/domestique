import './parts/choice-group.js';
import './parts/on-off.js';
import './parts/pick-list.js';
import './parts/tick-group.js';
import './parts/number-field.js';
import './parts/fold-out.js';
import './parts/box-over.js';
import './parts/toast-list.js';
import { atFirst, keep, load, nextWorkout } from './plan.js';

const $ = (id) => document.getElementById(id);
const toasts = $('toasts');
let plan = load();

// The parts that each hold one value of the plan: [part, name in the plan, from the part's value to the plan's].
const simple = [
  [$('days'), 'days', Number],
  [$('goal'), 'goal', String],
  [$('shorter'), 'shorter', Boolean],
  [$('supersets'), 'supersets', Boolean],
  [$('count'), 'count', Boolean],
  [$('listen'), 'listen', Boolean],
  [$('rest'), 'rest', Number],
  [$('ez-lb'), 'ezLb', Number],
];

/** The words on the page that follow from the plan. */
function describe() {
  const next = nextWorkout(plan);
  if ($('next').textContent !== next) $('next').textContent = next; // spoken only when it changes
  const kit = Object.values(plan.kit);
  $('equipment').note = `${kit.filter(Boolean).length} of ${kit.length} ticked, EZ bar ${plan.ezLb} lb`;
  const lifts = Object.keys(plan.usual).length;
  $('usual-count').textContent = lifts ? `${lifts} ${lifts === 1 ? 'lift' : 'lifts'} filled in` : 'No lifts filled in yet';
}

/** Put the whole plan on the page. */
function show() {
  for (const [part, name] of simple) part.value = plan[name];
  $('kit').value = Object.keys(plan.kit).filter((item) => plan.kit[item]);
  describe();
}

function changed() {
  describe();
  if (!keep(plan)) toasts.say('This browser will not store your plan. It lasts until you close the page.');
}

for (const [part, name, from] of simple) {
  part.addEventListener('pick', () => { plan[name] = from(part.value); changed(); });
}
$('kit').addEventListener('pick', () => {
  const ticked = $('kit').value;
  for (const item of Object.keys(plan.kit)) plan.kit[item] = ticked.includes(item);
  changed();
});

// What you usually lift
const lift = $('lift');
const weight = $('lift-lb');
let shownFor;
$('usual').addEventListener('click', () => {
  lift.value = shownFor = 'bench';
  weight.value = plan.usual.bench;
  $('usual-box').open($('usual'));
});
lift.addEventListener('pick', () => {
  // A weight typed before the lift was picked stays, unless the new lift has one of its own.
  const typed = weight.text !== String(plan.usual[shownFor] ?? '');
  shownFor = lift.value;
  if (plan.usual[shownFor] != null || !typed) weight.value = plan.usual[shownFor];
});
$('usual-box').addEventListener('yes', (event) => {
  if (!weight.commit(true)) {
    event.preventDefault();
    weight.focus();
    return;
  }
  plan.usual[lift.value] = weight.value;
  changed();
});

// Start the plan over
$('start-over').addEventListener('click', () => $('start-box').open($('start-over')));
$('start-box').addEventListener('yes', () => {
  $('start-box').close(); // first, or the message lands behind the box and is not read out
  const before = plan;
  plan = atFirst();
  show();
  changed();
  toasts.say('Plan started over', {
    action: 'Undo',
    seconds: 12,
    onAction: () => {
      plan = before;
      show();
      changed();
      toasts.say('Your plan is back');
    },
  });
});

// The same page open in another tab
addEventListener('storage', ({ key }) => {
  if (key !== 'plan' && key !== null) return;
  plan = load();
  show();
});

show();
