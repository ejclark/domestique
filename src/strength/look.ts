/**
 * Which look the lifting figure wears, everywhere at once. This one line is
 * the switch: 'flat' (the plain figure) or 'ink' (figure-ink.ts).
 */
export const LOOK = 'ink';

import { wear } from './figure.ts';
import { inkSkin } from './figure-ink.ts';

const LOOKS = { flat: null, ink: inkSkin };
/** Put a look on the figure (tests and tools name one; the page takes LOOK). */
export const setLook = (name = LOOK) => wear(LOOKS[name]);
setLook();
