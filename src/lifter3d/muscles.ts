/**
 * The muscles, part by part: each head is a closed curve drawn on the body at rest, seen from its front or its back, on
 * the lifter's left (the right is its mirror, so both sides are always the same): [x from the middle, y from the floor],
 * metres. `run` is the line its fibres follow, `root` the point they fan out from. Names are the ones the muscle work is
 * counted in (src/strength/muscle-parts); GROUPS turns the app's own names (src/strength/areas.ts) into parts.
 * What each part does, and the source for it, is kept there too. The curves are our own, fitted by eye to this body.
 */
/** One of the belly's blocks, from height a down to b. */
const block = ([a, b]) => ({ edge: [[0.007, a - 0.003], [0.035, a], [0.062, a - 0.004], [0.066, (a + b) / 2], [0.061, b + 0.004], [0.035, b], [0.007, b + 0.003], [0.005, (a + b) / 2]], run: [[0.035, a], [0.035, b]] });
const ARM = [0.35, 1.285], CHEST = [0.235, 1.345];
export const PARTS = {
  'chest-upper': { front: [{ edge: [[0.012, 1.394], [0.06, 1.404], [0.12, 1.41], [0.165, 1.4], [0.2, 1.374], [0.226, 1.35], [0.205, 1.344], [0.15, 1.352], [0.08, 1.35], [0.012, 1.347]], root: CHEST }] },
  'chest-middle': { front: [{ edge: [[0.012, 1.348], [0.08, 1.351], [0.15, 1.353], [0.205, 1.345], [0.228, 1.342], [0.212, 1.322], [0.185, 1.306], [0.12, 1.299], [0.012, 1.297]], root: CHEST }] },
  'chest-lower': { front: [{ edge: [[0.012, 1.298], [0.12, 1.3], [0.186, 1.307], [0.212, 1.321], [0.2, 1.295], [0.17, 1.268], [0.125, 1.247], [0.06, 1.243], [0.013, 1.253]], root: CHEST }] },
  'delt-front': { front: [{ edge: [[0.162, 1.406], [0.19, 1.432], [0.223, 1.437], [0.252, 1.404], [0.287, 1.359], [0.32, 1.314], [0.302, 1.322], [0.27, 1.334], [0.242, 1.342], [0.21, 1.36], [0.184, 1.385]], root: ARM }] },
  'delt-side': {
    front: [{ edge: [[0.22, 1.438], [0.262, 1.44], [0.3, 1.41], [0.324, 1.372], [0.336, 1.31], [0.322, 1.312], [0.288, 1.358], [0.253, 1.403]], root: ARM }],
    back: [{ edge: [[0.22, 1.438], [0.262, 1.44], [0.3, 1.41], [0.324, 1.372], [0.336, 1.31], [0.32, 1.316], [0.292, 1.354], [0.256, 1.397]], root: ARM }],
  },
  'delt-rear': { back: [{ edge: [[0.148, 1.405], [0.19, 1.431], [0.222, 1.437], [0.255, 1.397], [0.291, 1.353], [0.32, 1.316], [0.295, 1.333], [0.255, 1.35], [0.21, 1.362], [0.174, 1.38]], root: ARM }] },
  'biceps-short': { front: [{ edge: [[0.241, 1.319], [0.254, 1.280], [0.273, 1.247], [0.295, 1.229], [0.326, 1.220], [0.354, 1.219], [0.334, 1.241], [0.310, 1.269], [0.284, 1.295], [0.254, 1.323]], run: [[0.246, 1.323], [0.353, 1.218]], cord: [[0.339, 1.235], [0.388, 1.180]] }] },
  'biceps-long': { front: [{ edge: [[0.265, 1.333], [0.299, 1.322], [0.333, 1.303], [0.348, 1.280], [0.355, 1.248], [0.354, 1.219], [0.334, 1.241], [0.310, 1.269], [0.284, 1.295], [0.254, 1.323]], run: [[0.260, 1.328], [0.355, 1.220]], cord2: [[0.272, 1.312], [0.238, 1.352]] }] },
  brachialis: {
    front: [{ edge: [[0.338, 1.306], [0.356, 1.292], [0.373, 1.272], [0.381, 1.247], [0.382, 1.225], [0.373, 1.222], [0.364, 1.248], [0.357, 1.275], [0.347, 1.294]], run: [[0.338, 1.306], [0.379, 1.222]] }],
    back: [{ edge: [[0.342, 1.305], [0.361, 1.287], [0.379, 1.258], [0.384, 1.237], [0.375, 1.254], [0.357, 1.283]], run: [[0.342, 1.305], [0.385, 1.238]] }],
  },
  'triceps-long': {
    front: [{ edge: [[0.222, 1.3], [0.243, 1.277], [0.273, 1.243], [0.3, 1.206], [0.317, 1.207], [0.29, 1.193], [0.252, 1.218], [0.225, 1.25]], run: [[0.225, 1.3], [0.33, 1.2]] }],
    back: [{ edge: [[0.214, 1.32], [0.245, 1.338], [0.273, 1.317], [0.3, 1.28], [0.319, 1.25], [0.323, 1.222], [0.297, 1.2], [0.254, 1.226], [0.226, 1.255], [0.207, 1.288]], run: [[0.225, 1.33], [0.33, 1.21]] }],
  },
  'triceps-outer': { back: [{ edge: [[0.26, 1.36], [0.29, 1.37], [0.316, 1.342], [0.337, 1.296], [0.351, 1.262], [0.342, 1.243], [0.324, 1.262], [0.304, 1.3], [0.279, 1.335]], run: [[0.275, 1.365], [0.348, 1.245]] }] },
  'triceps-deep': { back: [{ edge: [[0.322, 1.25], [0.341, 1.24], [0.351, 1.222], [0.346, 1.2], [0.327, 1.2], [0.324, 1.222]], run: [[0.33, 1.25], [0.342, 1.2]] }] },
  brachioradialis: {
    front: [{ edge: [[0.379, 1.223], [0.402, 1.232], [0.427, 1.215], [0.453, 1.18], [0.482, 1.133], [0.47, 1.127], [0.436, 1.165], [0.405, 1.195]], run: [[0.39, 1.232], [0.478, 1.128]] }],
    back: [{ edge: [[0.386, 1.233], [0.41, 1.232], [0.44, 1.205], [0.47, 1.157], [0.482, 1.133], [0.468, 1.142], [0.432, 1.183], [0.402, 1.21]], run: [[0.39, 1.232], [0.478, 1.135]] }],
  },
  grip: {
    front: [{ edge: [[0.353, 1.183], [0.373, 1.21], [0.403, 1.192], [0.433, 1.162], [0.468, 1.122], [0.5, 1.085], [0.487, 1.074], [0.443, 1.08], [0.403, 1.094], [0.375, 1.138]], run: [[0.36, 1.2], [0.495, 1.08]] }],
    back: [{ edge: [[0.362, 1.215], [0.385, 1.225], [0.427, 1.185], [0.463, 1.143], [0.502, 1.1], [0.49, 1.083], [0.45, 1.108], [0.41, 1.138], [0.375, 1.175]], run: [[0.37, 1.215], [0.497, 1.09]] }],
  },
  lats: {
    front: [{ edge: [[0.2, 1.322], [0.227, 1.286], [0.22, 1.246], [0.195, 1.206], [0.155, 1.165], [0.16, 1.2], [0.18, 1.25], [0.193, 1.29]], run: [[0.205, 1.32], [0.16, 1.17]] }],
    back: [{ edge: [[0.05, 1.09], [0.1, 1.12], [0.142, 1.175], [0.18, 1.235], [0.206, 1.295], [0.202, 1.33], [0.165, 1.316], [0.12, 1.286], [0.07, 1.254], [0.026, 1.232], [0.02, 1.16], [0.026, 1.1]], root: [0.225, 1.345] }],
  },
  'cuff-back': { back: [{ edge: [[0.114, 1.36], [0.148, 1.393], [0.185, 1.376], [0.215, 1.354], [0.203, 1.336], [0.162, 1.323], [0.122, 1.318]], root: [0.24, 1.38] }] },
  'traps-upper': {
    front: [{ edge: [[0.053, 1.5], [0.064, 1.475], [0.11, 1.455], [0.152, 1.442], [0.115, 1.437], [0.075, 1.445], [0.057, 1.465]], root: [0.18, 1.43] }],
    back: [{ edge: [[0.008, 1.5], [0.045, 1.5], [0.062, 1.476], [0.11, 1.455], [0.162, 1.434], [0.147, 1.409], [0.1, 1.415], [0.05, 1.42], [0.008, 1.42]], root: [0.19, 1.425] }],
  },
  'traps-middle': { back: [{ edge: [[0.008, 1.419], [0.05, 1.419], [0.1, 1.413], [0.146, 1.404], [0.113, 1.362], [0.07, 1.35], [0.008, 1.345]], root: [0.2, 1.41] }] },
  'traps-lower': { back: [{ edge: [[0.008, 1.344], [0.07, 1.349], [0.106, 1.356], [0.099, 1.312], [0.062, 1.273], [0.022, 1.247], [0.008, 1.25]], root: [0.15, 1.42] }] },
  erectors: { back: [{ edge: [[0.007, 1.24], [0.022, 1.236], [0.02, 1.165], [0.027, 1.1], [0.052, 1.082], [0.058, 1.05], [0.045, 0.99], [0.01, 0.985]], run: [[0.02, 1.24], [0.025, 0.99]] }] },
  'abs-upper': { front: [[1.208, 1.168], [1.16, 1.117]].map(block) },
  'abs-lower': { front: [[1.109, 1.05]].map(block) },
  obliques: { front: [{ edge: [[0.088, 1.165], [0.116, 1.142], [0.133, 1.1], [0.14, 1.065], [0.125, 1.046], [0.1, 1.044], [0.084, 1.06], [0.079, 1.11]], run: [[0.13, 1.17], [0.085, 1.04]] }] },
  'glute-upper': { back: [{ edge: [[0.012, 0.945], [0.05, 0.972], [0.1, 0.968], [0.145, 0.938], [0.17, 0.903], [0.16, 0.891], [0.1, 0.892], [0.04, 0.894], [0.012, 0.89]], run: [[0.02, 0.97], [0.17, 0.86]] }] },
  'glute-lower': { back: [{ edge: [[0.012, 0.891], [0.04, 0.895], [0.1, 0.893], [0.16, 0.892], [0.178, 0.87], [0.17, 0.835], [0.125, 0.81], [0.07, 0.811], [0.03, 0.828], [0.011, 0.858]], run: [[0.02, 0.93], [0.17, 0.82]] }] },
  'glute-side': {
    front: [{ edge: [[0.126, 0.985], [0.154, 0.985], [0.16, 0.95], [0.176, 0.9], [0.157, 0.91], [0.14, 0.95]], root: [0.172, 0.88] }],
    back: [{ edge: [[0.1, 0.985], [0.146, 0.985], [0.16, 0.95], [0.176, 0.91], [0.166, 0.912], [0.148, 0.94], [0.12, 0.962]], root: [0.172, 0.88] }],
  },
  'quad-front': { front: [{ edge: [[0.102, 0.905], [0.13, 0.87], [0.146, 0.8], [0.15, 0.71], [0.147, 0.62], [0.136, 0.562], [0.119, 0.566], [0.1, 0.62], [0.088, 0.7], [0.083, 0.78], [0.087, 0.86]], run: [[0.108, 0.92], [0.128, 0.55]] }] },
  'quad-outer': { front: [{ edge: [[0.156, 0.835], [0.17, 0.885], [0.196, 0.85], [0.215, 0.79], [0.218, 0.72], [0.214, 0.65], [0.206, 0.575], [0.2, 0.545], [0.172, 0.538], [0.15, 0.565], [0.151, 0.66], [0.153, 0.76]], run: [[0.17, 0.87], [0.162, 0.55]] }] },
  'quad-inner': { front: [{ edge: [[0.072, 0.75], [0.084, 0.7], [0.095, 0.635], [0.11, 0.58], [0.117, 0.543], [0.104, 0.508], [0.081, 0.524], [0.063, 0.572], [0.05, 0.64], [0.056, 0.71]], run: [[0.06, 0.78], [0.116, 0.51]] }] },
  adductors: {
    front: [{ edge: [[0.014, 0.85], [0.045, 0.872], [0.078, 0.86], [0.078, 0.79], [0.067, 0.755], [0.05, 0.705], [0.032, 0.69], [0.014, 0.76]], root: [0.02, 0.9] }],
    back: [{ edge: [[0.012, 0.79], [0.036, 0.79], [0.032, 0.71], [0.042, 0.645], [0.034, 0.655], [0.016, 0.72]], run: [[0.02, 0.8], [0.04, 0.65]] }],
  },
  'ham-outer-long': { back: [{ edge: [[0.116, 0.785], [0.133, 0.812], [0.152, 0.808], [0.176, 0.782], [0.196, 0.74], [0.212, 0.64], [0.206, 0.565], [0.203, 0.5], [0.177, 0.488], [0.158, 0.55], [0.138, 0.63], [0.12, 0.71]], run: [[0.12, 0.79], [0.182, 0.49]] }] },
  'ham-inner-round': { back: [{ edge: [[0.047, 0.775], [0.064, 0.806], [0.084, 0.81], [0.106, 0.782], [0.115, 0.71], [0.131, 0.62], [0.126, 0.545], [0.114, 0.484], [0.096, 0.494], [0.077, 0.56], [0.05, 0.63], [0.036, 0.71]], run: [[0.08, 0.79], [0.108, 0.485]] }] },
  'calf-outer': { back: [{ edge: [[0.184, 0.475], [0.215, 0.457], [0.249, 0.42], [0.253, 0.35], [0.242, 0.272], [0.206, 0.25], [0.193, 0.3], [0.186, 0.38]], run: [[0.2, 0.47], [0.212, 0.25]] }] },
  'calf-inner': {
    front: [{ edge: [[0.114, 0.455], [0.13, 0.44], [0.143, 0.38], [0.156, 0.31], [0.146, 0.31], [0.122, 0.335], [0.114, 0.39]], run: [[0.12, 0.46], [0.152, 0.3]] }],
    back: [{ edge: [[0.18, 0.474], [0.181, 0.38], [0.184, 0.29], [0.173, 0.235], [0.15, 0.262], [0.11, 0.325], [0.099, 0.385], [0.1, 0.43], [0.116, 0.466], [0.14, 0.482], [0.163, 0.483]], run: [[0.15, 0.475], [0.176, 0.235]] }],
  },
};
/**
 * The same parts seen from the lifter's outside, [z, y]: z is forward of the middle of his body. A picture from the front or the back smears at his
 * sides, so there every edge would end in a flat line; these take over where his skin faces outward.
 */
const SIDE: Record<string, {edge: number[][], run?: number[][], root?: number[]}> = {
  'quad-outer': { edge: [[0.045, 0.888], [0.072, 0.86], [0.1, 0.8], [0.112, 0.72], [0.106, 0.64], [0.09, 0.575], [0.07, 0.538], [0.047, 0.548], [0.03, 0.6], [0.019, 0.68], [0.015, 0.76], [0.022, 0.83]], run: [[0.045, 0.89], [0.068, 0.535]] },
  'quad-front': { edge: [[0.108, 0.93], [0.13, 0.88], [0.152, 0.79], [0.152, 0.7], [0.137, 0.62], [0.116, 0.56], [0.1, 0.565], [0.112, 0.63], [0.12, 0.7], [0.112, 0.79], [0.095, 0.86], [0.092, 0.905]], run: [[0.1, 0.93], [0.108, 0.555]] },
  'ham-outer-long': { edge: [[-0.028, 0.822], [-0.046, 0.78], [-0.052, 0.7], [-0.046, 0.62], [-0.032, 0.54], [-0.022, 0.488], [-0.008, 0.5], [0.001, 0.56], [0.006, 0.63], [0, 0.71], [-0.011, 0.78]], run: [[-0.03, 0.82], [-0.015, 0.49]] },
  'glute-side': { edge: [[0.078, 0.985], [0.04, 1], [-0.005, 0.985], [-0.032, 0.955], [-0.002, 0.918], [0.03, 0.884], [0.052, 0.9], [0.07, 0.945]], root: [0.032, 0.878] },
  'glute-upper': { edge: [[-0.035, 0.96], [-0.07, 0.958], [-0.095, 0.93], [-0.09, 0.89], [-0.04, 0.884], [0, 0.879], [0.016, 0.884], [-0.006, 0.916]], run: [[-0.09, 0.945], [0.016, 0.875]] },
  'glute-lower': { edge: [[-0.09, 0.888], [-0.04, 0.882], [0, 0.877], [0.014, 0.868], [0, 0.846], [-0.03, 0.826], [-0.06, 0.812], [-0.085, 0.835]], run: [[-0.085, 0.87], [0.014, 0.855]] },
  'obliques': { edge: [[0.1, 1.16], [0.06, 1.155], [0.02, 1.13], [0, 1.09], [0.01, 1.045], [0.05, 1.036], [0.1, 1.03], [0.118, 1.06], [0.112, 1.11]], run: [[0, 1.16], [0.11, 1.04]] },
  'lats': { edge: [[0.005, 1.31], [0.012, 1.26], [-0.002, 1.2], [-0.025, 1.14], [-0.05, 1.09], [-0.08, 1.12], [-0.1, 1.2], [-0.1, 1.29], [-0.06, 1.325], [-0.02, 1.335]], root: [0, 1.36] },
  'calf-outer': { edge: [[-0.012, 0.475], [0.005, 0.44], [0.003, 0.38], [-0.01, 0.31], [-0.026, 0.258], [-0.042, 0.27], [-0.058, 0.32], [-0.07, 0.39], [-0.063, 0.45], [-0.036, 0.48]], run: [[-0.03, 0.48], [-0.03, 0.25]] },
  'delt-front': { edge: [[0.044, 1.437], [0.07, 1.415], [0.08, 1.375], [0.066, 1.342], [0.038, 1.317], [0.025, 1.309], [0.031, 1.35], [0.037, 1.4]], root: [0.02, 1.295] },
  'delt-side': { edge: [[0.043, 1.438], [0.015, 1.446], [-0.013, 1.438], [-0.009, 1.4], [0.003, 1.35], [0.017, 1.308], [0.024, 1.308], [0.03, 1.35], [0.036, 1.4]], root: [0.02, 1.295] },
  'delt-rear': { edge: [[-0.014, 1.437], [-0.038, 1.42], [-0.052, 1.39], [-0.048, 1.357], [-0.022, 1.33], [0.012, 1.308], [0.002, 1.35], [-0.01, 1.4]], root: [0.02, 1.295] },
  'biceps-long': { edge: [[0.046, 1.335], [0.066, 1.325], [0.084, 1.3], [0.09, 1.265], [0.08, 1.235], [0.063, 1.222], [0.055, 1.25], [0.05, 1.28], [0.043, 1.31]], run: [[0.047, 1.34], [0.066, 1.22]] },
  'brachialis': { edge: [[0.034, 1.3], [0.043, 1.28], [0.049, 1.25], [0.056, 1.226], [0.046, 1.215], [0.031, 1.225], [0.025, 1.25], [0.026, 1.28]], run: [[0.033, 1.305], [0.045, 1.215]] },
  'triceps-outer': { edge: [[-0.012, 1.338], [0.009, 1.306], [0.018, 1.276], [0.013, 1.246], [0, 1.23], [-0.016, 1.24], [-0.03, 1.27], [-0.038, 1.31], [-0.028, 1.336]], run: [[-0.018, 1.345], [0.001, 1.226]] },
  'triceps-deep': { edge: [[-0.012, 1.236], [0.005, 1.227], [0.003, 1.205], [-0.012, 1.2], [-0.022, 1.22]], run: [[-0.006, 1.24], [-0.005, 1.198]] },
};
/** Where they lie on the third picture: the arm beside the rest of him, since both stand at the same height. */
export const FLANK = { body: 0.15, arm: 0.47 };
for (const [name, { edge, run, root }] of Object.entries(SIDE)) { const by = ([z, y]: number[]) => [z + (/^(delt|biceps|brachialis|triceps)/.test(name) ? FLANK.arm : FLANK.body), y]; PARTS[name].side = [{ edge: edge.map(by), ...(run ? { run: run.map(by) } : { root: by(root) }) }]; }
/** Parts that lie under others, so nothing of them is drawn: a lift may still name them. */
export const HIDDEN = ['cuff-top', 'rhomboids', 'abs-deep', 'quad-deep', 'ham-outer-short', 'ham-inner-flat', 'soleus'];
/** The app's own names, as parts: { part: how much of its light }. */
export const GROUPS = {
  chest: { 'chest-upper': 1, 'chest-middle': 1, 'chest-lower': 1 },
  shoulders: { 'delt-front': 1, 'delt-side': 1, 'delt-rear': 0.5 },
  'side-delts': { 'delt-side': 1, 'delt-front': 0.5 },
  'rear-delts': { 'delt-rear': 1 },
  biceps: { 'biceps-long': 1, 'biceps-short': 1, brachialis: 0.5, brachioradialis: 0.5 },
  triceps: { 'triceps-long': 1, 'triceps-outer': 1, 'triceps-deep': 1 },
  forearms: { brachioradialis: 1, grip: 1 },
  back: { lats: 1, 'traps-middle': 1, 'traps-lower': 1, 'cuff-back': 0.5, 'traps-upper': 0.5 },
  'lower-back': { erectors: 1 },
  core: { 'abs-upper': 1, 'abs-lower': 1, obliques: 0.6 },
  glutes: { 'glute-upper': 1, 'glute-lower': 1, 'glute-side': 0.5 },
  quads: { 'quad-front': 1, 'quad-outer': 1, 'quad-inner': 1 },
  hamstrings: { 'ham-outer-long': 1, 'ham-inner-round': 1 },
  adductors: { adductors: 1 },
  calves: { 'calf-inner': 1, 'calf-outer': 1 },
};
export const NAMES = Object.keys(PARTS);
/** 'quads', ['quads', 'glutes'] or { quads: 1, 'biceps-long': 0.5 } as { part: how much, 0..1 }; the larger wins where two name the same part. */
export function parts(want) {
  const named = typeof want === 'string' ? { [want]: 1 } : Array.isArray(want) ? Object.fromEntries(want.map((n) => [n, 1])) : want ?? {}, out: Loose = {};
  for (const [name, much] of Object.entries<number>(named)) {
    const g = PARTS[name] ? { [name]: 1 } : GROUPS[name] ?? (HIDDEN.includes(name) ? {} : null); if (!g) throw new Error(`no muscle called ${name}`);
    for (const [p, k] of Object.entries<number>(g)) out[p] = Math.max(out[p] ?? 0, k * much);
  }
  return out;
}

/** Shape only: parts no lift lights by name, drawn into the relief so his skin has them too. */
export const MORE = {
  ribs: { front: [[1.205, 0.112], [1.168, 0.112], [1.132, 0.114]].map(([y, x]) => ({ edge: [[x, y], [x + 0.022, y + 0.012], [x + 0.044, y + 0.034], [x + 0.05, y + 0.024], [x + 0.034, y - 0.006], [x + 0.01, y - 0.016]], run: [[x, y], [x + 0.05, y + 0.03]] })) },
  shins: { front: [{ edge: [[0.188, 0.455], [0.215, 0.44], [0.232, 0.37], [0.226, 0.29], [0.21, 0.2], [0.202, 0.2], [0.202, 0.3], [0.192, 0.39]], run: [[0.2, 0.46], [0.207, 0.2]] }] },
};

/** The pictures the muscles are painted in: this much of the body at rest. `dots` a metre for the relief, `rough` for what is soft anyway. */
export const SHEET = { wide: 0.64, high: 1.64, dots: 1000, rough: 400, now: 200 };

/** A closed smooth curve through these points, as many short straight lines. */
function round(pts, fine = 8) {
  const n = pts.length, at = (i) => pts[(i + n) % n], out = [];
  for (let i = 0; i < n; i++) for (let k = 0; k < fine; k++) { const u = k / fine, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; out.push([0, 1].map((x) => 0.5 * (2 * b[x] + (c[x] - a[x]) * u + (2 * a[x] - 5 * b[x] + 4 * c[x] - d[x]) * u * u + (3 * b[x] - a[x] - 3 * c[x] + d[x]) * u * u * u))); }
  return out;
}
/** A tendon that shows as a cord under the skin, `cord` its line: half as wide again at the flesh as at the bone. */
const strip = ([a, b]) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l], at = (t, o) => [0, 1].map((k) => a[k] + (b[k] - a[k]) * t + n[k] * o); return { edge: [at(0, 0.0065), at(0.5, 0.005), at(1, 0.0035), at(1, -0.0035), at(0.5, -0.005), at(0, -0.0065)] }; };
const cordsOf = (head) => [head.cord, head.cord2].filter(Boolean);
/** Calls put(x, y) for every dot inside a head's edge. */
function fill(head, dots, w, h, put) {
  const P = round(head.edge).map(([x, y]) => [x * dots - 0.5, (SHEET.high - y) * dots - 0.5]), ys = P.map((p) => p[1]);
  for (let y = Math.max(Math.ceil(Math.min(...ys)), 0); y <= Math.min(Math.max(...ys), h - 1); y++) {
    const cut = []; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; if (a[1] > y !== b[1] > y) cut.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1])); }); cut.sort((a, b) => a - b);
    for (let i = 0; i + 1 < cut.length; i += 2) for (let x = Math.max(Math.ceil(cut[i]), 0); x <= Math.min(cut[i + 1], w - 1); x++) put(x, y);
  }
}
const clamp = (v) => Math.min(Math.max(v, 0), 1);
/**
 * Blur a picture by about `r` dots: three passes of a running mean each way, which comes close to a bell curve. A phone waits for this before
 * he can stand, so it goes over the picture in the order it lies in memory, the columns all at once, and never asks where an edge is.
 */
function soften(from, w, h, r) {
  const d = 2 * r + 1, b = new Float32Array(from.length), out = new Float32Array(from.length), sums = new Float64Array(w), row = new Float64Array(w + d + 1); let a = from;
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0, at = 0; y < h; y++, at += w) {
      const first = a[at], last = a[at + w - 1]; let any = false; for (let x = 0; x < w; x++) { const v = a[at + x]; row[x + r] = v; if (v !== 0) any = true; }
      if (!any) { b.fill(0, at, at + w); continue; }
      for (let k = 0; k < r; k++) row[k] = first; for (let k = w + r; k <= w + 2 * r + 1; k++) row[k] = last;
      let sum = 0; for (let k = 0; k < d; k++) sum += row[k];
      for (let x = 0; x < w; x++) { b[at + x] = sum / d; sum += row[x + d] - row[x]; }
    }
    sums.fill(0); for (let k = -r; k <= r; k++) { const at = Math.min(Math.max(k, 0), h - 1) * w; for (let x = 0; x < w; x++) sums[x] += b[at + x]; }
    for (let y = 0, at = 0; y < h; y++, at += w) { const next = Math.min(y + r + 1, h - 1) * w, gone = Math.max(y - r, 0) * w; for (let x = 0; x < w; x++) { out[at + x] = sums[x] / d; sums[x] += b[next + x] - b[gone + x]; } }
    a = out;
  }
  return out;
}
/** Parts that are one round mass to the eye: their belly is thickest in the middle of them all, with at most a faint valley between. */
const MASS = { 'biceps-short': 'biceps', 'biceps-long': 'biceps', 'chest-upper': 'chest', 'chest-middle': 'chest', 'chest-lower': 'chest', 'glute-upper': 'glute', 'glute-lower': 'glute' };
const VIEWS = ['front', 'back', 'side'], size = (dots) => [Math.round(SHEET.wide * dots), Math.round(SHEET.high * dots)];
/**
 * The relief of every muscle at once, lit or not: four bytes a dot, how high it stands seen from the front and from the
 * back; `side` the same from his outside, its first byte. lifter.ts turns it into light and shade on the skin, so each one a
 * lift can call out has its own edge to begin with.
 */
export function paintRelief() {
  const [w, h] = size(SHEET.dots), data = new Uint8Array(w * h * 4), side = new Uint8Array(w * h * 4);
  VIEWS.forEach((view, v) => {
    const flat = new Float32Array(w * h), who = new Uint8Array(w * h); let n = 0;
    for (const [name, p] of Object.entries({ ...PARTS, ...MORE })) { n++; for (const head of p[view] ?? []) {
      const top = /^abs|obl/.test(name) ? 150 : 255; if (!FLAT.includes(name)) fill(head, SHEET.dots, w, h, (x, y) => { flat[y * w + x] = top; who[y * w + x] = n; });
      for (const c2 of cordsOf(head)) fill(strip(c2), SHEET.dots, w, h, (x, y) => { flat[y * w + x] = Math.max(flat[y * w + x], 200); });
    } }
    // where two parts meet runs a groove, a shallow one between parts of the same muscle
    const was = who.slice(), of = [...NAMES, ...Object.keys(MORE)].map((n) => n.split('-')[0]);
    for (let i = w * 2; i < flat.length - w * 2; i++) for (const k of [1, 2, w, w * 2]) { const p = was[i], q = was[i + k]; if (p && q && p !== q) for (const at of [i, i + k]) flat[at] = Math.min(flat[at], of[p - 1] === of[q - 1] ? 236 : 40); }
    const near = soften(flat, w, h, 4), far = soften(flat, w, h, 11);
    const to = v === 2 ? side : data, c = v % 2; for (let i = 0; i < flat.length; i++) { to[i * 4 + c] = near[i] * 0.5 + far[i] * 0.5; }
  });
  return { data, side, w, h };
}
/** Muscles whose fibres lie side by side instead of drawing together at both ends. */
const BROAD = /^(glute|obliques|abs|erectors|grip|ribs)/;
/** A number as the 16 bits a picture for the graphics card takes. */
const half = (v) => { if (!v) return 0; const s = v < 0 ? 0x8000 : 0, a = Math.abs(v), e = Math.max(Math.floor(Math.log2(a)), -14); return s + ((e + 15) << 10) + Math.min(Math.round((a / 2 ** e - 1) * 1024), 1023); };
/**
 * Where every spot lies among its muscle's fibres, in metres: across them, then along them. Four numbers a dot: across and along seen
 * from the front, the same from the back; `side` from his outside, two spare. The skin's shader draws the fibres from it as fine as the
 * screen can show, so they stay fine up close and melt into tone far off. In a spindle they spread over the belly and draw together at
 * both ends; in a fan they run to the point they pull on; in the broad ones they lie side by side.
 */
export function paintGrain() {
  const [w, h] = size(SHEET.rough), data = new Uint16Array(w * h * 4), side = new Uint16Array(w * h * 4);
  VIEWS.forEach((view, v) => {
    const U = new Float32Array(w * h), A = new Float32Array(w * h), on = new Uint8Array(w * h); let n = 0;
    for (const [name, p] of Object.entries({ ...PARTS, ...MORE })) { n++; for (const head of p[view] ?? []) {
      const [a, b] = head.run ?? [], l = b && Math.hypot(b[0] - a[0], b[1] - a[1]), B = 24; let lo = Infinity, hi = -Infinity, wide: (u: number, t?: number) => number = (u) => u;
      const lie = (x, y) => { const X = (x + 0.5) / SHEET.rough, Y = SHEET.high - (y + 0.5) / SHEET.rough; return head.root ? [Math.atan2(Y - head.root[1], X - head.root[0]) * 0.13, Math.hypot(X - head.root[0], Y - head.root[1])] : [((X - a[0]) * (b[1] - a[1]) - (Y - a[1]) * (b[0] - a[0])) / l, ((X - a[0]) * (b[0] - a[0]) + (Y - a[1]) * (b[1] - a[1])) / l]; };
      if (b && !BROAD.test(name)) {
        fill(head, SHEET.rough, w, h, (x, y) => { const t = lie(x, y)[1]; lo = Math.min(lo, t); hi = Math.max(hi, t); });
        const L = Array(B + 1).fill(Infinity), R = Array(B + 1).fill(-Infinity); fill(head, SHEET.rough, w, h, (x, y) => { const [u, t] = lie(x, y), k = Math.round(((t - lo) / (hi - lo)) * B); L[k] = Math.min(L[k], u); R[k] = Math.max(R[k], u); });
        const even = (q) => q.map((q0, k) => (q[Math.max(k - 1, 0)] + q0 * 2 + q[Math.min(k + 1, B)]) / 4), l2 = even(even(L)), r2 = even(even(R)), most = Math.max(...r2.map((r, k) => r - l2[k]));
        wide = (u, t0) => { const t = ((t0 - lo) / (hi - lo)) * B, k = Math.min(Math.floor(t), B - 1), f = t - k, left = l2[k] + (l2[k + 1] - l2[k]) * f, right = r2[k] + (r2[k + 1] - r2[k]) * f; return ((u - left) / Math.max(right - left, most * 0.3)) * most; };
      }
      fill(head, SHEET.rough, w, h, (x, y) => { const [u, t] = lie(x, y), i = y * w + x; U[i] = wide(u, t) + (MASS[name] ? 0 : n * 0.013); A[i] = t; on[i] = 1; });
    } }
    // carried a little past each edge, so the smooth reading between dots never meets an empty one
    for (let k = 0; k < 4; k++) { const was = on.slice(); for (let i = w + 1; i < on.length - w - 1; i++) if (!was[i]) for (const j of [i - 1, i + 1, i - w, i + w]) if (was[j]) { U[i] = U[j]; A[i] = A[j]; on[i] = 1; break; } }
    const to = v === 2 ? side : data, c = v === 1 ? 2 : 0; for (let i = 0; i < w * h; i++) { to[i * 4 + c] = half(U[i]); to[i * 4 + c + 1] = half(A[i]); }
  });
  return { data, side, w, h };
}
/**
 * Which part a dot belongs to and how strongly. `soft`: four bytes a dot, how much of a muscle covers it (its real outline,
 * with an edge as soft as a fingertip), front and back, then how thick its belly is there, front and back. `part`: two bytes, the
 * number of the part, front and back, one up from its place in NAMES; 0 is none.
 * `ends`: four bytes a dot, how much of it is tendon, front and back, then the seam where two parts meet.
 * `side`: four bytes a dot, from his outside: cover, belly, tendon, seam.
 */
export function paintParts() {
  const [w, h] = size(SHEET.rough), soft = new Uint8Array(w * h * 4), part = new Uint8Array(w * h * 2), ends = new Uint8Array(w * h * 4), side = new Uint8Array(w * h * 4);
  VIEWS.forEach((view, c) => {
    const all = new Float32Array(w * h), belly = new Float32Array(w * h), pale = new Float32Array(w * h); let who = new Uint8Array(w * h);
    const masses = new Map(); NAMES.forEach((name, n) => { for (const head of PARTS[name][view] ?? []) { const m = MASS[name] ?? `${name} ${masses.size}`; masses.set(m, [...(masses.get(m) ?? []), [head, n]]); } });
    for (const heads of masses.values()) {
      const deep = new Float32Array(w * h), ins = []; for (const [head, n] of heads) fill(head, SHEET.rough, w, h, (x, y) => { const i = y * w + x; who[i] = n + 1; if (!deep[i]) { all[i] = 255; deep[i] = 1e3; ins.push(i); } }); ins.sort((a, b) => a - b);
      if (heads.length > 1) for (const i of ins) for (const k of [i + 1, i + w]) if (!deep[k] && (deep[k + 1] || deep[k + w])) { deep[k] = 1e3; all[k] = 255; ins.push(k); } // no hairline between two that belong together
      ins.sort((a, b) => a - b);
      for (const i of ins) deep[i] = Math.min(deep[i], 1 + Math.min(deep[i - 1] ?? 0, deep[i - w] ?? 0, (deep[i - w - 1] ?? 0) + 0.41, (deep[i - w + 1] ?? 0) + 0.41)); let most = 1;
      for (let k = ins.length; k--;) { const i = ins[k]; deep[i] = Math.min(deep[i], 1 + Math.min(deep[i + 1], deep[i + w] ?? 0, (deep[i + w + 1] ?? 0) + 0.41, (deep[i + w - 1] ?? 0) + 0.41)); most = Math.max(most, deep[i]); }
      for (const i of ins) { const u = deep[i] / most; belly[i] = 255 * u * (2 - u); }
      for (const [head] of heads) {
        // the flesh pales into its tendon over the last fifth at each end, or towards the point it fans in to
        const mine = []; fill(head, SHEET.rough, w, h, (x, y) => mine.push(y * w + x)); const P = (i) => [((i % w) + 0.5) / SHEET.rough, SHEET.high - (Math.floor(i / w) + 0.5) / SHEET.rough], [a, b] = head.run ?? [], way = (i) => { const [x, y] = P(i); return head.root ? Math.hypot(x - head.root[0], y - head.root[1]) : (x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1]); };
        let lo = Infinity, hi = -Infinity; for (const i of mine) { const v = way(i); lo = Math.min(lo, v); hi = Math.max(hi, v); }
        if (!head.root && !BROAD.test(NAMES[heads[0][1]])) for (const i of mine) { const t = (way(i) - lo) / (hi - lo); belly[i] *= Math.sin(Math.PI * t) ** (t < 0.5 ? 1 : 0.5); } // a spindle thins all the way to its ends, never a capsule
        for (const i of mine) { const t = (way(i) - lo) / (hi - lo), e = head.root ? 1 - t / 0.25 : (Math.abs(2 * t - 1) - 0.6) / 0.4; pale[i] = Math.max(pale[i], 255 * clamp(e)); }
        for (const c2 of cordsOf(head)) fill(strip(c2), SHEET.rough, w, h, (x, y) => { pale[y * w + x] = 255; });
      }
    }
    for (let k = 0; k < 3; k++) { const next = who.slice(); for (let i = w + 1; i < who.length - w - 1; i++) if (!who[i]) next[i] = who[i - 1] || who[i + 1] || who[i - w] || who[i + w]; who = next; }
    const own = who.slice(); // parts grown until they touch, so a seam runs where two meet
    for (let k = 0; k < 8; k++) { const next = who.slice(); for (let i = w + 1; i < who.length - w - 1; i++) if (!who[i]) next[i] = who[i - 1] || who[i + 1] || who[i - w] || who[i + w]; who = next; }
    const cover = soften(all, w, h, 6), dome = soften(belly, w, h, 3), tendon = soften(pale, w, h, 2), line = new Float32Array(w * h);
    for (let i = w; i < own.length - w; i++) for (const k of [1, w]) if (own[i] && own[i + k] && own[i] !== own[i + k]) line[i] = line[i + k] = 255;
    const seam = soften(line, w, h, 2);
    if (c === 2) for (let i = 0; i < all.length; i++) { side[i * 4] = cover[i]; side[i * 4 + 1] = dome[i]; side[i * 4 + 2] = tendon[i]; side[i * 4 + 3] = Math.min(seam[i] * 3.6, 255); }
    else for (let i = 0; i < all.length; i++) { soft[i * 4 + c] = cover[i]; soft[i * 4 + 2 + c] = dome[i]; part[i * 2 + c] = who[i]; ends[i * 4 + c] = tendon[i]; ends[i * 4 + 2 + c] = Math.min(seam[i] * 3.6, 255); }
  });
  return { soft, part, ends, side, w, h };
}
/** The widest a belly may stand out, metres: 255 in the picture below. */
export const MOST = 0.03;
/** Which muscles have a say in each dot of that picture, and how much: worked out once, and the slow part of it. */
export function planNow() {
  const [w, h] = size(SHEET.now), wide = w * VIEWS.length * 2, at = [], who = [], much = [];
  VIEWS.forEach((view, c) => {
    const masks = NAMES.map((name) => { const m = new Float32Array(w * h), heads = PARTS[name][view]; if (!heads) return null; for (const head of heads) for (const e of [head, ...cordsOf(head).map(strip)]) fill(e, SHEET.now, w, h, (x, y) => { m[y * w + x] = 1; }); return soften(soften(m, w, h, 1), w, h, 1); });
    for (let i = 0; i < w * h; i++) { let sum = 0; for (const m of masks) if (m) sum += m[i]; if (sum < 1e-4) continue; masks.forEach((m, n) => { if (m && m[i] / sum > 0.02) { at.push(c * 2 * w + Math.floor(i / w) * wide + (i % w)); who.push(n); much.push(m[i] / sum); } }); }
  });
  return { At: Uint32Array.from(at), Who: Uint8Array.from(who), Much: Float32Array.from(much), w, wide, h };
}
/**
 * The picture of this moment: his front, his back and his outside, each left then right, side by side, four bytes a dot: tint, tension,
 * belly, how gathered. paint(numbers of effort.ts) fills it. Parts run into each other over a centimetre, so no hard line shows.
 */
export function makeNow(plan = planNow()) {
  const { At, Who, Much, w, wide, h } = plan, data = new Uint8Array(wide * h * 4), N = NAMES.length;
  const paint = (now) => { for (let side = 0; side < 2; side++) for (let i = 0, last = -1, a = 0, b = 0, c = 0, d = 0; i <= At.length; i++) {
    if (At[i] !== last) { if (last >= 0) { const o = (last + side * w) * 4; data[o] = a * 255; data[o + 1] = b * 255; data[o + 2] = (c / MOST) * 255; data[o + 3] = d * 255; } if (i === At.length) break; last = At[i]; a = b = c = d = 0; }
    const n = (Who[i] + side * N) * 4, m = Much[i]; a += now[n] * m; b += now[n + 1] * m; c += now[n + 2] * m; d += (now[n + 3] - 1) * m;
  } };
  return { data, w: wide, h, paint };
}
/** Parts whose curve has no edge of its own in the relief: they only show when they work. */
const FLAT = ['brachialis', 'glute-side', 'adductors'];
/** Every picture he is painted from, by name. Only numbers go in and out, so another thread can do it (painting.ts). */
export const PAINT = { relief: paintRelief, parts: paintParts, grain: paintGrain, plan: planNow };
/** The names a lift may light, as other files know them. */
export { GROUPS as MUSCLES };
