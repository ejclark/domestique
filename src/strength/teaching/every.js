/**
 * The top layer: what is true of every lift. Said once a workout at most,
 * never on top of a lift's own three cues.
 */
export const EVERY = {
  lines: [
    { say: 'Lower slower than you lift', src: ['squat-assessment', 'common'] },
    { say: 'Breathe out as you lift', src: ['ace-squat', 'ace-chest-press', 'ace-calf-wall', 'ace-leg-curl'] },
  ],
  /** What fits behind any lift's "tell me more". */
  more: { say: 'If you have to swing, twist or lean to finish a rep, go lighter.', src: ['nsca-lifts', 'ace-one-arm-row', 'common'] },
  /** By piece of kit (library.js kit): said before the first lift of the day that uses it. */
  gear: {
    bands: { say: 'Check the band for cuts', src: ['ace-band-use', 'band-eye-injuries'] },
  },
};
