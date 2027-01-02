/** The rest screen's "how did that set land?": the logged set against its rep range, as a gauge. Pure. */
import { draw } from '../parts.ts';
import { REPS } from '../part-gauges.ts';

/**
 * strength.* from a strength session view: the reps just logged and the range they were meant for.
 * */
function strengthData(v: {step?: Loose, asking?: Loose|null}) {
  const s = v.step ?? {};
  const a = v.asking ?? null;
  const range = Number.isFinite(s.low) && Number.isFinite(s.high) && (!a || a.ex === s.ex) ? [s.low, s.high] : null;
  return { strength: { reps: a && Number.isFinite(a.reps) ? a.reps : null, repTarget: range } };
}

/**
 * The logged work set against its rep range, as the rider's picked reps
 * gauge (small), or '' when there's nothing to judge (a warm-up, no range).
 * @param v strength session view
 */
export function setCheckHtml(v: Loose, picks: Record<string, string> = {}) {
  if (!v.asking || v.asking.kind !== 'work') return '';
  const d = strengthData(v);
  if (!d.strength.repTarget || d.strength.reps == null) return '';
  return draw(REPS, d, { picks, opts: { size: 'small' } });
}
