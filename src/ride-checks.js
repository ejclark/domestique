/**
 * What is new on the ride, and the one small question that tells whether it works (ADR 0058). Eric, Dec 22: "it's hard
 * for me to remember all the different things to test", so each feature brings its own check and the ride remembers.
 *
 * SHIPPING A RIDE FEATURE? Add an entry here, in the same push. That is all: checks.js finds the moment, the coach asks,
 * and the report ends with what worked, what didn't and what is untried. Newest first: that is the order they are offered.
 * - id, v: what the phone remembers it by; raise v when the feature changed enough to ask again (after a fix, too)
 * - name: in the report. it: what the rider did, to finish "How did ... go?"; or `ask` and `answers` when that doesn't fit
 * - used(type, d): did this event use it? 'tap', 'voice', true, or a falsy no. Events: the ride's log (app.js note), the
 *   coach's report with "talk:" before the type (talk-log.js), 'ride-on' as it starts and 'view' for another screen
 * - slip(type, d, sinceMs): taken back at once, a sign of a mis-tap or a mishearing the app can see by itself
 * - least: asked only after this many uses
 * - anyway: it happens on any ride without being chosen, so it waits until nothing else is left to try
 * - try: said and shown once, on an easy stretch, to a rider who hasn't used it; leave it out when it can't be tried at will
 *   (the phrase to say goes in the middle: the end of a line can come back through the microphone and pass for the rider)
 * Don't ask what the app can measure or a test can cover. Never lead: ask how it went, not whether it is better.
 */

/** Answers to "How did it go?", and what each one means. */
export const WENT = [['Worked', 'worked'], ['So-so', 'friction'], ["Didn't work", 'friction']];

/** Lines the coach acts on by itself, so meant for it: Claude may still find that one passed on to it was the class talking. */
const FOR_COACH = new Set(['answer', 'setting', 'note', 'hush', 'update']);

export const CHECKS = [
  {
    id: 'paused-look', v: 1, name: 'Seeing that the ride is paused', ask: 'Could you tell at a glance that the ride was paused?', anyway: true,
    answers: [['Yes', 'worked'], ['Not always', 'friction'], ['No', 'friction']],
    used: (type) => type === 'resume' && 'tap',
  },
  {
    id: 'heard', v: 1, name: 'Seeing that the coach heard you', ask: 'Could you tell when I had heard you?', least: 3,
    answers: [['Yes', 'worked'], ['Sometimes', 'friction'], ['No', 'friction']],
    used: (type, d) => type === 'talk:answered' && (d.by === 'tap' ? 'tap' : 'voice'),
  },
  {
    id: 'quick', v: 2, name: 'How soon the coach answers', ask: 'How is the wait for my answers today?', least: 3,
    answers: [['Fine', 'worked'], ['A bit long', 'friction'], ['Too long', 'friction']],
    used: (type, d) => type === 'talk:lag' && (d.by === 'claude' || d.by === 'phone') && 'voice',
  },
  {
    id: 'over', v: 1, name: 'Talking over the coach', it: 'talking over me',
    used: (type, d) => type === 'talk:heard' && Boolean(d.cutIn) && FOR_COACH.has(d.act) && 'voice',
    try: { say: "One to try when you like. Ask for a number while I'm still talking. No need to wait.", show: 'To try: “how’s my power” while I talk' },
  },
  {
    id: 'mark', v: 1, name: 'Pause says a newer version waits', ask: 'How easy was it to notice the update waiting?', anyway: true,
    answers: [['Easy', 'worked'], ['So-so', 'friction'], ['Missed it', 'friction']],
    used: (type) => type === 'update-spotted',
  },
  {
    id: 'loud', v: 1, name: 'Louder sounds', ask: 'How loud are the beeps today?', least: 3, anyway: true,
    answers: [['Just right', 'worked'], ['Too loud', 'friction'], ['Too quiet', 'friction']],
    used: (type) => type === 'coach-cue',
  },
  {
    id: 'sensor-views', v: 1, name: 'Screens left out with no sensor for them', ask: 'Is any screen missing that you want?', anyway: true,
    answers: [['No', 'worked'], ['Yes', 'friction']],
    used: (type) => type === 'start-without',
  },
  { id: 'pause-send', v: 1, name: 'Sending feedback from a pause', it: 'sending feedback during the pause', used: (type) => type === 'notes-sent-paused' && 'tap' },
  { id: 'swap', v: 1, name: 'A new version in the middle of the ride', it: 'the update during the pause', used: (type, d) => type === 'update-taken' && d.by },
  {
    id: 'lab', v: 2, name: 'Riding with an experiment on', it: 'the experiment you have on', anyway: true, // switched on in Settings, before the ride
    used: (type, d) => type === 'ride-on' && Boolean(d.lab),
  },
  {
    id: 'loop', v: 1, name: 'The zone strips inside Loop', ask: 'How easy are the zones to read on Loop?',
    answers: [['Easy', 'worked'], ['So-so', 'friction'], ['Hard', 'friction']],
    used: (type, d) => type === 'view' && d.to === 'lap' && 'tap',
  },
  {
    id: 'steps', v: 1, name: 'The steps stacked on Overview', ask: 'How is it to see what comes next?', least: 3, anyway: true,
    answers: [['Easy', 'worked'], ['So-so', 'friction'], ['Hard', 'friction']],
    used: (type) => type === 'coach-cue',
  },
  {
    id: 'hush', v: 1, name: 'Hushing the coach', it: 'hushing me',
    used: (type, d) => type === 'hush' && d.act === 'hushed' && d.by,
    slip: (type, d, sinceMs) => type === 'hush' && d.act === 'back' && sinceMs < 10000,
    try: { say: 'One to try when you like. Say stop talking, or tap the megaphone. Talk to me brings me back.', show: 'To try: “stop talking”, or the megaphone' },
  },
  { id: 'start', v: 1, name: 'The new start screen', it: 'getting set up today', used: (type) => type === 'ride-on' },
  {
    id: 'views', v: 1, name: 'Changing screens', it: 'changing screens',
    used: (type) => type === 'view' && 'tap',
    try: { say: 'One to try when you like. Swipe the screen sideways for another view of the ride.', show: 'To try: swipe sideways' },
  },
  {
    id: 'laps', v: 1, name: 'Laps by voice', it: 'the lap by voice',
    used: (type, d) => type === 'talk:heard' && d.act === 'setting' && /lap/.test(d.why ?? '') && !/undo|left/.test(d.why) && 'voice',
    slip: (type, d, sinceMs) => type === 'lap-undone' && sinceMs < 60000,
    try: { say: 'One to try when you like. Say lap, and I mark one.', show: 'To try: say “lap”' },
  },
  {
    id: 'note', v: 1, name: 'Leaving feedback by voice', it: 'leaving that feedback',
    used: (type) => type === 'talk:feedback' && 'voice',
    try: { say: 'One to try when you like. Say feedback, then whatever is on your mind. I write it down.', show: 'To try: say “feedback”' },
  },
  {
    id: 'ask', v: 1, name: 'Asking the coach for a number', it: 'asking me for a number',
    used: (type, d) => type === 'talk-asked' && !['setting', 'unwell', 'deaf', 'quiet'].includes(d.intent),
    try: { say: "One to try when you like. Ask me how's my power, or any other number.", show: 'To try: “how’s my power”' },
  },
  { id: 'taps', v: 1, name: 'Tapping an answer', it: 'tapping your answers', least: 2, anyway: true, used: (type, d) => (type === 'talk:question' || type === 'talk:heard') && d.by === 'tap' && 'tap' },
  { id: 'pause', v: 2, name: 'Pause and Resume, one button', it: 'pausing', used: (type) => type === 'resume' && 'tap' },
  {
    id: 'cues', v: 1, name: 'The push and ease calls', ask: 'How are my push and ease calls for you?', least: 3, anyway: true,
    answers: [['Useful', 'worked'], ['Too many', 'friction'], ['Not noticed', 'friction']],
    used: (type) => type === 'coach-cue',
  },
];
