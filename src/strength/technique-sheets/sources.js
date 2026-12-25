/**
 * Sources the technique sheets lean on beyond the teaching's own (../teaching/, where the shared ids live): id -> { who,
 * url, says, kind }. says is our own summary, in the scope the page gives it. kind: what it can show:
 *   growth    muscle size measured over weeks of training
 *   strength  strength measured over weeks of training
 *   injury    who got hurt, or pain
 *   load      force on a joint or tendon, measured or modelled
 *   activity  electrical signal in a muscle during a rep (EMG): effort, not growth
 *   motion    how lifters move, measured
 *   coaching  what a professional body, clinic or coaching text teaches
 */
export const SHEET_SOURCES = {
  'cleveland-bench': {
    who: 'Cleveland Clinic, bench press form, with exercise physiologist Ben Kuharik', kind: 'coaching',
    url: 'https://health.clevelandclinic.org/bench-press-form',
    says: 'Lower with control as far as you can without joint pain; some stop just above the chest, some go lower, especially with dumbbells. Shoulder blades back and down. Elbows a little out or tucked, whichever sits well.',
  },
};
