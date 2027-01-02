/**
 * Pieces that are new on purpose: not drawn by the library (docs/parts.md), and why not yet. The one place to say so.
 * The name is the piece's first class, its id, or "holder tag" for one without either; the release check prints the name to use. One line of why, in plain words.
 * A piece that is gone from our source has to leave here too (test/pieces.test.ts).
 */
export const ON_PURPOSE = {
  lowers: 'one more plain button in the row under Options, for a pull-up alone ("Slow lowers"); its neighbours how, swap and drop are not library parts yet either',
  warm: 'the plan settings’ switch for the two-minute warm-up: drawn like its neighbors, which are not in the library yet either',
  'st-extra': 'a workout to take into a day off: a button that is a whole picture with its name on it. The lifts on the same screen are tiles of the same build (.st-tile-go); the two become one part when a third screen wants one',
  'front-position': 'the way to a lift\'s practice, a word beside the way back on the large lift; both are plain words on that screen, no part has that look yet',
  'st-need-face': 'a piece to get out, drawn, with its weights behind it, under the day\'s name: one thing to look at, none to press; a part once a second screen shows a list of gear',
  'st-need-face b': 'one weight of that piece, in the order the dials are turned',
  'st-note span': 'a warm-up\'s weight in the steps up to a lift\'s own (17.5 → 25 → 35), on its tile',
  'st-gear-parts summary': 'the fold under the gear cards, the same as before: only its holder is new, so that a laptop can set the cards beside the list',
};
