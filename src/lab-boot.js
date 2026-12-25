/**
 * Starts what Settings switches: what the coach says (says.js), the question about a workout's difficulty (carry.js), the
 * Lab (lab.js) with the list its beaker opens (lab-list.js), and the group ride's Host and Join controls (link-ui.js).
 * A page script of its own, so app.js stays as it is.
 */
import { setupSays } from './says.js';
import { setupCarry } from './carry.js';
import { setupLab } from './lab.js';
import { setupLabList } from './lab-list.js';
import { setupLinkUi } from './link-ui.js';

// these two first: each keeps what the Lab held for it before the Lab's picks are written again
setupSays();
setupCarry();
setupLab();
setupLabList();
setupLinkUi();
