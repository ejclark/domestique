/**
 * The top layer: what is true of every lift. Said once a workout at most,
 * never on top of a lift's own three cues.
 */
export const EVERY = {
  lines: [
    { say: 'Lower slower than you lift', src: ['squat-assessment', 'common'] },
  ],
  /**
   * The breath: out on the hard half of the rep, on every lift. One wording, with the one word the lift goes by. The last of a
   * lift's three short steps (index.js `taught`), by family.
   */
  breath: {
    lift: { say: 'Breathe out as you lift', src: ['ace-calf-wall', 'ace-leg-curl', 'common'] },
    push: { say: 'Breathe out as you push', src: ['ace-chest-press', 'common'] },
    stand: { say: 'Breathe out as you stand', src: ['ace-squat', 'common'] },
    pull: { say: 'Breathe out as you pull', src: ['common'] },
    curl: { say: 'Breathe out as you curl', src: ['common'] },
  },
  /** What fits behind any lift's "tell me more". */
  more: { say: 'If you have to swing, twist or lean to finish a rep, go lighter.', src: ['nsca-lifts', 'ace-one-arm-row', 'common'] },
  /** By piece of kit (library.js kit): said before the first lift of the day that uses it. */
  gear: {
    bands: { say: 'Check the band for cuts', src: ['ace-band-use', 'band-eye-injuries'] },
  },
};
