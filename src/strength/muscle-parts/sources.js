/** Sources only the muscle parts name; the rest are the technique sheets' own. Shape and kinds: ../technique-sheets/sources/index.js, plus one: */
/** anatomy  what a muscle does, from a textbook: a reason to list it, never how hard it works. */
export const PART_SOURCES = {
  'openstax-arms': {
    who: 'OpenStax, Anatomy and Physiology, section 11.5: shoulder and arm muscles', kind: 'anatomy',
    url: 'https://openstax.org/books/anatomy-and-physiology/pages/11-5-muscles-of-the-pectoral-girdle-and-upper-limbs',
    says: 'What each muscle of the shoulder and arm does. The deltoid lifts the arm out and helps forward and back; the trapezius and rhomboids pull the shoulder blades back; the brachialis, under the biceps, adds power to bending the elbow; the triceps straightens it. It does not split the heads.',
  },
  'openstax-legs': {
    who: 'OpenStax, Anatomy and Physiology 2e, section 11.6: hip and leg muscles', kind: 'anatomy',
    url: 'https://openstax.org/books/anatomy-and-physiology-2e/pages/11-6-appendicular-muscles-of-the-pelvic-girdle-and-lower-limbs',
    says: 'What each muscle of the hip and leg does. The big glute takes the thigh back; the four front thigh muscles straighten the knee and one also lifts the thigh; the hamstrings bend the knee and take the thigh back; the calf points the foot down and its upper muscle also helps bend the knee.',
  },
  'openstax-belly': {
    who: 'OpenStax, Anatomy and Physiology, section 11.4: muscles of the belly wall', kind: 'anatomy',
    url: 'https://openstax.org/books/anatomy-and-physiology/pages/11-4-axial-muscles-of-the-abdominal-wall-and-thorax',
    says: 'What the belly muscles do. The front one curls the trunk; the two side ones turn it and bend it sideways; the deepest squeezes the belly in.',
  },
  'openstax-spine': {
    who: 'OpenStax, Anatomy and Physiology, section 11.3: muscles of the back', kind: 'anatomy',
    url: 'https://openstax.org/books/anatomy-and-physiology/pages/11-3-axial-muscles-of-the-head-neck-and-back',
    says: 'The long muscles beside the spine are the main ones that straighten it, and they control how it bends and turns.',
  },
  'jssm-curls': {
    who: 'Oliveira et al. 2009, Journal of Sports Science and Medicine: standing, incline and preacher dumbbell curls', kind: 'activity',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3737788/',
    says: 'Twenty two trained men, one slow rep of each at 40 percent of their best hold. Only the long head was measured. Standing and incline curls worked it alike in every part of the rep, most near the top (up to 95 percent of maximum). The preacher curl worked it most at the start (about 80) and less and less on the way up. It says nothing on the short head, or on growth.',
  },
  'back-thesis': {
    who: 'Edelburg, thesis, University of Wisconsin, La Crosse: eight back exercises', kind: 'activity',
    url: 'https://minds.wisc.edu/server/api/core/bitstreams/fbcbc957-be96-4dd5-8358-1cfb6e570f13/content',
    says: 'Nineteen young men who had lifted, 70 percent of their best single. Bent-over row, percent of maximum: middle trapezius 107, lats 91, lower trapezius 68, long back muscles 66, back of the cuff 55. Seated row: 99, 90, 47, 44 and 46. No one-arm dumbbell row and no chest-supported row.',
  },
  'football-quads': {
    who: 'Applied Sciences 2026, 16(4): the front thigh in bodyweight exercises', kind: 'activity',
    url: 'https://www.mdpi.com/2076-3417/16/4/1940',
    says: 'Twenty amateur football players, own body weight, percent of maximum. Half squat: outer thigh 41, inner thigh 48, middle front 27. Backward lunge: 60, 75 and 40. Back foot raised: 68 and 85. Split squat: middle front 25. Spreads are wide.',
  },
  'hamstring-mri': {
    who: 'Regional muscle use in hamstring exercises, elite soccer players, 2016 (MRI)', kind: 'activity',
    url: 'https://pubmed.ncbi.nlm.nih.gov/27583444/',
    says: 'Abstract only. Scans right after the work. A machine leg curl used both outer hamstring heads and the round inner one along their whole length. Straightening the hip against a pulley used the long outer head and the round inner one, in their upper and middle parts, and not the short head. Use in one session, not growth.',
  },
  'thrust-review': {
    who: 'Neto et al. 2019, Journal of Sports Science and Medicine: review of hip thrust muscle activity', kind: 'activity',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6544005',
    says: 'Barbell hip thrusts, means from several small studies, percent of maximum: upper glute 55 to 108, lower glute 87 to 98, outer hamstring 41 to 110, round inner hamstring 32, outer thigh 27 to 99, middle front thigh 6, long back muscles 83 to 93. The loads differed, so the ranges cannot be lined up.',
  },
};
