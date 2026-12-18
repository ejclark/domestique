/**
 * Starts the Lab (lab.js) and the glance test's controls (glance-ui.js).
 * A page script of its own, so app.js stays as it is.
 */
import { setupLab } from './lab.js';
import { setupGlance } from './glance-ui.js';

setupLab();
setupGlance();
