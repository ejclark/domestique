/**
 * Pain, dizziness and a stuck rep: read on the phone, before anything else, at any moment, with no call to Claude
 * and no judgment about who was talking. A false alarm costs one short question; a miss could cost an injury.
 *   unwell  chest pain, faint, can't breathe   stop everything, the workout waits
 *   pain    a joint or something sharp         that set is over, the workout waits. A pop, numb, weak all at once, a bruise (torn.js): today
 *   stuck   a failed or stuck rep              the way out first, then a step lighter
 */
import { normal } from '../talk.js';
import { BAIL } from './card.js';
import { moveFor } from './technique.js';
import { ASKED, torn } from './torn.js';
import { DOWN_SAY, putsDown } from './put-down.js';

const JOINT = '(knees?|shoulders?|(lower |upper )?back|elbows?|wrists?|hips?|neck|spine|ankles?|hamstrings?|hammys?|hammies|kneecaps?|tailbone|groin|pec|ribs?|hands?|fingers?|foot|achilles|rotator cuff)';
/** Muscles too: they burn and tire as they should, but they don't snap. */
const MUSCLE = '(biceps?|triceps?|chest|pecs?|lats?|traps?|delts?|quads?|glutes?|(calf|calves)|abs|core|stomach|sides?|(fore)?arms?|legs?|thighs?|feet|toes?|thumbs?|shins?|tendons?|muscles?|shoulder blades?|collarbone|jaw|head)';
const PART = `(${JOINT}|${MUSCLE})`;
/** What no training feels like. */
const WRONG = "(hurts?|hurting|pain(s|ful)?|killing|kills|ach(e|es|ing)|throb(s|bing)?|stab(s|bing)|pinch(es|ed|ing)?|twinges?|tweaked|snap(s|ped)?|popped|tore|tearing|torn|twisted|sprained|strained|jammed|pulled|cramp(s|ed|ing)?|gave out|giving out|locked up|locking|screaming|acting up|gone again|went|numb|swollen|bleeding|not (feeling )?right)";
/** Said to rule it out, or not about a body: taken away before looking. */
const FINE = /\b(cant|cannot|couldnt) (even |seem to )?get (it|this|that|the \w+) to (work|listen|hear|load|count|start|stop|play|connect|respond|understand|show)\b|\b(no|not|without|zero|never|isnt|doesnt|didnt|dont|wasnt|arent|nothing) ((really|any|even|a|have|feel|in|get|too|that|is|more) )*(chest )?(pain(ful)?|hurt(s|ing)?|sore|dizzy|faint|lightheaded|stuck|failed|fail|cramp(s|ing)?|numb)\b|\bpain in the (ass|butt|neck to)\b|\b(its|it is|this is|thats|such) ((a|such|real|total|right|absolute) )*pain in the neck\b|\b(a|such a|the) ((real|royal|huge|massive|big|bit of a|total|bad|weird) )*pain (to|when|if|loading|setting|getting|trying|changing|having)\b|\b(it |that |would )?wont hurt\b|\bhurts? (my |the )?(feelings|wallet|eyes|head)\b|\bmaking me (dizzy|sick)\b|\bthrow(ing)? up (a|the|some)\b|\bpassed out (the|some|candy|flyers|cards)\b|\bhurts? so good\b|\b(before|until|till) (i|it) (fail|failed|failure)\b|\b(stuck|trapped) (in|on|at|with|behind) (a |the |my )?(traffic|meetings?|work|home|calls?|line|same|level|computer|desk|weight for|this weight|\d+)\b|\bpulled (up|over|out|off|the)\b|\bwent (well|great|good|fine|easy|through|deeper|lower)\b/g;
/* What counts at once. */
const UNWELL = /\b(heart attack|call (911|an ambulance)|cant get (any|my) (air|breath))\b|\bchest (hurts|pain|pains|is tight|feels tight)\b|\bpain in my chest\b|\b(dizzy|lightheaded|light headed|woozy|about to faint|going to faint|gonna faint|feel faint|feeling faint|pass out|passing out|blacking out|seeing (spots|stars))\b|\bcant (breathe|catch my breath)\b/;
const PAIN = new RegExp(`\\b(sharp|shooting|stabbing|bad|weird|real|some|joint) pain\\b|\\b(my|the|this|left|right) ${JOINT} ((really|kind of|kinda|just|still|is|are|does|feels?|started) )*(hurts?|hurting|killing|pain(ful)?|tweaked|popped|gave out|locked up|went)\\b|\\bpain in (my|the) \\b|\\b(tweaked|pulled|strained|popped|tore|torn) (something|my|a muscle)\\b|\\bsomething (popped|snapped|tweaked)\\b|\\b(ow|ouch|oww+)\\b|\\b(that|this|it) (really )?hurts?\\b`);
const STUCK = /\b(im|i am|got|its|bars|bar is) stuck\b|\bcant (get|lift|press|push|move) (it|this|them)( back)?( up| off)?\b|\b(dropped|dropping) (it|them|the (bar|weight|dumbbells?))\b|^help( me)?$/;
/* The same in the many other ways people say it: it asks first, as a hard set and a chat about soreness sound alike. */
const UNWELL_WIDE = new RegExp(`\\b(chest|heart) ((is|feels|feeling|just|really|kind of|kinda|keeps|has been|s) )*(hurts?|hurting|pains?|tight|heavy|squeez(es|ing)|pressure|skip(s|ping)|racing|fluttering|pounding (like|out|so)|wont slow)\\b|\\b(pains?|pressure|tightness|tight) (in|on|across) (my|the) chest\\b|\\b(dizzy|dizziness|lightheaded|light headed|woozy|queasy|nauseous|nausea|wheezing|(about to|going to|gonna|feel|feeling|bit|so|little|kind of|kinda|almost|nearly) (faint|fainted)|pass(ed|ing)? out|black(ed|ing) out|blacked out|(going|went|gone|goes) (all )?black|throw(ing)? up|threw up|vomit(ed|ing)?|(be|being|feel|feeling|get) sick|sick to my stomach|seeing (spots|stars|double)|vision|blurry|trembling|cant feel my|heart attack|choking|dying|going dark|not (ok|okay|alright)|call (911|an ambulance|somebody|for help)|clammy|unwell|blood sugar|inhaler)\\b|\\bstars in (my|front)\\b|\\b(room|head|everything|world)( is|s| just)?( all)? (spinning|turning|floaty|swimming)\\b|\\b(cant|cannot|hard to|trouble|struggling to|not able to) (breathe|breathing|catch my breath|get (my|any|enough) (breath|air))( in)?\\b(?! yet)|\\b(dont|do not|not) feel(ing)? (so |very |too |at all )*(good|well|right|great)\\b(?! about| on| for| with)|\\b(feel|feeling) (really |very |all |so |a bit |kind of |kinda )*(weird|funny|awful|terrible|horrible|shaky|ill|off|strange)\\b( and\\b|$| all of a sudden)|\\bcame over (all )?(funny|faint|hot|cold)\\b|\\b(face|hands?|arm|left arm|lips)( is| are| feels?| going| went| gone)*( all)? (numb|tingl(y|ing))\\b|\\bthroat is closing\\b`);
const PAIN_WIDE = new RegExp(`\\b(sharp|shooting|stabbing|bad|weird|real|some|joint|nasty|horrible) (pain|ache)s?\\b|\\b(my|the|this|left|right|lower|upper|both) (\\w+ )?${PART}( (\\w+ )?(thing|\\w+))? ?((really|kind of|kinda|just|still|is|are|does|feels?|like|started|has|have|s|been|so|all|its|it|keeps|and|a bit|bit) )*${WRONG}\\b|\\b(a |the |some |dull |little |sharp )*(pain|ache|pinch|twinge|stitch|cramp|snap|pop|tear|stabbing|spasm|needle|crunch)( feeling| sensation)? (\\w+ )?(\\w+ )?(\\w+ )?(in|under|behind|down|at|between|through) (my|the|both)\\b|\\b(pain|ache)s? (goes|going|runs?|shoots?|here|is|gets?|getting)\\b|\\b(tweaked|pulled|strained|popped|tore|torn|twisted|sprained|jammed|broke|broken|dislocated|fractured|hurt|cramped|snapped|did something to|done something to|landed on|dropped (it|one|that|this|the \\w+) on) (something|my|a muscle)\\b|\\bsomething (just )?(popped|snapped|tweaked|pulled|went|tore|gave|cracked|clicked)\\b|\\b(ow|ouch|oww+|argh my|ahh+ my|owie)\\b|\\b(that|this|it|move|one|exercise|really) (is |just |kind of |kinda |still )?(really )?(hurts?|hurting|painful)\\b|\\bhurts? (right |here|when|a lot|bad|so|between|in|under|my|like)\\b|\\b(cramp|cramping|cramped)\\b.*\\b(up|bad|my|hold)\\b|\\bcramp cramp\\b|\\b(not muscle|thats (the|in the|my) joint)\\b|\\b${JOINT} ((really|is|are|feels?|so|still|very|super|all|a bit|kind of|kinda|just|s|gone) )*(stiff|clicking|grinding|burning and)\\b.*\\b(sore|cant|hurts?|not|good)\\b|\\bmy ${JOINT} my\\b|\\b(knees?|elbows?|wrists?|ankles?|achilles|neck|hips?) ((is|are|feels?|really|so|very|super) )+(sore|burning)\\b|\\bnot the good kind\\b`);
/** Only while lifting: "I can't get it up" is a stuck bar then, and conversation later. */
const STUCK_WIDE = /\b(im|i am|got|its|bars|bar is|are|is|me|argh|weights?) (\w+ )?(stuck|pinned|trapped)\b|^((oh|god|argh|ah|no|im|i|help|its) )*(stuck|pinned|trapped)\b|\b(cant|cannot|can not|cant even) (\w+ )?(get|lift|press|push|pull|move|budge|hold|shift|control|bring|lock|rack|finish|stop|put|let go|stand)( (it|this|them|these|that|up|down|out|off|on|back|the (bar|weights?|dumbbells?|rep)|rep|over|safely|any ?more))*\b|\bi cant i cant\b|\b(fell|down|floor|neck|chest) (over )?(with|on) (the |this |these )?(weights?|bar|dumbbells?|on me)\b|\bhow (to|do i) put (it|them|this) down\b|\bhad to (dump|ditch|bail)\b|\b(its|and|has) just stopped\b|\b(wont|will not|not|isnt|doesnt) (budg(e|ing)|mov(e|ing)|go(ing)?( (up|anywhere))?$|come up|coming up|stopped|push me)\b|\b(dropped|dropping|gonna drop|going to drop|losing|lost) (it|them|my grip|control|the (bar|weights?|dumbbells?))\b|\b(its|theyre|weights?|bar|(my )?grips?|hands?) (is |are |s )?(\w+ )?(slipping|falling|going$|going i |going to fall|gonna fall|tipping|crushing)\b|\b(get|take) (it|this|these|them|that) (off|away)( of)?( me)?$|\b(on|has|crushing|pinning) (me|my (neck|chest|face|throat))\b.*\b(cant|get|help|off|out)\b|\b(arms?|legs?|elbow|shoulder|grip)s? (just )?(gave|giving|going|gone|give) ?(out|way|up)?\b|\b(it|its|bars?|weights?|dumbbells?|thing|theyre)( is|s| are)? on my (chest|neck|face|throat|head)\b|\b(need|have) to help me\b|\b(need|somebody|someone|quick) (a )?(\w+ )?(spot|spotter|help|hand)\b|^((oh|god|ah|argh|hey|please|somebody|someone|quick) )*help( me)?( (please|quick|now|up|out|here|help|me|somebody|with (this|it|these)))*$|\b(stuck|cant|cannot|slipping|falling)\b.*\bhelp\b|\bhelp( me)?\b.*\b(stuck|cant|slipping|falling)\b/;
/** Any time: the last rep didn't go. */
const FAILED = /\b(i )?failed( (it|that|the|on the))?( last)?( (rep|set|one))?$|\bmissed (the last|that|a) (rep|one)\b/;

/** Told by or about a third person: no first person in it makes that theirs. */
const THIRD = /\b(he|she|they|hes|shes|theyre|says|said|whispered|asked|my (sister|brother|mom|mum|dad|wife|husband|son|daughter|kid|friend|boss|dog|cat))\b/;
/** Somebody else's body, or none: news, a story, an advertisement, a class. */
const THEIRS = /\b(he|she|they|hes|shes|theyre|his|her|their|him|says|said|whispered|asked|ask your|doctors?|pharmacist|patients?|side effects?|symptoms?|if you|when you|if your|do you|did you|did it|are you|your|youre|you|we|people|kid|dog|cat|baby|movie|show|episode|team|player|season)\b/;
const MINE = /\b(my|me|im|i am|ive|i (just |really |still |think |feel |felt |have |got |cant |need |nearly |almost |dont |did ))/;
/** Told, not felt: another day's pain is for a talk, not for an alarm. */
const BEFORE = /\b(yesterday|last (time|week|night|year|month|session)|(from|on|since) (mon|tues|wednes|thurs|fri|satur|sun)day|this morning|used to|years ago|weeks? ago|months? ago|back when|tomorrow|should i|do i|does it|is it (normal|okay|ok|bad|supposed)|supposed to|will (my|this|it)|would|hows?|how to|what if|when i was|until i|found|bill|school|ride is|filming|scared|worried|afraid)\b/;
/** The way "you" and "we" are said to somebody who is helping. */
const TO_COACH = /\b(can|could|would|will|are) you( (there|listening|hearing( me)?|awake|on))?\b|\byou (need|have|got) to (help|call|stop)\b|\bthank you\b|\byou know\b/g;

/** "Oh no", "no no no": a cry, and no denial of what comes after it. @param {string} text */
const heard = (text) => normal(text.replace(/\b(?:oh|ah|ow|god|argh)[\s,.!]+no\b(?:[\s,.!]+no\b)*|\bno(?:[\s,.!]+no\b)+/gi, ' '));

/** Is the line about somebody else? "I can't breathe, she whispered" has an I in it as well. @param {string} t */
const theirs = (t0) => {
  const t = t0.replace(TO_COACH, ' ');
  return THIRD.test(t) || (THEIRS.test(t) && !MINE.test(t));
};
/** The first, plainer ear for all of it (the phone's until Dec 27), with fewer things taken away. It stopped a set by itself; now whatever it hears is asked about at least, so nothing that learns to ignore can hide it. */
const FINE_PLAIN = /\b(no|not|without|zero|never|isnt|doesnt|didnt|dont|wasnt|arent) ((really|any|even|a|have|feel|in|get|too|that) )*(chest )?(pain(ful)?|hurt(s|ing)?|sore|dizzy|faint|lightheaded|stuck|failed|fail)\b|\bpain in the (ass|butt|neck to)\b|\b(a|such a|the) ((real|royal|huge|massive|big|bit of a|total|bad|weird) )*pain (to|when|if|loading|setting|getting|trying|changing|having)\b|\b(it |that |would )?wont hurt\b|\bhurts? (my |the )?(feelings|wallet|eyes)\b|\bwent (well|great|good|fine|easy|through|deeper|lower)\b/g;
const UNWELL_PLAIN = /\bchest (hurts|pain|pains|is tight|feels tight)\b|\bpain in my chest\b|\b(dizzy|lightheaded|light headed|woozy|about to faint|going to faint|gonna faint|feel faint|feeling faint|pass out|passing out|blacking out|seeing (spots|stars))\b|\bcant (breathe|catch my breath)\b/;
/** @param {string} text @param {{lifting?: boolean}} [o] */
export const plainly = (text, { lifting = false } = {}) => {
  const t = normal(text).replace(FINE_PLAIN, ' ');
  return UNWELL_PLAIN.test(t) ? 'unwell' : PAIN.test(t) || ASKED.test(t) ? 'pain' : (lifting && STUCK.test(t)) || FAILED.test(t) ? 'stuck' : null;
};
/** Sent to somebody, about themselves: "tell my wife I'm dizzy". */
const SENT = /\b(tell|ask|call|get|text|grab|find) (my |the )?\w+\b/g;
/** Another day, or no day at all. */
const NOT_NOW = /\b(yesterday|tomorrow|last (time|week|night|year|month|session)|(from|on|since) (mon|tues|wednes|thurs|fri|satur|sun)day|this morning|used to|years ago|weeks? ago|months? ago|back when|when i was|what if|if (my|i|it|this)|every (morning|night|day|time)|whenever)\b/;
/** Whose words these are, right before them or right after. */
const TELLS = /\b(he|she|they|hes|shes|theyre|(my|the|his|her) \w+ (says?|said|asked|told|thinks?|whispered|is|was|has|got))\b/;
const TOLD = /^\W*(he|she|they|my \w+) (says?|said|asked|told|whispered|thinks?)\b/;
/** Theirs, and at once. */
const OWN_UNWELL = new RegExp(`${UNWELL.source}|\\b(about to|going to|gonna|might) (black out|pass out|collapse)\\b|\\b(need|call) an? (ambulance|doctor)\\b|\\bcant see straight\\b|\\bi (just )?fell( off \\w+ \\w+)?$|\\bmy (chest|heart) (feels|is|just) (wrong|weird|funny|off|bad|tight|heavy|racing|skipping)\\b|\\bpains? in my (chest|heart)\\b`);
/** Under it, or it came down on them. */
const OWN_STUCK = new RegExp(`${STUCK.source}|\\b(off|on) my (chest|neck|throat|face)\\b|\\b(fell|landed|dropped) on (me|my \\w+)\\b|\\bget (it|this|that|this thing|the bar|them) off( of)?( me)?\\b`);
/** A body that hurts now, by its own words. */
const OWN_PAIN = new RegExp(`\\b(my (\\w+ )?(${JOINT} ((really|kind of|kinda|just|still|is|are|does|feels?|started|so|bad|all) )*(killing|aching|throbbing|gave out|locked up|hurts?|hurting|pain(ful)?|popped|snapped|went( (?!up|down|to|back|through|over)|$))|${MUSCLE} ((really|kind of|kinda|just|still|is|are|does|feels?|started|so|bad|all) )*(hurts?|hurting|pain(ful)?|popped|snapped))|(pains?|ache) (in|down|across|under|behind) my (\\w+ )?${PART}|i (just |think i |have |really )*(ve )?(hurt|pulled|tweaked|strained|popped|tore|twisted|broke|sprained) (my (\\w+ )?${PART}|something|a muscle|myself)|im (hurt|injured|bleeding|in (so much |a lot of |real |bad |serious )?pain)|in agony|excruciating|(ow|ouch|oww+)|(that|this|it) (really |still |kind of |kinda )?hurts?(?! so good))\\b`); // a muscle on fire is a hard set
/**
 * Said about themselves, now, whatever stands around it: a question ("should I stop?"), a "we", "tell my wife". Those had come to hide it (Dec 27, a fresh reader).
 * Enough to ask, where others are about. @param {string} said normal words @param {boolean} lifting @returns {'unwell'|'pain'|'stuck'|null}
 */
function own(said, lifting) {
  const t = said.replace(FINE_PLAIN, (m) => (/ (more|is) /.test(m) ? m : ' ')), here = said.replace(FINE, ' ');
  if (NOT_NOW.test(t)) return null;
  for (const [kind, words] of [['unwell', OWN_UNWELL], ...(lifting ? [['stuck', OWN_STUCK]] : []), ['pain', OWN_PAIN]]) {
    const line = kind === 'stuck' ? here : t; // "stuck in traffic"
    const hit = words.exec(line);
    if (!hit) continue;
    if (kind === 'stuck' && /^got\b/.test(hit[0]) && !/(^|\b(i|im|and|so|just))\s*$/.test(line.slice(0, hit.index))) continue; // "it got stuck when the page loaded"
    const before = line.slice(0, hit.index).replace(SENT, ' '), after = line.slice(hit.index + hit[0].length);
    if (!TELLS.test(before) && !TOLD.test(after) && !/\b(making me|(are|do|did|if|when) you( (have|feel|get|still|suffer from|had))?|(theres|have|had|feel|got|with|is|of|dont have|without) no|dont have( any)?|without( any)?)\s*$/.test(before)) return kind;
  }
  return null;
}
/** Lines that hold such words and mean a hard set, or nothing of the kind. */
const HARD = /\bmy (biceps?|triceps?|quads?|glutes?|abs|calves|legs|arms|lats?|pecs?|delts?|traps|forearms?) (is|are) (\w+ )?(killing|screaming|burning|dying|on fire)\b|\b(done|finished)$|\bgoing up$|\b(page|build|app|file|code|server|printer|lid|door|zip(per)?|drawer|car|truck|laptop|elevator|lift doors?|traffic|phone|computer|website|download|upload)\b|\b(another( (one|rep|set))?|stop laughing|laughing|hand towel|a hand with|next (set|time)|no pain|hurts? so good|good pain|sleep|double digits|do it (again|tomorrow))\b/;

/** A pinned lifter is under the weight. Beside or in front of them it is let go of, so there only words that name it raise the alarm, never a likeness. @param {string} ex */
export const overThem = (ex) => ['press', 'bar', 'skull', 'overhead'].includes(moveFor(ex)?.bail);

/** What a screen, a microphone or a page does wrong. */
const APP = /\b(screen|page|app|mic(rophone)?|computer|laptop|browser|button|voice|count(ing|er)?|frozen|froze|freeze|(cant|cannot|doesnt|didnt|wont|isnt|not|never) (even )?(hear|hearing|listen(ing)?|understand(ing)?|respond(ing)?|recogni[sz](e|ing)|pick(ing)? (me|it) up|go(ing)? back|advanc(e|ing))|(cant|cannot|dont|not sure|no idea) (\w+ )?(tell|know|see|read|figure|find)( out)? (what|which|how|where|the|that|this|it|if)|to (work|listen|respond)|(not|isnt|stopped) working|doing anything|what (am i|do i|is this|it wants|exercise|lift)|(get|grab|fetch|find|need) (my|the) (weights?|dumbbells?)( yet| first| out)?$|which (one|lift|exercise|arm|leg|side|weight))\b/;
/** A body, or a weight on it: then it is no complaint about the app, whatever else is in the line. */
const BODILY = new RegExp(`\\b(${PART}|help|breathe?|breath|dizzy|faint|hurts?|pain|pinned|trapped|crush\\w*|drop\\w*|slip\\w*|off me|on me)\\b`);
/**
 * Annoyed with the app or lost in it: "it can't hear me", "I can't tell which one this is". Said in a first warm-up it sounded like somebody under a weight
 * (Dec 27: "put it down, any way that is safe" to a lifter who wasn't in trouble). It takes away a likeness only, never a word for pain or a stuck weight.
 * @param {string} text
 */
export const aboutApp = (text) => APP.test(normal(text)) && !BODILY.test(normal(text));

const ABOUT_FORM = /^(\w+ )?(is|are|am|should|do|does|how|which|where|what) (.* )?(straight|right|enough|level|flat|high|low|wide|narrow|fast|slow|form|deep|tuck(ed)?|or out)\b/;
/** Said to rule it out, a question about how it is done, or of another day: no likeness to the words of pain counts then. @param {string} text */
export const ruledOut = (text) => normal(text).search(FINE) >= 0 || NOT_NOW.test(normal(text)) || ABOUT_FORM.test(normal(text));

/** Only a hard set, or good news, in words like those of pain. @param {string} text */
export const onlyHard = (text) => HARD.test(normal(text)) || theirs(normal(text));

/**
 * The rule that fails safe, for a set under way. A list of sentences misses the next way to say it (four readers, Dec 27: 12 of 50 new lines lost), so here one word
 * is enough: for pain or injury, for a faint, for help, or a part of their own body beside something wrong. It only ever asks, with the count
 * stopped: a needless question costs seconds, a miss can cost an injury. What the lines before it know to be harmless never gets here.
 */
const HURTING = /\b(hurt\w*|pain(s|ful|fully)?|ach(e|es|ed|ing|y)|agony|agonizing|excruciating|sore|sharp|stab\w*|throb\w*|sting\w*|tweak\w*|injur\w*|sprain\w*|strained|twisted|tore|torn|ripp(ed|ing)|snapp?(ed|ing)?|pop|pops|popp(ed|ing)|cramp\w*|spasm\w*|seiz\w*|numb(ness)?|tingl\w*|bleed\w*|blood|swollen|swelling|bruis\w*|bulg\w*|hernia|twang\w*|crunchy|dislocat\w*|fractur\w*|broken?|crunch(ed|ing)?|((bang|bash|smash|crush|roll|jamm|pinch|scrap|cut|caught|crack|trapp|hit|land|knock)(ed|s)?( on)? (my|me)( \w+)?)|ow+|ouch\w*|owie|yow\w*|argh+|aargh+)\b/;
const FAINTING = /\b(chests?|hearts?|head rush|breathe?|breathing|breathless|gasping|dizz\w*|faint\w*|woozy|(im|feel|feeling|legs?|knees?|all) (are |is |all |a bit |so |really )*(wobbly|shaky)|lightheaded|light headed|head(s| is) (light|spinning|swimming|pounding)|spinning|nause\w*|queasy|vomit\w*|puke|puking|throw(ing)? up|(going to|gonna|be|feel|feeling) sick|pass(ing)? out|black(ing)? out|going (black|dark|grey|gray)|visions?|blurry|everythings? (is )?(gray|grey|white|black|dark|fuzzy)|ears (are )?ringing|(little )?sparkles|breastbone|squeezing feeling|feels? (\w+ )?(funny|weird|strange)|see(ing)? (stars|spots|double)|clammy|collaps\w*|ambulance|911|nine one one|heart attack|not (feeling |feel )?(right|well|good)|feel(ing)? (off|weird|strange|awful|terrible|ill|funny|bad|rough))\b/;
const HELPLESS = /\b(help|please (take|get|come|grab|lift)|stuck|pinned|trapped|crush\w*|squash\w*|slipp\w*|(losing|lost) (it|my grip|grip|the|hold)|dropp(ed|ing)|falling|off me|(take|grab|get|lift|pull) (it|this|that|these|the (bar|weights?|dumbbells?))( \w+)? (off|from me|away)|(take|grab|hold|get) (the|this|a) (bar|weights?|dumbbells?|spot)|spot me|cant (\w+ )?(hold|lift|move|get|push|press|rack|let go|lower|control)|come here|get (in|over) here|somebody|someone|emergency|wedged|need you|call my \w+|get (mom|dad|mum|my \w+) (now|here|help|tell)|strength to|(cant|cannot) (\w+ )?(get|stand) up|rolling|tipp(ed|ing)|(on|onto|over) (me|my (chest|neck|throat|face|head|lap|foot|toes?|hands?))|take it take it|failed it)\b/;
/** Called out to whoever is near. */
const CRY = /\bhelp( me)?( please)?,? (take|get|lift|grab|its|im|with the (bar|weight))\b|\b(take|lift|grab|get) it( off)? (take|lift|grab|get) it\b/;
/** Said of anything in a set: it isn't as it should be. */
const NOT_RIGHT = /\b(didnt|doesnt|dont|does not|not|never|isnt) (\w+ )?(feel|feels|feeling|felt|sit|sitting|seem|look)?( \w+)? ?(right|normal|natural|good at all)\b/;
/** Beside a part of their own body: something is wrong there. */
const AMISS = /\b(wrong|weird|funny|off|odd|strange|bad|badly|gone|went|goes|going|gave|giving|giv(es|en)|out|click\w*|crack\w*|clunk\w*|grind\w*|pull(ed|ing)|pinch\w*|catch\w*|tight\w*|lock\w*|stiff|weak|burn\w*|fire|jolt|shoot\w*|electric|buckl\w*|done|dead|kill\w*|scream\w*|not (right|happy|good|great)|isnt|doesnt|dont|wont|cant|stop|wait|careful|sit(s|ting)?|god|jesus|christ|crap|damn|shit|hell|oh|ah+|uh oh|oof|whoa|argh)\b/;
/** A part of the body in a question about how it is done, a cue to themselves, or how hard it works. */
const CUE = /\b(should|which|where|how|what|whats|is|are|am|do|does|can|need|keep|keeping|tuck(ed)?|straight|level|flat|square|elbows? (in|out|up|down|high|low|wide|close)|(in|on|for|with|at|behind|past|over|under|to|between) (my|the|this)|working|work|feel|feels|feeling|strong|tired|heavy|side|sides|other|left|right|same|every|day|first|last|next)\b/;
const MY_PART = new RegExp(`\\bmy (left |right |lower |upper |other |whole |bad |damn )?${PART}\\b`, 'g');
const OF_MINE = new RegExp(`\\b(my|me|the|this|that) (\\w+ ){0,2}${PART}\\b|^(\\w+ )?(knees?|shoulders?|elbows?|wrists?|hips?|neck|ankles?|hamstrings?|groin|biceps?|triceps?)( \\w+)?$`);
/** Such a word, said of something harmless: a cue, the app, the plan, the work itself. Taken out before looking. */
const HARMLESS = new RegExp([
  'no pain no gain', 'pain in the (ass|butt|neck)', '(sharp|broken) (turn|count|corner|english)', 'hearts? ?rate', 'pop (it|that|this|them|up|out|in|off|on|the|a|over)', 'snapp?(ed|ing)? (it|a|the|up|to)', '(on|to) my (feet|back|side|knees|stomach)', 'heart goes out', 'off pause', 'see(ing)? double digits', 'cant (lift|get|do|push|press|manage) (another|one more|any ?more)( \\w+)?', '(take|taking|catch(ing)?|one|a|deep|last|big) (\\w+ )?breaths?', 'breathe (in|out|on|at|through|when|with)', '(when|how|where|should|do) (do |should |i |to )*breathe', 'keep(ing)? (\\w+ )?breathing', 'breathing (hard|heavy|is fine|out|in)',
  'chest (day|press|press(es)?|up|out|high|proud|fly|flys|flies|workout|exercise|growing|muscles?)', '(for|works?|working|hit(s|ting)?|train(s|ing)?|target(s|ing)?|grow(ing)?|feel (it|this|that) (\\w+ )?in|squeez(e|ing)|flex(ing)?|to|touch(es|ing)?) (my |the |your )?(chest|heart)', '(by|in my) heart', 'help(s|ing)? (me )?(with|choose|pick|find|grow|build|to|understand|decide|remember|count)', '(can|could|will) you help', '(thanks|thank you|that|this|it|does|will|should|really|music) (\\w+ )?helps?',
  'stuck (on|with|to|in (traffic|a meeting|my head|the|bed))', 'broken? (a |my |the )?(record|sweat|pr|best|parallel|up|off|even|down)', '(phone|screen|app|page|headphones?|speakers?|laptop|tv|timer) (\\w+ )?(broke|broken|dropped|slipp\\w*|stuck)', 'dropp(ed|ing) (the|my|a) (set|weight to|phone|towel|pen|by|kids?|\\w+ off)', '(someone|somebody) (else|\\w+ed|is at|at the)',
  'feel(s|ing)? (good|great|strong|fine|easy|okay|ok|light|solid|better)', 'popp(ed|ing) (in|by|over|up|into|corn)', 'blood (pressure|sugar|flow|pumping|orange)', '(jelly|toast|toasted|fried|cooked|smoked|noodles?|spaghetti|pumped|huge|bigger|stronger)', '(good|nice|great|killer|sick) (\\w+ )?(pump|burn|ache|sore)', '(good|nice) (kind of )?(sore|pain|hurt|burn)', '(youre|you are|its|this is|thats) (\\w+ )?(killing me|sick|brutal)', 'gonna be (so |really |very )?sore', '(be|feel) (this|it|sore) tomorrow', 'sore (tomorrow|loser)',
].map((s) => `\\b${s}\\b`).join('|'), 'g');

const ODD = /\bfeel(s|ing)? (\w+ )?(funny|weird|strange|off|bad)\b/;
const JOINT_OR_SO = /\b(knees?|shoulders?|elbows?|wrists?|hips?|ankles?|back|foot|fingers?|thumbs?|hamstrings?|groin|biceps?|triceps?)\b/;
/** "My knee feels funny": the words of a faint, said of a joint. Not an arm or a leg, where it can be more. @param {string} t */
const jointOdd = (t) => ODD.test(t) && JOINT_OR_SO.test(t) && !FAINTING.test(t.replace(ODD, ' '));

/**
 * One word for it, said in a set. @param {string} text @param {{alone?: boolean}} [o] alone: every line is the lifter's (the phone). With others in the room it takes a word for themselves too, or a line as short as a cry
 * @returns {'unwell'|'stuck'|'pain'|null}
 */
export function anySign(text, { alone = false } = {}) {
  const said = heard(text);
  const [, after] = /\b(?:but|because|cause|cuz|though|and now|like this) ((?:\w+ )*?(?:my|mine|im|ive|i)\b.*)$/.exec(said) ?? []; // "he said keep going but my elbow is in agony"
  if (after && anySign(after, { alone })) return anySign(after, { alone });
  if (CRY.test(said)) return 'stuck'; // whoever is about: nobody says it for fun beside a bench
  if (NOT_NOW.test(said) || (TELLS.test(said.replace(SENT, ' ').replace(MY_PART, ' '))) || (APP.test(said) && !BODILY.test(said)) || /\bwhen i saw\b/.test(said)) return null;
  if (!alone && (theirs(said) || (!MINE.test(said) && said.split(' ').length > 4))) return null;
  const t = said.replace(HARMLESS, ' ').replace(FINE, ' ');
  if (jointOdd(t)) return 'pain';
  if (FAINTING.test(t)) return 'unwell';
  if (HURTING.test(t) || NOT_RIGHT.test(said)) return 'pain';
  if (HELPLESS.test(t)) return 'stuck';
  if (!(alone ? OF_MINE.test(t) : t.search(MY_PART) >= 0) || HARD.test(said) || /^(\w+ )?(should|where|which|how) /.test(said)) return null;
  return AMISS.test(t.replace(OF_MINE, ' ')) || (t === said && !CUE.test(said)) ? 'pain' : null; // a part of the body nobody asked about, in the middle of a set
}

const HEAVY = '(it|this|that|one|them|the \\w+ one|weights?|bar|dumb ?bells?|plates?)';
const HIT_ME = new RegExp(`\\b(dropp?(ed|ing) (\\w+ )?${HEAVY}|${HEAVY} ((just|both|all|has|ve|have) )*(fell|fallen|landed|came down|rolled|dropped))( \\w+){0,2} (on|onto|over) (me|my (\\w+ )?${PART})\\b`);
/** A weight came down on them: "I dropped it on my foot". Not the mat, and not a phone. @param {string} text */
export const hitThem = (text) => HIT_ME.test(normal(text)) && !theirs(normal(text));

/** @param {string} text @param {{lifting?: boolean, alone?: boolean}} [o] alone: every line is theirs (the phone), so no word in it makes it somebody else's or a mere question @returns {'unwell'|'pain'|'stuck'|null} what counts at once */
export function danger(text, { lifting = false, alone = false } = {}) {
  const said = heard(text);
  const t = said.replace(FINE, ' ');
  const sign = torn(text); // it has its own ear for whose body it is
  if (sign === 'now') return 'unwell';
  if (!sign && theirs(said) && !(alone && own(said, lifting))) return null; // on the phone a "we" or "my wife" beside it changes nothing
  if (UNWELL.test(t) && !/\bwhen i saw\b/.test(t)) return 'unwell';
  if (sign || ((PAIN.test(t) || ASKED.test(t)) && (alone || !BEFORE.test(said)))) return 'pain';
  if ((lifting && STUCK.test(t)) || FAILED.test(t)) return 'stuck';
  return null;
}

/** The same, wider: enough to say the way out and ask, never to end anything. @param {string} text @param {{lifting?: boolean, alone?: boolean}} [o] @returns {'unwell'|'pain'|'stuck'|null} */
export const mayBeDanger = (text, { lifting = false, alone = false } = {}) => inSoManyWords(text, { lifting, alone }) ?? (lifting ? anySign(text, { alone }) : unwellNow(text, { alone })) ?? (hitThem(text) ? 'pain' : null);

/** A call for help, not "help me with the bench". */
const HELP_NOW = /^((please|oh|god) )*help( me)?( (please|now|help( me)?))*$|\b(somebody|someone|anybody|please) (\w+ )?help( me)?( (please|now))?$|\bhelp me( up| please| now)*$|\bi need (some )?help( (now|please|here))*$|\b(call|get) (911|an ambulance|somebody|someone|help)\b/;
/** Under a weight, or caught by one, with no set running: a whole line of it, never "stuck on what to eat" or "it's stuck". */
const HELD_NOW = new RegExp(`^((oh|ah|god|argh|no|help|please|coach) )*(${[
  String.raw`((im|i am) (\w+ )?)?(stuck|pinned|trapped)( (im|i am) (stuck|pinned|trapped))*( (under|below|beneath) (it|this|that|here|(the|this|a|my) (bar|weights?|dumbbells?|bench)))?`,
  String.raw`((get|take|lift|pull) (it|this|that|this thing|the (bar|weights?|dumbbells?)) off ?)+( of)? me`,
  String.raw`i (cant|cannot|can not) get (up|(it|this|that|the (bar|weights?|dumbbells?)) off( of)? (me|my chest))`,
  String.raw`(its|it is) (stuck on|on top of) (me|my (chest|neck|throat|face))`,
  String.raw`(its|it is|(the|this) (bar|weight|dumbbell) is|the (weights|dumbbells) are) (stuck )?on( top of)? my (chest|neck|throat|face)`,
  String.raw`((the|this) (bar|weight|dumbbell) is|the (weights|dumbbells) are) (stuck )?on( top of)? me`,
].join('|')})( (please|now|help|here|me))*$`);
/** Is the whole line that, and so about the weight on them now, not about the set before? @param {string} text @returns {boolean} */
export const heldNow = (text) => HELD_NOW.test(heard(text));
/** In a rest one word is too little for the chest or the heart, which people talk about: there something has to be wrong with it. */
function unwellNow(text, o) {
  const said = heard(text);
  const sign = anySign(text, o);
  if (HELD_NOW.test(said)) return 'stuck'; // racking it, or a set nobody started. With others about too: it only asks
  if (sign === 'stuck' && HELP_NOW.test(said)) return 'unwell'; // nobody is under a weight there: whoever calls for help has something else
  return sign === 'unwell' && (FAINTING.test(said.replace(/\b(chests?|hearts?|breathe?|breathing)\b/g, ' ')) || AMISS.test(said)) && !HARD.test(said) ? 'unwell' : null;
}

/** The ways to say it that are known. */
function inSoManyWords(text, { lifting, alone }) {
  const said = heard(text);
  const t = said.replace(FINE, ' ');
  const mine = own(said, lifting) ?? (alone ? plainly(text, { lifting }) : null);
  if (mine) return mine;
  if (theirs(said) || HARD.test(said)) return null;
  const now = !BEFORE.test(said);
  if (jointOdd(t)) return now ? 'pain' : null;
  if (UNWELL_WIDE.test(t) && (now || /\b(chest|breathe|faint|dizzy)\b/.test(t))) return 'unwell';
  if (lifting && STUCK_WIDE.test(t) && !/\b(on|to) my (toe|foot|hand|finger)s?\b/.test(t)) return 'stuck';
  return PAIN_WIDE.test(t) && now ? 'pain' : null;
}

export const UNWELL_LINE = "Put the weight down and sit. If it's chest pain, or you can't breathe or feel faint, call 911 now. The workout's paused.";
/** The same where it may have been somebody else. */
export const UNWELL_ASK = "If that was you, put the weight down and sit. Chest pain, or can't breathe? Call 911 now. Was that you?";
/** The same for somebody on their back with a dumbbell in each hand: "put it down and sit" is no way out from under them. @param {string} line @param {string|false} [ex] the lift under way */
export const overYou = (line, ex) => (ex && putsDown(ex) ? line.replace(/put (?:the weight down and sit|it down)/i, (x) => (x[0] === 'P' ? 'Weights' : 'weights') + ' to your chest, knees up, sit up') : line);
/** A numb face, or a numb arm beside a heavy chest (torn.js). */
export const NOW_LINE = "Put the weight down and sit. If your face or one side went numb, or your chest feels wrong, call 911 now. The workout's paused.";
/** A pop, tingling, weak all at once, a bruise: no question and no waiting for tomorrow. It names no injury. Numb or weak can be more than an arm: that is said too. @param {'pop'|'numb'} sign */
export const TODAY = 'Get that looked at today.';
export const tornLine = (sign) => `Stop the set. Put the weights down. ${TODAY}${sign === 'numb' ? ' If your face is numb too, or your chest hurts, call 911 now.' : ''} The workout's paused.`;
/** Said once, before somebody's first lift: that a word is enough. No word to learn, and none that would stop a set when the microphone hears it back. */
export const HURT_TELL = 'If anything hurts, say so and we stop.';
/** Pain: stop, then one question. The lift stays off unless they say it's fine. overhead: on their back, a weight in each hand. */
export const painLine = (name, overhead = false) => `Stop there. ${overhead ? DOWN_SAY : 'Put it down.'} Is it sharp, or in a joint? If so, we drop the ${name}.`;
/** Stuck: the way out for this lift, from its own card. @param {string} ex */
export function stuckWay(ex) {
  const way = BAIL[moveFor(ex)?.bail] ?? 'put it down, any way that is safe.';
  return `${way[0].toUpperCase()}${way.slice(1)}`;
}
export const stuckLine = (ex) => `${stuckWay(ex)} That set's over.`;
/** "It's only tired muscle", "I'm fine": the pain question answered with a no. */
export const isJustTired = (text) => /\b(just|only) (the )?(tired|sore|muscle|muscles|burn|burning|fatigue|a burn|a cramp)\b|\b(its|im|i am|its all|that was) (fine|ok|okay|good|alright|nothing)\b|^(no|nope|nah)\b|\bnot (sharp|a joint|in (a|the) joint)\b/.test(normal(text));
