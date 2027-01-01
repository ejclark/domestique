/** Every part of the library by id, for our own tools and tests. The app never has such a list: one would keep every part in every page (docs/adr/0142). */
import * as atoms from '../../src/part-atoms.ts';
import * as gauges from '../../src/part-gauges.ts';

/** The plain button is a function that a screen calls (src/kit/press/button.ts), so its entry is only its name and what it is for. */
const ACTION = { id: 'atom.action', level: 'atom', title: 'Button with words', question: 'What happens when I press this?', reads: [], variants: { words: {} }, default: 'words' };

export const PARTS: Record<string, Loose> = Object.fromEntries([...Object.values(atoms), ...Object.values(gauges), ACTION].filter((p) => p.id).map((p) => [p.id, p]));
