/**
 * Was a weight lowered because something hurts? A list of words never ends ("it's acting up", "my shoulder is being a jerk"), so this goes the other
 * way round: a light day is one where the weight went down by a tap or a plain order, with nothing else in the line and nothing unknown said close to it.
 * Whenever in doubt the lower weight stays, and nothing is said of it (ADR 0157). What a wrong doubt costs is one weight to say again; a miss would cost a
 * sore shoulder.
 */
import { normal } from '../talk.ts';
import { feltIn, namesPart } from '../stays.ts';
import { PAIN } from './hurt.ts';
import { hardIn } from './finish/hard.ts';

/** Lifts have parts of the body in their names, and a weight is said "in each hand". */
const NAMES = /\b(shoulder|hip|leg|calf|triceps?|biceps?|chest|close|neutral|wide) (press(es)?|thrusts?|raises?|curls?|extensions?|supported|grip|day)\b|\b(in |per |a |on )?(each|both|either|per) (hands?|arms?|legs?|sides?)\b|\b(a|per) (hand|arm|leg|side)\b|\b(single|one) (leg|arm)\b|\bin hand\b|\bhands? free\b|\bby hand\b|\bon the other hand\b|\bheads? up\b|\bhead ?(set|phones?)\b|\bheart rate\b/g;
/** Said that it doesn't: "nothing hurts", "no pain". Not "no, it hurts". */
const NOT = /\b(nothing|dont|doesnt|didnt|isnt|never|not)( (really|actually|even|very|too))* (hurts?|hurting|sore|painful|bad)\b|\b(no|without|zero)( more)? (soreness|pains?|aches?)\b/g;
/** Only tired, or out of breath, is what a light day is for. */
const TIRED = /\b(im |i am |feeling |feel |just |(a )?(bit|little) |so |really |pretty |too )*(tired|exhausted|knackered|lazy|sleepy|wiped|drained|beat(?! up)|worn out|low on energy|hungry)\b|\b(i )?(barely |hardly |didnt |havent |bad(ly)? )?(sleep|slept)( (well|much|badly|enough|last night|like \w+))*\b|\blong day\b|\b(catch|caught|get|got) my (breath|wind)( back)?\b|\bout of breath\b/g;
const told = (text: string) => normal(text).replace(NAMES, ' ').replace(NOT, ' ').replace(TIRED, ' ').replace(/\s+/g, ' ').trim();
const WRONG = /\b(wrong|cant|careful|worried|worse|uncomfortable|awkward|sharp|snap|pop(ped|ping)?|cranky|trouble|flar\w+|kills?|give it a break|take it easy|better not|dont want to push)\b/;
const wrong = (t: string) => PAIN.test(t) || WRONG.test(t);
/** Ill, or hurt some other day, and the muscles by their gym names: what the lists for the ride (stays.ts) don't have. */
const MORE = /\b(crash\w*|under the weather|coming down with|have a cold|the shakes|seeing double|(had a|a bad) fall|fell|i feel (awful|terrible|horrible|like crap|sick|lousy|off)|(pt|physio|doctor|trainer) (says|said|told)|injur\w*)\b|\bmy (\w+ )?(lats?|delts?|traps?|pecs?|glutes?|quads?|hammies|cuff)\b/;
/** How a lift is done, asked: the only way a part of the body comes up that says nothing of it. */
const FORM = /^(so |and |coach |hey |okay |ok )*((where|how (far|wide|high|low|deep|close)|(should|do|am) i|should my (\w+ ){1,3}(be|go|stay|point|touch))\b|what muscles?\b)/;

/** A word of pain or illness, or a part of the body: then no weight comes back by itself that day. */
export const maybeHurt = (text: string): boolean => { const t = told(text); return feltIn(t) || MORE.test(t) || (namesPart(t) && (wrong(t) || !FORM.test(t))); };

/**
 * Words that say nothing of a body, each alone and together (but see SLY): what an order for a weight, a set and the talk around it are made of. A word that isn't
 * here, and the line says something more. Kept out on purpose: good, right, out, off, went, feel, not, cant, why, does, should, hit, cut, and every other word for a thing that can happen to a body.
 */
const SAFE = new Set(`a about actually add after afternoon again ahead alexa all already alright am and another anyway app are asked at away baby bars be because before begin bench between bit books
both break breakfast breaks brother bud but bye call calling camera can carry cause change checked cheers clean clock cmon coach coffee come complete completed continue
cool could couldve count counted crushers curl curls dad daughter day days deadlift deadlifts decrease dial did didnt dinner do dog done down drink drop dumbbell
dumbbells each early easy eight eighteen eighty eleven end enough evening every exercise exercises faster fifteen fifties fifty finish finished fire first five fives
floor for form forties forty fortys four fourteen friday friend from fun get gimme give go goblet going got gotta great had half hammer hang has have heavier heaviest
heavy hello here hey hi hmm ho hold home hour hours how hum hundred husband i id if ill im in incline instead into is it its ive job just keep kids kilos know last late
later lateral lb lbs leave left lemme less let lets lift lifts light lighter like little load loaded log long lot loud louder love lower lunch lunge lunges lying maam
made make man many mark mate maybe me meeting minute minutes mom moment monday more morning much music my nah need next nice night nine nineteen ninety no nope notch now
number of oh ok okay on one ones only or over overhead page pair pause per perfect phew picked picking plate plates play please point position possible pound pounder
pounders pounds press put quick quiet quieter rack racked raise raises rather ready reckon reduce remember rep reps rest rested resting rests rock roll round row rows
rumble said saturday save say screen second seconds see session set sets seven seventeen seventy shall shift showed sir sister sit six sixteen sixty size skip skull sleep
slept slower smaller so some son song sorry sound spent split squat squats stand standing start started starting stay staying step steps stick stopped stopping sunday
sure swap switch switched take takes tell ten tens than thank thanks that thatll thats the them then there these they think third thirteen thirties thirty thirtys this
those three through thrust thrusts thursday thx tick time timer to today tomorrow tonight too took total tough towel try trying tuesday turn twelve twenties twenty
twentys two uh um undo up us use using volume wait waiting wanna want warmed was water way we wednesday week weekend weight weights well were what whats when whenever
whew which while who whoa wife with work workout would wrap wrapped write ya yall yeah yep yes yet yo you your youre zero`.split(/\s+/));
/** What orders are also made of, and only so: "take five off", "knock some weight off the bar", "something lighter", "back to 30", "going down to 25"; and a set: "good to go", "off we go". */
const WHOLE = /\b(doing|cut (it|that) (down )?to|hit|knocked out|banged out) \d+|\bhit failure\b|\b(are|were) we doing\b|^(oh |okay |ok )?right\b|\bnot \d+|\b\d+s? (is |are )?(good|fine|better|plenty)\b|\bgetting (some |a )?water\b|\b(too|bit|little) much( for me)?\b|\bfeels? (\w+ )?(heavy|light)\b|\bnot feeling (\d+|it|that)\b|\b(running |ran )?(out of|low on) (gas|steam|energy)\b|\ball right\b|\bcant (do|lift|push|press) \d+\b|\b(take|knock|shave|drop|bring|pull) (\w+ ){1,3}off( (the bar|of it|it))?\b|\b(\d+|five|ten) (pounds )?off\b|\bsomething (lighter|smaller)\b|\bback (to|down)\b|\b(going|gonna) (to|with|go|down|use|lift)\b|\bgonna\b|\bgood (one|set|job|workout|session)\b|\b(good to go|off we go|away we go|here we go|warmed up|set up)\b/g;
/** Small words alone can say that something is there again: "oh no, not again", "it did that", "it got me last time", "it was like that on Monday", "my left is done". */
const SLY = /\b(it|its|that|thats|there|theres|this|here) (((is|was|goes|comes|did|does|hit|hits|started|starts|starting|one|it|up|on) )*again|(is |was )?back|started|starts|starting|stopped|goes|comes|(did|does|do)( it| that| this)?|(got|had|gets|has) me|(is |was )?(just |still )?like (that|this))\b|\bnot (this |that |it )?again\b|\b(had|have|ive got) (it|that|this)\b|\bno go\b|\bmy (left|other|one|last|back)\b|\b(what|which) (is|was) (it|that)\b/;
const safe = (t: string) => { const left = t.replace(WHOLE, ' ').replace(/\s+/g, ' ').trim(); return !SLY.test(left) && left.split(' ').filter(Boolean).every((w) => SAFE.has(w) || /^\d+s?$/.test(w)); };
/** "Make it 30", "lighter please", "too heavy, go down to 25": an order, or that it is heavy or they are tired, and not a word besides. */
export const plainOrder = (text: string): boolean => safe(told(text));
/** Does it say itself that it is to be lighter? "Yes" to a question of ours doesn't. */
export const saysLighter = (text: string): boolean => plainOrder(text) && /\b(light(er)?|less|lower|down|drop|heavy|off|reduce|decrease|smaller)\b|\d/.test(normal(text));

/**
 * Is it surely about something else: every word of it one the workout runs on ("done", "two left", "how long do I rest"), or how hard it was? Everything that isn't
 * counts close to a weight that went down, and on the finish page: "my lat is cranky", "done, it twinged", "why does it do that".
 */
export const saysNothing = (text: string): boolean => {
  const t = told(text);
  if (!t || safe(t)) return true;
  if (wrong(t) || (namesPart(t) && !FORM.test(t))) return false;
  return (FORM.test(t) && namesPart(t)) || /^(im |i am )?(not sure|no idea|no clue|i dont know|dont know)$|^(that |it )?felt (good|great|fine|easy)$|^not bad$/.test(t) || Boolean(hardIn(text));
};
