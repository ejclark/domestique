/**
 * The parts of each muscle the app names: id -> { muscle (the app's own name, as in library.js and the sheets), name (what
 * the lifter reads), latin, does (the textbook that says what it does), deep (under another muscle: skin sensors cannot
 * read it, so most studies never do) }.
 */
const A = 'openstax-arms', L = 'openstax-legs', B = 'openstax-belly', S = 'openstax-spine';
const P = (muscle, name, latin, does, deep = false) => ({ muscle, name, latin, does, ...(deep && { deep }) });

export const PARTS = {
  'biceps-long': P('biceps', 'Biceps, outer head', 'biceps brachii, long head', A),
  'biceps-short': P('biceps', 'Biceps, inner head', 'biceps brachii, short head', A),
  brachialis: P('biceps', 'Under the biceps', 'brachialis', A, true),
  brachioradialis: P('forearms', 'Top of the forearm', 'brachioradialis', A),
  grip: P('forearms', 'Grip and wrist', 'wrist and finger flexors and extensors', A),
  'triceps-long': P('triceps', 'Triceps, long inner head', 'triceps brachii, long head', A),
  'triceps-outer': P('triceps', 'Triceps, outer head', 'triceps brachii, lateral head', A),
  'triceps-deep': P('triceps', 'Triceps, deep head', 'triceps brachii, medial head', A),
  'delt-front': P('shoulders', 'Front of the shoulder', 'deltoid, anterior', A),
  'delt-side': P('shoulders', 'Side of the shoulder', 'deltoid, lateral', A),
  'cuff-top': P('shoulders', 'Cuff, on top', 'supraspinatus', A, true),
  'cuff-back': P('shoulders', 'Cuff, behind', 'infraspinatus and teres minor', A),
  'delt-rear': P('rear-delts', 'Back of the shoulder', 'deltoid, posterior', A),
  'chest-upper': P('chest', 'Upper chest', 'pectoralis major, clavicular head', A),
  'chest-middle': P('chest', 'Middle chest', 'pectoralis major, sternal head', A),
  'chest-lower': P('chest', 'Lower chest', 'pectoralis major, lower fibers', A),
  lats: P('back', 'Lats', 'latissimus dorsi and teres major', A),
  'traps-upper': P('back', 'Top of the shoulders', 'trapezius, upper', A),
  'traps-middle': P('back', 'Between the shoulder blades', 'trapezius, middle', A),
  'traps-lower': P('back', 'Under the shoulder blades', 'trapezius, lower', A),
  rhomboids: P('back', 'Deep between the shoulder blades', 'rhomboids', A, true),
  erectors: P('lower-back', 'Along the spine', 'erector spinae', S),
  'abs-upper': P('core', 'Front of the belly, upper', 'rectus abdominis, upper', B),
  'abs-lower': P('core', 'Front of the belly, lower', 'rectus abdominis, lower', B),
  obliques: P('core', 'Sides of the belly', 'external and internal obliques', B),
  'abs-deep': P('core', 'Deep belly', 'transversus abdominis', B, true),
  'glute-upper': P('glutes', 'Upper glute', 'gluteus maximus, upper', L),
  'glute-lower': P('glutes', 'Lower glute', 'gluteus maximus, lower', L),
  'glute-side': P('glutes', 'Side of the hip', 'gluteus medius and minimus', L),
  'quad-outer': P('quads', 'Outer thigh', 'vastus lateralis', L),
  'quad-inner': P('quads', 'Teardrop above the knee', 'vastus medialis', L),
  'quad-front': P('quads', 'Middle of the front thigh', 'rectus femoris', L),
  'quad-deep': P('quads', 'Deep front thigh', 'vastus intermedius', L, true),
  'ham-outer-long': P('hamstrings', 'Outer hamstring, long head', 'biceps femoris, long head', L),
  'ham-outer-short': P('hamstrings', 'Outer hamstring, short head', 'biceps femoris, short head', L, true),
  'ham-inner-round': P('hamstrings', 'Inner hamstring, round', 'semitendinosus', L),
  'ham-inner-flat': P('hamstrings', 'Inner hamstring, flat', 'semimembranosus', L, true),
  adductors: P('adductors', 'Inner thigh', 'adductor group', L),
  'calf-inner': P('calves', 'Inner calf', 'gastrocnemius, medial head', L),
  'calf-outer': P('calves', 'Outer calf', 'gastrocnemius, lateral head', L),
  soleus: P('calves', 'Deep calf', 'soleus', L, true),
};

export const partsOf = (muscle) => Object.keys(PARTS).filter((id) => PARTS[id].muscle === muscle);
