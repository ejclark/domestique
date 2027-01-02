/** The part of stills.mts that runs in the page (swing.html, which has the stage and the lift): one moment of the rep, with no number on the weights. */
/** What swing.html put up before. */
declare const stage: { scene: { traverse(each: (o: { userData: { turning?: { visible: boolean }[] } }) => void): void } }, lift: { when: { far: number } }, plain: (k: number, room: number[]) => object;
const ROOM = [0.04, 0.04, 0.05, 0.05];
export function ready() {
  stage.scene.traverse((o) => { for (const t of o.userData.turning ?? []) t.visible = false; }); // the page says his weight; a number here would be another one
  /** which: start, or far, the other end of the rep. */
  window.stillOf = (which) => plain(which === 'start' ? 0 : lift.when.far, ROOM);
}
