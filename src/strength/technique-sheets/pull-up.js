/** Pull-up. How to read a sheet: index.js. */
export default {
  id: 'pull-up',
  job: 'Load the big muscles down the sides of the back with your own weight: the elbows go down to the ribs and you go up.',
  phases: {
    in: 'Pull on the bar with your feet on the floor. Then take it, palms away from you, hands about shoulder width, off a chair if it is high.',
    start: 'Long arms, shoulders pulled down away from the ears, knees bent, the body still.',
    up: 'Elbows go down to the ribs. The body stays one piece.',
    top: 'Chin over the bar, chest close to it.',
    lowering: 'About 2 seconds, until the arms are long again.',
    end: 'Long arms, shoulders still set, no swing.',
    out: 'Feet to the chair or the floor. No drop.',
  },
  hold: { grip: 'down' },
  checks: [
    { at: 0, measure: 'elbowBend', max: 25, aim: 10, guards: 'muscle', part: 'back',
      fault: 'half reps from bent arms', why: 'Every rep starts from long arms.',
      backing: 'coaching', src: ['ace-chin-ups', 'ace-pull-up'] },
    { at: 1, measure: 'handDownTorso', min: -0.5, max: 0.1, aim: -0.2, guards: 'muscle', part: 'back',
      fault: 'stopping with the chin under the bar', why: 'Chin level with the bar or over it.',
      backing: 'coaching', src: ['ace-chin-ups'] },
    { at: [0, 1], measure: 'torsoSway', max: 16, aim: 10, guards: 'both', part: 'shoulder',
      fault: 'swinging to get up', why: 'A swing takes the work off the back, the shoulder blades lose their hold, and a door-frame bar isn\'t made for it.',
      backing: 'coaching', src: ['ace-chin-ups', 'pull-up-grip', 'bar-maker'] },
    { at: [0, 1], measure: 'torsoLean', min: -20, max: 8, aim: -6, guards: 'muscle', part: 'back',
      fault: 'lying back under the bar', why: 'Nearly upright. A small lean back at the top is fine.',
      backing: 'ours', src: [] },
  ],
  dont: { measure: 'torsoSway', min: 18, side: 'near' },
  views: {
    main: { view: 'side', shows: 'long arms at the bottom, chin over the bar at the top, legs that keep still' },
    second: null, // how far apart the hands are is said in the grip, and seen from the front in the 3D film
  },
  differ: 'Some coaches start each rep from loose shoulders. ACE has them set down and back the whole set, and we follow that: it is the kinder start for someone coming back to it.',
  honest: 'Motion was measured in eleven men: shoulder width with the palms away stayed clear of the positions the authors worry about. Nobody has shown fewer injuries.',
};
