/**
 * View charters: the one rider question each ride view answers, the moment
 * it serves, the one act it leads to, what belongs and what leaves. A view
 * shows only what answers its question (view-charters.css hides the rest);
 * a new or custom view starts here with its own question (ADR 0025).
 *
 * A one-screen view names the shared gauge it uses, `gauge: 'fan'` (gaugeFan) or `'strip'` (zoneStrip), or says in
 * `ownGauge` why it draws its own (ADR 0050). With the Lab off, every view uses the shared parts; an experiment may vary, because the mode is the boundary (ADR 0064).
 *
 * `needs` names the sensors that fill a view, any one of them; a real ride that has none of those leaves it out of the line (ADR 0064).
 *
 * Eric, Dec 19 10:34 PM: "each view would benefit with a more explicit
 * purpose defined ... That could also result in additional and/or custom
 * views"; 10:41 PM: "One view should revolve around the workout"; 10:42 PM:
 * "One view should be raw data".
 */
export const CHARTERS = {
  focus: {
    pill: 'Bars',
    needs: ['hr', 'power'],
    focus: true, // fits one screen (Eric, Dec 21: focus is a setting of a view)
    ownGauge: 'a straight bar zoomed on the step, drawn as the sketch Eric picked and signed off (ADR 0035); it keeps the target about 75 px wide on every plan, where the strip shrinks a sweet-spot target to 21 (ADR 0050)',
    question: 'What do I do with my legs this second?',
    moment: 'mid-effort, sweaty, glancing for a second or two',
    act: 'hold, push or ease to the number the step asks for',
    shows: ['time left as a bar filling to the step\u2019s end', 'the coached number as a bar against the cyan target box', 'what\u2019s next and when', 'the other readings small', 'effort control', 'Pause, Stop'],
    leaves: ['ride totals', 'charts of the past', 'experiment switches'],
  },
  dial: {
    pill: 'Dial',
    needs: ['hr', 'power'],
    focus: true,
    gauge: 'fan',
    question: 'Is my needle in the target, and how long is left?',
    moment: 'mid-effort, glancing',
    act: 'bring the needle into the cyan stretch',
    shows: ['time left, big, with a thin bar', 'the coached number on the Power view\u2019s gauge: its zones as a fan, yours lit, a tapered needle at your number, the stretch asked for in cyan with its edges named', 'the act in words: push, ease or on target, and by how much', 'what\u2019s next and when', 'the other number and cadence small'],
    leaves: ['ride totals', 'best efforts', 'the other riders (Riders)'],
  },
  riders: {
    pill: 'Riders',
    focus: true,
    gauge: 'strip',
    pilot: true, // Eric, Dec 22: multiple riders "that's its own view to have separate"
    question: 'Who is working harder, the others or me, and are we riding together?',
    moment: 'on a group ride, glancing across at the others; riding alone it is not in the list',
    act: 'ease or press to ride together, or hold your own target and let them go',
    shows: ['time left in the step and what comes next', 'a row for each rider, you first: share of their own FTP, big, then % of max heart rate, cadence and watts', 'each rider\u2019s place on the same strip of power zones, lined up so the marks compare', 'how many zones harder or easier each one is than you', 'your own act and target', 'a rider whose signal dropped, and that your ride carries on'],
    leaves: ['your gauge and time in zones', 'names of zones', 'rankings'],
  },
  overview: {
    pill: 'Overview',
    focus: true,
    gauge: 'strip',
    pilot: true, // Eric, Dec 22: Overview, Power and Heart rate "a good foundation to build from"
    question: 'What do I do now, for how long, and what comes next?',
    moment: 'mid-ride, glancing, plan or free ride',
    act: 'keep the marker under the lit stretch, and see what the next steps ask',
    shows: ['watts and cadence side by side, big, with the act in words: push, ease or on target, and by how much', 'one strip of all your zones, your spot marked and the stretch asked for lit', 'the steps, stacked: this one with its time left, big, and which interval it is; under it the next ones with their length and target, then what is left of the ride (on a short screen one small row instead)', 'heart rate in the same shape; a speed only when it nears your best'],
    leaves: ['time in zones', 'best efforts', 'an everyday speed'],
  },
  pwr: {
    pill: 'Power',
    needs: ['power'],
    focus: true,
    gauge: 'fan',
    pilot: true,
    question: 'Where is my power in its zones, how long could I hold it, and how does it compare with my best?',
    moment: 'mid-ride, glancing, plan or free ride',
    act: 'pace by the zone to chase and how long the power could last',
    shows: ['time left in the step and what comes next', 'the seven zones as a fan, your zone lit, a needle and marker at your power, the watts asked for under a cyan tab', 'the act in words', 'average power under the live watts', 'how long you could hold it', '% of FTP and best 5 s, 1 min, 5 min', 'time in zones when there is room', 'heart rate folded to its raw numbers, with cadence and speed'],
    leaves: ['the plan beyond the next step', 'charts over time (after the ride)'],
  },
  heart: {
    pill: 'Heart rate',
    needs: ['hr'],
    focus: true,
    gauge: 'fan',
    pilot: true,
    question: 'Where is my heart rate in its zones, and how far through my zone am I?',
    moment: 'mid-ride, glancing, plan or free ride; zone 2 rides',
    act: 'ease or press to stay in the zone to chase',
    shows: ['time left in the step and what comes next', 'the five zones as the same fan as Power, your zone lit, a needle and marker at your heart rate, the beats asked for under a cyan tab', 'the act in words, for power too when power is what is coached', 'average under the live beats', '% of max, beats left to max, and peak or (in a rest) how far it has come down', 'time in zones when there is room', 'power folded to its raw numbers, with cadence and speed'],
    leaves: ['the line over time (after the ride)', 'the plan beyond the next step'],
  },
  power: {
    pill: 'Power trial', // an experiment: in the line only while the Lab runs it (ADR 0064)
    needs: ['power'],
    focus: true,
    ownGauge: 'a trial: how long the power lasts as a ring, the zones as a staircase',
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
    gauge: 'strip',
    pilot: true, // a trial view: laps today, segments later (Eric, Dec 21: same tracing, different shape)
    question: 'How far round this lap am I, and am I on target?',
    moment: 'mid-effort, glancing, on a step with a clear end',
    act: 'keep the marker under the lit stretch until the lap ends',
    shows: ['an elongated loop you go round once per step, finish at the top', 'inside it time left, big, then the coached number and the other one, each on the same strip of zones as Overview, with the act in words and the target\u2019s edges', 'cadence, small', 'what\u2019s next and when'],
    leaves: ['ride totals', 'zones by name', 'speed and W/kg'],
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
    question: 'What could I try on my screens?',
    moment: 'going through the views, before a ride or on an easy stretch',
    act: 'switch an experiment on, or add a view',
    shows: ['a picture of each experiment in the spot it would live in, with its switch', 'the finished views to add to the line'],
    leaves: ['anything running: an experiment shows on the ride screens, in its own spot', 'the step card', 'ride totals'],
  },
};
