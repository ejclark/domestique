/**
 * Whose turn is it, in a talk out loud (how-said-talk.html, ADR 0151). He pauses long in the middle of a thought, and the pauses are the point: so silence alone
 * never ends his turn. His words do ("over to you", or a question put to Claude), or his press. Words that come after that give the turn back to him with nothing lost,
 * and words of his over Claude's voice stop it. Claude's own voice in the microphone is told apart by its words (buddy-echo.ts). No page, microphone or clock is touched here.
 */
import { normal } from './talk.js';

/** So long nothing new after "over to you", ms: the words have settled. */
export const SAID_MS = 1200;
/** And after a question to Claude: he may still go on with it. Our own number. */
export const ASKED_MS = 2500;
/** The listener writes a word a little after it was said: for so long after Claude's voice ends, a new line may still be that voice. */
const TAIL_MS = 700;
/** Of a few letters heard over Claude's voice, so many of the words being Claude's make it an echo. */
const ALIKE = 0.6;
/**
 * In more than a few, letters decide: a voice from a loudspeaker is misheard ("the stones", "this tones"), and word by word that looks like somebody else. Words of
 * his have this share of their letters wrong against Claude's, or more. Set on lines the real listener wrote (test/how-said-talk.test.ts).
 */
const MISHEARD = 0.4;
/** Fewer letters than that fit anywhere by chance. */
const LETTERS = 10;
/** So many words of his, seen in two looks at the line, stop Claude: the listener's first look at an echo is often quite another sentence. */
const ENOUGH = 3, LOOKS = 2;

const sentences = (text) => text.split(/(?<=[.?!])\s+/).filter(Boolean);
const LEAD = '(?:so |and |but |or |okay |ok |well |then |now |all right |alright |claude )*';
const HAND = new RegExp(`^${LEAD}(?:your turn|go ahead|go ahead claude|im done talking)$`), END = new RegExp(`^${LEAD}(?:end the talk|end this talk|lets end the talk|lets end this talk)$`);
/** Questions that only make sense to the one he talks to. "How do you move a hedge?" isn't among them: that is thinking out loud. */
const TO_YOU = /^(?:what (?:do|would|did) you (?:think|make|say|see|do|suggest|pick|hear)|(?:how|where|which|when) would you|which (?:one )?(?:do|would) you|do you (?:think|agree|see|get|understand|follow|have|know what i)|(?:would|can|could|will|did) you|are you (?:sure|there|following|with me)|(?:does|did) (?:that|this|it|any of that|any of this) make (?:any )?sense|am i (?:wrong|right|missing|making sense|overthinking)|is that (?:clear|what you))/;
const words = (t) => normal(t.replace(/[’']/g, '')).split(' ').filter(Boolean);

/** What the end of his words asks for. */
export function handsOver(text        )                            {
  const last = sentences(text.trim()).at(-1) ?? '', w = words(last).join(' ');
  if (END.test(w)) return 'end';
  if (HAND.test(w) || /\bover to you(?: claude)?$/.test(w)) return 'said';
  if (/\bwhat do you think(?: claude)?$/.test(w)) return 'asked'; // the one he ends on most, and the listener's question mark comes and goes
  return last.endsWith('?') && (/\byou think$/.test(w) || last.split(/[,;:]\s+/).some((part) => TO_YOU.test(words(part).join(' ').replace(new RegExp(`^${LEAD}`), '')))) ? 'asked' : null;
}

/** Said while somebody else talks, these mean "go on". */
const GO_ON = new Set('yeah yes yep mhm mm hmm hm uh huh right okay ok sure true exactly oh ah cool nice good'.split(' '));
const STOP = /^(?:wait|stop|hold on|hang on|no no|let me|sorry)\b/;

/** How many letters are wrong in each beginning of a, where it fits best in b (Sellers: an edit distance that may start and end anywhere in b). */
function misfits(a, b)           {
  let row = new Array(b.length + 1).fill(0);
  const out = [0];
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) next.push(Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)));
    row = next;
    out.push(Math.min(...row));
  }
  return out;
}

export class Floor {
                                                                                                                   
                                                
  constructor({ echo, now = () => Date.now() }                                                                     ) {
    Object.assign(this, { echo, now });
    /** whose: 'his'; 'thinking', his words have gone to Claude; 'claude', its voice is on */
    this.whose = 'his';
    this.lines = new Map();
    this.used = new Set();
    this.grew = -Infinity;
    this.quietAt = -Infinity;
  }

  /** What is his in a line heard over Claude's voice. It begins as the echo and may go on as his words: the line is cut where the letters fit best that way. */
  his(text        ) {
    const raw = text.split(/\s+/).filter((x) => words(x).length), w = raw.map((x) => words(x).join('')), its = this.echo.lines.filter((l) => this.now() < l.until).flatMap((l) => l.words), all = w.join('');
    if (!its.length || !w.length) return text;
    if (all.length < LETTERS) return w.filter((x) => its.includes(x)).length / w.length >= ALIKE ? '' : text;
    const wrong = misfits(all, its.join(''));
    let best = Infinity, cut = 0;
    for (let k = 0, n = 0; k <= w.length; n += w[k]?.length ?? 0, k += 1) { const cost = k && n < LETTERS ? Infinity : wrong[n] + MISHEARD * (all.length - n); if (cost <= best) { best = cost; cut = k; } } // a few letters at its beginning fit anywhere: they are no echo
    const tail = raw.slice(cut);
    return tail.length >= ENOUGH || STOP.test(w.slice(cut).join(' ')) ? this.echo.strip(tail.join(' '), { over: true }) : '';
  }

  /**
   * Words of a line, growing or whole. @returns cut: he talks over Claude, so its voice stops; more: he goes on, so what Claude was about to say is too early
   */
  line(d                                                                      )                    {
    const text = d.text.trim(), t = this.now(), had = this.lines.get(d.at);
    if (this.used.has(d.at) || (!text && !had)) return null;
    const over = had?.over ?? (this.whose === 'claude' || t - this.quietAt < TAIL_MS);
    const mine = over ? this.his(text) : text, his = words(mine).filter((x) => !GO_ON.has(x)).length >= ENOUGH, looks = his ? (had?.looks ?? 0) + 1 : 0;
    this.lines.set(d.at, { ...d, text: mine, over, looks });
    const grew = words(mine).join(' ') !== words(had?.text ?? '').join(' ');
    if (grew) this.grew = t;
    if (this.whose === 'thinking') return grew ? 'more' : null;
    return this.whose === 'claude' && (STOP.test(words(mine).join(' ')) || looks >= LOOKS || (his && d.done)) ? 'cut' : null;
  }

  /** His words of this turn. */
  get text() { return [...this.lines.values()].map((l) => l.text).filter(Boolean).join(' '); }

  /** Has he handed over by his words? Looked at a few times a second. */
  over()                            {
    if (this.whose !== 'his' || !this.text) return null;
    const how = handsOver(this.text), still = this.now() - this.grew;
    return how && still >= (how === 'asked' ? ASKED_MS : SAID_MS) ? how : null;
  }

  /** He said something, and has been quiet since for so long, ms. */
  get still() { return this.whose === 'his' && this.text ? this.now() - this.grew : 0; }

  /** Is everything he said written down? */
  get settled() { return [...this.lines.values()].every((l) => l.done); }

  /** His words go to Claude; they stay here until it speaks. */
  take()                                                             { this.whose = 'thinking'; return [...this.lines.values()].filter((l) => l.text); }

  /** Back to him, with what he had said: he went on, or no answer came. */
  back() { this.whose = 'his'; }

  /** Claude speaks: what he said before is answered. */
  speaks() { for (const k of this.lines.keys()) this.used.add(k); this.lines.clear(); this.whose = 'claude'; }

  /** Its voice is over, or was stopped. */
  quiet() { this.whose = 'his'; this.quietAt = this.now(); }
}
