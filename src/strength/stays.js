/**
 * What of a remark about the app anyone may read (ADR 0116). Only words on this list ever leave the device; every other word becomes "…".
 * It began as a list of what may not go, and an outside reader got 67 of 81 private lines past it: there is no end to what is private.
 * What is said about an app is a small language, and a list of that has an end. A name, a place, a number, an illness that nobody thought of isn't on it.
 *
 * Nothing at all goes when the line is about a body or health, or when so much would be blanked that it was about something else.
 */
import { normal } from '../talk.js';
import { isPrivate } from './private.js';
import { mayBeDanger } from './buddy-safety.js';
import { torn } from './torn.js';

const words = (s) => s.trim().split(/\s+/);
/** Holding a line together. Nobody is named by them; "I", "am", "my", "we" and "she" are left out, so what is said of oneself falls apart. */
const SMALL = words(`a an the this that these those it its is isnt are arent was wasnt be been being am not no dont doesnt didnt do does did done cant cannot couldnt can could should shouldnt would wont will
  and or but so if then than because when while until where which what why how who there here to of in on at for from with without into onto over under above below behind beside between through across around by as like
  too very really much more most less least many few some any all every each both only just also still again always never sometimes already yet even almost nearly maybe before after during once twice
  up down off out back away left right top bottom middle side front inside outside end start first last next new old same other another one two you your youre he his him they them their has have had having`);
/** An app, a screen, a voice and a workout. */
const APP = words(`app page screen screens button buttons tap taps tapping tapped press pressed click menu settings setting switch switches list card cards tile tiles row rows line lines number numbers count counts counted counting counter
  clock timer time minutes seconds rest rests resting set sets rep reps workout workouts warm warmup lift lifts lifting weight weights dumbbell dumbbells bar barbell plate plates bench band bands exercise exercises day week plan program
  voice coach mic microphone sound sounds volume beep music word words sentence text font letters title label name names color colors colour colours contrast light dark day night bright dim background picture pictures photo image images
  drawing drawings animation video film figure lifter guy man model camera view views angle angles arrow arrows icon icons logo gauge bar chart graph progress summary report history note notes feedback question questions answer answers
  message messages error bug bugs crash crashes crashed update updates version reload reloads refresh load loads loading loaded laptop phone tv watch headset browser internet signal battery keyboard mouse window
  go goes going went come comes came show shows showing showed shown say says saying said tell tells told hear hears heard listen listens listening talk talks talking speak speaks read reads reading see seen look looks looking looked
  work works working worked stop stops stopped stopping starts started starting begin begins finish finished skip skips skipped pause pauses paused resume carry wait waits waiting change changes changed changing move moves moving moved
  jump jumps jumping slide slides sliding float floats bend bends bending turn turns turned swing swings hold holds holding stand stands standing sit sits lie lies lying lying chime chimes soft softer shape shapes itself painted smears run runs cropped squished spins blinks clip clips swap swaps swapped tapped behaves scroll scrolls scrolling code login field face faces facing get gets getting got give gives keep keeps kept
  make makes made take takes took put puts need needs needed let lets use uses used using add added remove removed ask asks asked asking repeat repeats repeated freeze freezes froze frozen flicker flickers flash flashes disappear disappears
  disappeared appear appears overlap overlaps overlapping cover covers covered cut cuts missing hidden hide hides fit fits stuck lost forget forgets forgot save saves saved match matches wrong correct incorrect broken weird odd strange confusing
  confused unclear clear clearly hard easy annoying distracting nice good great better best worse worst bad perfect cool ugly boring cheap plastic shiny flat fake real realistic robotic stiffly smooth choppy laggy lag lags slow slower slowly fast faster quick
  quicker quickly late early long longer short shorter big bigger small smaller tiny huge large larger loud louder quiet quieter high higher low lower far close closer near wide narrow thick thin full empty blank blurry sharp upside sideways
  straight crooked apart together enough extra double different instead useless helpful useful important ready squat squats incline curl curls row deadlift raise raises extension extensions fly flys flies overhead goblet hammer bodyweight pushup pushups plank
  lunge lunges bridge kickback tempo cue cues tip tips step steps detail details thing things way part parts place spot space room edge corner bit lot kind sort type mode option options feature idea anything something nothing everything`);
/** A body, only ever the drawn one's: with "I" or "my" beside it nothing goes. */
const PARTS = words(`arm arms forearm forearms biceps triceps elbow elbows wrist wrists hand hands finger fingers thumb thumbs shoulder shoulders neck chest hip hips leg legs thigh thighs knee knees calf calves shin shins ankle ankles foot feet toes heel heels head
  hair skin eyes mouth beard muscle muscles body shirt shorts tank shoes grip pose posture`);
const LIST = new Set([...SMALL, ...APP, ...PARTS]);
const HOLDS = new Set(SMALL);
const PART = new Set(PARTS);

const HEALTH = /\b(pain\w*|hurt\w*|sore\w*|ach(e|es|ed|ing|y)|injur\w*|tweaked|strained|sprain\w*|cramp\w*|numb\w*|tingl\w*|swollen|bleed\w*|bruis\w*|torn|tore|popped|pinched|dizz\w*|faint\w*|light ?headed|nause\w*|sick\w*|ill|illness|vomit\w*|headache\w*|doctors?|physio\w*|therap\w*|surger\w*|operation|hospital\w*|medic\w*|meds|pills?|diagnos\w*|disease|cancer|blood|pulse|heart rate|anxi\w*|depress\w*|pregnan\w*|tired|exhausted|kill\w*|die|dying|dead|suicid\w*|breath\w*)\b/;
const SELF = /\b(i|im|ive|id|ill|me|my|mine|myself|we|us|our|ours|she|her)\b/;
/** At most this share of what was said may be blanked; more, and it was about something else. Our own number. */
const GAPS = 0.5;
/** Between two blanks a stretch goes only when it says something by itself: two words about the app, or one in four. "Am on a" doesn't. */
const whole = (run) => { const n = run.filter((w) => !HOLDS.has(w)).length; return n >= 2 || (n === 1 && run.length >= 4); };

/** The word itself that says it is for the builders, at the head of a line. */
const HEAD = /^((ok|okay|hey|so|and|coach|quick|heres|here is|a|an|another|one more|some|new|my|more) )*(feedback|note)( (this|that|it|down|is|for (you|later)))*\b ?/;
/** Did they begin with it? "The feedback on the merger" doesn't. @param {string} text */
export const saysSo = (text) => HEAD.test(normal(text));
/** "Feedback on the line", "feedback from the interview": the word is part of a sentence there, sung or said to somebody else, as often as it is for the builders. @param {string} text */
export const runsOn = (text) => /^(\w+ ){0,3}feedback (on|in|of|off|from|and|through|with|at|like)\b/.test(normal(text));
/** What was said after it. @param {string} text normal words */
export const afterWord = (text) => normal(text).replace(HEAD, '').trim();

/** Things on the screen the words for a broken page (buddy-safety.js aboutApp) don't name. @param {string} text */
export const aboutScreen = (text) => /\b(picture|drawing|animation|video|film|lifter|figure|clock|text|font|colou?rs?|layout|overlap\w*|upside down)\b/.test(normal(text));

/**
 * What anyone may read of it, or null when none of it leaves.
 * @param {string} text @returns {string|null}
 */
export function mayRead(text) {
  const risk = mayBeDanger(text, { lifting: true });
  if (HEALTH.test(normal(text)) || torn(text) || (risk && risk !== 'stuck') || isPrivate(text)) return null;
  const all = afterWord(text).split(' ').filter(Boolean);
  if (all.some((w) => PART.has(w)) && SELF.test(all.join(' '))) return null;
  const runs = [[]];
  for (const w of all) if (LIST.has(w)) runs.at(-1).push(w); else runs.push([]);
  if (runs.length === 1) return all.some((w) => !HOLDS.has(w)) ? all.join(' ') : null; // nothing to blank
  const go = runs.map((r) => (whole(r) ? r : []));
  if (go.flat().length < all.length * (1 - GAPS)) return null;
  return go.map((r) => r.join(' ')).join(' … ').replace(/…( +…)+/g, '…').replace(/ +/g, ' ').trim();
}
