/**
 * What somebody says while lifting: is it a note about the app, and is it one that stays on this device (ADR 0116)? A note about the app goes to their private
 * account. What sounds like it is about their body or health doesn't: nobody has asked them about that yet. Nor does talk that was never for the coach.
 */
import { normal } from '../talk.js';

/** The word itself that says it is for the builders, at the head of a line. */
const HEAD = /^((ok|okay|hey|so|and|coach|quick|heres|here is|a|an|another|one more|some|new|my|more) )*(feedback|note)( (this|that|it|down|is|for (you|later)))*\b ?/;
/** Did they begin with it? "The feedback on the merger" doesn't. @param {string} text */
export const saysSo = (text) => HEAD.test(normal(text));
/** What was said after it. @param {string} text normal words */
export const afterWord = (text) => normal(text).replace(HEAD, '').trim();

/** The app itself, in words. */
const APP = /\b(app|pages?|screens?|buttons?|menus?|settings?|switch(es)?|lists?|cards?|numbers?|counts?|counted|counting|counter|clock|timers?|countdown|plan|plans|program|voice|coach|mic|microphone|sounds?|volume|beeps?|music|words|text|font|letters|colou?rs?|contrast|background|pictures?|drawings?|animations?|videos?|film|lifters?|figures?|guys?|models?|camera|arrows?|icons?|gauge|graph|chart|summary|history|report|feature|version|update|laptop|phone|tv|headset|speakers?|tap|taps|tapped|tapping|swipe|scroll\w*|refresh\w*|reload\w*|undo|logged|pause|paused|next|skip\w*|swap\w*|go back)\b/;
/** And a workout. */
const WORKOUT = /\b(rests?|sets?|reps?|workouts?|warm ?ups?|exercises?|lifts?|weights?|dumbbells?|bar|plates|pounds|seconds|minutes|squats?|bench|press|rows?|curls?|deadlifts?|lunges?|raises?|flys?|flies|last week|did \d+|got \d+)\b/;
const ON_SCREEN = '(app|page|screen|buttons?|timer|picture|drawing|animation|video|film|lifter|figure|guy|model|clock|text|font|colou?rs?|layout|voice|coach|counter|music|volume|mic|microphone)';
const FAULT = '(upside down|backwards?|wrong|broken|stuck|frozen|froze|crash\\w*|missing|gone|overlap\\w*|cut off|blurry|flicker\\w*|tiny|too \\w+|hard to|cant|cannot|doesnt|didnt|isnt|wont|not (working|listening|moving|hearing|showing|counting)|(stopped|quit) \\w+ing|never \\w+|keeps \\w+ing)';
/** Finds fault with something of the app, by name: "the picture is upside down". Not "I got a text from my ex", nor "are you there, mum". @param {string} text */
export const aboutScreen = (text) => new RegExp(`\\b(the|this|that|his|your|its) (\\w+ )?${ON_SCREEN}\\b.{0,40}\\b${FAULT}\\b`).test(normal(text));

/** How a remark came to be one, when they plainly meant it for the app: by its word, or as the answer to "What went wrong?". */
const PLAIN = new Set(['note', 'feedback', 'why', 'coach']);
/** Any other is one only when it finds fault with the app: other people are in the room, and after a workout everything said counts as feedback. @param {{by: string, text: string}} f */
export const forTheApp = ({ by, text }) => PLAIN.has(by) || aboutScreen(text);

/** Hurt or ill, in words that hardly mean anything else: these aren't sent with a question to Claude either. */
const HURT = `(${[
  'pains?|painful|hurts?|hurting|sore|soreness|ache[sd]?|achy|aching|throb\\w*|twinge\\w*|spasm\\w*|cramp\\w*|crampy|numb|numbness|tingl\\w*|swollen|swelling|inflam\\w*|bleeding|blood|bruis\\w*|injur\\w*|tweaked|sprain\\w*|tore|torn|slipped dis[ck]|fractur\\w*|hernia|arthrit\\w*|tendon\\w*|tendin\\w*|sciatic\\w*',
  'dizz\\w*|faint(ed|ing)?|lightheaded|light headed|woozy|nause\\w*|queasy|sick(?! of)|vomit\\w*|threw up|throw up|throwing up|puke|headaches?|migraines?|fever|chills|flu|covid|cold sweat|palpitation\\w*|seizures?|saw stars|seeing (stars|spots)|black(ed|ing)? out|pass(ed|ing)? out|catch my breath|get any air|ambulance|ouch|ow|ripped something|(heard|felt) a (snap|pop)|unwell|agony|excruciating|breastbone|nine one one|911|(dont|didnt|not) feel(ing)? (so |too |very )?(well|good|right|great)|(everythings?|the rooms?|rooms|its all|it all|all) (is |was |are |just )?(going |went |gone |go )?(all )?(black|gr[ae]y|dark|blurry|spinning)|heart(s|beat)? (is |was |just )?(still )?(racing|pounding|skipping|going)',
].join('|')})`;
/** Illness, medicine, sleep and how somebody feels. */
const FELT = new RegExp(`\\b(${[
  HURT,
  'burning|stings?|stinging|stiff|stiffness|tight|tightness|tender|pinch(es|ed|ing)?|blister\\w*|rash|itchy|strain|strained|pulled (a|my)|popped|clicks|clicking|rotator|acl|mcl|meniscus|plantar|scar|stitches|surger\\w*|operation|biops\\w*|x ?ray|mri|scan',
  'infection|virus|congested|cough\\w*|wheez\\w*|asthma\\w*|inhaler|allerg\\w*|breathe|breathing|out of breath|heartbeat|pulse|adhd|autis\\w*|epilep\\w*|diabet\\w*|insulin|sugar|cholesterol|thyroid|cancer|disease|condition|diagnos\\w*|symptoms?|periods?|pregnan\\w*|postpartum|menopaus\\w*',
  'doctors?|physio\\w*|physical therap\\w*|therap\\w*|chiropract\\w*|nurse|hospital|clinic|dentist|medic(al|ation|ations|ine|ines)|meds|pills?|tablets|dose|antibiotic\\w*|ibuprofen|advil|tylenol|aspirin|painkiller\\w*|cortisone|steroids?|prescri\\w*|beta blocker\\w*|supplements?|creatine|caffeine',
  'sleep|slept|sleeping|asleep|insomnia|tired|exhausted|exhaustion|fatigue\\w*|wiped|drained|worn out|run ?down|energy|hungover|hangover|drunk|hungry|starving|dehydrated|bloated|stress(?! test)|stressed|stressful|anxi\\w*|panic|panicky|depress\\w*|mood|sad|cry|crying|lonely|overwhelmed|burn(ed|t)? out|suicid\\w*|kill myself|weigh(ed)? in|body ?fat|(lost|gained|put on|dropped) (\\w+ ){0,3}(weight|pounds|lbs?)|weaker|weakness|bathroom|toilet',
].join('|')})\\b`);
const PARTS = 'forearms?|arms?|biceps?|triceps?|elbows?|wrists?|hands?|fingers?|thumbs?|knuckles?|shoulders?|shoulder ?blades?|necks?|collar ?bone|chests?|ribs?|abs|core|stomach|belly|gut|spine|tailbone|glutes?|butt|groin|hips?|legs?|thighs?|quads?|hamstrings?|hammy|knees?|calf|calves|shins?|achilles|ankles?|foot|feet|toes?|heels?|head|hearts?|skin|eyes?|ears?|jaw|lungs?|muscles?|joints?|(lower|upper|mid|middle) back|(my|mine) (\\w+ )?(backs?|body|bodys|side)|my weight (is|was|has|went)';
const PART = new RegExp(`\\b(${PARTS})\\b`);
const MY_PART = new RegExp(`\\b(my|mine) (\\w+ )?(${PARTS}|backs?)\\b`);
/** The drawn one's body is no secret. */
const DRAWN = /\b(his|hes|him|her|hers|shes|(shows?|showing|shown|drawn|looks?|move|moves|moving|bends?|bending|float\w*|light(s|ing)? up))\b/;
/** What the app should do, asked of it: "I wish it told me sooner". */
const ASKS = /\b(wish it|want it|it (should|could|would|needs?|doesnt|didnt|wont|keeps|never)|make it|(tell|told|tells|show|shows|showed|let|lets|remind|ask|asks|asked|hear|hears|heard) me|you (said|told|keep|kept|didnt|dont|should|could))\b/;
/** Of a drawn one, how it is drawn. */
const LOOKS = /\b(stiff|stiffness|tight|tightness|swollen|numb|tired|sad|sleepy)\b/g;
const SELF = /\b(i|im|ive|ill|id|me|my|mine|myself)\b/;
/** Said of the app, whatever word of a body is in it. So is a hand that has to tap something. */
const NOT_THEM = /\bheart rate\b|\bhands? free\b|\bby hand\b|\bon the other hand\b|\bheads? up\b/g;
/**
 * Is it about their body or how they feel? A list of words never ends, so it also goes by what is not said: a line about oneself with nothing of an app or a workout
 * in it ("I'm running on fumes") stays. It can still miss some, and holds some harmless ones back. @param {string} text
 */
export const aboutThem = (text) => {
  const said = afterWord(text).replace(NOT_THEM, ' '), self = SELF.test(said);
  const n = APP.test(said) ? said.replace(/\bmy (hands?|fingers?|thumbs?)\b/g, ' ') : said;
  const theirs = DRAWN.test(n) && !self ? n.replace(LOOKS, ' ') : n;
  return FELT.test(theirs) || MY_PART.test(n) || (PART.test(n) && !DRAWN.test(n) && !APP.test(n)) || (self && !APP.test(n) && !WORKOUT.test(n) && !DRAWN.test(n) && !ASKS.test(n));
};

/** Hurt or ill in so many words. @param {string} text */
export const aboutHealth = (text) => new RegExp(`\\b${HURT}\\b`).test(normal(text));

/** What a screen, a microphone or a page does wrong. */
const APP_FAILS = /\b(screen|page|app|mic(rophone)?|computer|laptop|browser|button|voice|count(ing|er)?|frozen|froze|freeze|(cant|cannot|doesnt|didnt|wont|isnt|not|never) (even )?(hear|hearing|listen(ing)?|understand(ing)?|respond(ing)?|recogni[sz](e|ing)|pick(ing)? (me|it) up|go(ing)? back|advanc(e|ing))|(cant|cannot|dont|not sure|no idea) (\w+ )?(tell|know|see|read|figure|find)( out)? (what|which|how|where|the|that|this|it|if)|to (work|listen|respond)|(not|isnt|stopped) working|doing anything|what (am i|do i|is this|it wants|exercise|lift)|(get|grab|fetch|find|need) (my|the) (weights?|dumbbells?)( yet| first| out)?$|which (one|lift|exercise|arm|leg|side|weight))\b/;
/** Annoyed with the app or lost in it: "it can't hear me", "I can't tell which one this is". @param {string} text */
export const aboutApp = (text) => APP_FAILS.test(normal(text)) && !aboutHealth(text) && !MY_PART.test(normal(text));
