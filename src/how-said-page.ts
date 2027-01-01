/**
 * How you say it (how-said.html, ADR 0144): he talks for a minute or two, then sees the same words twice, plain and with what was heard beside them. A press on a
 * mark says that it isn't true. The sound stays in this page's memory and goes with it; words leave only by his own copy.
 */
import { actionNode, type Does } from './kit/press/button.ts';
import { asText, asPlain, marks, measure } from './how-said.ts';
import { begins, kept, listen } from './how-said-ear.ts';
import { store } from './page-store.ts';
import { timer } from './word-times.ts';

const main = document.getElementById('said');
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const h1 = (textContent) => el('h1', { textContent }), p = (textContent, className = '') => el('p', { textContent, className });
const button = (words, id, onPress, look, does: Does = 'run') => actionNode(words, { does, type: 'button', id, class: look }, onPress);
const show = (...kids) => main.replaceChildren(...kids);
const is = (state) => { document.documentElement.dataset.ready = 'how-said'; document.documentElement.dataset.state = state; };
/** Longer than this and it ends by itself: the sound is held in memory, 4 MB a minute. Half an hour takes a few seconds to measure. */
const MOST_SEC = 1800;
/** After his press the last words may still be on their way, ms. */
const LATE_MS = 6000;

/** One talk, from the press to the words. */
async function talk() {
  is('opening');
  const pieces = [], lines = new Map();
  let ears = null, when = null, n = 0, drawn: (...a: any[]) => any = () => {}, over: (...a: any[]) => any = () => {};
  const close = () => ears?.close();
  try {
    ears = await listen({ show, heard: (x) => { pieces.push(x); n += x.length; when?.give(x); drawn(); if (n > MOST_SEC * 16000) over(); }, line: (d) => { lines.set(d.at, d); drawn(); }, title: 'How you say it', voice: () => lines.size > 0 });
    const { died, ear } = ears;
    when = timer(ears.read);
    const live = el('div', { className: 'live' }, 'Go ahead, talk.'), clock = p('', 'small'), end = button('I’m done', 'end', () => over(), 'last');
    drawn = () => { const said = [...lines.values()].map((l) => l.text).join(' ').split(' '); if (lines.size) live.textContent = said.slice(-26).join(' '); clock.textContent = `${Math.floor(n / 16000 / 60)}:${String(Math.floor(n / 16000) % 60).padStart(2, '0')}`; };
    show(el('div', { className: 'top' }, ear.node, clock), ear.shout, live, p('Not sure where to start? What bothered you in the app today, and what should it have done?', 'small'), end);
    end.focus({ preventScroll: true });
    ears.start();
    is('talking');
    await Promise.race([new Promise((ok) => { over = ok; }), died]);
    end.disabled = true;
    end.textContent = 'One moment';
    await Promise.race([ears.end(), new Promise((ok) => { setTimeout(ok, LATE_MS); }), died]);
    const words = await Promise.race([when.words([...lines.values()], ears.of), died]);
    close();
    const x = new Float32Array(n);
    pieces.reduce((at, q) => { x.set(q, at); return at + q.length; }, 0);
    finish(x, words);
  } catch (err) {
    close();
    console.warn('how you say it', err);
    const no = err?.name === 'NotAllowedError';
    show(h1(no ? 'It needs your microphone' : 'It stopped'), p(no ? 'Click the icon left of the address, allow the microphone, then try again.' : `It stopped at: ${String(err?.message ?? err).slice(0, 120)}.`), button('Try again', 'start', talk, 'last'));
    is('stopped');
  }
}

/** A word as it was said, or a gap between two; one press says it isn't true. */
function markOf(kind, label, word, sec?) {
  const b = el('button', { type: 'button', className: kind === 'silence' ? 'mark gap' : 'mark', title: 'Not true? Press it.', onclick: () => { b.ariaPressed = String(b.ariaPressed !== 'true'); tally(); } }, ...(kind === 'silence' ? [el('i')] : [el('b', { textContent: word })]), el('small', { textContent: label }));
  b.ariaPressed = 'false';
  b.dataset.kind = kind;
  if (sec) b.style.setProperty('--sec', sec);
  return b;
}
const all = () => [...main.querySelectorAll('.mark')], wrong = () => all().filter((b) => b.ariaPressed === 'true');
const tally = () => { const n = all().length, w = wrong().length; main.querySelector('#tally').textContent = `${n} ${n === 1 ? 'mark' : 'marks'}${w ? `, ${w} not true` : ''}. Press a mark that isn’t true.`; };

function finish(x, words) {
  const said = marks(measure(x, words));
  if (words.length < 5) { show(h1('It heard almost nothing'), p('Is the right microphone picked? Click the icon left of the address to see.'), button('Talk again', 'again', talk, 'last')); return is('empty'); }
  const heard = el('div', { className: 'talk heard' });
  for (const w of said.words) {
    if (w.pace) heard.append(markOf(w.pace, w.pace, w.word)); else heard.append(w.lean ? markOf('leaned on', w.lean, w.word) : w.again ? markOf('said twice', 'said twice', w.word) : w.word);
    heard.append(' ');
    if (w.after) heard.append(markOf('silence', `${w.after} s`, '', w.after), ' ');
  }
  const copy = button('Copy it for Claude', 'copy', async () => {
    const text = [`How I said it (Domestique, ${Math.round(x.length / 16000)} s)`, '', asText(said), '', `${all().length} marks, ${wrong().length} not true${wrong().length ? `: ${wrong().map((b) => `${b.dataset.kind} ${b.querySelector('b')?.textContent ?? b.innerText}`.trim()).join('; ')}` : ''}`].join('\n');
    copy.textContent = await navigator.clipboard.writeText(text).then(() => 'Copied. Paste it in the chat.', () => 'The copy was refused');
  }, undefined, 'send');
  show(el('div', { className: 'pair' }, el('section', {}, el('h2', { textContent: 'What Claude gets today' }), el('div', { className: 'talk', textContent: asPlain(said) })), el('section', {}, el('h2', { textContent: 'With how you said it' }), heard)),
    p('', 'small'), el('div', { className: 'row' }, copy, button('Talk again', 'again', talk, 'no')));
  main.querySelector('.small:not(small)').id = 'tally';
  tally();
  copy.focus({ preventScroll: true });
  main.dataset.text = asText(said);
  is('done');
}

async function begin() {
  const no = await begins(show);
  if (no === 'again') return;
  if (no === 'stuck') { main.append(button('Load it again', 'start', () => location.reload(), 'last')); return is('unable'); }
  if (no) return is(no);
  const ear = await store('have'), have = ear && await kept('have'), mb = ear ? 61 : 226;
  show(h1('How you say it, beside what you say'), p('Talk for a minute or two, about anything. Then you see your words twice: as Claude gets them today, and with the silences, the words you lean on and the changes of pace.'),
    el('p', {}, el('a', { href: 'how-said-talk.html', textContent: 'Or talk with Claude, and it answers out loud' })),
    p(`Your voice stays in this page and is gone when you close it. Nothing is sent, and your words leave only if you copy them. ${have ? 'The listener is already here.' : `${ear ? 'The listener is here. A small second one, for when each word was said,' : 'It'} downloads once, ${mb} MB.`}`, 'small'),
    button(have ? 'Start talking' : `Download ${mb} MB and start`, 'start', talk, 'last'));
  if (have) main.append(button('Delete the 226 MB', 'drop', async () => { await Promise.all([store('drop'), kept('drop')]); begin(); }, 'quiet', 'delete'));
  main.querySelector('#start').focus({ preventScroll: true });
  is('start');
}
begin();
