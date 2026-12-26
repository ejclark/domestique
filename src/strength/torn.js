/**
 * The signs that aren't an ache: a pop, a snap or a tear, tingling or going numb, weak all at once, a bruise. They get another answer
 * than pain does: the set is over and somebody looks at it today, not "if it's still there tomorrow". It names no injury.
 *
 * Read in two steps: is one of the signs there, and is it in the lifter's own body? Then what makes it harmless is taken out: a cue,
 * a song, gear, a "no", somebody else, long ago, a hard set. It leans to hearing too much, because "I'm fine" takes it back (buddy-hurt.js).
 * Which words count is our own list; that these need seeing soon is in SOURCES.
 */
import { normal } from '../talk.js';

export const SOURCES = {
  'pec-rupture-review': { who: 'Rupture of the chest muscle, a review', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9797018/', says: 'A pop, a bruise in the armpit or arm, a weak push. Seen early it is easier to repair.' },
  'aaos-biceps-elbow': { who: 'American Academy of Orthopaedic Surgeons: biceps tendon tear at the elbow', url: 'https://www.orthoinfo.org/bodypart/elbow/biceps-tendon-tear-at-the-elbow', says: 'Often a pop, then swelling, a bruise, weakness; the pain may ease after a week or two. Repair is best in the first 2 to 3 weeks.' },
  'asa-stroke-signs': { who: 'American Stroke Association: stroke symptoms', url: 'https://www.stroke.org/en/about-stroke/stroke-symptoms', says: 'Sudden numbness or weakness of the face, an arm or a leg, above all on one side: call 911.' },
};

const LIMB = '(arms?|forearms?|elbows?|wrists?|hands?|palms?|fingers?|pinky|pinkies|thumbs?|legs?|foot|feet|toes?|calf|calves)';
const MUSCLE = '(chest|pecs?|biceps?|triceps?|delts?|lats?|traps?|quads?|hamstrings?|glutes?|groin|thighs?|muscles?|tendons?)';
const JOINT = '(shoulders?|shoulder blades?|collarbone|armpit|neck|(upper |lower )?back|ribs?|sides?|spine|hips?|knees?|kneecaps?|shins?|ankles?|heels?|achilles|abs|stomach|rotator cuff)';
const PART = `(${LIMB}|${MUSCLE}|${JOINT})`;
const any = (...parts) => new RegExp(parts.map((p) => `\\b(${p})\\b`).join('|'));

/** Said to rule it out, or no body's: taken away before looking. */
const NOT = new RegExp([
  '(no|not|never|without|nothing|isnt|arent|wasnt|didnt|dont|doesnt|havent|hasnt) ((a|any|even|feel|felt|hear|heard|got|get|have|really|going|getting|gone|is|like|my \\w+) )*(pop(s|ped|ping)?|snap(s|ped|ping)?|tear(ing)?|tore|tingl(e|es|y|ing)|numb(ness)?|bruis(e|es|ed|ing)|weak(ness)?)',
  '(if|unless|until|when) (i|you|it|my \\w+|something) ((ever|start to|do) )?(feel|hear|get|pops?|snaps?)( a| any)?( pop| snap| tear| tingling)?',
  'pop(ped|ping)? (up|off|open|into|to|back|over|by|round|down|it|that|the|a|another)',
  'snap(ped|ping)? (up|it|that|the|my hips|back|shut|out of)',
].map((s) => `(?<!\\bwent )\\b${s}\\b`).join('|'), 'g');
const LONG_AGO = /\b((years?|months?|decades?) (ago|back)|last (year|summer|winter|spring|fall|season)|back in (the|high|college|\d+)|when i was|used to|in (19|20)\d\d)\b/;
/** Somebody else, or the coach's own words back from the speakers, and nothing of the speaker's own in the line. */
const OTHER = /\b(your|he|she|they|his|her|their|hes|shes|theyre|player|friend|buddy|guy|dog|cat|kid)\b/;
const OWN = new RegExp(`\\b(i|im|ive|my ((left|right|upper|lower|whole|ring|other) )*${PART})\\b`);

/* A pop, a snap, a tear. */
const NOISE = '(pop(ping)?|snap(ping)?|tear(ing)?|rip(ping)?)';
/** What else pops: then it takes "in my shoulder" to count. */
const THING = /\b(speakers?|headphones?|earbuds?|ears?|songs?|music|tracks?|apps?|ads?|phone|screen|clips?|collars?|bands?|plates?|lids?|caps?|cans?|bottles?|corn|jacks?|bench|knuckles?|shirt|zipper|video|bubble|picture|photo|cue|good|nice|clean|crisp|top)\b/;
const INSIDE = new RegExp(`\\b(in|inside|across|near|by|around|behind|under|at|from|through|down|between) (the (back|front|middle|top|inside|outside) of )?(my|the|both my) ((left|right|upper|lower|front|back|inner|outer) )*${PART}\\b`);
const HEARD_IT = any(`(felt|feel|heard|hear|there was|theres|theres been|got|getting|had|sounded like|felt like) (\\w+ ){0,8}?${NOISE}`, `^((oh|god|whoa|no|and|just|like|a|big|loud|huge|little|small|weird) )*(pop|snap|tear|(pop|snapp|tear|ripp)ing feeling)( right)? in (my|the)`, 'hear that (pop|snap)');
const TORE = any(
  '(something|somethings|thing) ((just|has|really|definitely|like) )*(popped|snapped|tore|torn|ripped|gave way|gave out|went pop)( (in|near|by|behind|at|on)| (i|and)|$)',
  '(popped|tore|ripped|snapped|ruptured|torn) (something|a (muscle|tendon|ligament))',
  '(tore|torn|ruptured|snapped|popped) my ((left|right) )?(biceps?|triceps?|pecs?|chest|shoulder|rotator cuff|elbow|knee|achilles|hamstring|quad|calf|groin|lats?)',
  `(my|the|left|right) (${PART}|chest muscle|chest muscles) ((just|has|like|really|totally|also|is|s) )*(snapped|tore|torn|ripped|went (pop|snap|crack)|popped out( of (place|the socket|its socket))?|made a ((loud|weird|big|bad) )*${NOISE})(?! (up|open))`,
);
/**
 * Not surely one of these, and more than an ache: a limb that gives way under a weight, a muscle that grabs, a pain with its place told.
 * That is asked, as pain is (buddy-safety.js, hurt.js). Both arms at once are only tired, and a cramp is a cramp.
 */
export const ASKED = any(
  'my ((left|right|front|back) )?(arm|leg|elbow|knee|shoulder|wrist|ankle|hip) ((just|really|kind of) )*(gave (out|way)|buckled|went out)',
  '(my|the) ((left|right|front|back|inner|lower) )*(hamstring|hammy|calf|quad|groin|thigh|glute|back|biceps?|triceps?|pec|lat|achilles) ((just|really|kind of|like|has) )*(grabbed|seized( up)?|pinged|twanged|went)(?! (a|the|it|to|up|down|through|back|well|great|good|fine|easy))',
  `(pain|pains|hurts?|hurting) ((right|just|deep|a little|a bit|real|really) )*(in|under|underneath|behind|below|above|around|beside|inside|near|at|on|on top of|across|between) ((the|my) (front|back|side|top|bottom|inside|outside|bottom) of )?my ((left|right|front|back|upper|lower|inner|outer) )*(${PART}|kneecaps?|heels?|sit bones?|tailbone|shoulder joint)`,
);
/** A torn calf, as people tell it: nobody was there. */
const KICKED = /\b(like|as if|thought|swear|swore) (\w+ ){0,4}(kicked|hit|shot|whacked|whipped|smacked)( me)? (\w+ ){0,5}(calf|leg|heel|thigh|hamstring|achilles)\b/;
/** "My chest popped". Backs, necks, hips and ankles do that harmlessly every day: for those it asks, as it always did. "In that photo" is a compliment. */
const PLAIN_POP = any('my ((left|right|upper) )?(arm|elbow|shoulder|chest|pecs?|biceps?|triceps?|forearm|wrist|thumb|knee|hamstring|calf|quad|lats?|groin|achilles|ribs?|tendon|muscle) ((just|like|really|kind of|has) )*popped(?! (in|for|on) (that|this|the|every|my) (mirror|photo|picture|pic|shirt|light|video|camera))');
const SKIN = /\b(tore|torn|ripped)\b.*\b(hands?|palms?|fingers?|callus(es)?|shirt|pants|gloves?|skin)\b|\b(hands?|palms?|fingers?|callus(es)?|shirt|pants|gloves?|skin)\b.*\b(tore|torn|ripped|ripping|tearing)\b/;

/* Tingling and going numb. */
const NUMB = /\b(tingl(y|e|es|ing)|numb|numbness|pins and needles|prickling|prickly)\b/;
const ASLEEP = any(`(my|the|both my) ((left|right|grip|whole) )?${LIMB} ((is|are|s|just|has|have|feels? like (it|its)) )*(fell |falling |fallen |gone |going )?(asleep|to sleep)`);
const NO_FEELING = any(`(cant|cannot|can not|can barely|barely|cant even|dont) ((really|even) )*feel my ((left|right|own) )*(arm|hands?|fingers?|pinky|thumbs?|leg|foot|feet|toes?|forearms?)(?! (working|work|doing|in this|in it))`, `(lost|losing|no) (all |any |the |all the )*(feeling|sensation) in ((my|the|both) )*((left|right|ring) )*${PART}`);
const EVERYDAY_TINGLE = /\b(pre ?workout|caffeine|coffee|beta alanine|creatine|cold|freezing|ice|snow|spine tingl\w*|mind|brain|butt)\b/;
/** A numb face, or a numb arm beside a heavy chest: not for today but for now. */
const NOW = /\b(face|lips|mouth|tongue|speech|cheek|chest (is|feels|s) ((\w+) )?(heavy|tight|crushing|pressure)|pressure|cant (talk|speak)|whole (left |right )?side)\b/;

/* Weak all at once: the word that says it came suddenly is what makes it. */
const AT_ONCE = /\b(suddenly|all of a sudden|all at once|out of nowhere|sudden)\b/;
const LIMB_OR_GRIP = `(my|the|left|right) ((left|right|grip|ring|whole) )*(${PART}|grip|fist)`;
const WEAK_WORD = any(`${LIMB_OR_GRIP}\\b.*\\b(weak(er)?|no (strength|power)|quit|limp|dead|wont (close|grip|hold|lift|move|work|go up)|stopped working)`, `(weak(ness)?|no (strength|power)|loss of strength)\\b.*\\b(my|the|one) ((left|right) )?(${PART}|grip|side)`, `(left|right) side\\b.*\\bweak(er)?`, `(cant|cannot) (even )?(lift|raise|move|bend|straighten|close|hold up|grip with) my ((left|right) )?(arm|hand|elbow|shoulder|fist|fingers|leg|knee)`);
const WENT_WEAK = any(
  '(my|this) ((left|right) )?(arm|shoulder|elbow|hand|wrist|grip|leg|chest|biceps?|triceps?) (just )?went ((all|so|really|completely|totally) )*(weak|limp|dead)',
  `(strength|power) ((just|has|has just|totally) )*(vanished|gone|disappeared|left) (from|out of|in) (my|the) ((left|right) )?${PART}`,
  `(lost|losing) (all |any |the |all the |all my |my )*(strength|power) in (my|the) ((left|right) )?${PART}`,
);

/* A bruise that nobody can name the knock for. */
const BRUISE = any(`${PART}\\b.*\\b(bruis(e|ed|es|ing)|black and blue|purple|going blue|turning blue)`, `(bruis(e|es|ing)|purple (mark|patch|spot)|black and blue)\\b.*\\b(my|the|this) (inside of my |outside of my |inside of the )?((left|right|upper|lower|inner|outer) )*${PART}`);
const KNOCKED = /\b(bump(ed|ing)?|hit|banged|knocked|walked into|fell|dropped|(from|off) (the|that|my) (bar|bench|rack|door|table|plates?|dumbbells?|knurling)|bar bruised|shins?|ego|yoga|color|colour|purple (dumbbells?|bands?|shirt|weights?|ones?|plates?|mat))\b/;

/**
 * Does this line tell of one of those signs, in the lifter's own body, now?
 * @param {string} text
 * @returns {'pop'|'numb'|'now'|null} pop: a pop, a tear, a bruise; numb: tingling, numb or weak all at once; now: numb beside a sign of the heart or a stroke
 */
export function torn(text) {
  const t = normal(text).replace(NOT, ' ').replace(/\s+/g, ' ').trim();
  if (LONG_AGO.test(t) || (OTHER.test(t) && !OWN.test(t))) return null;
  const part = new RegExp(`\\b${PART}s?\\b`).test(t); // "my foot's" has lost its apostrophe
  if ((NUMB.test(t) && (part || /\bface\b/.test(t)) || ASLEEP.test(t) || NO_FEELING.test(t)) && !EVERYDAY_TINGLE.test(t)) return NOW.test(t) ? 'now' : 'numb';
  if (WENT_WEAK.test(t) || (AT_ONCE.test(t) && WEAK_WORD.test(t))) return NOW.test(t) ? 'now' : 'numb';
  if (KICKED.test(t)) return 'pop';
  if (!SKIN.test(t) && (TORE.test(t) || PLAIN_POP.test(t) || (HEARD_IT.test(t) && (INSIDE.test(t) || !THING.test(t))))) return 'pop';
  return BRUISE.test(t) && !KNOCKED.test(t) ? 'pop' : null;
}
