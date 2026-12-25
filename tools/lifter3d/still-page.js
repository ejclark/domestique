/** The part of stills.mjs that runs in the page (swing.html, which has the stage and the lift): one moment of the rep, with no number on the weights. */
const ROOM = [0.04, 0.04, 0.05, 0.05];
export function ready() {
  stage.scene.traverse((o) => { for (const t of o.userData.turning ?? []) t.visible = false; }); // the page says his weight; a number here would be another one
  /** which: start, or far, the other end of the rep. */
  window.stillOf = (which) => plain(which === 'start' ? 0 : lift.when.far, ROOM);
}
