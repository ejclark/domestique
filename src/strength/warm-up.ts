/**
 * Two minutes to get warm, the first step after Start (ADR 0137): asked once, "Go" and "Skip" as easy as each other by voice and by tap, and to be left at any moment. Light and easy, nothing that
 * is work: whether it helps a set nobody has shown, the light sets of the first lift already lead up to it. It is there to get into it.
 *
 *   ask    "Two-minute warm-up first?"
 *   on     the lifter shows one move after the other, in time with them
 *   null   over: done, or skipped; on with the first lift
 *
 * It has the shape of the question about what hurts (hurt-ask.ts), so the page draws its two buttons and the coach hears its answers the same way. Pure, on the page's own clock. What hurts today
 * leaves out what would use it. Done or skipped, it isn't asked again for a while: the page may load anew before the first set.
 */
import { EXERCISES } from './library.ts';
import { normal } from '../talk.ts';
import { K } from '../saved-keys.ts';

/** Seconds of each. Our own number: three make the two minutes. */
export const ONE_SEC = 40;
/** Not asked again this soon after one ended. */
const AGAIN_MS = 30 * 60000;

/** The steps of it: one that is no lift (../lifter3d/moves), then the lifts whose row says that they are easy enough (library.ts easy). uses: the parts of the body (areas.ts) it needs. */
export const WARM = {
  'arm-swing': { name: 'Arm swings', line: 'Swing your arms wide, then across. Big and loose.', uses: ['shoulders', 'arms', 'chest', 'back'], kit: [] },
  ...Object.fromEntries(Object.values(EXERCISES).filter((e) => e.easy).map((e) => [e.id, { ...e.easy, kit: e.kit }])),
};
const [SWING] = Object.keys(WARM);
/** Today's moves, those that need nothing first: with no band the arms go round once more, so it stays two minutes. */
export function warmList(kit, sore = []) {
  const need = (id) => WARM[id].kit.length, all = Object.keys(WARM).sort((a, b) => need(a) - need(b)).map((id) => (WARM[id].kit.every((k) => kit?.[k]) ? id : SWING));
  return all.filter((id) => !WARM[id].uses.some((a) => sore.includes(a)));
}

const read = (storage) => { try { return storage?.getItem(K.liftWarm) ?? ''; } catch { return ''; } };
const write = (storage, v) => { try { storage?.setItem(K.liftWarm, v); } catch { /* a full device: it is asked again, that is all */ } };
/** Is it offered at all? The switch in the plan's settings. */
export const warmOn = (storage) => read(storage) !== 'off';
export const setWarm = (storage, on) => write(storage, on ? '' : 'off');
/** One that was running as the page closed: since when. */
const since = (storage) => Number(/^on (\d+)$/.exec(read(storage))?.[1] ?? 0);
/** Is it due now? */
export function warmDue(storage: ReadsShelf, now: number) { const was = read(storage), ended = Number(was || 0) || 0; return was !== 'off' && !(ended && now >= ended && now - ended < AGAIN_MS); }

const GO = /^(ok |okay |yes |yeah |sure |alright |coach |im )*(go|lets go|ready|im ready|yes|yeah|yep|yup|sure|ok|okay|start|begin|warm ?up|lets do it|do it|please|go ahead|sounds good)( please| coach| now)?$/;
const SKIP = /^(ok |okay |no |nah |just |lets |coach |please )*(skip|skip it|skip this|skip that|skip the warm ?up|skip warm ?up|no|nope|nah|no thanks|not today|not now|no warm ?up|im warm|already warm|im already warm|next|enough|thats enough|stop|done|im done|im ready|ready|go)( please| coach| today| now)?$/;

export class WarmUp {
  declare storage: KeepsShelf|null; declare now: any; declare onOver: any; declare sore: any; declare list: string[]; declare step: any;
  declare from: any; declare i: any; declare did: any;
  constructor({ kit = {}, sore = [], storage = null, now = Date.now, onOver = () => {} }: {kit?: Loose, sore?: string[], storage?: KeepsShelf, now?: () => number, onOver?: (o: {did: 'done'|'skipped'}) => void} = {}) {
    Object.assign(this, { storage, now, onOver, sore, list: warmList(kit, sore), step: 'ask', from: 0, i: 0, did: null });
    if (!this.list.length) this.step = null;
    const on = since(storage), sec = (now() - on) / 1000;
    if (this.open && on && sec >= 0 && sec < this.sec) Object.assign(this, { step: 'on', from: on, i: Math.floor(sec / ONE_SEC) }); // the page only loaded again: it goes on where it was
  }

  /** Nothing about anybody's body: the report may tell what was said to it. */
  isPublic = true;

  get open() { return this.step !== null; }
  /** It runs, and waits for no word. */
  get going() { return this.step === 'on'; }
  get sec() { return this.list.length * ONE_SEC; }
  /** The day as the question before it left it: nothing here changes a lift. */
  fit = (workout) => workout;

  /** Its two answers, or the way out. */
  view() {
    if (this.step === 'ask') return { title: this.sec >= 110 ? 'Two-minute warm-up first?' : 'Short warm-up first?', sub: this.list.filter((id, i, a) => a.indexOf(id) === i).map((id) => WARM[id].name).join(', '), options: [['go', 'Go'], ['skip', 'Skip']], say: ['go', 'skip'] };
    if (this.step === 'on') return { title: '', sub: '', options: [['skip', 'Skip warm-up']], say: ['skip'] };
    return null;
  }

  /** What he shows now, and what the screen says of it: null when nothing runs. t: seconds into this one; left: of all. */
  shows(at = this.now()) {
    if (this.step === null) return null;
    if (this.step === 'ask') return { id: this.list[0], ...WARM[this.list[0]], t: null, of: this.list.length, n: 0, left: this.sec, next: null };
    const all = Math.min(this.sec - 0.001, Math.max(0, (at - this.from) / 1000)), n = Math.floor(all / ONE_SEC), id = this.list[n];
    return { id, ...WARM[id], t: all - n * ONE_SEC, n, of: this.list.length, left: this.sec - all, next: this.list[n + 1] ? WARM[this.list[n + 1]].name : null };
  }

  /** Out loud. */
  line() {
    if (this.step === 'ask') return `${this.view().title} Say “go” or “skip”.`;
    return this.step === 'on' ? WARM[this.list[this.i]].line : '';
  }

  /** The clock moves on. @returns what to say: the next move, as it begins */
  tick(at = this.now()): string {
    if (this.step !== 'on') return '';
    if (at - this.from >= this.sec * 1000) return this.end('done');
    const { n } = this.shows(at);
    if (n === this.i) return '';
    this.i = n;
    return this.line();
  }

  /** A button, or the answer a heard line came to. @returns the next line, '' once it is over */
  tap(id): string {
    if (id === 'go' && this.step === 'ask') {
      Object.assign(this, { step: 'on', from: this.now(), i: 0 });
      write(this.storage, `on ${this.from}`);
      return this.line();
    }
    return id === 'skip' && this.open ? this.end('skipped') : '';
  }

  /** As it stands, for another screen of theirs (second-screen.ts): which moves and since when, never why one was left out. */
  sent() { return this.open ? { list: this.list, step: this.step, from: this.from, i: this.i } : undefined; }
  /** The same there: it shows, and nothing of it is kept or said. */
  static of(sent: ReturnType<WarmUp['sent']>): WarmUp|null { return sent?.list?.every((id) => WARM[id]) ? Object.assign(new WarmUp(), { step: sent.step, from: sent.from, i: sent.i, list: sent.list }) : null; }

  /** Put off by so much: the page slept, or the clock was stopped. */
  slip(ms) { if (this.step === 'on') write(this.storage, `on ${this.from += ms}`); }

  end(did) {
    this.did = did;
    this.step = null;
    write(this.storage, String(this.now()));
    this.onOver({ did });
    return '';
  }

  /** The answer in a line, or null: then it means what it always means. */
  says(text) {
    const t = normal(text);
    if (this.step === 'ask') return GO.test(t) ? 'go' : SKIP.test(t) || /\bskip\b.*\bwarm ?up\b/.test(t) ? 'skip' : null;
    return SKIP.test(t) || /\bskip\b.*\bwarm ?up\b/.test(t) ? 'skip' : null;
  }
  mine(text) { return this.open && this.says(text) !== null; }
  /** Nothing but the answer, for a room where they may be on the phone. */
  plain(text) { return this.mine(text); }
  hear(text) { return this.tap(this.says(text)); }
}
