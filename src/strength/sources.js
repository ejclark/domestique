/**
 * Where each strength rule comes from, in the same shape as src/sources.js
 * (kept separate so the strength page doesn't touch the ride coach's file).
 * Every rule the lifter sees or hears names an entry in STRENGTH_CUES, and
 * test/strength/sources.test.js fails when one doesn't. Notes are our own
 * summary of each source, read Dec 19, 2026 (domain brief strength-home).
 */
export const STRENGTH_SOURCES = {
  'acsm-2026': {
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823',
    note: 'ACSM position stand (Currier et al. 2026, 137 reviews): more growth at 10 or more sets per muscle a week; loads from about 30 to 100% of one-rep max grow muscle similarly when sets are hard; training to outright failure was not consistently better; rest length inconclusive.',
  },
  'time-efficient': {
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8449772',
    note: 'Iversen et al. 2021, time-efficient lifting: 6 to 15 reps a set, or 15 to 40 only when taken close to failure; a short specific warm-up of lighter sets of the first lift; no drop sets or rest-pause on heavy free-weight squats and presses.',
  },
  'failure-proximity': {
    url: 'https://www.eurekalert.org/news-releases/1053119',
    note: 'Robinson et al. 2024, 55 studies: growth rose as sets ended closer to failure, strength did not depend on it; the authors suggest stopping 0 to 5 reps short for size.',
  },
  'rir-accuracy': {
    url: 'https://sportrxiv.org/index.php/server/preprint/view/67',
    note: 'Halperin et al. 2022: people misjudge reps left in reserve by about one rep, usually stopping early, and are worse above 12 reps; experience did not fix it.',
  },
  'rest-interval': {
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11349676/',
    note: 'Singer et al. 2024: rest over about 60 to 90 s between sets helps growth a little; beyond about 90 s no clear extra gain (9 studies, mostly untrained lifters).',
  },
  supersets: {
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12011898/',
    note: 'Zhang et al. 2025 meta-analysis: supersets cut session time about 37% with similar volume, strength and growth, but feel harder; antagonist pairs (push with pull) keep reps up.',
  },
  'double-progression': {
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823',
    note: 'Double progression is standard coaching practice, not a trial-tested protocol: keep a rep range; when every set reaches the top of it at the planned reps in reserve, add the smallest weight step and go back to the bottom. It rests on ACSM 2026 (progressive load, hard sets) and Robinson 2024 (stop a few reps short).',
  },
};

/** The strength rules a lifter meets, and the source behind each. */
export const STRENGTH_CUES = {
  'rep-range': 'time-efficient',
  'reps-in-reserve': 'failure-proximity',
  'rir-guess-low': 'rir-accuracy',
  'rest-straight': 'rest-interval',
  'superset-time': 'supersets',
  'superset-pairs': 'supersets',
  'warm-up': 'time-efficient',
  progression: 'double-progression',
  'maxed-load': 'time-efficient',
  'weekly-sets': 'acsm-2026',
};

/** A rule's source, for a "why" line. @param {keyof typeof STRENGTH_CUES} cue */
export const sourceFor = (cue) => STRENGTH_SOURCES[STRENGTH_CUES[cue]];
