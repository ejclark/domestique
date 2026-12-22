/**
 * Starts the Lab (lab.js) and the group ride's Host and Join controls (link-ui.js).
 * and the list its beaker opens (lab-list.js).
 * A page script of its own, so app.js stays as it is.
 */
import { setupLab } from './lab.js';
import { setupLabList } from './lab-list.js';
import { markCarry } from './lab-marks.js';
import { setupLinkUi } from './link-ui.js';

setupLab();
setupLabList();
markCarry();
globalThis.addEventListener('ride-lab', () => markCarry());
new MutationObserver(() => markCarry()).observe(document.body, { attributes: true, attributeFilter: ['data-riding'] }); // a ride just ended moves the level
setupLinkUi();
