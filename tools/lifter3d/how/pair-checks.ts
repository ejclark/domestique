/**
 * The one check behind right beside wrong on the lifts that have no technique sheet yet, each from good coaching sources read on Dec 30. As on a sheet
 * (src/strength/technique-sheets): the fault is the sources', and where they give a number it is theirs; `ours` says which number is the sheets' own usual room.
 * When a lift gets its whole sheet, its line here goes.
 */
export const CHECKS = {
  'floor-press': { at: 1, measure: 'armToTorso', min: 45, max: 70, aim: 50, side: 'near', fault: 'straight out in a T', backing: 'coaching', src: ['floor-press-clinic', 'nasm-bench-elbow', 'ggr-floor-press'], ours: 'the range is the flat bench press\'s, on its sheet; Garage Gym Reviews says 45 on the floor' },
  'ez-floor-press': { at: 1, measure: 'armToTorso', min: 30, max: 55, aim: 45, side: 'near', fault: 'straight out in a T', backing: 'motion', src: ['press-arm-angle', 'ggr-floor-press'], ours: 'both hands on one bar, about shoulder width: 30 is the low end of lifters measured with a narrow grip and the elbows in (38, give or take 8). The top is ours: 10 past the 45 that is taught, short of the 57 the same lifters reached when told to keep them out' },
  'push-up': { at: [0, 1], measure: 'backBend', max: 10, aim: 0, fault: 'the hips sag under the line from head to heels', backing: 'coaching', src: ['ace-push-up', 'nasm-push-up'], ours: '10 degrees is the room every sheet gives a flat back' },
  'seated-ohp': { at: [0, 1], measure: 'backBend', max: 10, aim: 0, fault: 'the low back arches as the weights go up', backing: 'coaching', src: ['ace-seated-press', 'issa-overhead'], ours: '10 degrees is the room every sheet gives a flat back' },
  ohp: { at: [0, 1], measure: 'torsoLean', min: -5, max: 5, aim: 0, fault: 'leaning back to press', backing: 'coaching', src: ['peloton-overhead', 'issa-overhead'], ours: '5 degrees is the room the standing curls\' sheets give. The sources say it of an arched back first; on his feet it is the lean that a camera sees' },
  'ez-ohp': { at: [0, 1], measure: 'torsoLean', min: -5, max: 5, aim: 0, fault: 'leaning back to press', backing: 'coaching', src: ['peloton-overhead', 'issa-overhead'], ours: '5 degrees is the room the standing curls\' sheets give. The sources say it of an arched back first; on his feet it is the lean that a camera sees' },
};
/** What each says; floor-press-clinic, nasm-bench-elbow and press-arm-angle are in the sheets' own sources. */
export const SAYS = {
  'ggr-floor-press': { url: 'https://www.garagegymreviews.com/floor-press-exercise', says: 'The elbow at 45 degrees to the torso, not close to the side and not far from it.' },
  'ace-push-up': { url: 'https://www.acefitness.org/resources/everyone/exercise-library/41/push-up/', says: 'A rigid torso, the head in line with the spine; the low back must not sag nor the hips hike up.' },
  'nasm-push-up': { url: 'https://www.nasm.org/resource-center/exercise-library/push-up', says: 'A straight line from head to heels; sagging hips are named as the common mistake.' },
  'ace-seated-press': { url: 'https://www.acefitness.org/resources/everyone/exercise-library/45/seated-overhead-press/', says: 'Head, shoulders and seat against the bench; press until the elbows are straight without any arching in the low back.' },
  'issa-overhead': { url: 'https://issaonline.com/blog/post/overhead-press-proper-form-variations-and-common-mistakes', says: 'The spine neutral with no arching in the lower back; arching is on its list of common mistakes.' },
  'peloton-overhead': { url: 'https://www.onepeloton.com/blog/overhead-press', says: 'Core engaged, no arching of the back, and not leaning too far back.' },
};
