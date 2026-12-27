/** The 3D lifter is one man in one skin, measured on the drawn picture (ADR 0096): the work changes no color on him, face, arms, chest and legs match, and no view makes him another man. */
export const LIFTS = ['bodyweight-squat', 'db-bench', 'row', 'incline-press', 'curl', 'push-up'];
export const oneSkinScenario = {
  name: 'one skin on the lifter, working or not, from every side',
  here: true, // the page is a tool's own, not on the live site
  async run(p, base) {
    await p.go(`${base}tools/lifter3d/swing.html?lift=curl&words=0`);
    await p.waitFor('window.ready === true', 'the lifter');
    const said = JSON.parse(await p.evaluate(`import('/tools/lifter3d/skin-page.js').then((m) => m.skins(${JSON.stringify(LIFTS)})).then(JSON.stringify)`));
    if (said.wrong.length) throw new Error(said.wrong.join('; '));
    return Object.fromEntries(said.lifts.map((l) => [l.id, l.lit.map((v) => Math.round(v)).join()]));
  },
};
