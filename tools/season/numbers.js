/**
 * Every number the made-up lifters are built from, each with where it comes from. `from` names a study or says 'guess';
 * low and high are how wrong it could be, and `run.mjs --shake` runs the season at both ends to see which findings hang on it.
 * They describe nobody: change one here and every season changes with it.
 */
export const NUMBERS = {
  curve: { is: 30, low: 10, high: 36, from: 'Epley\'s equation; lower for small dumbbell lifts (arXiv 2603.17495, 303,494 near-failure sets)', what: 'how many reps ten percent less weight buys (1RM = weight x (1 + reps / this))' },
  setCost: { is: 0.042, low: 0.025, high: 0.06, from: 'fitted to Senna et al. 2009, PMC3761475: 10, 9.0, 7.1 bench reps with 2 min rest, 10, 9.7, 9.1 with 5', what: 'strength a set to failure takes from the next one, before any rest' },
  setRest: { is: 420, low: 240, high: 700, from: 'fitted to the same table', what: 'seconds for about two thirds of that to come back' },
  easySet: { is: 0.6, low: 0.4, high: 0.9, from: 'guess', what: 'cost of a set stopped 2 to 3 reps short, beside one to failure' },
  helper: { is: 0.5, low: 0.25, high: 0.75, from: 'Pelland et al. 2024 count an indirect set as half (dose-response in src/strength/sources.js)', what: 'how much a lift tires or trains a muscle it only uses to help' },
  transfer: { is: 0.4, low: 0, high: 0.8, from: 'guess', what: 'how much of a gain on one lift another lift for the same muscle gets' },
  gainMid: { is: 0.22, low: 0.1, high: 0.4, from: 'guess, inside Hubal et al. 2005: 585 people, 12 weeks, 0 to +250% on one lift', what: 'strength the middle lifter gains in nine full weeks' },
  gainSpread: { is: 0.55, low: 0.3, high: 0.9, from: 'guess, same study: the spread between people is far wider than the middle', what: 'how far apart fast and slow gainers are (log scale)' },
  gainRoom: { is: 2.5, low: 1.5, high: 6, from: 'guess', what: 'all the lifter could ever gain, in nine-week gains: small means it slows down soon' },
  farSet: { is: 0.09, low: 0.04, high: 0.15, from: 'guess; Robinson et al. 2024: growth falls as sets stop further from failure', what: 'training effect lost for each rep left in the tank past the third' },
  dayNoise: { is: 0.03, low: 0.01, high: 0.05, from: 'Grgic et al. 2020: the same person tested twice differs 4.2% (median), so about 3% a day', what: 'good and bad days' },
  badNight: { is: 0.045, low: 0.01, high: 0.1, from: 'Craven et al. 2022, PMC9584849: strength down 2.8% after a short night, 4.5% after an early alarm, neither certain', what: 'strength lost after a bad night' },
  tired: { is: 0.035, low: 0.015, high: 0.07, from: 'guess', what: 'strength a hard set still costs that muscle right after the workout' },
  recover: { is: 1.5, low: 1, high: 3, from: 'guess', what: 'days for about two thirds of that to come back' },
  sore: { is: 2, low: 0.5, high: 4, from: 'guess; first hard sessions cost 16 to 57% a day later, the second far less (PubMed 30663816)', what: 'how much worse a first session is than a usual one' },
  soreFades: { is: 17, low: 14, high: 21, from: 'protection lasts two weeks and is gone by three (PubMed 21611825)', what: 'days without a lift after which it makes sore again' },
  lose: { is: 0.01, low: 0, high: 0.03, from: 'guess; three weeks off cost nothing measurable (Ogasawara et al. 2011)', what: 'strength lost for each week off after the second' },
  tellLow: { is: 0.95, low: 0, high: 2, from: 'Halperin et al. 2022: people say 0.95 reps too few', what: 'reps left that an honest lifter leaves out' },
  tellNoise: { is: 1, low: 0.3, high: 2, from: 'guess; the same review: people differ by 1.45 reps', what: 'how unsteady that guess is' },
  speaksUp: { is: 0.25, low: 0, high: 1, from: 'guess', what: 'how often someone who is not asked says by themselves that a set was easy' },
  body: { is: 1, low: 0.5, high: 1.5, from: 'guess', what: 'how much of the lifter a leg lift carries beside the number on it (BODY in lifter.js), all scaled by this' },
  alike: { is: 1, low: 0.75, high: 1.3, from: 'guess', what: 'how strong they are on a swapped-in lift (LIKE in lifter.js), all scaled by this' },
  repSec: { is: 3, low: 2.5, high: 4, from: 'the rehearsals\' own 3 s a rep; not timed on a person', what: 'seconds a rep' },
  setUp: { is: 60, low: 40, high: 100, from: 'the app\'s own estimate (planner.js TIMING.SETUP), not timed on a person', what: 'seconds to set up a new lift' },
};

/** The numbers as they are, some changed. @param {Record<string, number>} [change] @returns {Record<string, number>} */
export const numbers = (change = {}) => {
  for (const k of Object.keys(change)) if (!NUMBERS[k]) throw new Error(`no number called ${k}`);
  return { ...Object.fromEntries(Object.entries(NUMBERS).map(([k, v]) => [k, v.is])), ...change };
};
