import { CREDIT as HIS } from '../who.js';

/**
 * A rep seen from close by, made as film and not drawn by the live lifter: the new skin and arm, too heavy for a phone to draw. Shown on the lift's how-to page above its steps
 * (../../lift-loop.js, view "close"). One film a lift, whatever he wears elsewhere. Each begins at the top of the rep: that is its still.
 */
export const CLOSE = {
  'curl-close': { file: 'curl', sec: 130 / 24, size: [768, 1200], words: [], says: 'Dumbbell curl from close by, going round: the upper arm hangs still by the ribs while the forearm brings the weight up, and slowly down again.' },
};
/** Whose work is in it: CC BY asks for the name, the license and that it was changed, wherever it is shown. */
export const CREDIT = [
  HIS.find((c) => c.what === 'Skin detail'),
  { what: 'Finger bends', from: 'Measurement of Flexion Angle of the Finger Joint during Cylinder Gripping', by: 'Shimawaki and others, 2019', at: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6339738', license: 'CC BY' },
];
