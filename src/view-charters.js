/**
 * View charters: the one rider question each ride view answers, the moment
 * it serves, the one act it leads to, what belongs and what leaves. A view
 * shows only what answers its question (view-charters.css hides the rest);
 * a new or custom view starts here with its own question (ADR 0025).
 *
 * Eric, Dec 19 10:34 PM: "each view would benefit with a more explicit
 * purpose defined ... That could also result in additional and/or custom
 * views"; 10:41 PM: "One view should revolve around the workout"; 10:42 PM:
 * "One view should be raw data".
 */
export const CHARTERS = {
  focus: {
    pill: 'Bars',
    focus: true, // fits one screen (Eric, Dec 21: focus is a setting of a view)
    question: 'What do I do with my legs this second?',
    moment: 'mid-effort, sweaty, glancing for a second or two',
    act: 'hold, push or ease to the number the step asks for',
    shows: ['time left as a bar filling to the step\u2019s end', 'the coached number as a bar against the cyan target box', 'what\u2019s next and when', 'the other readings small', 'effort control', 'Pause, Stop'],
    leaves: ['ride totals', 'charts of the past', 'experiment switches'],
  },
  dial: {
    pill: 'Dial',
    focus: true,
    question: 'Is my needle in the target, and how long is left?',
    moment: 'mid-effort, glancing',
    act: 'bring the needle into the cyan stretch',
    shows: ['time left with a thin bar', 'a needle on an arc, the target as a cyan stretch', 'what\u2019s next and when'],
    leaves: ['ride totals', 'zone names', 'speed and W/kg'],
  },
  overview: {
    pill: 'Overview',
    focus: true,
    pilot: true, // Eric, Dec 22: Overview, Power and Heart rate "a good foundation to build from"
    question: 'What are my four numbers, and am I in the zone I should be?',
    moment: 'mid-ride, glancing, plan or free ride',
    act: 'check all four at once, then chase the cyan zone',
    shows: ['time left in the step and what comes next', 'power, heart rate, cadence and speed, each as big as its quarter allows', 'a zone strip under power and heart rate: your zone lit, the watts or beats asked for under a cyan tab', 'the act in words: push, ease or on target, and by how much'],
    leaves: ['time in zones', 'best efforts', 'the plan beyond the next step'],
  },
  pwr: {
    pill: 'Power',
    focus: true,
    pilot: true,
    question: 'Where is my power in its zones, how long could I hold it, and how does it compare with my best?',
    moment: 'mid-ride, glancing, plan or free ride',
    act: 'pace by the zone to chase and how long the power could last',
    shows: ['time left in the step and what comes next', 'the seven zones as a fan, your zone lit, a needle and marker at your power, the watts asked for under a cyan tab', 'the act in words', 'average power under the live watts', 'how long you could hold it', '% of FTP and best 5 s, 1 min, 5 min', 'time in zones when there is room', 'heart rate folded to its raw numbers, with cadence and speed'],
    leaves: ['the plan beyond the next step', 'charts over time (after the ride)'],
  },
  heart: {
    pill: 'Heart rate',
    focus: true,
    pilot: true,
    question: 'Where is my heart rate in its zones, and how far through my zone am I?',
    moment: 'mid-ride, glancing, plan or free ride; zone 2 rides',
    act: 'ease or press to stay in the zone to chase',
    shows: ['time left in the step and what comes next', 'the five zones as a flat strip, your zone lit with how far through it you are, the beats asked for under a cyan tab', 'the act in words, for power too when power is what is coached', '% of max, beats left to max, average, and peak or (in a rest) how far it has come down', 'time in zones when there is room', 'power folded to its raw numbers, with cadence and speed'],
    leaves: ['the line over time (after the ride)', 'the plan beyond the next step'],
  },
  power: {
    pill: 'Power trial',
    focus: true,
    pilot: true, // a trial view (Eric, Dec 21): one cluster, power only; lead number, then its detail
    question: 'How long could I hold this power, and where am I in my zones?',
    moment: 'mid-ride, glancing, plan or free ride',
    act: 'pace by how long the power could last',
    shows: ['how long you could hold this power, in a reserve ring that beats each second', 'the seven power zones as a staircase with your power on it', 'time in each zone so far', 'the FTP the estimate uses'],
    leaves: ['heart rate and cadence', 'the plan', 'speed'],
  },
  lap: {
    pill: 'Loop',
    focus: true,
    pilot: true, // a trial view: laps today, segments later (Eric, Dec 21: same tracing, different shape)
    question: 'How far round this lap am I, and am I on target?',
    moment: 'mid-effort, glancing, on a step with a clear end',
    act: 'keep the bar in the target box until the lap ends',
    shows: ['an elongated loop you go round once per step, finish at the top', 'time left and a small target bar inside', 'what\u2019s next and when'],
    leaves: ['ride totals', 'zone names', 'speed and W/kg'],
  },
  rest: {
    pill: null, // not a pill: Focus becomes it during a workout's rest, and goes back when the next interval starts
    question: 'Am I recovered for the next one?',
    moment: 'in a rest between intervals, breathing hard, glancing',
    act: 'spin easy under the ceiling until the next interval',
    shows: ['how the interval just ridden went, in its unit', 'heart rate and how far it has come down', 'the rest\u2019s ceiling and time left', 'what comes next'],
    leaves: ['the interval\u2019s zone strip', 'ride totals'],
  },
  all: {
    pill: 'Workout',
    question: 'How is this workout going, and what is left?',
    moment: 'between efforts or on an easy stretch, a few seconds to read',
    act: 'decide whether to keep, ease or push the rest of the plan',
    shows: ['step card', 'interval by interval: each one done, the one now, those to come'],
    leaves: ['live lanes', 'zone times', 'ride-so-far totals', 'the 10-minute chart', 'experiment readouts'],
  },
  data: {
    pill: 'Data',
    question: 'What are all my numbers, raw?',
    moment: 'any time a rider wants every number, unfiltered',
    act: 'none: read and compare',
    // Eric, Dec 19 10:51 PM: "a flat data feed, organized/clustered by groupings"
    shows: ['a flat feed of label and value rows, in groups: power, heart rate, cadence and speed, ride so far, time in zones, settings in use, sensors'],
    leaves: ['charts and lanes', 'verdicts and warnings', 'the step card', 'interval by interval'],
  },
  lab: {
    pill: 'Lab',
    question: 'What does this experiment show me?',
    moment: 'trying something new, on an easy stretch',
    act: 'switch an experiment on or off',
    shows: ['each experiment\u2019s switch and readout (ghost of your last interval, pretend partner, headwind, pedal stroke)'],
    leaves: ['the step card', 'ride totals'],
  },
};
