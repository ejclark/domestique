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
  'split-day': {
    url: 'https://pubmed.ncbi.nlm.nih.gov/33634677/',
    note: 'Corrêa et al. 2021: 23 trained men, 8 weeks, the same sets of each lift either all at once or half in the morning and half in the evening: muscle thickness grew about the same, and the split group added more to the squat (16.1 against 7.8%). Read as its abstract. Breaks of an hour, and a third go, were not tested.',
  },
  'day-apart': {
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6015912/',
    note: 'Yang et al. 2018: 30 young men, 12 weeks, the same five lifts three times a week, about 24 hours or 48 to 72 hours apart: strength and lean mass grew alike. Leaving a lift to the next workout that trains the same muscle tomorrow is our own rule: it saves doing it twice, it isn’t a danger.',
  },
  'dose-response': {
    url: 'https://sportrxiv.org/index.php/server/preprint/view/460',
    note: 'Pelland et al. 2024 (preprint, 67 studies): muscle growth keeps rising with weekly sets per muscle at a falling rate (about 4 a minimum, about 10 roughly doubling it); counting a set that trains a muscle indirectly as half fit best; frequency barely matters once weekly sets are equal, so it is a scheduling tool.',
  },
  'exercise-variation': {
    url: 'https://pubmed.ncbi.nlm.nih.gov/35438660/',
    note: 'Kassiano et al. 2022: random, frequent exercise changes can blunt gains; planned variation every few weeks is fine and may help growth in different regions of a muscle.',
  },
  recomposition: {
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6370268',
    note: 'Carbone et al. 2019 review of training in an energy deficit: keeping hard resistance training (with enough protein) preserved, and in one trial gained, lean mass while fat was lost; dropping the training is what loses muscle.',
  },
  'reps-at-weight': {
    url: 'https://www.unm.edu/~rrobergs/478PredictionAccuracy.pdf',
    note: 'Mayhew et al. 2008, equations that turn reps into a one-rep max on the bench press, Brzycki\'s among them (weight / (1.0278 - 0.0278 x reps)): useful estimates, better under 10 reps and too high with many. Tested on young women on one lift, so on yours it is a starting point.',
  },
  'tape-error': {
    url: 'https://www.cambridge.org/core/services/aop-cambridge-core/content/view/S0007114599001348',
    note: 'Ulijaszek and Kerr 1999, a review of body measuring errors: the same person measuring an upper arm twice is off by about 0.26 cm on average (16 studies, 0.1 to 0.6). A change under about 2.8 times that, 0.3 inches, can be the tape. It gives no figure for the chest.',
  },
  'many-short-sets': {
    url: 'https://mtntactical.com/research/the-best-way-to-improve-pull-ups-part-iii-the-results-and-the-verdict/',
    note: 'Mountain Tactical Institute, 19 athletes retested after six weeks of pull-ups twice a week: many short sets well under the most they could took 8 of them from 9.9 to 14.5; slow lowerings of 5 seconds took 8 others from 7.8 to 11.3, and two who could do none got their first. A gym\'s own small trial, no control group. Four sets of three, for someone who can do about five, is our own number in that spirit.',
  },
  'rep-climb': {
    url: 'https://peerj.com/articles/14142/',
    note: 'Plotkin et al. 2022: 38 trained lifters, 8 weeks: adding reps at one weight built muscle and strength about as well as adding weight. Legs only; we use it for a lift whose weight is your own.',
  },
  'dumbbell-steps': {
    url: 'https://download.bowflex.com/supportdocs/OM/Bowflex/BFX.BD552.OM.EN.pdf',
    note: 'Bowflex SelectTech 552 owner\'s manual: 15 settings, 5, 7.5, 10, 12.5, 15, 17.5, 20, 22.5, 25, 30, 35, 40, 45, 50 and 52.5 lb (the maker calls them estimated values). It says to look the dumbbells over before each use, and to test that the handle locks once it is lifted off its base.',
  },
  'leg-attachment': {
    url: 'https://repfitness.com/products/leg-extension-leg-curl-bench-attachment',
    note: 'REP leg extension and leg curl bench attachment: leg extensions, prone leg curls, decline sit-ups; plate-loaded horns with a 2 inch diameter, band pegs; 250 lb total capacity; fits REP Nighthawk benches.',
  },
  'fail-press': {
    url: 'https://repfitness.com/blogs/training/how-to-fail-heavy-lifts',
    note: 'REP, who make the bench: if you fail on a dumbbell bench press, drop the weights to the floor on either side; holding on while one falls outward can tear the shoulder. It suggests dumbbells over a bar for pressing alone. Coaching advice, not a study.',
  },
  'ez-bar-weight': {
    url: 'https://powerliftingtechnique.com/ez-bar-weight/',
    note: 'An Olympic EZ bar (2 inch sleeves, for plates like 45 and 25 lb) weighs about 16 to 35 lb; a standard one about 10 to 15 lb. We start at 20 lb as an estimate: weigh yours.',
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
  'rep-climb': 'rep-climb',
  'pull-up-start': 'many-short-sets',
  'slow-lowers': 'many-short-sets',
  'reps-at-weight': 'reps-at-weight',
  'weekly-sets': 'acsm-2026',
  'tape-change': 'tape-error',
  'indirect-half': 'dose-response',
  frequency: 'dose-response',
  'add-set': 'dose-response',
  'in-goes': 'split-day',
  'next-day': 'day-apart',
  'harder-variant': 'acsm-2026',
  variation: 'exercise-variation',
  'lean-phase': 'recomposition',
  'short-day': 'time-efficient',
  'let-go': 'fail-press',
  'kit-dumbbell-steps': 'dumbbell-steps',
  'kit-leg-attachment': 'leg-attachment',
  'kit-ez-bar': 'ez-bar-weight',
};

/** A rule's source, for a "why" line. @param {keyof typeof STRENGTH_CUES} cue */
export const sourceFor = (cue) => STRENGTH_SOURCES[STRENGTH_CUES[cue]];
