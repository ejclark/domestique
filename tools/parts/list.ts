/** Every part of the library by id, for our own tools and tests. The app never has such a list: one would keep every part in every page (docs/adr/0142). */
import * as atoms from '../../src/part-atoms.ts';
import * as gauges from '../../src/part-gauges.ts';

/** The plain button is a function that a screen calls (src/kit/press/button.ts), so its entry is only its name and what it is for. */
const ACTION = { id: 'atom.action', level: 'atom', title: 'Button with words', question: 'What happens when I press this?', reads: [], variants: { words: {} }, default: 'words' };
/** So are the boxes that are typed in, set, switched and picked (ADR 0149). */
const BOXES = [['field', 'A box to type in', 'What goes in here?'], ['copybox', 'Words to copy', 'What can I take out by hand?'], ['number', 'A number to set', 'How much, and how far can it go?'], ['switch', 'On or off, at once', 'Is this on?'], ['tick', 'A thing on a list', 'Is this one in, or done?'], ['pick', 'One or some of a few', 'Which of these is picked?']]
  .map(([id, title, question]) => ({ id: `atom.${id}`, level: 'atom', title, question, reads: [], variants: { box: {} }, default: 'box' }));

export const PARTS: Record<string, Loose> = Object.fromEntries(([...Object.values(atoms), ...Object.values(gauges), ACTION, ...BOXES] as { id?: string }[]).filter((p) => p.id).map((p) => [p.id, p]));
