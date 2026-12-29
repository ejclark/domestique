/**
 * Who a line is for, when nobody has to be called by name (ADR 0100). The laptop's microphone hears the lifter, whoever is with
 * them, their calls, a TV and the coach's own voice. A trainer in that room goes by three things, and so does this:
 *
 *   the words    a whole line that means something now ("racked it", "two left"), never a word found inside a sentence (plain-talk.js)
 *   the moment   "done" in a set that has run its time, "ready" when a lift waits for it, a number when one was asked for
 *   the room     has there been other talk in the last three quarters of a minute? In a quiet room a plain word is taken as it comes. With talk around,
 *                the same word is asked about first, in four words: "Was that for me?" Yes, or the same thing again, and it counts.
 *
 * Nothing that isn't for the coach is kept, sent or acted on. "Coach" before a line still settles it at once; no screen or line asks for it.
 */
import { MIN_CONFIDENCE, normal, isDialogue } from '../talk.js';
import { speechMs } from '../director.js';
import { NAME_MS, afterName, alarm } from './buddy-name.js';
import { UNWELL_ASK, aboutApp, danger, hitThem, mayBeDanger, onlyHard, overThem, overYou, ruledOut, stuckWay } from './buddy-safety.js';
import { hardIn } from './finish/hard.js';
import { sayGreat, sayHurt } from './hurt.js';
import { isFeedback, isOffDay, numbersIn, parseHeard, usualIn } from './heard.js';
import { aboutLife, aboutLifting, elsewhere, gymTalk, meantFor, namesLifting, only, surelyLifting, yesNo } from './plain-talk.js';
import { unhappy } from './note.js';
import { notCountedIn } from './not-counted.js';
import { isPrivate } from './private.js';
import { setMs } from './session.js';
import { TO_WHOM } from './to-whom.js';
import { scoreOf } from './to-whom-score.js';

/** Every kind of line that can begin a set: after a call for help each waits for "I'm fine". */
const STARTS = ['ready', 'skip', 'next', 'nextset', 'resume', 'done'];

/** Other talk counts as going on for this long after its last words: one side of a phone call leaves gaps this wide. */
export const ROOM_MS = 45000;
/** Somebody was talking this lately: they may start again any moment, so words that could be for anyone are asked about. */
const COMPANY_MS = 600000;
/** This many words of it, or the room is quiet: "ow", "come on" and counting out loud are nobody's conversation. */
const ROOM_WORDS = 4;
export const ASK_LINE = 'Was that for me?';
/** Asked instead when just one thing is due and the words were new. */
const DUE_LINES = { done: 'Set done?', ready: 'Ready to go?' };
/** With nobody else about, it can only have been for the coach: what isn't sure is what they meant. */
const QUIET_LINES = { ...DUE_LINES, skip: 'Skip the rest?', skiplift: 'Drop that lift?', pause: 'Pause?', chat: 'Was that for me?' };
/** "Back", in the middle of a set. */
const BACK_LINE = 'Back to the rest?';
/** This long into a set the first reps may be in (ms, our own number). */
const BEGUN_MS = 15000;
/** The question may have to wait for the line the coach is saying. */
const UNSAID_MS = 12000;
const ASKED = /^(Was that for me|Set done|Ready to go|Skip the rest|Drop that lift|Pause|Back to the rest)\b.*\?$|(Was that you|Did something hurt)\?$/;
/** A yes to that question: short, and nothing else in it. */
const CLEAN_YES = /^((oh|uh|um|ok|okay|sorry) )?(yes|yeah|yep|yup|yes it (was|is)|(it|that) was|sure( was)?|mhm|uh huh|for you)( (it was|it is|that was|for you|coach|please|sir|maam|yes|yeah|yep|done|ready|im (done|ready)))?$/;
/** To "Was that you?" and "Did something hurt?": whatever begins like a yes. */
const HURT_YES = /^((oh|ah|ow|um|uh|i think|god) )*((yes|yeah|yep|yup|yea|aye|mhm|uh huh)( (yes|yeah|me|it (did|does|was|is|hurts?)( me)?|(that|it) was( me)?|i (did|am|do|think so)|my( \w+)+|help( me)?|please|a (bit|little)|sharp|bad|really|still|sure))*|((it|that) was |thats )me|it (did|does|hurts?)|i (did|think so)|so|a (bit|little)|(please )?help( me)?( please)?)$/;
/** That long after the question for a yes, or for the same thing said again. */
export const YES_MS = 5000;
/** Nobody said yes: it isn't asked again for this long, unless they say the same thing again at once. */
export const ASK_AGAIN_MS = 12000;
/** "Did something hurt?" with the count stopped: long enough to put the weights down first, ms (our own number). */
export const HURT_WAIT_MS = 10000;
/** Where silence may be the sign itself: the count stays where it is until they answer. */
const SERIOUS = ['unwell', 'stuck'];
/** The whole of a line that says nothing is wrong. A "no" with anything else in it ("no air", "no, it's getting worse") is no answer, nor is "don't carry on". */
const ALL_FINE = /^((no|nope|nah|yes|yeah|yep) )?(all good|carry on|keep going|go on|continue|resume|(im|i am|im all|i feel|its|it is|its all)( totally| all| completely| really| just)? (fine|good|ok|okay|alright|all right)|false alarm|never ?mind|not me|(that|it) wasnt me|(that|it) was (just )?the (tv|radio|television))( (carry on|keep going|go on|continue|im (fine|good|ok|okay)|thanks|please|coach))*$|^((no|nope|nah|yes|yeah|yep|ok|okay|oh|sorry|but|coach) )*((im|i am|i feel)( (all|totally|completely|really|just))? (fine|good|ok|okay|alright|all right)|all good)( (now|again|to go|thanks|thank you|sorry|coach|lets go|carry on))*$|^((no|nope|nah|sorry|im|i am|i was|that was|only|just) )*(kidding|joking)( (around|coach|sorry))*$/;
const PLAIN_NO = /^(no|nope|nah)( coach)?$/;
/** "Oh no." "Ugh, no." That is no answer to "did something hurt?" */
const CRY = /\b(oh+|ah+|ow+|ouch|ugh|uh|um|god|argh|aw+)\b/i;
/** Asked whether something hurt: "stop" is a yes to the set being over, and "wait" keeps it standing still until they say so. */
const STOP_IT = /\b(stop|stopping|quit|quitting|(im|i am|i think im) (done|finished|through|out)|cant (continue|go on|carry on|keep going|do (it|this|that|any ?more|another)))\b/;
const DONT_STOP = /\b(dont|do not|never|cant|wont|no need to|not) (stop|stopping|quit|quitting)\b/;
/** "Did something hurt?" "No, just tired." The whole of it is an all-clear: "no, it's not fine" and "no, only when I press" begin the same way. */
const NO_HARM = /^((no|nope|nah) )?(nothing( hurts?)?|nothings? (is )?wrong|no pain|not at all|just kidding|everything(s| is) (fine|good|okay|ok)|(no )?thanks im (fine|good)|dont worry( im (fine|good|okay|ok))?|were (fine|good))$|^(no|nope|nah) (?!(good|okay|ok|alright|bad)$)(no|nope|nah|(its |it is |it was |that was |thats |im |i am )?(just |only |all |totally )?(nothing( hurts?)?|not (hurt|really|me|bad)|fine|good|okay|ok|alright|tired|heavy|hard|warm|sweaty|(it|that) (didnt|doesnt)( hurt)?|(a |the )?(joke|tv|radio|television|burn)))$/;
/** Said to nobody as the count goes on again: no second thought about the pain. */
const ON_WITH_IT = /^(okay|ok|right|good|great|cool|thanks|thank you|sure|alright|lets go|here we go|go|go go|come on|push|back to it|(one|two|three) more|last one|almost( there)?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d+)$/;
/** An answer goes on for this long after the count went on: a microphone cuts a sentence in two, and some answer late. ms after an all-clear, and after nobody said anything. */
const LATE = { clear: 10000, silence: 15000 };
/** With other talk about, what may answer "did something hurt?": a short line about oneself, a shorter one of doubt or a stop, or little more than a part of the body. @param {string} n */
const mayAnswer = (n) => [
  [6, /\b(i|im|ive|my|me|cant)\b/],
  [4, /\b(dont|not|no|nope|nah|actually|yes|yeah|yep|yup|uh|um|ow|ouch|argh|god|jeez|shit|damn|crap|maybe|kinda|kind of|sort of|sorta|a (bit|little)|think|guess|dunno|stop|enough|quit|wait|hold|hang|pause|break|rest|down|minute|moment|second|sec|bad|worse|wrong|off|weird|funny|still|hurts?|hurting|ah|oh|ugh|mhm|mm|hmm|it (does|did))\b/],
  [3, /\b(sharp|sore|dizzy|sick|pop|popped|pulled|pinch\w*|twinge\w*|tweak\w*|sting\w*|burn\w*|numb|tight|cramp\w*|slip\w*|gone|went|shoulders?|back|spine|knees?|elbows?|wrists?|necks?|chest|hips?|arms?|legs?|ankles?|heads?|hands?|ribs?|side|heart|breath\w*)\b/],
].some(([most, words]) => n.split(' ').length <= most && words.test(n));
/** An all-clear this soon after a word of doubt is the other half of it: "I can't | carry on". ms. */
const HALF_MS = 3000;
/** What may be done all the same while it stands still and is asked: nothing here sets the count going. */
const STILL_TAKES = ['done', 'log', 'skip', 'skiplift', 'swap', 'note'];
const GO_ON_LINE = 'Take your time. Say carry on when you want to go on.';
/** To an answer that is neither yes nor no: it stands still, and asks once more. No word in it that could be the answer: theirs, said over it, would pass for the echo. */
export const HOLDING_LINE = "I'm holding here. Was that you?";
const HOLD_STILL = /\b(wait|pause|hold on|hold it|hang on|minute|moment|second|sec)\b/;
/** The word the coach and the screen offer: it counts beside a TV too. */
const TAUGHT_ON = /^((no|nope|nah|yes|yeah|yep) )?carry on( please| coach)?$/;
/** Alone, the same thing said again is the yes for this long after it was asked about, the question over or not. */
const SAME_AGAIN_MS = 45000;
/** "And why is that?", "what about tomorrow". */
const GOES_ON = /^(and|but|so|because|why|really|what about|how about|are you sure|for how long|how long|how many|which one|like what|okay but|then what)\b/;
/** What people want different next time. */
const CHANGES = /\b(rests?|weights?|sets?|reps?|lifts?|coach|voice|app|screen|music|louder|quieter|longer|shorter|slower|faster|heavier|lighter|harder|easier|more|less|fewer|start|order|swap|time)\b/;
/** After an answer of the coach's, a line that goes on from it is more of the same talk. */
const TALK_MS = 8000;
/** "Anything to change next time?": this long to say what, in a quiet room. */
const WRAP_TALK_MS = 20000;
/** Other talk that sounds like a workout makes even plain words doubtful for this long. */
const ALIKE_MS = 60000;
/** With talk around, only what follows this closely is still the same thought. */
const GOING_ON_MS = 1200;
/** This many more reps than were asked for, and it was likelier somebody else's number. */
const FAR_OVER = 5;
/** The coach's own words can come back this long after it stopped. */
const TAIL_MS = 1200;
/** Its question, back word for word, may take longer: taken for a yes it would end a set. */
const WHOLE_TAIL_MS = 2000;
/** After the coach's question, an answer in the question's own words can begin this soon. */
const ANSWER_GAP_MS = 200;
/** A question, or as good as one. */
const ASKS = /^(\w+ )?(what|whats|why|how|hows|when|where|which|should|can|could|do|does|is|are|am|will|would)\b/;
/** Half a set: before that, a "done" is asked about in any room. */
export const HALF = 0.5;
/** "I only got five": it was meant to end there. */
const GOT = /\b(only|just|got|did|could|managed|made|stopped)\b/;
/** Says it is over, in so many words. */
const SAYS_DONE = /\b(done|finished|through|complete)\b/;
/** "Ready", and nothing else, to "anything hurting?": it is for the coach, and no answer (hurt-ask.js eager). */
const SAYS_GO = /^(im |i am |ok |okay )*(ready|lets go|start)$/;
/** "Put the weights down": a class says that too. */
const BIDS = /^((good|great|okay|ok|and|now|alright) )*(put|set|drop|bring|rack)\b/;
/** A line scoring this much sounds like that, said to a trainer (to-whom.js), and is asked about. Each question nobody takes up adds to it: this room's talk sounds like that. */
const SOUNDS_LIKE = { talk: 1.3, done: -0.5, ready: 0, hurt: 0.3, stuck: 0.2, stop: 0.6 };
const NOBODYS = 0.7;
/** Asking what comes next, whoever else is talking: about 1 in 200 of others' lines scores this, and all it does is say the next set. */
const ASKS_NEXT = 1.3;
/** What a wrong guess costs little: said again, shown, or a little more rest. */
const LIGHT = ['again', 'repeat', 'show', 'options', 'fixset', 'more-on-it', 'known', 'gotit', 'recount', 'countoff', 'slower', 'faster', 'chat', 'down', 'same', 'more', 'closer', 'further', 'pounds', 'reps', 'view'];

/** Said to nobody in particular unless something was asked: never wondered about. */
const SETTLED = ['yes', 'no', 'quiet', 'done', 'number'];

/** Words with every number as digits: the coach says "15", and the recogniser may write "fifteen". */
const asDigits = (text) => normal(text).replace(/\byoure\b/g, 'you are').split(' ').filter(Boolean).map((w) => String(numbersIn(w)[0] ?? w));

/**
 * Where in the coach's line these words begin, or -1: in its order, a word here and there left out, and of three or more one in four misheard.
 * @param {string[]} line @param {string[]} said
 */
function startsIn(line, said) {
  let best = { n: 0, at: -1 };
  for (let i = 0; i < line.length; i += 1) {
    let n = 0;
    let j = i;
    for (const w of said) { const k = line.slice(j, n ? j + 3 : j + 1).indexOf(w); if (k >= 0) { n += 1; j += k + 1; } }
    if (n > best.n) best = { n, at: i };
  }
  return best.n / said.length >= (said.length < 3 ? 1 : 0.75) ? best.at : -1;
}

/** Methods of Buddy; `this` is the buddy. */
export const room = {
  /** Talk that wasn't for the coach. Only when, and how many words: what was said is not kept. */
  overheard(text, t, most = Infinity, asked = false) {
    if (gymTalk(text) || ['done', 'ready', 'log', 'number'].includes(meantFor(text, this.session.phase)?.type)) this.alikes = [...(this.alikes ?? []).filter((x) => t - x < ALIKE_MS), t];
    this.others = [...(this.others ?? []).filter((o) => t - o.t < ROOM_MS), { t, asked, n: Math.min(most, normal(text).split(' ').filter((w) => !/^\d+$/.test(w)).length) }];
  },

  /** Is somebody else being talked to, or a TV on? Two lines of it, or a long one. @param {boolean} [sure] without the lines it asked about */
  busy(t, sure = false) {
    const near = (this.others ?? []).filter((o) => t - o.t < ROOM_MS && !(sure && o.asked));
    const words = near.reduce((n, o) => n + o.n, 0);
    return words >= ROOM_WORDS * (near.length > 1 ? 1 : 2);
  },

  /** Three lines of it make a conversation: that somebody is about. */
  conversation(t) {
    const near = (this.others ?? []).filter((o) => t - o.t < ROOM_MS);
    return near.length > 2 && near.reduce((n, o) => n + o.n, 0) >= 12;
  },

  /** Is the other talk about lifting, or full of the coach's own words: a class on the TV, somebody asking about reps? One such line can be chance. */
  soundsAlike(t) {
    return (this.alikes ?? []).filter((x) => t - x < ALIKE_MS).length > 1;
  },

  /** What moment it is, for the words that mean something only then. */
  moment() {
    const { phase, stillFrom } = this.session;
    return stillFrom !== null || (this.paused && phase !== 'set') ? 'paused' : phase;
  },

  /** What a line says at this moment; paused, what gets it going again first. */
  readsAs(text) {
    const at = this.moment();
    if (at === 'paused' && /^(ok |okay )?(finish|end)$/.test(normal(text))) return { type: 'finish', plain: true }; // the word on the screen
    return meantFor(text, at) ?? (at === 'paused' ? meantFor(text, this.session.phase) : null);
  },

  /** Has the set run its course: by the count on the screen, or by the clock where nothing counts? Then a "done" is theirs, whoever else is talking. */
  setIsDue(t, share = this.soundsAlike(t) ? 1 : 0.8) {
    const { step, i, setAt } = this.session;
    if (this.through === i) return true;
    const got = this.counting() ? this.session.reached?.(0) : null;
    if (got != null) return got >= step.reps * (step.side ? 2 : 1) * Math.min(share, 0.9);
    return t - (setAt ?? this.setAt) >= (this.session.getIn?.(step) ?? 0) * 1000 + setMs(step) * share;
  },

  /**
   * The coach's own words, back from the speakers? Every run of them counts, unless it was heard before the coach had got that far, or
   * clearly after it had finished. @param {number} from when the line began to come in
   */
  ownVoice(text, over, t, from = t, seen = false) {
    const said = asDigits(text);
    if (!said.length) return false;
    return this.echo.lines.some((l) => {
      const line = asDigits(l.words.join(' '));
      const at = startsIn(line, said);
      if (at < 0) return false;
      if (said.length > 5) return true; // six words of it in a row: nobody says that by chance
      const whole = speechMs(l.words.join(' '));
      const end = l.cutAt ?? l.at + whole;
      if (seen && from > end + ANSWER_GAP_MS && said.length < line.length && !/^(ready to|to go)$/.test(said.join(' ')) && normal(this.wondering()?.line ?? '') === l.words.join(' ')) return false; // "Set done?" "Done." All of its words are the question coming back
      if (seen && said.length === line.length && ASKED.test(this.wondering()?.line ?? '') && from <= end + WHOLE_TAIL_MS && normal(this.wondering().line) === l.words.join(' ')) return true;
      if (from > end + TAIL_MS || (!over && from > end + 300 && this.offered(normal(text)))) return false; // just taught that very word, and here it is
      return from >= l.at + 0.8 * whole * (at / line.length) - 200;
    });
  },

  /**
   * Who is it for? @param {string} text without the coach's own words
   * @returns {{to: 'coach'|'ask'|'other', cmd?: object|null}} cmd: what it says, when it is a command
   */
  whoFor(text, t) {
    const busy = this.busy(t);
    const at = this.moment();
    const coach = (cmd = null) => ({ to: 'coach', cmd });
    if (this.turn && (!busy || t - this.wordsAt < GOING_ON_MS || this.turn.texts.join(' ').split(' ').length <= 2)) return { ...coach(), unsure: Boolean(this.turn.unsure) };
    if (this.answering(text, t)) return coach(this.readsAs(text) ?? parseHeard(text));
    if (this.hurt?.open && at === 'ready') return !busy && (danger(text) || sayHurt(normal(text)) || (sayGreat(normal(text)) && /^(no|nope|nah|nothing|im|i)\b/.test(normal(text))) || SAYS_GO.test(normal(text))) ? coach() : { to: 'other' }; // it takes any line for its answer
    if (at === 'ready' && !busy && ((this.check?.asks && usualIn(text)) || isOffDay(text))) return coach();
    if (isFeedback(text) && (!busy || /^(\w+ ){0,7}(feedback|note)\b/.test(normal(text)))) return coach();
    if (this.mode === 'wrap') {
      const since = t - (this.wrapAsked ?? -Infinity);
      if (since > (busy ? YES_MS : WRAP_TALK_MS)) return { to: 'other' };
      if (hardIn(text) || yesNo(text) === 'no' || (!busy && (surelyLifting(text) || CHANGES.test(normal(text)) || normal(text).split(' ').length < 3))) return coach();
      return { to: busy || elsewhere(text) ? 'other' : 'ask' };
    }
    if (this.aboutPain(text) && (!busy || t - (this.spokeAt ?? -Infinity) < 2 * YES_MS)) return coach();
    if (this.toldWhy(t) && isDialogue(text)) return coach(this.readsAs(text));
    if (!busy && unhappy(text)) return coach();
    const cmd = this.readsAs(text);
    if (cmd?.type === 'back' && this.turned()) return coach(cmd); // he had turned the lifter: only that goes back, so there is nothing to ask
    if (cmd?.type === 'back' && at === 'set' && t - (this.session.setAt ?? this.setAt) > BEGUN_MS) return { to: 'ask', cmd, line: BACK_LINE }; // some reps are in: one word could be about the lift
    if (busy && (!cmd || cmd.type === 'again') && this.asksNext(text, t)) return coach({ type: 'again', plain: true });
    if (cmd) {
      const said = this.weigh(cmd, text, { t, busy, at });
      return said.to === 'other' && busy && !SETTLED.includes(cmd.type) && !this.tooSoon(cmd, text, t) && (at !== 'set' || cmd.type === 'again') && this.soundsLike('talk', text) ? { to: 'ask', cmd } : said;
    }
    if (!busy && at !== 'set' && this.technique?.answer(text)) return coach(); // how a lift is done, and there is an answer
    const company = t - (this.otherAt ?? -Infinity) < COMPANY_MS;
    const question = ASKS.test(normal(text));
    const surely = !busy && surelyLifting(text) && !company;
    if (surely && (at !== 'set' || question) && isDialogue(text) && !this.dueNow(text, t)) return coach();
    const guess = (busy ? null : this.dueNow(text, t)) ?? this.soundsMine(text, t);
    if (guess && (busy || (guess.cmd && !(guess.cmd.type === 'ready' && scoreOf(text, TO_WHOM.talk) > scoreOf(text, TO_WHOM.ready))))) return guess;
    if (!busy && isDialogue(text) && this.chatty(text, { question, company })) return { to: 'coach', cmd: null, unsure: true };
    if (guess) return guess;
    if (!isDialogue(text)) return { to: 'other' };
    if (t - (this.repliedAt ?? -Infinity) < TALK_MS && !busy && !elsewhere(text) && GOES_ON.test(normal(text)) && normal(text).split(' ').length <= 8) return coach();
    const asks = question && !/\b(you|your|youre)\b/.test(normal(text));
    if (!aboutLifting(text)) return { to: 'other' }; // their own business: neither kept nor sent
    if (busy) return { to: asks && at !== 'set' && (this.nobodys ?? 0) < 2 ? 'ask' : 'other' };
    if (surely) return coach();
    return { to: 'ask' };
  },

  /**
   * With nobody else talking, is a line only talk to the coach: a question, or a word about the lifting? Then it is answered, not asked about: a needless answer
   * costs little, and "Was that for me?" after every question is no way to talk with a trainer. What the answer would change waits for a yes all the same (hold).
   * Money, home and family stay their own business: such a line is neither kept nor sent.
   */
  chatty(text, { question, company }) {
    const n = normal(text);
    const likely = this.soundsLike('talk', text);
    if (aboutLife(text) || /\b(ready|hold on|wait|stop)\b/.test(n)) return false; // more likely wants something done
    if (likely) return true;
    if (company || (elsewhere(text.replace(/\bwhen\b/gi, ' ')) && !(question && scoreOf(text, TO_WHOM.talk) > 0))) return false;
    return aboutLifting(text) || (question && n.split(' ').length >= 3);
  },

  /** An answer to a line that may have been for anyone would change the workout: that waits for a yes. @returns {boolean} it waits */
  hold(said, answer, notes) {
    const { reply } = answer;
    if (!answer.unsure || !reply || !(reply.sets.length || reply.weight !== 'same' || reply.act !== 'none')) return false;
    const now = this.now();
    this.askIfMine({ type: 'answer', answer: { ...answer, unsure: false }, notes }, said, now, ASK_LINE);
    return true;
  },

  /** "Which weight now", "are there more of these": the next set, said aloud, needs nobody's yes. A class on the TV says such things too. */
  asksNext(text, t) {
    return !this.soundsAlike(t) && !aboutLife(text) && normal(text).split(' ').length > 1 && scoreOf(text, TO_WHOM.next) > ASKS_NEXT;
  },

  /** By its words alone, does it sound like somebody saying that to a trainer? @param {'talk'|'done'|'ready'|'hurt'|'stuck'|'stop'} kind */
  soundsLike(kind, text) {
    return normal(text).split(' ').length > 1 && scoreOf(text, TO_WHOM[kind]) > SOUNDS_LIKE[kind] + (['hurt', 'stuck'].includes(kind) ? 0.3 : NOBODYS) * (this.nobodys ?? 0);
  },

  /** Words no rule knows, that sound like the one thing this moment waits for, or like wanting to stop, or like talk to a trainer: enough to ask, never to act. */
  soundsMine(text, t) {
    const { phase } = this.session;
    const at = this.moment();
    const ask = (type, more) => ({ to: 'ask', cmd: { type, plain: false, ...more } });
    const said = asDigits(text);
    if (said.length > 2 && this.mine?.some((l) => startsIn(l, said) >= 0)) return null; // its own words, late
    if (at === 'set') {
      if (ASKS.test(normal(text)) && !aboutLife(text) && this.soundsLike('talk', text) && !this.soundsLike('stop', text)) return { to: 'ask' };
      if (!this.setIsDue(t, HALF) || /\b(more|another|to go|left|almost|nearly|come on)\b/.test(normal(text))) return this.soundsLike('stop', text) ? ask('pause') : null;
      const n = only(normal(text));
      const reps = n >= this.session.step.reps / 2 && n <= this.session.step.reps + FAR_OVER ? { reps: n } : null;
      return this.soundsLike('done', text) ? ask('done', reps) : this.soundsLike('stop', text) ? ask('pause') : null;
    }
    if ((phase === 'ready' || this.rest?.gate) && this.soundsLike('ready', text)) return ask('ready');
    if (this.soundsLike('stop', text)) return ask('pause');
    return at !== 'paused' && !aboutLife(text) && this.soundsLike('talk', text) ? { to: 'ask' } : null;
  },

  /**
   * Pain, a faint, a stuck weight, and somebody else is about, or the words are new: a class and an advertisement say all of it too. The way out is said at once, as it costs nothing if
   * nobody needs it. The set and the workout wait for a yes. @returns {'pain'|'unwell'|'stuck'|null}
   */
  mayBeHurt(text, { alone = false } = {}) {
    if (this.mode === 'wrap' || this.paused || this.hurt?.open) return null;
    const lifting = this.session.phase === 'set';
    const wide = mayBeDanger(text, { lifting, alone });
    if (wide || onlyHard(text) || ruledOut(text) || this.readsAs(text)?.type === 'swap') return wide; // "something else instead"
    if (lifting && this.setIsDue(this.now(), HALF) && scoreOf(text, TO_WHOM.done) > Math.max(scoreOf(text, TO_WHOM.stuck), scoreOf(text, TO_WHOM.hurt))) return null; // "dropped them, that's it"
    if (aboutApp(text)) return null;
    if (lifting && overThem(this.session.step.ex) && this.soundsLike('stuck', text)) return 'stuck';
    if (!this.soundsLike('hurt', text) || aboutLife(text)) return null;
    return /\b(head|dizz\w*|breath\w*|air|heart|chest|sick|black|spin\w*|see|seeing|vision|eyes|faint\w*|throat|light|blood|sugar|sweat\w*|stomach|pass|weird|funny)\b/.test(normal(text)) ? 'unwell' : 'pain';
  },

  /** Says the way out, and asks. @returns {{act: string}} */
  askIfHurt(risk, text, t, known) {
    const lifting = this.session.phase === 'set';
    const line = risk === 'unwell' ? overYou(UNWELL_ASK, lifting && this.session.step?.ex) : risk === 'stuck' ? `${stuckWay(this.session.step?.ex)} Was that you?` : overYou('If that was you, put it down. Did something hurt?', lifting && this.session.step?.ex);
    const wait = known ? YES_MS : this.session.phase === 'set' ? ASK_AGAIN_MS : 5 * ASK_AGAIN_MS; // known: words for pain, not only a likeness
    if (t - (this.askedRisk?.[risk] ?? -Infinity) < wait) return { act: 'let go' };
    this.askedRisk = { ...this.askedRisk, [risk]: t };
    if (this.session.phase !== 'set' && hitThem(text)) this.helped = this.hit = true; // "I dropped it on my foot": the next set waits like after any call for help
    if (this.wonder?.said && !this.wonder.cmd?.risk) { // they are about to answer something else: a yes to that is no yes to this
      this.urgent(line.replace(/ (Was that you|Did something hurt)\?$/, ''));
      return { act: `told, ${risk}` };
    }
    const own = this.session.stillFrom !== null && (!this.wonder?.holds || this.wonder.own); // they had paused it themselves: no answer here ends that
    const holds = known && (SERIOUS.includes(risk) ? ['set', 'rest', 'checkin'] : ['set']).includes(this.session.phase) && !(risk === 'pain' && this.room && this.busy(t) && t - (this.unanswered ?? -Infinity) < 5 * ASK_AGAIN_MS) && (this.session.stillFrom !== null || this.stopCount(t)); // a film that nobody answered for asks again, but no longer stops the set each time
    this.wonder = { cmd: { type: 'danger', risk }, text, t, line, holds, own, until: SERIOUS.includes(risk) && known ? Infinity : t + UNSAID_MS, when: `${this.session.phase}${this.session.i}` };
    this.urgent(line);
    return { act: `asked, ${risk}` };
  },

  /** The count stands still while they are asked whether something hurt: the screen that says "Paused" asks it too (still-ui.js). @returns {boolean} it does now */
  stopCount(t) {
    const evs = this.session.pause(t).map((ev) => ({ ...ev, hurt: true }));
    if (evs.length) this.play(evs);
    return evs.length > 0;
  },

  /**
   * A faint or a weight they are under, asked about and not answered: only a clear answer counts, and nothing else moves the workout. Not "done", not
   * "okay", not somebody else's "no". Whatever leans to yes stops for good.
   * @returns {{act: string}|{risk: string, text: string|null}|null} null: no such question stands
   */
  onlyAnswer(text, t, confidence) {
    const w = this.wonder;
    if (!w?.cmd?.risk || w.until !== Infinity || w.when !== `${this.session.phase}${this.session.i}`) return null;
    const named = afterName(text);
    const n = normal(named || text);
    const loud = this.room && this.busy(t) && !named;
    const faint = confidence > 0 && confidence < MIN_CONFIDENCE;
    const no = PLAIN_NO.test(n) && !CRY.test(text) && (!this.room || t - (w.saidAgain ?? w.said ?? w.t) < ASK_AGAIN_MS); // a lone "no" is an answer only right after the question: later it may be anybody's
    const half = !loud && t - (w.doubt ?? -Infinity) < HALF_MS;
    if (!faint && !half && (TAUGHT_ON.test(n) || (!loud && (no || ALL_FINE.test(n) || (w.cmd.risk === 'pain' && NO_HARM.test(n)))))) {
      this.wonder = null;
      this.lapsed = { w, t, ms: LATE.clear };
      this.askedRisk = {};
      this.letGoOn(w, t);
      return { act: 'not hurt' };
    }
    const more = alarm(n, { lifting: this.session.phase === 'set' });
    if (w.cmd.risk === 'pain' && !more && parseHeard(n)?.type === 'finish') return (this.wonder = null); // it stands still, and is asked whether to end
    if (w.cmd.risk === 'pain' && !more && !loud && STILL_TAKES.includes(parseHeard(n)?.type) && !/^(no|nope|nah)\b/.test(n)) return (this.wonder = null);
    if (more || HURT_YES.test(n) || (n.split(' ').length <= 6 && /\b(yes|yeah|stop|help|worse)\b/.test(n)) || parseHeard(n)?.type === 'finish') return (this.wonder = null), { risk: more ?? w.cmd.risk, text: more ? null : w.text }; // a yes is about what they said first
    if (!loud) w.doubt = t;
    this.holding(w, t, loud);
    return { act: 'waits for an answer' };
  },

  /** Neither yes nor no: the way out once more when it was a while ago, else in a few words, as soon as they have finished. @param {boolean} loud others are talking: not to each line of theirs */
  holding(w, t, loud) {
    if (t - (w.whole ?? w.said ?? w.t) > ASK_AGAIN_MS) {
      if (loud && w.cmd.risk === 'pain') return;
      w.whole = w.saidAgain = t;
      this.urgent(w.line);
    } else if (!loud) this.reply(HOLDING_LINE, { passing: true });
  },

  /**
   * The count has just gone on after a question about pain, and more comes: the other half of the answer, or a late one. No all-clear stops it again.
   * @returns {'no'|{act: string}|{cmd: null, text: string, risk: string}|null}
   */
  lateAnswer(text, t, named) {
    const { w, t: at, ms } = this.lapsed ?? {};
    if (!w || t - at > ms || this.session.phase !== 'set' || w.when !== `set${this.session.i}` || this.session.stillFrom !== null) return null;
    const n = normal(afterName(text) || text);
    if (this.room && !named && this.busy(t) && !mayAnswer(n) && !mayAnswer(text.toLowerCase())) return null; // the TV's
    if (ON_WITH_IT.test(n)) return null;
    if (!CRY.test(text) && (PLAIN_NO.test(n) || ALL_FINE.test(n) || NO_HARM.test(n))) return (this.ache = null), 'no';
    if (STILL_TAKES.includes(parseHeard(n)?.type) || parseHeard(n)?.type === 'finish') return null;
    this.lapsed = this.ache = null;
    const risk = mayBeDanger(text, { lifting: true }) ?? alarm(text, { lifting: true });
    if (risk || HURT_YES.test(n) || (STOP_IT.test(n) && !DONT_STOP.test(n))) return { cmd: null, text: w.text, risk: risk ?? w.cmd.risk };
    if (!this.stopCount(t)) return null;
    this.wonder = { ...w, t, holds: true, when: `set${this.session.i}` };
    return this.staysStill(this.wonder, t);
  },

  /** Asked whether something hurt, and what came is no all-clear: from here only a clear answer or a tap sets the count going (onlyAnswer). @returns {{act: string}} */
  staysStill(w, t) {
    Object.assign(w, { until: Infinity, saidAgain: t, doubt: t, line: GO_ON_LINE });
    this.urgent(GO_ON_LINE);
    return { act: 'stays still' };
  },

  /** They called for help, felt unwell or something hurt, and the set is over: somebody's "ready" is not enough for the next one. @returns {{act: string}|null} */
  fineFirst(text) {
    if ((!this.helped && !['unwell', 'pain', 'torn', 'dropped'].includes(this.paused?.why)) || this.session.phase === 'set') return null;
    const n = normal(afterName(text) || text);
    if (TAUGHT_ON.test(n) || ALL_FINE.test(n)) {
      this.helped = this.hit = false;
      if (this.wonder?.cmd?.risk === 'pain') this.wonder = null;
      if (this.session.stillFrom !== null) this.play(this.session.carryOn(this.now())); // the pause was for them: "ready" is the next word it needs, not a second "carry on"
      if (this.paused && this.pausedAnswer(n, parseHeard(n)?.type ?? 'resume')) return { act: 'fine again' }; // something hurt as well, or they felt unwell: one "I'm fine" ends both, and the next "ready" is not used up on it
      this.reply("Good. Say ready when you're set.");
      return { act: 'fine again' };
    }
    if (!STARTS.includes(parseHeard(n)?.type) && !/\b(ready|lets go|go ahead|next set)\b|^skip\b/.test(n)) return null;
    this.reply('Are you okay? Say I\u2019m fine first.');
    return { act: 'fine first' };
  },

  /** Asked whether something hurt in the set under way, and nobody has said. @returns {boolean} */
  aches() {
    return this.session.phase === 'set' && this.ache === this.session.i;
  },

  /** Nothing hurt, or nobody said so: the set goes on where it was. @param {object|null} w the question that is over */
  letGoOn(w, t) {
    if (w?.holds && !w.own && this.session.stillFrom !== null && this.session.asked) this.play(this.session.carryOn(t));
  },

  /** "Yes, stop", by tap. @returns {boolean} false: that question is gone */
  yesHurt() {
    const w = this.wondering();
    if (!w?.cmd?.risk) return false;
    this.wonder = null;
    if (this.voice.active()) this.cutOff();
    this.danger(w.cmd.risk, w.text);
    return true;
  },

  /**
   * Words nobody taught it, in a quiet room, at the moment one thing is due: a trainer would ask just that. Once a set.
   * @returns {{to: 'ask', cmd: object, line: string}|null}
   */
  dueNow(text, t) {
    const { phase, i } = this.session;
    const n = normal(text).split(' ').filter(Boolean).length;
    if (n < 2 || n > 9 || this.moment() === 'paused' || ASKS.test(normal(text)) || elsewhere(text)) return null;
    const type = phase === 'set' && this.setIsDue(t) ? 'done' : phase === 'ready' || this.rest?.waiting ? 'ready' : null;
    if (!type || this.dueAsked === `${phase}${i}`) return null;
    if (type === 'done' && /\b(more|another|to go|left|almost|nearly|come on)\b/.test(normal(text))) return null; // "two more" is to themselves
    const n1 = type === 'done' ? only(normal(text)) : null;
    const reps = n1 >= 1 && n1 <= this.session.step.reps + FAR_OVER ? { reps: n1 } : null; // said back in the question, so a yes is to that number too
    return { to: 'ask', cmd: { type, plain: false, ...reps }, line: reps ? `Set done, ${reps.reps}?` : DUE_LINES[type] };
  },

  /** Paused because something hurt, and this answers that question: yes, no, sharp, only tired? */
  aboutPain(text) {
    const t = normal(text);
    return this.paused?.why === 'pain' && t.split(' ').length <= 8 && (yesNo(text) !== null || /\b(sharp|joint|bad|tired|sore|muscles?|burn(ing)?|cramp|(its|im) (fine|ok|okay|good))\b/.test(t));
  },

  /** A command, as the words alone have it: is it theirs, now? */
  weigh(cmd, text, { t, busy, at }) {
    const yes = { to: 'coach', cmd };
    const ask = { to: 'ask', cmd };
    const no = { to: 'other' };
    const { type, plain, loose = false } = cmd;
    const lately = t - (this.spokeAt ?? -Infinity);
    const alike = this.soundsAlike(t);
    const company = t - (this.otherAt ?? -Infinity) < COMPANY_MS;
    if (type === 'yes' || type === 'no') return no; // only ever an answer (answering)
    if (type === 'skiplift' && /^next \w+( please)?$/.test(normal(text))) return ask; // or do they only want to know what it is?
    if (type === 'again' && plain) return yes; // it only says what comes next: said once too often, no harm done
    if (type === 'quiet') return this.voice.active() || lately < 3000 ? yes : no;
    if (cmd.reps > this.session.step.reps + FAR_OVER || this.farOff(cmd)) return ask;
    if (at === 'set' && cmd.reps < this.session.step.reps / 2 && this.setCanEnd(t)) return type === 'done' || !busy ? ask : no; // "one done": one arm, or one rep
    if (type === 'number') return at === 'set' ? (busy ? no : yes) : !busy && (this.session.pending !== null || this.wantReps || cmd.fix) ? yes : no;
    if (type === 'done') {
      if (at !== 'set') return busy ? no : yes; // it closes what is being put right
      if (!this.setCanEnd(t)) return busy ? no : yes; // "This set just started." is worth saying only to them
      if (this.setIsDue(t)) return company && (loose || !((plain && !alike && !BIDS.test(normal(text))) || (SAYS_DONE.test(normal(text)) && this.setIsDue(t, 1)))) ? ask : yes;
      const surely = plain && !loose && !alike;
      return this.setIsDue(t, HALF) && (surely || (!busy && (!loose || namesLifting(text)))) ? yes : ask;
    }
    if (type === 'log' && at === 'set') {
      if (this.setIsDue(t)) return busy && !plain ? no : yes;
      if (busy) return no;
      return GOT.test(normal(text)) ? ask : { to: 'coach', cmd: { type: 'number', n: cmd.reps, plain } }; // "that's five", on the way up: the rep they are on
    }
    if (busy && ((!plain && ['log', 'unclear'].includes(type)) || cmd.bare)) return no; // "like six", "that one's ten pounds"
    if (type === 'finish' && !busy) return yes; // it asks by itself
    if (type === 'ready' && (this.rest?.gate || at === 'ready')) { // it waits for just that
      const says = /\b(ready|set)\b/.test(normal(text)) && (!busy || (!alike && normal(text).split(' ').length <= 4));
      return !company || (!loose && plain) || says ? yes : ask;
    }
    if (type === 'resume' && plain && !(busy && loose)) return yes;
    if (type === 'pause') return !(busy || (company && loose)) || (!loose && namesLifting(text)) ? yes : plain ? ask : no;
    if (type === 'more' && loose && company) return ask;
    if (this.tooSoon(cmd, text, t)) return no;
    if (LIGHT.includes(type)) return plain || (!busy && (type !== 'repeat' || lately < 12000)) ? yes : no;
    if (!busy) return loose && (company || ['ready', 'skip', 'skiplift'].includes(type)) ? ask : yes;
    return plain && !loose && !alike && type !== 'ready' ? yes : ask; // they talk about trucks, and this is about the bench
  },

  /** "Loaded" with half the rest to go, or "that's it" half way through a set: not yet what it would mean later. */
  tooSoon(cmd, text, t) {
    if (cmd.type === 'ready') return this.session.phase === 'rest' && !this.rest?.gate && !/\b(ready|go|going|start|starting|begin|next|now|skip)\b/.test(normal(text));
    return cmd.type === 'done' && this.session.phase === 'set' && !cmd.plain && !this.setIsDue(t);
  },

  /** A weight nothing like the one in their hands: likelier to be about something else. */
  farOff({ type, weight, n }) {
    const now = (this.session.phase === 'rest' ? this.session.next : this.session.step)?.weight;
    const lb = weight ?? (type === 'unclear' ? n : null);
    return Boolean(lb && now) && (lb < now * 0.6 || lb > now * 1.5);
  },

  /** The question that is still open. It belongs to its moment: with the set or the rest over, or another question asked, a "yes" is for something else. */
  wondering() {
    const w = this.wonder;
    if (w && (w.when !== `${this.session.phase}${this.session.i}` || ((this.askedAt ?? -Infinity) > w.t && !(this.askedFrom <= w.t && this.askedAt - this.askedFrom < 6000)))) this.wonder = null; // askedFrom: they spoke over a question that was already being said
    return this.wonder;
  },

  /** Asked whether it was for the coach, and is this the answer? @returns {{cmd: object|null, text: string}|'no'|null} */
  settledBy(text, t, named = false) {
    if (this.ending && ['yes', 'no'].includes(parseHeard(text)?.type)) return null; // "End the workout here?" was asked since
    if (!this.wondering()) {
      const late = this.lateAnswer(text, t, named);
      if (late) return late;
    }
    const w = this.wondering();
    if (!w && this.aches() && !this.busy(t)) { // the count went on, and the question still stands on the button
      const n = normal(text);
      if (/^(no|nope|nah|no im (fine|good|okay|ok))$/.test(n)) return (this.ache = null), 'no';
      if (/^(yes|yeah|yep|it did|it does|yes it (did|does|hurts))$/.test(n)) return (this.ache = null), { cmd: null, text, risk: 'pain' };
    }
    if (!w) return null;
    if (w.cmd?.risk) {
      const n = normal(afterName(text) || text);
      const more = mayBeDanger(text, { lifting: this.session.phase === 'set' }) ?? alarm(text, { lifting: this.session.phase === 'set' });
      const short = n.split(' ').length <= 6;
      const cry = CRY.test(text) && /\bno\b/.test(n) && !ALL_FINE.test(n);
      if (!cry && (PLAIN_NO.test(n) || ALL_FINE.test(n) || NO_HARM.test(n) || (!w.holds && /^(no|nope|nah) (its |it is |that was |thats )?(just|only|not|nothing|fine|good|all good|im)\b(?!.*\b(worse|bad|good)$)/.test(n))) && !more) return (this.wonder = null), (this.askedRisk = {}), (w.holds && (this.lapsed = { w, t, ms: LATE.clear })), this.letGoOn(w, t), 'no';
      if (w.holds && !more && parseHeard(n)?.type === 'finish') return (this.wonder = null); // it stands still, and is asked whether to end
      if (w.holds && !more && short && !DONT_STOP.test(n)) {
        if (STOP_IT.test(n)) return (this.wonder = null), { cmd: null, text: w.text, risk: w.cmd.risk };
        if (HOLD_STILL.test(n)) return this.staysStill(w, t);
      }
      const asked = !this.room || t - (w.said ?? Infinity) > 1500;
      if (asked && short && !(more && this.voice.active()) && (more || HURT_YES.test(n) || /\bstill\b/.test(n))) return (this.wonder = null), { cmd: null, text: w.text, risk: more ?? w.cmd.risk }; // the newest thing wrong is the one to answer
      const about = w.holds && asked && !(this.room && !named && this.busy(t) && !mayAnswer(n) && !mayAnswer(text.toLowerCase()));
      if (about && more && !this.voice.active()) return (this.wonder = null), { cmd: null, text: w.text, risk: more }; // a whole sentence about it
      if (about && !STILL_TAKES.includes(parseHeard(n)?.type)) return this.staysStill(w, t); // words, and no all-clear: "shoulder just went"
      if (t > w.until) return this.letGoOn(w, t), (this.wonder = null); // only for pain: a faint, or a weight they are under, waits for an answer however long
      return null;
    }
    const told = /^(?:(yes|yeah|yep|yup|no|nope|nah|it was) )?(\d+)(?: reps?)?$/.exec(/^Set done/.test(w.line) || (w.cmd?.reps && w.cmd.type === 'done') ? asDigits(text).join(' ') : ''); // "Set done, 8?" "No, nine."
    const count = told && (told[1] || /^Set done/.test(w.line)) ? Number(told[2]) : null;
    const said = count ? 'yes' : yesNo(text) === 'yes' && !CLEAN_YES.test(normal(text)) ? null : yesNo(text); // "got it got it" is somebody else's yes
    if (said === 'no') return (this.wonder = null), 'no';
    const now = w.cmd && this.readsAs(text);
    const again = now?.type === w.cmd?.type && now && !now.loose && (namesLifting(text) || SAYS_DONE.test(normal(text)) || /\bready\b/.test(normal(text))); // the same thing, and clearer
    if (said !== 'yes' && !again && normal(text) !== normal(w.text)) return null;
    this.wonder = null;
    this.nobodys = Math.max(0, (this.nobodys ?? 0) - 1);
    this.others = this.others.filter((o) => o.t !== w.t);
    this.alikes = this.alikes?.filter((x) => x !== w.t);
    return { cmd: count ? { ...w.cmd, reps: count } : again && (now.reps || w.cmd.reps < this.session.step.reps / 2) ? now : w.cmd, text: w.text }; // a small number is taken from a yes only
  },

  /**
   * "Done, got three." "Set done, 3?" "Done, got three." He was asked, and says it again: that is the yes, however late, or he can say it all evening.
   * Only where nobody else is about: a class counts out loud too. @returns {{text: string, cmd: object}|null}
   */
  saidAgain(text, t) {
    const w = this.askedLast;
    if (!w?.cmd || !w.said || t - w.t > SAME_AGAIN_MS || w.when !== `${this.session.phase}${this.session.i}`) return null;
    if (t - (this.otherAt ?? -Infinity) < COMPANY_MS || this.busy(t, true) || normal(text) === normal(w.line)) return null; // its own question, late from the speakers, is no answer to it
    const now = this.readsAs(text) ?? parseHeard(text);
    const kind = (c) => (c?.type === 'log' ? 'done' : c?.type);
    if (normal(text) !== normal(w.text) && !(now && kind(now) === kind(w.cmd) && (now.reps ?? null) === (w.cmd.reps ?? null))) return null;
    this.askedLast = this.wonder = null;
    this.others = this.others?.filter((o) => !o.asked);
    return { text, cmd: w.cmd };
  },

  /** With nobody about, the question names what it heard: "Set done, 6?" */
  quietLine(cmd) {
    if (this.session.phase === 'set' && cmd?.reps && ['done', 'log'].includes(cmd.type)) return `Set done, ${cmd.reps}?`;
    return QUIET_LINES[cmd?.type];
  },

  /** Not sure it was theirs: asked, once. @returns {boolean} false: it was asked not long ago, and nobody took it up */
  askIfMine(cmd, text, t, line = (!this.busy(t) && this.quietLine(cmd)) || ASK_LINE) {
    const type = cmd?.type ?? 'talk';
    const same = this.wonderedAt && t - this.wonderedAt.t < ASK_AGAIN_MS && this.wonderedAt.type === type;
    const twice = same && !this.wonder && !this.wonderedAt.again && ['done', 'ready'].includes(type); // said again once the question had lapsed: they are waiting
    if (same && !twice) return false;
    this.wonderedAt = { t, type, again: twice };
    this.wonder = this.askedLast = { cmd, text, t, until: t + UNSAID_MS, line, when: `${this.session.phase}${this.session.i}` };
    this.reply(line, { whose: !['pause', 'more'].includes(type) });
    return true;
  },

  /**
   * One finished line, with others about. @returns {{text: string, cmd: object|null}|{act: string}|null} what they said to the coach;
   * act: heard, and nothing more to do with it; null: it wasn't for the coach
   */
  forCoach(text, t) {
    const called = afterName(text);
    if (called !== null || t - this.calledAt < NAME_MS) {
      this.calledAt = called === '' ? t : -Infinity;
      if (called === '') return { act: 'name' };
      const line = called ?? text;
      const settled = this.wonder?.cmd?.risk ? this.settledBy(line, t, true) : null; // "coach, my knee buckled", asked whether something hurt
      if (settled) return settled === 'no' ? { act: 'not theirs' } : settled;
      const cmd = this.readsAs(line) ?? parseHeard(line);
      const n = only(normal(line));
      if (cmd?.type === 'done' && cmd.reps == null && n >= this.session.step.reps / 2 && n <= this.session.step.reps + FAR_OVER) cmd.reps = n; // "coach, twelve and they're racked"
      return { text: line, cmd, named: true };
    }
    if (this.turn?.note && !['unwell'].includes(alarm(text, { lifting: false }))) return { text, cmd: null }; // a note is open: all of it is theirs until they say done
    const lifting = this.session.phase === 'set';
    const settled = this.settledBy(text, t);
    if (settled === 'no') return { act: 'not theirs' };
    if (settled) return settled;
    const again = this.saidAgain(text, t);
    if (again) return again;
    const risk = alarm(text, { lifting });
    if (risk && !(risk === 'stuck' && this.wonder && this.busy(t))) return { text, cmd: null }; // the plain words for it count at once, whoever is talking: stopping for a film costs a word, going on past pain costs more
    const maybe = risk ?? this.mayBeHurt(text);
    if (maybe) return this.askIfHurt(maybe, text, t, Boolean(mayBeDanger(text, { lifting })));
    if (this.mode === 'wrap' && this.how?.not && notCountedIn(text) !== null) return { text, cmd: null }; // nobody says that to a friend
    const { to, cmd = null, line, unsure = false } = this.whoFor(text, t);
    if (!cmd && isPrivate(text) && !isFeedback(text) && this.turn?.kind !== 'feedback') return this.overheard(text, t), null; // whoever it was for: not asked about, kept or sent
    if (to === 'coach') {
      if (!cmd && !this.turn && !isFeedback(text) && !ASKS.test(normal(text))) this.overheard(text, t, 3); // "I do three sets of ten" can be said to a friend: two of those, and what comes next is weighed
      return { text, cmd, unsure };
    }
    this.overheard(text, t, to === 'ask' ? 3 : Infinity, to === 'ask'); // until they say it was for the coach
    if (to === 'other' && !cmd && this.conversation(t)) this.otherAt = t;
    if (line) this.dueAsked = `${this.session.phase}${this.session.i}`;
    if (to === 'ask') return { act: this.askIfMine(cmd, text, t, line) ? 'asked' : 'let go' };
    return null;
  },

  /** Every quarter second: when the coach spoke last, and a question nobody took up. */
  listenAround(t, speaking) {
    const line = this.echo.lines.at(-1);
    if (line && line !== this.lastMine) {
      this.lastMine = line;
      this.mine = [...(this.mine ?? []), asDigits(line.words.join(' '))].slice(-8);
    }
    if (speaking) this.spokeAt = t;
    else if (line && !line.cutAt && t - line.at > 300) line.cutAt = t;
    if (speaking && this.mode === 'wrap' && this.saying?.text.endsWith('?')) this.wrapAsked = t;
    this.wonderEnds(t, speaking);
  },

  /** A question about whose words those were, or whether it hurt: how long it waits, and what then. On the phone too. */
  wonderEnds(t, speaking) {
    if (this.wonder && speaking && this.saying?.text === HOLDING_LINE) Object.assign(this.wonder, { saidAgain: t, doubt: -Infinity }); // what comes after it is a new answer, not the other half of the last
    if (this.wonder && speaking && this.saying?.text === this.wonder.line) Object.assign(this.wonder, { until: this.wonder.until === Infinity ? Infinity : t + (this.wonder.holds ? HURT_WAIT_MS : YES_MS), said: this.wonder.said ?? t });
    if (this.wonder?.holds && this.session.stillFrom === null) this.wonder = null; // they carried on, by word or by tap
    if (this.wonder?.holds && this.partial && t < this.wonder.until + (this.room ? 6000 : 20000)) return; // somebody is in the middle of saying it
    if (this.wonder && t > this.wonder.until) {
      if (this.wonder.holds && this.wonder.cmd?.risk) this.lapsed = { w: this.wonder, t, ms: LATE.silence };
      if (this.wonder.cmd?.risk) Object.assign(this, { unanswered: t, ache: this.session.phase === 'set' ? this.session.i : null });
      this.letGoOn(this.wonder, t);
      this.wonder = null;
      this.nobodys = Math.min(5, (this.nobodys ?? 0) + 1);
    }
    if (!this.wonder && ASKED.test(this.answer?.text ?? '')) this.answer = null;
  },
};

/**
 * The coach's own lines, where its voice comes back through the microphone: the word it waits for is said once, and after that asked
 * for in words that are no command themselves. The word stays on the screen. @param {string} line @param {Set<string>} told
 */
export function roomLine(line, told) {
  const out = line.replace(/\bcoach\b[, ]*/gi, '').replace(/\bSay ready\.(?=\s*$)/, () => {
    if (told.has('ready')) return "Tell me when you're set.";
    told.add('ready');
    return "Say ready when you're set.";
  });
  return out;
}
