/**
 * What the type checker refuses for the kit's parts and the coach's voice, so that no test of ours reads the code for it (ADR 0154). Nothing runs this file. Each line under a
 * note is a mistake somebody could write, and the checker has to stop it: the day it lets one through, it calls that note unused, and `npm run types` refuses the change.
 */
import { action, actionNode } from '../../src/kit/press/button.ts';
import { holdToRepeat } from '../../src/kit/hold/repeat.ts';
import type { Director } from '../../src/director.ts';
import { chime } from '../../src/voice.ts';
import { buzz } from '../../src/haptics.ts';
declare const btn: HTMLButtonElement, coach: Director;

// @ts-expect-error a button that says nothing of what it does
action('Forget these');
// @ts-expect-error values, and still nothing of what it does
action('Forget these', { type: 'button' });
// @ts-expect-error a word nobody knows
action('Forget these', { does: 'forget' });
// @ts-expect-error a word nobody knows, on an element
actionNode('Forget these', { does: 'forget' });
// @ts-expect-error a word that every object has
action('Forget these', { does: 'toString' });
// @ts-expect-error a word from a wider value
action('Forget these', { does: String(1) });
// @ts-expect-error pressed, on a button that only opens
action('How it works', { does: 'open', 'aria-pressed': 'true' });
// @ts-expect-error the name of another button
action('Next day', { does: 'open', 'aria-label': 'Delete the plan' });
// @ts-expect-error open written by hand
action('See it', { does: 'open', 'aria-expanded': 'false' });
// @ts-expect-error open that is a word
action('See it', { does: 'open', open: 'false' });
// @ts-expect-error dressed as something else
action('Louder', { does: 'run', role: 'switch' });
// @ts-expect-error another part's name
action('Louder', { does: 'run', 'data-part': 'atom.number' });
// @ts-expect-error a hold that changes a thing nobody knows
holdToRepeat(btn, btn, { turns: 'colour', name: (w) => w, shows: 'x', step() {} });
// @ts-expect-error a hold with no name
holdToRepeat(btn, btn, { turns: 'weight', shows: 'x', step() {} });
// @ts-expect-error a line of a kind the coach doesn't have
coach.say('Go', 'shout');
// @ts-expect-error a sound nobody made
chime('gong');
// @ts-expect-error a buzz nobody made
buzz('zap');

// and these are fine
action('See it', { does: 'open', open: false, class: 'a', 'data-n': 1, disabled: true, id: undefined, about: ' now' });
actionNode('Go', { does: 'run' }, () => {});
coach.say('Go', 'step');
chime('go');
buzz(null);
