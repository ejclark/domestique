/**
 * Sources more than one family of lifts leans on. A family file adds its own
 * the same way: id -> { who, url, says }, where says is our own summary of
 * what the page states (never copied words), in the scope the page gives it.
 */
export const SHARED_SOURCES = {
  'ace-squat': {
    who: 'American Council on Exercise, exercise library: bodyweight squat',
    url: 'https://www.acefitness.org/resources/everyone/exercise-library/135/bodyweight-squat/',
    says: 'Feet a little wider than the hips, toes slightly out; go down until the thighs are about level, the heels lift or the back starts to round, whichever is first; knees stay in line with the second toe, feet flat; breathe out coming up.',
  },
  'squat-assessment': {
    who: 'Myer et al. 2014, Strength and Conditioning Journal (NSCA): the back squat, a proposed assessment',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4262933/',
    says: 'Heels about shoulder width; knees track over the toes without caving in, and may travel forward while the heels stay down; whole foot on the ground; thighs at least level; going down takes at least twice as long as coming up.',
  },
  'ace-chest-press': {
    who: 'American Council on Exercise, exercise library: chest press (dumbbells, flat bench)',
    url: 'https://www.acefitness.org/resources/everyone/exercise-library/19/chest-press/',
    says: 'Feet flat, shoulder blades down and back into the bench; palms forward, wrists straight; lower under control to the mid-chest; press to straight arms; head, shoulders, hips and feet keep contact all set.',
  },
  'hk-db-bench': {
    who: 'Tapp and Wludyga, Exercises for Resistance Training (Human Kinetics), excerpt',
    url: 'https://us.humankinetics.com/blogs/excerpt/how-to-perform-a-dumbbell-bench-press',
    says: 'Dumbbells start over the shoulders, are lowered under control in line with the chest, and go straight back up; palms away, or facing in for sore shoulders.',
  },
  'bench-shoulder-load': {
    who: 'Noteboom et al. 2024, Frontiers in Physiology',
    url: 'https://pubmed.ncbi.nlm.nih.gov/38974522/',
    says: 'Ten experienced lifters, barbell bench, modelled joint loads: pulled-back shoulder blades and a grip under 1.5 shoulder widths lowered shoulder shear and rotator cuff work. It measured load, not injuries.',
  },
  'band-eye-injuries': {
    who: 'Ng et al. 2020, Retinal Cases and Brief Reports: ocular injuries associated with elastic exercise bands',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9612684/',
    says: 'Eleven patients of one eye clinic: every injury came from the band slipping off what held it (bands are usually held by the feet, toes or a fixture) and snapping back. Check bands for wear. It cannot say how common this is.',
  },
  'ace-band-use': {
    who: 'American Council on Exercise, Certified, July 2025: resistance band workouts',
    url: 'https://www.acefitness.org/continuing-education/certified/july-2025/8897/the-ace-workout-builder-for-resistance-band-workouts/',
    says: 'Check bands and handles for damage before each use; anchor to something stable, or stand on the band; never put the handles over the feet, they slip off; never let go of a band under tension.',
  },
};

/** The mark for a cue most coaches give and we found no checkable source for. */
export const COMMON = 'common';
