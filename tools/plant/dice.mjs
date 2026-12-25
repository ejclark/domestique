/** The same seed gives the same plants, on any machine. */
export function dice(seed) {
  let a = 2166136261;
  for (const c of String(seed)) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(list, r) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const k = Math.floor(r() * (i + 1));
    [a[i], a[k]] = [a[k], a[i]];
  }
  return a;
}

/** A third of the fault types of each kind is held back for good: nothing is tuned on them. Fixed by name, so adding a type hardly moves another. */
export function heldBack(types, seed = 'planted-dec25') {
  const out = new Set();
  for (const kind of new Set(types.map((t) => t.kind))) {
    const of = types.filter((t) => t.kind === kind).map((t) => ({ id: t.id, x: dice(`${seed}:${t.id}`)() })).sort((a, b) => a.x - b.x);
    for (const t of of.slice(0, Math.round(of.length / 3))) out.add(t.id);
  }
  return out;
}
