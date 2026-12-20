/**
 * The start screen by intent (charters: ENTRY_CHARTERS below; Eric, Dec 20
 * 12:29 AM: "It is a huge scroll with way to much content overload. This
 * requires structure. First, workout ride vs application development.. you
 * generally only need to connect sensors in an actual ride.. or occasional
 * testing on the hardware").
 *
 * Eric, 12:30 AM: "The simulation mode should be reached to demo.. improved
 * clarity": the practice rides (Show me a ride, Simulate any workout) live
 * under one Demo answer.
 *
 * body[data-intent] is "ride" (the default), "demo" or "test", remembered on this
 * phone; entry.css shows each path's own parts. The first visit's question
 * (start-steps.js, data-entry="choose") comes before either and is unchanged.
 * The workout list folds to the picked card with "Change workout".
 */
export const INTENT_KEY = 'ride-coach:intent';
export const INTENTS = ['ride', 'demo', 'test'];

export const ENTRY_CHARTERS = {
  ride: {
    label: 'Ride',
    question: 'What am I riding today, and am I ready to start?',
    shows: ['today\u2019s readiness', 'the ride picked, with Start', 'my numbers', 'sensors (preflight)', 'the picked workout, with Change workout', 'past rides, power curve, settings, why Domestique'],
    leaves: ['the demos (Show me a ride, Simulate any workout)', 'Lab', 'More (samples, test cue, log download)', 'Event log'],
  },
  // Eric, 12:32 AM: "Demo mode serves a purpose of upselling our product to our peers as well as testing."
  demo: {
    label: 'Demo',
    question: 'Can I show Domestique off in a minute, or try any workout, with no bike or sensors?',
    shows: ['Show me a ride first, at full size with its promise: the pitch to a peer, no setup', 'why Domestique', 'Simulate any workout, with the workout to play (testing)', 'Watch it ride once Simulate is on'],
    leaves: ['sensors', 'Start for a real ride', 'my numbers', 'readiness', 'past rides', 'Lab and tools'],
  },
  test: {
    label: 'Build & test',
    question: 'What do I want to try or check in the app?',
    shows: ['More (samples, test cue, log download), settings, Lab and Event log first', 'Simulate any workout, to try a setting', 'sensors, for a hardware check', 'the picked workout, with Change workout', 'Start'],
    leaves: ['Show me a ride (it lives under Demo)', 'today\u2019s readiness', 'past rides and the power curve', 'why Domestique'],
  },
};

/** The intent to open with: the one kept on this phone, else ride. @param {string|null} kept */
export const intentOf = (kept) => (INTENTS.includes(kept) ? kept : 'ride');

/**
 * Demo is simulation, so it has no Simulate switch: pick a workout, then one
 * button watches it ride (Eric, Dec 20: "One button"). Ride never simulates.
 * Build & test keeps the switch, where real sensors or played ones is the test.
 * Toggles through the switch itself so its label and the summary stay in step.
 * @param {Document} doc @param {string} intent
 */
export function syncSim(doc, intent) {
  const want = intent === 'demo' ? true : intent === 'ride' ? false : null;
  const on = doc.body.dataset.sim === 'true';
  if (want === null || want === on) return;
  const sw = doc.getElementById('sim');
  if (sw) sw.click();
  else doc.body.dataset.sim = String(want);
}

/** Wire the intent switch and the workout fold. */
export function setupIntent(store = globalThis.localStorage) {
  const doc = globalThis.document;
  if (!doc?.body) return;
  const body = doc.body;
  const set = (intent) => {
    body.dataset.intent = intent;
    try { store?.setItem(INTENT_KEY, intent); } catch {}
    doc.querySelectorAll('[data-intent-pick]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.intentPick === intent)));
    syncSim(doc, intent);
  };
  let kept = null;
  try { kept = store?.getItem(INTENT_KEY) ?? null; } catch {}
  set(intentOf(kept));
  doc.querySelectorAll('[data-intent-pick]').forEach((b) => b.addEventListener('click', () => set(b.dataset.intentPick)));
  const more = doc.getElementById('wk-more');
  more?.addEventListener('click', () => {
    const open = body.dataset.wk !== 'open';
    body.dataset.wk = open ? 'open' : 'closed';
    more.setAttribute('aria-expanded', String(open));
    more.textContent = open ? 'Done choosing' : 'Change workout';
  });
  // picking a card folds the list back to it
  doc.getElementById('wk-cards')?.addEventListener('click', (e) => {
    if (!e.target.closest?.('.wk-card') || body.dataset.wk !== 'open') return;
    body.dataset.wk = 'closed';
    if (more) { more.setAttribute('aria-expanded', 'false'); more.textContent = 'Change workout'; }
  });
}

if (globalThis.document?.readyState === 'loading') globalThis.document.addEventListener('DOMContentLoaded', () => setupIntent());
else if (globalThis.document) setupIntent();
