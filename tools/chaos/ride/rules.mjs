/**
 * The rules every ride has to keep, whatever goes wrong (ADR 0098), in plain words, and the breaks we know of and live with
 * for now. The checks themselves are in drive.js (each second), finish.js (stopping) and run.mjs (is the ride kept).
 */

/** Each rule: what must hold, and how bad a break is. 5: a ride or his safety; 3: he is told something wrong, or nothing; 1: ugly. */
export const RULES = {
  'lost-ride': { bad: 5, says: 'a ride is never lost: saved, or on the phone, or he is told and given the file' },
  'wrong-record': { bad: 4, says: 'what is saved is the ride he rode: its workout, its intervals, its time' },
  'stop-fails': { bad: 5, says: 'Pause, Finish and Save always work' },
  'unsafe-push': { bad: 5, says: 'the coach never says harder with the heart at its top' },
  unsaved: { bad: 4, says: 'when the ride is not being written down, the screen says so' },
  'pause-fails': { bad: 4, says: 'Pause pauses' },
  'page-error': { bad: 3, says: 'nothing in the page breaks off halfway' },
  'old-number': { bad: 3, says: 'a sensor that went quiet never leaves its last number up as live' },
  'wrong-number': { bad: 3, says: 'heart rate and power show what the sensor sent' },
  absurd: { bad: 2, says: 'an impossible reading is not shown as his' },
  'no-sign': { bad: 3, says: 'a lost sensor says so' },
  'not-back': { bad: 3, says: 'a sensor that is back is used again' },
  'target-wrong': { bad: 3, says: 'the target on screen is this step\'s' },
  'step-wrong': { bad: 3, says: 'the step and its time left are right' },
  'clock-wrong': { bad: 3, says: 'the ride clock is right' },
  'silent-coach': { bad: 3, says: 'a step change is said, or something shows that the voice is off' },
  'deaf-coach': { bad: 3, says: 'a microphone that hears nothing says so' },
  unheard: { bad: 3, says: 'what he asks is answered, or visibly missed' },
  'unheard-claude': { bad: 3, says: 'what he asks Claude is answered, or visibly missed' },
  nonsense: { bad: 2, says: 'the coach never says NaN, undefined or a bare placeholder' },
};

/**
 * Breaks we know and have not fixed: a rule, the trouble it takes, and why it stands. The night run fails on any other. Take
 * a line out in the commit that fixes it.
 */
export const KNOWN = [
  { rule: 'clock-wrong', needs: ['lock'], why: 'the page sleeps with the screen: that time is missing from the ride clock. What it should do then is a choice, not a slip' },
  { rule: 'step-wrong', needs: ['lock'], why: 'the same sleep: the workout stands still with the clock' },
  { rule: 'target-wrong', needs: ['replan'], why: 'another workout picked mid-ride: a cue already on its way from the old one is still said, once' },
  ...['zeros', 'legs'].map((k) => ({ rule: 'step-wrong', needs: [k], why: 'pedals that send zeros read as legs that stopped, so the workout waits for him' })),
  ...['wrong-number', 'no-sign', 'old-number', 'silent-coach', 'unheard', 'unheard-claude', 'clock-wrong', 'step-wrong', 'not-back'].map((rule) => ({ rule, needs: ['clock'], why: 'the phone sets its clock back: averages, lost signs and cues wait for the old time to come round again' })),
];

/** @param {string} rule @param {string[]} kinds the trouble left after shrinking @returns {object|null} the known break it is */
export const known = (rule, kinds) => KNOWN.find((k) => k.rule === rule && k.needs.every((n) => kinds.includes(n))) ?? null;
