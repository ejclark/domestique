/**
 * Starts the Lab (lab.js), the glance test's controls (glance-ui.js) and
 * the group ride's Host and Join controls (link-ui.js).
 * A page script of its own, so app.js stays as it is.
 */
import { setupLab } from './lab.js';
import { setupGlance } from './glance-ui.js';
import { setupLinkUi } from './link-ui.js';

setupLab();
setupGlance();
setupLinkUi();
