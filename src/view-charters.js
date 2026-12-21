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
    pill: 'Sky',
    focus: true, // fits one screen (Eric, Dec 21: focus is a setting of a view)
    question: 'What do I do with my legs this second?',
    moment: 'mid-effort, sweaty, glancing for a second or two',
    act: 'hold, push or ease to the number the step asks for',
    shows: ['step card with time left', 'the coached number against its target', 'the other readings small', 'effort control', 'Lap, Pause, Stop'],
    leaves: ['ride totals', 'charts of the past', 'experiment switches'],
  },
  lap: {
    pill: 'Track',
    focus: true,
    pilot: true, // a trial view (Eric, Dec 21: views let us "pilot/experiment on new views")
    question: 'Where am I on this lap, and am I in my lane?',
    moment: 'mid-effort, glancing, on a step with a clear end',
    act: 'ride up or down the banking into the target lane until the lap ends',
    shows: ['one lap per step, the rider going round as time passes', 'height on the banking = the coached number, the target lane cyan', 'time left and what to do, as in the sky'],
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
