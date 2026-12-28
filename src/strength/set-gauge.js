/**
 * The logged set against its range, as the parts gauge (docs/parts.md): it comes behind the ready page. The gauge brings the whole parts
 * catalog, thirty files and a tenth of what the page loads, and nobody can need it before their first set is done. A phone on a slow
 * network has the 3D lifter that much sooner. Lost on the way, it is asked for again; until it is here its place stays empty, and the
 * reps and the weight it is about stand beside it all the same.
 */
const fetchParts = () => Promise.all([import('../part-adapt.js'), import('../part-catalog.js'), import('../part-picks.js')])
  .then(([{ setCheckHtml }, { CATALOG }, { load }]) => ({ draw: (v, storage) => setCheckHtml(v, load(storage, CATALOG)) }));

/** How long a lost one is left alone before it is asked for again. */
export const AGAIN_MS = 5000;

export class SetGauge {
  parts = null;
  coming = null;
  lostAt = -Infinity;
  /** @param {{ fetchParts?: () => Promise<{ draw: (v: object, storage: Storage) => string }>, clock?: () => number }} [o] */
  constructor({ fetchParts: get = fetchParts, clock = Date.now } = {}) { this.get = get; this.clock = clock; }
  /** Fetch it, once at a time; a lost one again after a moment. Never throws: a workout goes on without it. */
  bring() {
    if (this.parts || this.coming || this.clock() - this.lostAt < AGAIN_MS) return this.coming;
    this.coming = this.get().then((p) => { this.parts = p; }, () => { this.lostAt = this.clock(); }).finally(() => { this.coming = null; });
    return this.coming;
  }
  /** The gauge for this moment of the workout, or '' while it isn't here. @param {object} v @param {Storage} storage */
  html(v, storage) {
    if (!this.parts) this.bring();
    return this.parts ? this.parts.draw(v, storage) : '';
  }
}
