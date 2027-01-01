/**
 * Was a weight lowered because something hurts? A list of words never ends ("it's acting up", "my shoulder is being a jerk"), so this goes the other
 * way round: a light day is one where the weight went down by a tap or a plain order, with nothing else in the line and nothing unknown said close to it.
 * Whenever in doubt the lower weight stays, and nothing is said of it (ADR 0157). What a wrong doubt costs is one weight to say again; a miss would cost a
 * sore shoulder.
 */
import { normal } from '../talk.ts';
import { aboutApp, feltIn, namesPart } from '../stays.ts';
import { PAIN } from './hurt.ts';
import { hardIn } from './finish/hard.ts';
import { parseHeard } from './heard.ts';

/** Lifts have parts of the body in their names, and a weight is said "in each hand". */
const NAMES = /\b(shoulder|hip|leg|calf|triceps?|biceps?|chest|close|neutral|wide) (press(es)?|thrusts?|raises?|curls?|extensions?|supported|grip|day)\b|\b(in |per |a |on )?(each|both|either|per) (hands?|arms?|legs?|sides?)\b|\b(a|per) (hand|arm|leg|side)\b|\b(single|one) (leg|arm)\b|\bin hand\b|\bhands? free\b|\bby hand\b|\bon the other hand\b|\bheads? up\b|\bhead ?(set|phones?)\b|\bheart rate\b/g;
/** Said that it doesn't: "nothing hurts", "no pain". Not "no, it hurts". */
const NOT = /\b(nothing|dont|doesnt|didnt|isnt|never|not)( (really|actually|even|very|too))* (hurts?|hurting|sore|painful|bad)\b|\b(no|without|zero)( more)? (soreness|pains?|aches?)\b/g;
/** Only tired, or out of breath, is what a light day is for. */
const TIRED = /\b(im |i am |feeling |feel |just |a (bit|little) |so |really |pretty |too )*(tired|exhausted|sleepy|wiped|drained|beat|worn out|low on energy|hungry)\b|\b(i )?(barely |hardly |didnt |havent |bad(ly)? )?(sleep|slept)( (well|much|badly|enough|last night))*\b|\blong day\b|\b(catch|caught|get|got) my (breath|wind)( back)?\b|\bout of breath\b/g;
const told = (text: string) => normal(text).replace(NAMES, ' ').replace(NOT, ' ').replace(TIRED, ' ').replace(/\s+/g, ' ').trim();
const WRONG = /\b(wrong|cant|careful|worried|worse|uncomfortable|awkward|sharp|snap|pop(ped|ping)?|cranky|trouble|flar\w+|kills?|give it a break|take it easy|better not|dont want to push)\b/;
const wrong = (t: string) => PAIN.test(t) || WRONG.test(t);
/** Ill, or hurt some other day, and the muscles by their gym names: what the lists for the ride (stays.ts) don't have. */
const MORE = /\b(crash\w*|under the weather|coming down with|have a cold|the shakes|seeing double|(had a|a bad) fall|fell|i feel (awful|terrible|horrible|like crap|sick|lousy|off)|(pt|physio|doctor|trainer) (says|said|told)|injur\w*)\b|\bmy (\w+ )?(lats?|delts?|traps?|pecs?|glutes?|quads?|hammies|cuff)\b/;
/** How a lift is done, asked: the only way a part of the body comes up that says nothing of it. */
const FORM = /^(so |and |coach |hey |okay |ok )*((where|should|how (far|wide|high|low|deep|close)|do i|am i)\b|what muscles?\b)/;

/** A word of pain or illness, or a part of the body: then no weight comes back by itself that day. */
export const maybeHurt = (text: string): boolean => { const t = told(text); return feltIn(t) || MORE.test(t) || (namesPart(t) && (wrong(t) || !FORM.test(t))); };

/** All the words an order for a lighter weight is made of. One that isn't here, and the line says something more. */
const ORDER = new Set(`a actually again all alright and at be bench change coach curl curls decrease dial do down drop dumbbell dumbbells each feels feel five floor for from get give go got hammer heavy heavier hey hmm i id ill im in
incline is it its ive just keep kilos lateral lb lbs leave less lets let light lighter like little load lower make man maybe me much my need next nah no nope now notch of oh ok okay on one or overhead pair per please point pound
pounds press put raise raises reduce row rows set sets smaller some sorry squat squats start stay staying step steps stick swap switch take thank thanks than that thats the them then these there this to today tonight too two
try uh um us use using want wanna was way we weight weights well were with would yeah yep yes you instead bit both
deadlift deadlifts lunge lunges split goblet thrust thrusts skull crushers half
zero three four six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred
twenties thirties forties fifties tens fives plates plate could can time last reps rep ready done`.split(/\s+/));
/** What orders are also made of, and only so: "take five off", "knock some weight off the bar", "something lighter", "back to 30", "going down to 25". */
const TURNS = /\ball right\b|\bcant (do|lift) \d+\b|\b(take|knock|shave|drop|bring|pull) (\w+ ){1,3}off( (the bar|of it|it))?\b|\bsomething (lighter|smaller)\b|\bback (to|down)\b|\b(going|gonna) (to|with|go|down|use|lift)\b|\bgonna\b/g;
/** "Make it 30", "lighter please", "too heavy, go down to 25": an order, or that it is heavy or they are tired, and not a word besides. */
export const plainOrder = (text: string): boolean => told(text).replace(TURNS, ' ').split(' ').filter(Boolean).every((w) => ORDER.has(w) || /^\d+s?$/.test(w));
/** Does it say itself that it is to be lighter? "Yes" to a question of ours doesn't. */
export const saysLighter = (text: string): boolean => plainOrder(text) && /\b(light(er)?|less|lower|down|drop|heavy|off|reduce|decrease|smaller)\b|\d/.test(normal(text));

/** And those a set begins and ends with: "okay, weights are loaded, let's do this", "got eight, that's the set". Not good, right, out, off or went: "no good", "it went". */
const RUN = new Set(`ready begin starting start started going here hit loaded warmed when whenever you your youre are am im standing waiting picking picked ahead come position lying bars rested round resting
set sets done finished finish over complete completed end did didnt racked rack wrap wrapped stopped stopping got had have all every of only more another ones those last made log mark write total banged knocked failed failure spent
after before first second third again away through roll position books session lift lifts exercise exercises moment minute second wait hold while yet already who what whats said asked sir maam call calling count counted has they were into about
home day see know think sure love mate friend so switched changed locked tick checked shall continue fire rock rumble enough thatll`.split(/\s+/));
/** Said whole, and about the set. */
const WHOLE = /\b(good to go|off we go|away we go|here we go|warmed up|set up)\b/g;
const runs = (t: string) => t.replace(WHOLE, ' ').replace(TURNS, ' ').split(' ').filter(Boolean).every((w) => ORDER.has(w) || RUN.has(w) || /^\d+s?$/.test(w));
const ASKS = /^(so |and |coach |hey |okay |ok )*(what|whats|where|when|why|how|which|should|is|are|am|do|does|did|will|would|can|could|show)\b/;
/**
 * Is it surely about something else: a word the workout runs on ("done", "two left", "more rest"), a question, the app, how hard it was? Everything that isn't counts
 * close to a weight that went down, and on the finish page: "my lat is cranky", "it's giving me trouble", "I crashed yesterday".
 */
export const saysNothing = (text: string): boolean => {
  const t = told(text);
  if (!t || plainOrder(text)) return true;
  if (wrong(t) || (namesPart(t) && !FORM.test(t))) return false;
  return parseHeard(text) !== null || runs(t) || /^(im |i am )?(not sure|no idea|no clue|i dont know|dont know)$|^(that |it )?felt (good|great|fine|easy)$/.test(t) || ASKS.test(t) || aboutApp(t) || Boolean(hardIn(text)) || /\b(rest|rests|breaks?|faster|slower|thanks?|thank you|music|water|good (one|set|job|workout)|nice|great)\b/.test(t);
};
