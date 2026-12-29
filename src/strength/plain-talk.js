/**
 * What people say to a trainer, where heard.js knows only the short commands: "racked it at nine", "bench is set, let's go", "no more
 * of these". An intent is a word that carries it and the few other words that may stand around it. Any word from outside, and
 * the line is about something else: "I'm done" is a set, "I'm done with the dishes" isn't. So nothing here is found inside a sentence.
 *
 * Every answer says how sure the words alone are. loose: a telling phrase in a line that has more in it. plain: they name the workout ("that's the set"), or can hardly be about
 * anything else. Without it ("done", "go ahead") they could be for anyone in the room, and room.js decides.
 */
import { normal } from '../talk.js';
import { parseHeard, numbersIn, HOW_MANY_BELLS } from './heard.js';

const set = (words) => new Set(words.split(/\s+/).filter(Boolean));
/** Around anything: starts, stops and politeness. */
const LOOSE = set(`sir maam man dude bro boss buddy friend coach thanks thank you phew boom sweet nice alrighty righty yup nah finally ugh oof oops sorry
  gonna gotta gimme lemme um uh ok okay alright right so and well yeah yep yes oh man whoo woo wow whew god jeez ooh now please hey just really actually i im ive ill id am we were i lets let me my the a an this that thats it its is was be there here then
  gonna going to go can could would you coach think guess about like maybe probably honestly at for of on with in one these those them all got get have had do did kind sort pretty very so too at least today bit little`);
/** Words that are about lifting whoever says them. */
const GYM = /\b(sets?|reps?|weights?|dumb ?bells?|bar ?bells?|bar|bench|rack(ed)?|rerack(ed)?|lifts?|lifting|exercises?|workouts?|session|rests?|resting|pounds?|lbs?|plates?|grip|failure|in the tank|in reserve|curls?|rows?|squats?|press(es)?|timer|clock|warm ?ups?)\b/;

const COUNT = '[1-5]|one|two|three|four|five'; // "8 sets over" is how a recogniser writes "8, set's over"
const NUMBER = /^(\d{1,3}|zero|none|nothing|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|couple)$/;
const NOT = /\b(can i|not|arent|isnt|wasnt|didnt|dont|cant|havent|never|almost|nearly|still|until|before|if|when|are you|is (it|he|she|everybody|everyone|anyone)|are we|you|he|she|they|his|her|their|your|we)\b/;

/** The lifts by the names people give them. */
const LIFT = '(?:(?:dumb ?bell|barbell|goblet|bulgarian|split|front|back|incline|decline|flat|bench|close grip|one arm|bent over|hammer|preacher|concentration|ez(?: bar)?|lateral|side|front|rear delt|shoulder|overhead|military|arnold|chest|romanian|single leg|walking|reverse|triceps?|biceps?|skull|leg|calf|hip|step|push|pull|body ?weight|floor|glute|dead) )*(?:bench(?: press(?:es)?)?|press(?:es)?|curls?|rows?|squats?|lunges?|deadlifts?|rdls?|raises?|fl(?:y|ys|yes|ies)|extensions?|kickbacks?|crushers?|dips?|pullovers?|shrugs?|step ?ups?|push ?ups?|pull ?ups?|planks?|bridges?|thrusts?|burpees|crunches)';
/** Telling a story, or somebody else's business: a phrase in such a line is not said to the coach. */
const STORY = /\b(wife|husband|kid|honey|babe|he|she|they|him|her|them all|his|their|said|say|says|told|tell me about|would|when|if|can i (hold|have|try|do|be|help|see)|after|yesterday|last (time|week|night)|tomorrow|used to|was like|everybody|everyone|are you|do you|did you|can you|have you|you should|you can|you need|you want|your|we should|because|which|people|guys|team|everyone|kids|it was a|friday|saturday|sunday|monday|o ?clock|dollars|bucks|days?|weeks?|hours?|years?|miles|percent|\d+ [ap]m|did it at|minutes ago)\b/;

/** "You can start me": that is said to the coach. */
const TO_COACH = /\b(you can|can you|could you|would you|will you) (?=(please )?(start|begin|continue|resume|pause|hold|log|stop|go|count|skip|end|drop|add|put|make|mark|give|tell|remind|repeat|say)( (me|it|that|this|the|my|a|again|now|please)\b|$))/g;

/**
 * A phrase that settles it by itself, whatever else is in a short line: "holy cow that's way too heavy". Only the ones nobody says
 * about anything but the set, the weight or the workout.
 */
const PHRASES = [
  ['finish', null, /\b((cancel|skip|forget|drop) (the rest of (the |this |my )?(workout|session|day|it)|everything( else)?|(the |this |my )?(whole )?(workout|session))|close it out|dont want to do any ?more|(give|giving) up( (for|on) (today|tonight|the day|this|it))?$|(just |please |can we |lets )end it( there| now| please)?$|leave (end it|stop it)|leave it (there|at that)( (for|today|tonight).*)?$|(going to|gonna|have to|need to|got to|gotta|want to|wanna|lets|just|should) (stop|quit|finish|end)( it| this)? (here|early|there|for (today|tonight|now|the day)|today|tonight)|finish(ing)? early|cut (it|this|things) short|tap(ping)? out|im out (see|later|bye|of here|for)|no more (im|i am) (done|finished)|no more sets( (today|tonight|for me|please))*$|(not doing|skip(ping)?) (the )?(last|other|remaining|rest)( (two|three|one|couple))?( (exercises?|lifts?|sets|ones))|that(ll| will) do( me)?( (for )?(today|tonight|now))?$|i quit|save (it|this|everything) and (finish|stop|quit|end|close)|(turn|shut|switch) (it|this|everything|the (app|thing)) off|im done done|(have|need|got|gotta) (to )?(leave|go|head out|get going)( now)?$|stop working out|stop training)\b/, /\b((this|the|that|next|another|one more) set|rest timer|timer|weights?|dont (quit|stop|finish|end|give|skip|turn|tap|cut)|hold on|back|minute|second)\b(?!.*\b(end it|quit)\b)/],
  ['finish', ['rest', 'checkin', 'paused', 'ready'], /^((ok|okay|so|right|and|yeah|well|alright) )*(were|we are) (all )?(done|finished)( now| here)?$/],
  ['undo', ['rest', 'checkin'], /\b(still (in the|mid|on my|doing (my )?)\s?(set|reps)|(sets?|its) (still going|not (over|done|finished))|wasnt the end of (the|my) set|(havent|not|wasnt|never said i was) (finished|done|through)\b.*\b(set|yet|reps)?|mid ?set|other (arm|side|leg) (to do|left|to go)|havent done the (left|right|other)|only one (arm|side|leg)|(back|return) (me )?(in|to) (the|my) set|ended my set|cut me off|revert|take that back|(hit|pressed|did) (it|that) by (accident|mistake)|(was|is) a mistake)\b/],
  ['finish', null, /\b((end|ending|finish|finishing|stop|stopping|quit|quitting|close out|wrap up|pull the plug on|save|shut down)( up)? (the |my |this |that )?(whole )?(workout|session|training|thing)|(workout|session)s? (is |s )?(over|done|finished)|call(ing)? it( (a (day|night)|quits|there|here))?$|done (working out|lifting|training|for (today|the day|tonight|the night))|no more (lifting|exercises?|sets) (today|tonight)|had enough for (today|one day|the day|tonight)|pack(ing)? it in|(hit|hitting|heading to) the showers?|shut it down|(end|finish) it here|rest (another|some other) day|(im|we are|were) out of here)\b/, /\b(sets?|rest(ing)? (up|timer)|exercise is)\b/],
  ['skiplift', null, new RegExp(`\\b(skip|skipping|drop|cut|ditch|scratch|forget|bypass|axe|nix|(leave|take|cross)( \\w+)? (out|off)|get rid of|no more|no|not doing|not do|not feeling|jump over|move past|move on|on to|screw|pass on|cant do|dont want)\\b.*(\\b${LIFT}\\b|\\b(this|that|the|a different|another|next) (exercise|lift|movement|move)\\b)`), /\b(set|rest|whats|what|how|is|are|should|break|timer|weights?|pounds?|cant (get|feel))\b/],
  ['skip', ['rest'], /\b((skip|end|stop|kill|cut|quit|jump|jump past|fast forward|forget|never mind|dont need|not wait(ing)? for|without) (the |this |that |past |my )?(rest of the )?(rest|resting|break|countdown|clock|timer|wait)|(rest|break|resting)s? (is |s )?(over|boring|too long|done)|no (more )?(rest|break|resting) (needed|for me|today)?|no need (to|for) (wait|rest|a break)|dont (want to|wanna|need to) (wait|rest)|(im|i am|already|feel|fully) (rested|recovered)|shorten (this|the) (rest|break)|going early)\b/, /\b(not|longer|need more|more rest|arent|isnt) (rested|recovered|enough|rest)\b|\bnot (rested|recovered)\b/],
  ['more', ['rest', 'checkin'], /\b((more|extra|longer|another|extend|double|stretch out|add)\b.*\b(rest(ing)?|time|breaks?|breather|recovery|minutes?|seconds?|sec|bit|longer)|(need|give me|want|take|got to have|could use) (a |an |another |one |some |just )*(little |bit |few |more )*(rest|break|breather|minutes?|seconds?|sec|time|moment)|(rest|sit|breathe|breathing|wait)( here)? (some more|a (bit|little)( longer| more)?|longer)|not (ready|rested|recovered|yet)|not quite (ready|there|recovered)|havent (recovered|caught)|still (sucking wind|breathing|tired|winded|shaking|recovering|gassed|out of breath|jelly|pounding|catching)|cant breathe yet|(isnt|not) enough (rest|time)|dont (start|rush)|slow down|keep resting|hold off)\b/, /\b(weight|reps?|heavier|light)\b/],
  ['pause', null, /\b((hit |press )?pause|time ?out|on hold|hold (the |my )?(workout|timer|clock|place|spot|everything)|(freeze|suspend|stop) (the |my )?(workout|timer|clock|everything)|be right back|brb)\b/, /\b(rest timer|off (pause|hold)|un ?pause|resume|stop pausing|continue)\b/],
  ['resume', ['paused'], /\b(un ?pause|un ?freeze|off (pause|hold)|resume|continue|carry on|pick (it )?(back )?up( where)?|where (were|was) (we|i)|start (it |the clock |the timer )?(back up|again)|restart|(turn|get) .* back (on|to it)|im back|i(ve| have)? returned|back (to it|in action|now|from)|keep going|stop pausing)\b/],
  ['lighter', null, /\b((too|so|way|super|real(ly)?|pretty|hella|as hell|ton)( \w+)? heavy|heavy as\b|heavy (drop|lower|go|take|bring|can)|lighter|lighten|(less|lower|reduce|decrease|drop|cut|back|take|shave|strip|knock|ease up on) (off )?(of )?(the |some |this |that |a bit of )?(weights?|load|pounds)( down| off| back)?|(weight|load) (down|off|back)|too much (weight|load)|(weight|load|that|this)s? (is )?too much|too (big|much) for me|(more|bigger) than i can (handle|chew|lift|control)|cant (control|handle|manage) (that|this|it)( much)?( weight)?|crushing me|down (a (size|pair|notch|step)|five pounds|ten pounds)|size down|overshot|bring (it|that|the weight) down|not strong enough|(like|felt like) a ton)\b/, /\b(whats|what|how|heavier|rest)\b/],
  ['heavier', null, /\b(too (light|easy)|not (nearly |really )?(heavy|challenging) enough|isnt (challenging|heavy|hard)|wasnt (nearly )?(heavy|hard)|heavier|harder|(more|increase|add|bump|raise|crank|step|load|up) (up )?(the |some |more |another )?(weights?|load|pounds|plates?)( up| on)?|(weight|load) up|(load|bump|crank|take|step|move|turn) (it|me|that|this) up|slap (another|some|a)|(baby|feather|warm ?up) weights?|bigger (dumb ?bells?|weights?|pair|ones)|(felt|feels) like (nothing|toys|air)|handle more|barely (felt|feel)|break a sweat|(up|go up) (a (size|pair|notch|step)|five pounds|ten pounds)|size up|undershot|outgrown|sandbagging|light side|stronger than)\b/, /\b(whats|what|how|not too light|rest|before|more reps?|heavier than|than it)\b/],
  ['again', null, /\b(whats|what is|what are|which|what|how many|how much|how heavy|is (this|that)|is there|am i|do i|where do|remind|tell me|can you tell)\b.*\b(next( (up|one|set|lift|exercise|move))?|weights?|dumb ?bells?|pounds|reps?|sets?|exercises?|lifts? (left|next|is)|rep (range|target)|after (this|that|these)|on deck|left (today|to do|after)?|plan|on the list|shooting for|supposed to do|from here|do now|this time)\b/, /\b(should i (eat|sleep|do more)|better|bad|okay|normal|feel|hurt|muscle|too (heavy|light)|results?|why|protein|build)\b/],
  ['repeat', null, /\b((say|run|tell) (that|it|me that) (again|once more|one more|by me|a bit)|repeat (it|that)|come again|didnt (hear|catch|get|understand)|couldnt (hear|catch|understand|make)|cant (hear|understand)|what (was that|did you( just)? (say|tell))|you cut out|speak up|missed (that|what you)|pardon|excuse me what|say (it|that) (again|once|more|a bit|slower)|(again|once more|one more time) please|zoned out)\b/, /\b(set|sets|reps?|weight)\b/],
  ['done', ['set'], /\b(cant do (another|any more|one more)|(call|calling) it( there)?\b.*\bset|(that was|thats) my last( one| rep)?)\b|(\b(im|and|okay|ok|its|aaand|reps|both|all) (all )?(done|finished|complete)$)|^((ok|okay) )?end (of )?(the |that |this )?set$|\b((set|sets|one)( \w+)? (is |s |are |was )?(done|over|finished|complete|completed|a wrap|down|behind me|taken care of)|(ended|finished|wrapped|completed|got through|knocked out|crushed|smoked|nailed|log|mark|checked off|done with|finished with|through with) (up )?(of )?(the |that |this |my )?(set|one)|thats (the|a|my|it for (the|this|that)) set|thats that|racked|re ?racked|(back )?on the (rack|floor|ground)|(dropped|set|put|laying|dumped) (the |them|it|my )?(dumb ?bells?|weights?|bar|down)?( down)|(weights?|dumb ?bells?|bar)s? (are |is )?(back|down|racked)|to failure|hit failure|tapped out|(start|begin) (the |my |me )?(rest|resting)|rest (time|timer|please|clock)|time to rest|both (arms|sides|legs|hands) (are )?(done|finished)|other sides? (is )?done|did both|(done|finished) (and dusted|lifting)|finito|stick a fork|in the (bag|books|log)|(knocked|got|banged|cranked|ground) (it|that|them|that one|\w+) (out|done)|checked off|called it|squeezed out|(did|hit|got|managed|made|reached|completed|knocked out|cranked out|banged out|ground out|crushed|ended up (with|getting)|gave you|log|mark (it|that)|counted|count was) (only |just |all |about |it |out )*(\d+|${'one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty'})|${'\\d+'} (clean|good|solid|total|each|per|on both|done|finished|reps?|and (done|out|im)))\b/, /\b(almost|nearly|havent|not|more (sets?|reps?)|to go|left|workout|whats|what|how|exercise|next|going to|gonna|lets|can|come on|dont|so far|after this|warm ?ups|(one|first|left|right) (arm|side|leg))\b/],
  ['ready', ['ready', 'rest', 'paused'], /^((ok|okay|alright) )?(start|begin)$|^ready when (you|ya) are$|\bstart (it|me)( up| off)?$|\b((im|i am|yes|yep|yup|okay|all|now|and|feel|got|am|so am i|we are|were|up)( \w+)? ready|^ready|ready (to|for|when) (go|start|lift|roll|rumble|rip|rock|begin|the next|another|next|set|round|number|you)|(start|begin|do|hit|kick) (me|it|the|this|that|my|next|another)( \w+)? ?(set|off|one|up|round|go|countdown|now)|(im|i am|we can|you can|lets|going to|please|and) (starting|start|begin|beginning|going in|going now|go now)|(starting|beginning|going) (now|the set)|lets (go|lift|get (after|started|going|to)|do (this|it)|knock|roll|rock|hit|begin|start|move)|time to (lift|go|work)|lift time|(next|set|round) (set|one|two|three|four|number \w+) (lets go|go|im ready|ready|here)|here (goes|we go|i go)|fire it up|rock and roll|lfg|hit me|(on|under) the (bench|bar)$|in (my|both) hands$|picking (them|it) up|(bench|incline|weights?|equipment|dumb ?bells?|feet|everything|grip)s? (is |s |are )?(set|loaded|planted|in place|ready|good)|dialed in|locked in|strapped in|good to (go|start)|(caught|got) my (breath|wind|grip)|all (set|good|here)|standing by)\b/, /\b(not|arent|almost|nearly|back to|whats|what|how|heavy|light|more (rest|time)|need|home|out the door)\b/],
];

/** What a phrase says, whatever else is in the line, or null. @param {string} t @param {string} at */
function phrase(t, at) {
  if (wordsOf(t).length > 13 || STORY.test(t.replace(TO_COACH, ' ')) || numbersIn(t).length > 2) return null;
  return PHRASES.find(([, when, has, not]) => (!when || when.includes(at)) && has.test(t) && !not?.test(t))?.[0] ?? null;
}

/**
 * type; has: the word or words that carry it; around: what else may be in the line; not: takes it away; when: the moments it means anything in;
 * plain: these words alone are enough; n: a number may be in it, and of what.
 */
const INTENTS = [
  { type: 'undo', when: ['rest', 'checkin'], has: /\b(still (going|lifting|got reps|have reps|on it|in it|doing)|(not|wasnt|didnt mean|didnt say|isnt) (im )?(done|over|finished|through)|got more reps|undo|scratch that|go back|(set|its|it) (is |s )?(not|isnt) (over|done|finished))\b/, around: set('no nope wait not wasnt didnt mean say said still going lifting reps rep left done over finished set sets back undo scratch isnt more some couple finish more hold on up yet through doing'), plain: /\b(set|reps?|undo|didnt mean|still)\b/ },
  { type: 'skiplift', has: /\b(skip|drop|cut|remove|lose|pass on|leave out|take|no more|not doing|dont want|done with|move on|next|off)\b.*\b(exercise|lift|movement|these|this|this one|that one|those|curls?|rows?|squats?|press(es)?|bench|lunges?|raises?|deadlifts?|bridges?|thrusts?|extensions?)\b/, around: set('skip drop cut remove lose pass leave out take no more not doing dont want done move on next onto exercise lift movement curls curl rows row squats squat presses press bench lunges raises deadlifts bridges thrusts extensions something else different feel feeling instead altogether list plan off from wanna want need swap any another other'), not: /\b(rest|break|set|workout|weight|time|whats|what)\b/, plain: /\b(exercise|lift|movement|curls?|rows?|squats?|press(es)?|lunges?|raises?|deadlifts?)\b/, least: 3, sure: /\b(exercise|lift|movement|skip|drop|no more|not doing|dont want|pass on|move on|curls?|rows?|squats?|press(es)?|lunges?|raises?|deadlifts?)\b/ },
  { type: 'finish', has: /\b(end|finish|finished|stop|stopping|quit|done|wrap|wrapping|call it|thats (it|all|enough)|enough|out|leave it|be)\b.*\b(workout|session|today|tonight|day|night|training|here|up)\b|\bcall it( a (day|night))?$/, around: set('end finish finished stop stopping quit done wrap wrapping call up enough out workout session today tonight day night training here leave want need wanna whole early be'), not: /\b(sets?|reps?|exercise|lift|rest|timer|clock|tomorrow)\b/, plain: /\b(workout|session|training|call it|for (today|the day|tonight))\b/, least: 2 },
  { type: 'pause', has: /\b(pause|freeze|hold|stop|step(ping)? (out|away)|brb|be right back|somebodys at|someones at|bathroom|get the door|take a break)\b/, around: set('pause freeze hold stop stopping workout timer clock count everything set rest second sec minute moment min couple few minutes seconds need step stepping out away somebodys someones someone somebody door bathroom water phone brb right back get grab answer quick real take break up while thing thats ringing be'), not: /\b(resting|longer|hold on|counting)\b/, must: /\b(pause|freeze|right back|brb|door|step(ping)? (out|away)|bathroom|break|(workout|timer|clock|everything))\b/, plain: /\b(pause|workout|timer|clock|right back|freeze)\b/ },
  { type: 'resume', when: ['paused'], has: /\b(resume|carry on|continue|keep going|im back|back (now|again|at it)|^back|unpause|pick (it|up)|where we left|ready|lets go|good to go|im (good|fine|ok|okay))\b/, around: set('resume carry on continue keep going back unpause pick up where left off workout set ready go good fine from start again'), plain: /\b(resume|carry on|im back|back (now|at it)|unpause|workout)\b/ },
  { type: 'more', when: ['rest', 'checkin'], has: /\b(more (rest|time)|longer|not (ready|rested|yet|quite)|rest more|(add|extra|bit|little|another)\b.*\b(rest|time|seconds?|minute|sec|min)|still (breathing|resting|winded|gassed|catching|tired|setting|loading)|catch(ing)? my breath|breather|(need|give|gimme|want)\b.*\b(second|sec|minute|min|moment|seconds|minutes)|hold on|hang on|wait|slow down|too (soon|short))\b/, around: set('more rest time longer not ready rested yet quite add extra another second seconds sec minute minutes min moment thirty sixty 30 60 20 10 ten twenty still breathing hard heavy resting winded gassed catching catch breath breather need give gimme want hold hang wait slow down soon short break up time setting loading tired quick few couple before next set im some'), plain: /\b(rest|rested|resting|breath|breathing|breather|break|winded|gassed|longer|not ready|more time)\b/ },
  { type: 'skip', when: ['rest'], has: /\b(skip|end|cut|stop|enough|done|no need|dont need|forget|no more)\b.*\b(rest|resting|break|wait|waiting)\b|\b(go|start|ready|do (it|this))\b.*\b(early|already|right now)\b|\b(rested (up|enough)|enough rest)\b/, around: set('skip end cut stop enough done no need dont forget more rest resting break wait waiting go start ready early already right short feel feeling fine good rested up next set early'), not: /\b(not|longer|more rest)\b/, plain: /\b(rest|resting|rested|break)\b/ },
  { type: 'again', has: /\b(whats|what (is|are|do|am|now|comes|did|does|should|have|weight|lift|exercise|set)|which|wheres?|how (many|much|heavy|longs?)|remind|tell me|read me|are (we|there)|am i|is (it|this|that|there)|do (i|we)|did (we|i)|when do i)\b.*\b(next|weights?|lifts?|exercises?|reps|sets?|doing|up|using|lifting|after|supposed|now|left|coming|at|on|start|end|plan|round|nearly|rest of|last|more|need|started?)\b/, around: set('whats what is are do am does did which how many much heavy long longer where wheres when remind tell read me next weight weights lift lifts lifting exercise exercises reps rep sets set doing do using after before supposed now left remaining to go again coming come comes one ones comes curls rows squats presses press bench deadlifts lunges raises warm rest pounds kilos kgs dumbbell dumbbells should shoulder arms arm legs leg chest back were be we you want need there still any plan workout round start finish finished end ending nearly almost already last final total each side per on at in this time have i got more moving move onto through out of here up another done longs'), not: /\b(yours?|he|she|they|how (do|should|am|is|are|was|did|does)|(doing|did|do) (it|this|that|these|those|them|so|ok|okay|good|well|right|all right|alright|too)|right|too|move your|more to)\b/, plain: /\b(next|after (this|that|these)|coming up|sets?|reps?|weights?|dumb ?bells?|exercises?|lifts?|pounds|workout|round|rest)\b/, allow: /\b(we|you|are we|still|nearly|almost|when)\b/g },
  { type: 'repeat', has: /\b(repeat|say (that|it)|come again|one more time|again|didnt (catch|hear|get)|couldnt (hear|catch|understand)|cant hear|missed (that|what)|pardon|what|huh|sorry)\b/, around: set('repeat say said time come again more time didnt catch hear couldnt understand cant missed pardon what huh sorry you one time'), not: /\b(set|sets|rep|reps|weight|next|lift)\b/, allow: /\b(didnt|cant|you)\b/, least: 1 },
  { type: 'lighter', has: /\b(lighter|lighten|too heavy|too much|heavy|lower|less|drop|down)\b/, allow: /\bwe\b/, around: set('lighter lighten too heavy much lower less drop dropping down weight weights way super need gotta should want next set me these are feels felt feel took take off some step up next time use using bring dumbbells dumbbell go make makes it'), must: /\b(lighter|lighten|too heavy|(its|this is|theyre|these are|felt|feels) heavy$|(way|bit|little|really|pretty|so|super) heavy|(too much|less|lower|drop|dropping|down|take|bring)\b.*\bweights?|weight (down|off))\b/, not: /\b(rest|what|pounds)\b/, plain: /\b(weights?|set|lighter|lighten|heavy for me)\b/ },
  { type: 'heavier', has: /\b(heavier|too light|easy|bump|more weight|up|increase|raise|add)\b/, allow: /\bwe\b/, around: set('heavier too light easy way super bump more weight weights up increase raise add need gotta should want next set give make move moving me these are feels felt some step next time use using dumbbells dumbbell go bring'), must: /\b(heavier|too (light|easy)|more weight|(bump|up|increase|raise|add)\b.*\bweights?|weights? up)\b/, not: /\b(rest|what|pounds)\b/, plain: /\b(weights?|set|heavier)\b/ },
  { type: 'done', when: ['set'], n: 'reps', has: /\b(done|finished|do it for|racked( (it|them|em))?|rerack(ed)?|complete(d)?|through|(its|thats|sets?|all) over|(put|set) (it|them|em|the (weights?|dumb ?bells?|bar)) down|(weights?|dumb ?bells?|bar) (are |is )?down|(theyre|its) down|in the books|thats (it|me|all|the set|a set|a wrap|one|that)|all i(ve)? (got|have|had)|cooked|toast|spent|(im|ran|gassed|all) out|(to|hit|reached) failure|failed|stopped|stopping|had to (stop|put|drop)|(do|did) it|call it|made it|only (did|got|get|do|made)|(just|could only) (did|got|do|get)|got (through )?(it|to)|(\d+|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) (good |clean |solid )?reps)\b/,
    around: set('done finished racked rack it them em rerack reracked complete completed through over put down weights weight dumbbells dumbbell dumb bells bar are theyre books me all got have had cooked toast spent out failure failed stopped stopping stop drop call made only could last rep reps set sets s number good ones when before couldnt more no ran gas fried shot ill will wrap out were up after not another any'),
    not: /\b(going to|gonna|lets|come on|dont|so far|after this|warm ?ups|(one|first|left|right) (arm|side|leg)|we|youre|he|she|they|you|minutes?|seconds?|today|tonight|day|workout|exercise|for the day|almost|nearly|havent|didnt|when|until|if|what|more to|not|isnt|to go|left to|over (there|here))\b/, plain: /\b(set|sets|reps?|rack(ed)?|rerack(ed)?|weights?|dumb ?bells?|bar|failure)\b/, least: 1 },
  { type: 'ready', when: ['ready', 'rest', 'paused'], has: /\b(ready|(all|im|am|were|are) (all )?set|good to go|(lets|let me) (go|do|get|start|begin|roll|hit|rock)|here we go|go( ahead| now| time)?$|(start|begin)( the| my| this| a)?( next| last| first)? (set|one|workout|lift|round|timer|clock|it)|set me off|bring (it )?on|bring on|hit it|send it|loaded|locked in|warmed up|in (position|place)|here we go|count me in)\b/,
    around: set('ready set good lets start starting begin roll rolling rock hit off bring send loaded locked warmed warm up in position place here count next one another more round set sets workout weights weight dumbbells dumbbell dumb bells bar bench plates plate switched changed loaded grip hands feet back down lying am are get getting started time first do when go ahead changed all everything last second third again'),
    not: /\b(there we|go on|it down|sit|not|arent|you|everybody|everyone|anyone|when|if|almost|nearly|getting ready|until|before|is (it|he|she)|are you|are we|rest|back to|out|home|kids?)\b/, plain: /\b(sets?|weights?|dumb ?bells?|bar|bench|plates?|grip|workout|lift|another one|next one|set me off|count me in|warmed up)\b/ },
];

/** Reps or reps left, said around a number: "pretty sure it was nine", "could have squeezed out two more". */
const LEFT = /\b(left|more|in (me|the tank|reserve)|extra|to spare)\b/;
const COUNT_AROUND = set('meant managed say each arm per side want solid plus half call somewhere around lost exactly ended getting squeezed out time this that total arms sides both reps rep it was were counted count pretty sure looks good ones clean only made hit did done stopped number total nine');
const LEFT_AROUND = set('tops still rir had another probably given you clean easy put felt feels like reckon gotten form pushed under in there id say said left more in me the tank reserve extra spare squeezed squeeze out done couldve could have couldnt another before failed failure most reps rep good would maybe had');

/** Said of what they did, so a small number is a count: "got two", "stopped at three". */
const DID = /\b(did|got|made|managed|hit|stopped|counted|ended|only|just|reps?)\b/;
/** Only a guess at a number: "about two", "I think maybe three", "at least two". */
const HEDGED = /^((i|id|um|uh|well|oh|yeah|like|about|maybe|probably|say|think|guess|around|at|least|it|was|or|so|just|for|sure|honestly|a) )*(\d|one|two|three|four)( (maybe|probably|i think|i guess|or so|ish|at least|for sure|honestly))?$/;
/** What was left, told as a story about somebody else. */
const STORY_LEFT = /\b(he|she|they|we|minutes?|seconds?|sets?|exercises?)\b/;
const digitsIn = (t) => t.replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\b/g, '2');

/** A question, or about somebody else: a number in it is not what they did. */
const ASKING = /^(is|are|was|did (you|we|he|she|they|it|that|i)|do|does|can|you|we|he|she|they)\b/;
const wordsOf = (t) => t.split(' ').filter(Boolean);
const outside = (t, around) => wordsOf(t).filter((w) => !LOOSE.has(w) && !around.has(w) && !NUMBER.test(w));

/** "Two sets", "set three": a number of sets, never of reps. */
const WHICH = new RegExp(`\\b(${COUNT}) (more )?(sets?|rounds?)\\b|\\b(sets?|rounds?) (number )?(${COUNT})\\b(?! reps?)`, 'g');
/** The number in a line, when it holds exactly one; "a couple" is two. */
export function only(t0) {
  const t = t0.replace(WHICH, ' ');
  const found = numbersIn(t.replace(/\b(that|this|last|next|the|first|other|another|good|nice|great|solid|clean|tough|hard|rough|bad|easy|heavy|big|long|fun|ugly) one\b/g, ' ').replace(/\bone more time\b/g, ' ').replace(/\ba couple( of)?\b/g, ' two ').replace(/\b(none|nothing)\b/g, ' '));
  if (found.length === 2 && /\bone\b/.test(t) && found.includes(1)) return found.find((n) => n !== 1) ?? null; // "seven, and that was one heavy set"
  return found.length === 1 ? found[0] : null;
}

/** "Stop", however often and however loud: everything waits. It can be taken back with a word, a workout ended by mistake can't as easily. */
export const STOP = /^(?=.*\b(stop|halt|whoa)\b)((oh|ok|okay|no|nope|just|please|now|hey|whoa|argh|right|halt|everything|it|all|there|here|stop|make|that|thats|enough|for|a|sec|second|moment|minute|god|wait|hold on|i|want|to|need|must|have|(the|this|my) set) )*(stop|halt|whoa|please|now|it|(the|this|my) set|all|there|everything|right|here|that|second|sec|moment|minute|enough)$/;

/** Another lift in this one's place: never the same as leaving it out. */
const SWAP = /\b(swap|switch|trade)\b.*\b(exercises?|lifts?|movements?|this|that|it|one|curls?|rows?|squats?|press(es)?|bench|lunges?|raises?|deadlifts?|bridges?|thrusts?|extensions?)\b|\b(a different|another|the other) (exercise|lift|movement)\b/;
const SWAP_AROUND = set('swap swapping switch switching trade out for with this that these it one exercise exercises lift lifts movement curl curls row rows squat squats press presses bench lunge lunges raise raises deadlift deadlifts bridge bridges thrust thrusts extension extensions a an the other another different something else instead do give me show want to like need lets can could we you i get got');

/**
 * What a line says to a trainer at this moment, or null.
 * @param {string} text @param {'ready'|'set'|'rest'|'checkin'|'paused'} at
 * @returns {{type: string, reps?: number, rir?: number, n?: number, weight?: number, plain: boolean}|null}
 */
export function plainTalk(text, at) {
  const t = normal(text);
  const n = wordsOf(t).length;
  if (STOP.test(t)) return { type: 'pause', plain: true };
  if (!n || n > 14 || HOW_MANY_BELLS.test(t)) return null;
  if (SWAP.test(t) && !NOT.test(t) && !outside(t, SWAP_AROUND).length) return { type: 'swap', plain: /\b(exercises?|lifts?|movements?)\b/.test(t) };
  for (const i of INTENTS) {
    if (i.when && !i.when.includes(at)) continue;
    if (n < (i.least ?? 1) || !i.has.test(t) || (i.must && !i.must.test(t)) || (i.sure && !i.sure.test(t)) || i.not?.test(t)) continue;
    if (NOT.test(i.allow ? t.replace(i.allow, ' ') : t) && !['undo', 'more', 'skiplift', 'finish', 'repeat', 'done', 'ready', 'skip'].includes(i.type)) continue;
    if (outside(t, i.around).length) continue;
    const count = numbersIn(t.replace(WHICH, ' ').replace(/\b(that|this|last|next|the|first|other|another|with) one\b/g, ' '));
    if (count.length && !i.n && !['more', 'again', 'pause'].includes(i.type)) continue; // a number in it: heard.js reads those
    if (count.length > 1) continue;
    const reps = i.n && count.length && count[0] >= 1 && count[0] <= 50 && Number.isInteger(count[0]) ? count[0] : null;
    if (i.n && LEFT.test(t) && reps !== null) continue; // "two left": what was left, not what was done
    return { type: i.type, ...(reps !== null && { reps }), plain: i.plain ? i.plain.test(t) : false };
  }
  const step = /^(?:(?:ok|okay|lets|can we|we can|i can|you can|please|maybe|just) )*(?:go|going|move|bump|bump it|take it|come|drop) (up|down) (?:by )?(?:\d+|two|five|ten)$/.exec(t); // five more pounds, never five reps
  if (step && at !== 'set') return { type: step[1] === 'up' ? 'heavier' : 'lighter', plain: true };
  const by = phrase(t, at);
  if (by === 'ready' && /^((so|and|ok|okay|wait|hang on) )*(do|should|shall|when do|what do) i\b/.test(t)) return null; // "do I do the curls now or later": asked, not begun
  const c = ASKING.test(t) ? null : only(t); // "did you get nine"
  if ((at === 'rest' || at === 'checkin') && c !== null && c <= 50) {
    if (/\b(rir|short of failure|away from failure|on the table|still in (me|there)|would have failed|before (failing|failure)|more (tops|easy|clean|if|and id|good|with|i|reps?)|another \d+|extra)\b/.test(digitsIn(t)) && !STORY_LEFT.test(t)) return { type: 'log', rir: Math.min(4, c), plain: true };
  }
  if (by && !(c !== null && /\bleft\b/.test(t) && by !== 'again')) {
    const reps = by === 'done' && c >= 1 && c <= 50 && Number.isInteger(c) ? c : null;
    if ((c === null && !(by === 'done' && numbersIn(t.replace(WHICH, ' ')).length > 1)) || (c !== null && by === 'done') || ['more', 'again', 'ready', 'skiplift', 'pause'].includes(by)) return { type: by, ...(reps !== null && { reps }), plain: true, loose: true };
  }
  if (at === 'rest' || at === 'checkin') {
    const few = c !== null && c <= 4 && !/\breps?\b/.test(t); // "about two" answers how many more, which is what the coach just asked: never two reps
    if (few && !LEFT.test(t) && /\bcould(ve| have)\b/.test(t) && !outside(t, LEFT_AROUND).length) return { type: 'log', rir: c, plain: true };
    if (few && !LEFT.test(t) && !DID.test(t)) return n > 1 && HEDGED.test(t.replace(/\b(a couple|couple)\b/g, 'two')) ? { type: 'number', n: c, plain: false } : null;
    if (/\b(to go|(up|down|add|by) (\d+|\w+))\b/.test(t.replace(/\bended up\b/g, 'ended')) || (c > 5 && /^(\w+ )?(\w+ )?(more|extra)$/.test(t))) return null; // "one more to go", "go up five", "ten more"
    if (c !== null && LEFT.test(t) && !outside(t, LEFT_AROUND).length && c <= 50) return { type: 'log', rir: Math.min(4, c), plain: /\b(left|in me|in the tank|reserve|reps?|failed|failure|squeezed|could)\b/.test(t) };
    if (c !== null && n > 1 && Number.isInteger(c) && c >= 1 && c <= 50 && !outside(t.replace(/\bended up\b/g, 'ended'), COUNT_AROUND).length) return { type: 'log', reps: c, plain: /\breps?\b/.test(t) };
  }
  return null;
}

/** A line that is about the number of pounds. */
const POUNDS = /\b(pounds?|lbs?|pounders?|\d+s|weight)\b/;
const WEIGHT_AROUND = set('grabbing bump drop take rather should switched swap pair write down up move pounds pound lbs lb set make use using want grabbed grab ones pounders from on instead go put switch change weight weights dumbbells dumbbell each hand side next sets stay stick start starting here out rest of the way');
/** "I grabbed the 25 pound ones, I'll use those from now on": @returns {number|null} */
export function plainWeight(text) {
  const t = normal(text);
  const c = only(t);
  if (c !== null && c <= 15 && /\b(bump|add|up|down|more|less|drop|knock|take)\b/.test(t) && !/\bto\b/.test(t)) return null; // five more, not five
  return c !== null && c >= 3 && POUNDS.test(t) && !outside(t, WEIGHT_AROUND).length ? c : null;
}

/** Does the line name the set, the weights or the workout? "Set it down" is no set. */
export const namesLifting = (text) => GYM.test(normal(text).replace(/\bset (it|them|that|this|down|up|the|a|my)\b/g, ' '));
/** Somebody else's business, or said to somebody. */
export const elsewhere = (text) => STORY.test(normal(text).replace(TO_COACH, ' '));

/** Yes and no, as people say them: the whole line, so "yes good boy" and "no it shouldn't" are neither. @returns {'yes'|'no'|null} */
export function yesNo(text) {
  const t = normal(text);
  if (!t || wordsOf(t).length > 9 || wordsOf(t).some((w) => !ANSWER.has(w))) return null;
  if (/\bdidnt miss\b/.test(t)) return 'yes';
  if (/\b(no|nope|nah|not|almost|didnt|missed|short|negative|couldnt|afraid|unfortunately|lost)\b/.test(t)) return 'no';
  return /^((oh|ok|okay|well|so) )*(yes|yeah|yep|yup|sure|i did|did|got|all|every|correct|right|(it|that) was|for you|to you|you bet|of course|definitely|absolutely|mhm|affirmative|full set|nailed|hit|hundred percent|uh huh|didnt miss)\b/.test(t) ? 'yes' : null;
}
const ANSWER = set(`lot full whole thing there came up couldnt them afraid had stop early failed before end unfortunately way close even make lost nailed affirmative hundred percent hit one yes yeah yep yup sure no nope nah not quite really almost i did didnt do hit hits got get have had made make them em it that was is for to you your coach sir maam all of every each one last two few couple the a rep reps single missed miss
  short by finish finished correct right uh huh bet course definitely absolutely mhm negative but thanks thank ok okay oh well so this time my yours meant`);

/** Everything a line can be told to do here: the short commands first (heard.js), as long as nothing else is in the line, then plain talk. */
export function meantFor(said0, at) {
  const text = said0.replace(/\bwraps\b/gi, 'reps').replace(/\b(the|that|this|my) sat\b/gi, '$1 set'); // as recognisers write them
  const t = normal(text);
  const n = wordsOf(t).length;
  const word = parseHeard(text);
  if (at === 'paused' ? word?.type === 'words' : ['back', 'words'].includes(word?.type)) return { ...word, plain: true }; // the words the screen teaches, whole: before anything longer they may be a piece of
  const plain = GYM.test(t);
  if (/\bdid it at\b/.test(t)) return null; // that is a time
  const said = plainTalk(text, at);
  if (said) return said;
  const lb = plainWeight(text);
  const cmd = lb !== null ? { type: 'weight', weight: lb } : parseHeard(text);
  if (!cmd) return null;
  if (n <= 3 && ((cmd.type === 'done' && at === 'rest') || (cmd.type === 'ready' && at === 'set'))) return { ...cmd, plain: false }; // closes what is being put right; the count again
  if (['done', 'ready'].includes(cmd.type)) return null; // those are read above, word by word: here "done" may be anywhere in the line
  if (cmd.type === 'lighter' && !/\b(heavy|light(er)?|weights?)\b/.test(t)) return null; // "drop it"
  if (['log', 'number', 'unclear'].includes(cmd.type) && ASKING.test(t)) return null;
  if (['log', 'number'].includes(cmd.type) && outside(t, cmd.rir != null ? new Set([...LEFT_AROUND, ...COUNT_AROUND]) : COUNT_AROUND).length && !(cmd.fix && n <= 6 && !outside(t.replace(/^(no|not|nope|sorry|wait|i mean)( \d+| \w+teen)?\b/, ' '), COUNT_AROUND).length)) return null;
  return { ...cmd, plain };
}

/** Is somebody else talking about lifting: a class on the TV, a friend asking about reps? @param {string} text */
export const gymTalk = (text) => GYM.test(normal(text));

/** Hardly said about anything but lifting. */
const SURELY = /\b(sets|reps?|this set|dumb ?bells?|bar ?bells?|lifting|exercises?|workouts?|warm ?ups?|curls?|squats?|deadlifts?|lunges?|tempo|range of motion|biceps?|triceps?|pecs?|lats?|delts?|glutes?|quads?|hamstrings?|calves|abs|forearms?|to failure|soreness|bench press(es)?|creatine|cardio|heavier|lighter|muscles?)\b/;
/** A line with one of these is likelier about the rest of life, whatever else is in it. */
const LIFE = /\b(sister|brother|mom|mum|dad|wife|husband|son|daughter|kids?|friends?|neighbou?rs?|jobs?|(at|from|after|for) work|boss|office|team|budget|tax(es)?|bank|accounts?|bills?|pay|paid|money|rent|lease|cards?|passwords?|appointments?|doctors?|surgery|results|meetings?|interview|dinner|lunch|party|shop|store|school|class|car|drive|driving|wheel|phone|calls?|called|email|text|divorce|ex|trip|flight|vacation|house|door|kitchen|lawyer|court|insurance|offer|(my|a) raise|note)\b/;
/** Something about the body, as one says it to whoever is helping. */
const FEELS = /\b(my|both|left|right) (\w+ )?(chest|shoulders?|core|elbows?|wrists?|knees?|hips?|back|spine|neck|heels?|feet|foot|arms?|legs?|grip|hands?|form)\b.*\b(tight|sore|tired|stiff|numb|shak(y|ing)|weak|burn(s|ing|ed)?|round(ing|ed)?|flar(e|ing)|arch(ing|ed)?|bent|straight|tucked|slipp(y|ing)|giv(es|ing) out|cramp(s|ing|ed)?|wobbl(y|ing)|feels? (it|off|good|fine|weird|better|worse))\b/;
/** The body, the lift or the training: what a person asks a trainer about. */
const LIFTING = /\b(sets?|reps?|weights?|dumb ?bells?|bar|bench|rack|lifts?|lifting|exercises?|workouts?|warm ?up|curls?|rows?|squats?|press(es|ing)?|deadlifts?|lunges?|raises?|grip|form|tempo|range of motion|muscles?|biceps?|triceps?|chest|pecs?|lats?|delts?|shoulders?|glutes?|quads?|hamstrings?|calves|core|abs|elbows?|wrists?|knees?|hips?|back|spine|neck|heels?|feet|forearms?|sore|soreness|tired|fatigue|burn(ing)?|pump|breath(e|ing)?|recover(y|ed)?|rest(ing)?|days? off|failure|strength|strong(er)?|weak(er)?|arms?|legs?|smoother|stretch|heavier|lighter|heavy|train(ing)?|cardio|protein|rode|ride|ran|run|sleep|slept|dizzy|cramp(s|ing|ed)?|shaking|creatine|supplements?|diet|eat|belly|surgery|joints?|body|results|progress|slow(er|ly)?|lower(ing)?|hands?|sides?|standing|sitting)\b/;
/** Said as one says it to somebody who is helping: a question, or something about me or what is in my hands. */
const TO_YOU = /^((ok|okay|so|hey|and|um|well|alright|oh|now|yeah|also|but) )*(what|whats|which|why|how|hows|when|where|should|can|could|do|does|did|is|are|am|will|would|was|have) \b/;
const MINE = /\b(i|im|ive|ill|id|my|me|this|these|that|it)\b/;
const OTHERS = /\b(he|she|they|hes|shes|theyre|his|her|their|him|we|our|mom|dad|honey|babe|guys|everybody|everyone|kids?)\b/;

/** Does it sound like something said to a trainer: about my body, this lift or the training? @param {string} text */
export function aboutLifting(text) {
  const t = normal(text);
  const n = wordsOf(t).length;
  return n >= 3 && n <= 40 && LIFTING.test(t) && (TO_YOU.test(t) || MINE.test(t)) && !OTHERS.test(t);
}

/** Likelier about the rest of life than about this workout. @param {string} text */
export const aboutLife = (text) => LIFE.test(normal(text));

/** So clearly about lifting that nobody has to be asked: "my back is on the lease" has the words too. @param {string} text */
export function surelyLifting(text) {
  const t = normal(text);
  return aboutLifting(text) && !LIFE.test(t) && (SURELY.test(t) || FEELS.test(t) || TO_YOU.test(t));
}

/** The same where nobody weighs who a line is for (the phone): whole lines only, so a remark about a lift stays one. */
export function wholeLine(text, at) {
  const cmd = meantFor(text, at);
  return cmd?.loose ? null : cmd;
}
