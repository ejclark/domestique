/**
 * Was a weight lowered because something hurts? A list of words never ends ("it's acting up", "my shoulder is being a jerk"), so this goes the other
 * way round: a light day is one where the weight went down by a tap or a plain order, with nothing else in the line. Whenever in doubt the lower
 * weight stays, and nothing is said of it (ADR 0157). What a wrong doubt costs is one weight to say again; a miss would cost a sore shoulder.
 */
import { normal } from '../talk.ts';
import { aboutHealth, namesPart } from '../stays.ts';
import { PAIN } from './hurt.ts';

/** Lifts have parts of the body in their names, and a weight is said "in each hand". */
const NAMES = /\b(shoulder|hip|leg|calf|triceps?|biceps?|chest) (press(es)?|thrusts?|raises?|curls?|extensions?|supported)\b|\b(in |per |a |on )?(each|both|either|per) (hands?|arms?|legs?|sides?)\b|\b(a|per) (hand|arm|leg|side)\b|\bhands? free\b|\bby hand\b|\bon the other hand\b|\bheads? up\b|\bheart rate\b/g;
/** Said that it doesn't. */
const NOT = /\b(nothing|dont|doesnt|didnt|not|isnt|no|without|zero|never)( \w+)? (hurts?|hurting|sore|soreness|pains?|aches?|aching|bad)\b/g;
/** Only tired is what a light day is for. */
const TIRED = /\b(im |i am |feeling |feel |just |a (bit|little) |so |really |pretty |too )*(tired|exhausted|sleepy|wiped|beat|worn out|low on energy)\b/g;
const told = (text: string) => normal(text).replace(NAMES, ' ').replace(NOT, ' ').replace(TIRED, ' ');

const WRONG = /\b(wrong|cant|careful|worried|worse|uncomfortable|awkward|sharp|snap|pop(ped|ping)?|give it a break|take it easy|better not|dont want to push)\b/;
const ASKS = /^(so |and |coach |hey |okay |ok )*(what|where|when|why|how|which|should|is|are|am|do|does|did|will|would|can|could)\b/;
const wrong = (t: string) => PAIN.test(t) || WRONG.test(t);
/** A word of pain or illness, or a part of the body: then no weight comes back by itself that day. Only asked about ("where do my elbows go"), a part is no more than near (`notRight`). */
export const maybeHurt = (text: string): boolean => { const t = told(text); return aboutHealth(t) || (namesPart(t) && (wrong(t) || !ASKS.test(t))); };
/** Something may be wrong, and it isn't said with what ("feels off", "that's not right"): it counts close to a weight that went down. */
export const notRight = (text: string): boolean => wrong(told(text)) || namesPart(told(text));

/** All the words an order for a lighter weight is made of. One that isn't here, and the line says something more. */
const ORDER = new Set(`a again actually alright and at back bar be bench can change chest close coach curl curls dial do down drop dumbbell dumbbells each either fine five floor for from get give go going gonna good grip
half hammer hand hands heavy heavier hey hmm i id ill im in incline is it its just keep kilos lateral lb lbs leave less lets let light lighter like load lower make me my need next nah no nope now of oh ok okay on one open
or man was way pair smaller overhead per please point pound pounds press put raise raises row rows set sets side sides some sorry squat squats start stay staying step steps stick switch take than that thats the them then there these this to today tonight too two
try uh um us use want wanna we weight weights well were with would yeah yep yes you rest both instead little bit
deadlift deadlifts lunge lunges split single leg goblet thrust thrusts hip extension extensions triceps biceps skull crushers shoulder
zero three four six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred
twenties thirties forties fifties tens fives plates plate could
time last reps rep ready done`.split(/\s+/));
/** "Take five off", "knock some weight off the bar". */
const OFF = /\b(take|knock|shave|drop|bring|pull) (\w+ ){1,3}off( (the bar|of it|it))?\b/g;
/** "Make it 30", "lighter please", "too heavy, go down to 25": an order, or that it is heavy or they are tired, and not a word besides. */
export const plainOrder = (text: string): boolean => told(text).replace(OFF, ' ').replace(/\bsomething (lighter|smaller)\b/g, ' ').split(' ').filter(Boolean).every((w) => ORDER.has(w) || /^\d+s?$/.test(w));
