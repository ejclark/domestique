/**
 * Starts what Settings switches: what the coach says (says.ts), the question about a workout's difficulty (carry.ts), the
 * Lab (lab.ts) with the list its beaker opens (lab-list.ts), and the group ride's Host and Join controls (link-ui.ts).
 * A page script of its own, so app.ts stays as it is.
 */
import { setupSays } from './says.ts';
import { setupCarry } from './carry.ts';
import { setupLab } from './lab.ts';
import { setupLabList } from './lab-list.ts';
import { setupLinkUi } from './link-ui.ts';

// these two first: each keeps what the Lab held for it before the Lab's picks are written again
setupSays();
setupCarry();
setupLab();
setupLabList();
setupLinkUi();
