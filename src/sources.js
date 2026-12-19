/**
 * Where each piece of training guidance in the app comes from (Eric, Dec 19:
 * "that type of direction in training is backed by research and/or respected
 * sources"). Every cue a rider sees or hears by default names an entry here,
 * and test/sources.test.js fails when one doesn't. Rules with no source yet
 * live in Lab (UNSOURCED) until research backs them. Pages were read on
 * Dec 19; the notes are our own summary, see coaching-research.md.
 */
export const SOURCES = {
  'power-levels': {
    url: 'https://www.trainingpeaks.com/learn/articles/power-training-levels/',
    note: "Coggan's 7 power levels as % of FTP, and how long efforts last in each: level 4 in blocks of 10 to 30 min, level 5 intervals of 3 to 8 min, level 6 of 30 s to 3 min.",
  },
  'hr-zones': {
    url: 'https://www8.garmin.com/manuals-apac/webhelp/forerunner945/EN-SG/GUID-6CC225C9-01C6-4B58-A40D-6B1A80091092-1111.html',
    note: "Garmin's default heart-rate zones as % of max: 50-60, 60-70, 70-80, 80-90, 90-100.",
  },
  'hr-engine': {
    url: 'https://www.trainingpeaks.com/learn/articles/power-training-levels/',
    note: 'Which engine and how it feels per zone; heart rate tracks lactate threshold only roughly as % of max, and is no guide in the shortest, hardest efforts.',
  },
  'training-load': {
    url: 'https://www.trainingpeaks.com/learn/articles/applying-the-numbers-part-2-training-stress-score/',
    note: 'Training stress score: an hour at FTP scores 100.',
  },
  decoupling: {
    url: 'https://www.trainingpeaks.com/learn/articles/aerobic-endurance-and-decoupling/',
    note: 'Heart rate against power, first half vs second half of a steady ride: under 5% good, 5 to 10% some, over 10% a lot.',
  },
  'heat-thirst': {
    url: 'https://pubmed.ncbi.nlm.nih.gov/1447078/',
    note: 'Montain and Coyle 1992: in 2 h of cycling in heat, heart rate rose in step with dehydration.',
  },
  reserve: {
    url: 'https://pubmed.ncbi.nlm.nih.gov/22382171/',
    note: "Skiba's W' balance model, the reserve above FTP.",
  },
};

/** The guidance a rider meets by default, and the source behind each. */
export const CUES = {
  'zone-meaning-power': 'power-levels',
  'zone-meaning-hr': 'hr-engine',
  'hr-zone-edges': 'hr-zones',
  'power-zone-edges': 'power-levels',
  'workout-load': 'training-load',
  'drift-bands': 'decoupling',
  'drift-words': 'heat-thirst',
  'reserve-tank': 'reserve',
};

/** Coaching rules with no source yet: each stays an off-by-default Lab experiment. */
export const UNSOURCED = { pivots: 'mid-interval choices', carry: 'difficulty carried to the next ride', drift: 'live heart-rate creep tip' };
