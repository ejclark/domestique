/**
 * The moments each sketch shows, as view models, so the fidelity gate
 * (tools/fidelity/run.mts) can draw the live view at exactly the sketch's
 * state. An entry goes in both lists under the name of its sketch,
 * <name>.svg in this folder.
 *
 * None now: the last two were sketch E2, which was the Bars view, and Bars
 * left on Dec 23 (ADR 0068). E1 (Loop) and F3 (the first Dial) stay beside
 * this file as the pictures those views began from; neither is held to its
 * sketch pixel by pixel, since both were changed on purpose afterwards.
 *
 * MOMENTS: {'E9-active': <the model its drawing takes>}
 */
export const MOMENTS        = {};

/** Which live drawing stands for which sketch: {'E9-active': {module: 'glance-draw.js', draw: 'loopSvg', lens: 'lap'}}, a module and its export under src/, and the view's id (views.ts). */
export const VIEWS        = {};
