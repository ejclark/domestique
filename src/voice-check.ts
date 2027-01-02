/**
 * Voice check: a short spoken back and forth before a real ride (Eric, Dec 21: "I was talking to what felt like
 * myself, and I want voice confirmation before we start on a real ride"). The coach asks a question aloud, hears the
 * answer, says back what it heard, and Claude replies. Each link of the chain is the one the ride uses (the phone's
 * voice, the microphone, speech to words, the key and the signal), so a pass means the ride will talk, and a failure
 * names the link that broke, aloud when the voice works. One tap, then hands off. It costs one small call to Claude.
 *
 * The class decides what happens and when, with everything handed in; mountVoiceCheck() wires it to the page.
 */
import { goPage } from './start-pages.ts';
import { panel } from './kit/open/open.ts';
import { isClaudeKey } from './key-kind.ts';
import { MicWatch } from './mic-watch.ts';
import { EchoGuard, normal } from './talk.ts';
import { SYSTEM, MODEL, WHY } from './talk-claude.ts';
import { Listener } from './talk-listen.ts';
import { clockLabel } from './format.ts';

export const ASK = 'Voice check. How are your legs today?';
export const AGAIN = "I didn't hear you. Say anything, like, I can hear you.";
export const READY = "We're good. Start when you're ready.";
export const SILENT = "I still can't hear you. Check your headset, and end any call, a Claude voice call too. Then tap Coach's voice again.";
export const NO_VOICE = "The phone's voice didn't play. Turn the media volume up, check the headset, then tap Coach's voice again.";
/** A line that hasn't started by now isn't going to: retries of a failed one take about 1.5 s (voice.ts). */
export const VOICE_MS = 5000;
/** Waiting for an answer, from the end of the question or the last words that came in. */
export const REPLY_MS = 10000;
/** Trouble this long, counted from the tap, is named once the question is over. */
const DEAF_MS = 6000;
/** The most words said back: a class talking over the rider can run long. */
const BACK_WORDS = 12;

const CHECK = `There is no ride yet and no live numbers. This is a voice check before the ride: you asked how the rider's legs are today. React to what they said in one short spoken sentence, under 15 words. Ask nothing. If the words make no sense as an answer, say something short and friendly anyway.`;

/** The one call a check makes. */
export const checkRequest = (said: string) => ({ model: MODEL, max_tokens: 1000, output_config: { effort: 'low' }, system: `${SYSTEM}\n\n${CHECK}`, messages: [{ role: 'user', content: `Heard: ${said}` }] });

/** What was heard, said back. */
export const heardBack = (text: string) => `I heard: ${text.trim().split(/\s+/).slice(0, BACK_WORDS).join(' ')}.`;

export class VoiceCheck {
  declare say: any; declare talking: any; declare ask: any; declare show: any; declare done: any; declare trace: any;
  declare now: any; declare phase: string; declare watch: any; declare echo: any; declare tries: number;
  declare run: any; declare line: any; declare since: any;
  /**
   * @param o
   *   say: false while another line plays; talking: the coach's voice is still playing, or just was
   */
  constructor({ say, talking, ask, show, done, trace = () => {}, now = () => Date.now() }: {say: (text: string) => boolean, talking: () => boolean, ask: (said: string) => Promise<{text?: string, error?: string}>,   show: (text: string) => void, done: (r: {result: 'pass'|'claude'|'silent'|'mic'|'voice', text: string}) => void,   trace?: (type: string, detail?: Loose) => void, now?: () => number}) {
    Object.assign(this, { say, talking, ask, show, done, trace, now });
    this.phase = null; // null | 'speak' | 'listen' | 'think'
  }

  start() {
    this.watch = new MicWatch({ deafMs: DEAF_MS });
    this.watch.start(this.now());
    this.echo = new EchoGuard({ now: this.now });
    this.tries = 0;
    this.run = {}; // a reply that comes after a stop belongs to no check
    this.speak(ASK, 'listen');
  }

  stop() { Object.assign(this, { phase: null, line: null, run: null }); }

  /** Say this, then go on to `next`, or finish with `end`. */
  speak(text, next, end = null) { Object.assign(this, { phase: 'speak', line: { text, next, end, at: null, started: false } }); }

  /** The phone's voice, from voice.ts: a line really started, or failed for good. */
  voice(what: 'start'|'gave-up') {
    if (this.phase !== 'speak' || this.line.at === null) return;
    if (what === 'start') this.line.started = true;
    else this.finish('voice', NO_VOICE);
  }

  /** What the recogniser says. */
  mic(s: string) { if (this.phase) this.watch.state(s, this.now()); }

  /** Words are coming in, finished or not. */
  words() { if (this.phase === 'listen') this.since = this.now(); }

  /** A finished line. Any words count: this is a check, so nothing is judged. @param over the coach was speaking */
  async heard(text: string, over: boolean) {
    const asked = this.phase === 'listen' || (this.phase === 'speak' && this.line.next === 'listen' && this.line.started);
    const echo = over || this.echo.isCopy(text) || !normal(text);
    this.trace('heard', { by: 'mic', text, overCoach: over, act: asked && !echo ? 'claude' : 'ignore', why: echo ? "the coach's own voice" : undefined });
    if (!asked || echo) return;
    const { run } = this;
    this.phase = 'think';
    this.show('Got it. Asking Claude…');
    const from = this.now();
    const r = await this.ask(text).catch(() => ({ error: 'offline' }));
    if (this.run !== run || !run) return;
    this.trace('reply', { ms: this.now() - from, text: r.text, error: r.error, status: r.status });
    if (r.text) this.speak(`${heardBack(text)} ${r.text} ${READY}`, null, { result: 'pass', text: 'Passed: you heard me, I heard you, and Claude answered.' });
    else this.speak(`${heardBack(text)} So I can hear you, but Claude didn't answer. ${WHY[r.error] ?? WHY.busy}`, null, { result: 'claude', text: `I can hear you, but Claude didn't answer. ${WHY[r.error] ?? WHY.busy}` });
  }

  /** Called four times a second. */
  tick() {
    const t = this.now();
    if (this.phase === 'speak') return this.speaking(t);
    if (this.phase !== 'listen') return;
    const deaf = this.watch.deaf(t);
    if (deaf) return this.fail('mic', `${deaf} Then tap Coach's voice again.`);
    if (t - this.since < REPLY_MS) return;
    this.tries += 1;
    if (this.tries > 1) return this.fail('silent', SILENT);
    this.speak(AGAIN, 'listen');
  }

  speaking(t) {
    const l = this.line;
    if (l.at === null) {
      if (!this.say(l.text)) return;
      l.at = t;
      this.show(l.text);
      this.echo.said(l.text);
      this.trace('spoke', { text: l.text });
      return;
    }
    if (!l.started) return void (t - l.at >= VOICE_MS && this.finish('voice', NO_VOICE));
    if (this.talking()) return;
    if (l.end) return this.finish(l.end.result, l.end.text);
    Object.assign(this, { phase: l.next, since: t });
    this.show('Listening. Just answer out loud.');
  }

  /** Name what broke, aloud. */
  fail(result, text) { this.speak(text, null, { result, text }); }

  finish(result, text) {
    this.stop();
    this.trace('result', { result });
    this.done({ result, text });
  }
}

/** The Preflight line at rest: [word, what a tap does, tone]. */
export function voiceRow({ key, on, canHear }: {key: boolean, on: boolean, canHear: boolean}): [state: string, hint: string, tone: string] {
  if (!canHear) return ["Can't listen", "This browser can't turn speech into words.", 'idle'];
  if (!key) return ['Optional, add a key', 'Tap to add your Claude key, or one you were given, so the coach can hear you and talk back.', 'idle'];
  if (!on) return ['Mic off', 'Open mic is unticked in Settings, so a ride starts without it. Tap for a voice check.', 'idle'];
  return ['Tap to check', 'Headset on, then tap. The coach asks, you answer.', 'idle'];
}

/** The same line once a check has ended. */
const ENDED: Record<string, [string, string]> = { pass: ['Ready', 'ok'], claude: ['No answer', 'bad'], silent: ["Can't hear you", 'bad'], mic: ['No mic', 'bad'], voice: ['No sound', 'bad'] };

/**
 * The voice line in Preflight, beside the strap and pedals. It always shows, because hiding it without a key hid the
 * reason too: Eric rode four times with no key saved and nothing said so (Dec 21). With no key a tap opens the key
 * box right under it, and a pasted key is tested at once (Eric, Dec 22: "so you don't have to dig through the settings");
 * with one, a tap runs the check. tryKey and dropKey are Settings' own (talk-ui.ts), so both places keep one key.
 * @param o
 *   onStart: anything else listening stops; warn: chime and buzz, for a voice that won't play
 * @returns draw: the key or the switch changed
 */
export function mountVoiceCheck({ Recognition, director, coachTalking, getKey, tryKey, dropKey, isOpen, ask, log, about, onTap, onStart, onDone, warn, doc = document }: {Recognition: Function|null, director: Loose, coachTalking: () => boolean, getKey: () => string|null, tryKey: (raw: string) => Promise<{ok: boolean, kept: boolean, untested?: boolean, text: string}>, dropKey: () => void,   isOpen: () => boolean, ask: Function, log: Loose, about: () => Loose,   onTap: () => void, onStart: () => void, onDone: () => void, warn: () => void, doc?: Document}): {stop: () => void, voice: (what: 'start'|'gave-up') => void, draw: () => void} {
  const [btn, word, out] = ['voice-check', 'voice-check-word', 'voice-check-state'].map((id) => doc.getElementById(id));
  const $ = (id) => doc.getElementById(id);
  if (!btn || !word || !out) return { stop() {}, voice() {}, draw() {} };
  let ears = null;
  let beat = null;
  const paint = (state: string, hint: string, tone: string) => {
    word.textContent = state;
    out.textContent = hint;
    btn.dataset.tone = tone;
    // the mic as the ride shows it (gear.ts): crossed out only when this ride would start without it
    const icon = btn.querySelector?.('.gear');
    if (icon) icon.dataset.state = tone === 'bad' ? 'lost' : tone !== 'idle' || (getKey() && isOpen() && Recognition) ? 'on' : 'off';
  };
  const draw = () => {
    if (!ears) paint(...voiceRow({ key: Boolean(getKey()), on: isOpen(), canHear: Boolean(Recognition) }));
  };
  const close = () => {
    clearInterval(beat);
    ears?.stop();
    ears = null;
    log.end();
    onDone();
  };
  const check = new VoiceCheck({
    say: (t) => director.answer(t), talking: coachTalking, trace: (type, d) => log.add(type, d),
    show: (text) => paint('Tap to stop', text, 'warn'),
    ask: (said) => ask(getKey(), checkRequest(said)),
    done({ result, text }) {
      if (result === 'voice') warn();
      close();
      if (result === 'claude') keyBox(true); // the key may be why: swap it or take it off here
      paint(ENDED[result][0], result === 'pass' ? `${text} ${clockLabel(Date.now())}` : text, ENDED[result][1]);
    },
  });
  const stop = () => {
    if (!ears) return;
    check.stop();
    close();
    draw();
  };
  btn.addEventListener('click', () => {
    if (ears) return stop();
    if (!getKey()) return keyBox(box.hidden || busy);
    keyBox(false);
    onTap();
    onStart();
    log.begin('voice check', about());
    log.add('mic', { state: 'opening' });
    ears = new Listener({
      Recognition, coachTalking,
      onHeard: (text, confidence, over) => check.heard(text, over),
      onState: (s) => {
        if (s !== 'listening') log.add('mic', { state: s });
        check.mic(s);
      },
    });
    check.start();
    ears.start();
    let last = -Infinity;
    beat = setInterval(() => {
      coachTalking();
      if (ears && ears.wordsAt > last && !coachTalking()) {
        last = ears.wordsAt;
        check.words();
      }
      check.tick();
    }, 250);
    check.tick();
  });
  /** The key box under the line: a box to paste into, or, with a key kept, a way to swap or remove it. */
  const box = $('key-box');
  let busy = false; // a key is being tested
  const keys = panel(btn, box, { press: false, show: (open) => { box.hidden = !open; } });
  const keyBox = (open, paste = !getKey()) => {
    $('key-new').hidden = $('key-go').hidden = $('key-how').hidden = !paste;
    $('key-swap').hidden = $('key-drop').hidden = paste;
    open ? keys.open() : keys.close();
    if (open && paste && !busy) $('key-paste').select(); // a refused key is replaced by the next paste
  };
  const go = async () => {
    if (busy) return;
    busy = true;
    $('key-go').disabled = true;
    paint('Testing\u2026', 'Asking Claude one word to see that the key works.', 'warn');
    const r = await tryKey($('key-paste').value);
    busy = false;
    $('key-go').disabled = false;
    if (r.kept) $('key-paste').value = '';
    keyBox(true, !r.kept);
    const at = doc.activeElement;
    if (r.kept && (!at || at === doc.body || box.contains?.(at))) btn.focus?.({ preventScroll: true }); // what he pressed is gone and this row comes next; somebody who went on to another box stays there
    if (r.ok) paint('Connected', `Key ending ${getKey().slice(-4)}. Headset on, then tap here for a voice check.`, 'ok');
    else paint(r.untested ? 'Key kept, not tested' : r.kept ? "Can't use this key" : 'Key not kept', r.text, 'bad');
  };
  $('key-go').addEventListener('click', go);
  $('key-paste').addEventListener('keydown', (e) => e.key === 'Enter' && go());
  // a pasted key is whole: test it at once, one tap fewer
  $('key-paste').addEventListener('paste', () => setTimeout(() => isClaudeKey($('key-paste').value) && go(), 0));
  $('key-swap').addEventListener('click', () => keyBox(true, true));
  $('key-drop').addEventListener('click', () => {
    dropKey();
    keyBox(false);
    draw();
  });
  $('key-how').addEventListener('click', () => goPage('prefs', 'key-steps'));
  draw();
  return { stop, voice: (what) => check.voice(what), draw };
}
