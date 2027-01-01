/**
 * Think out loud (how-said-talk.html, ADR 0151): he talks, Claude answers out loud, and a coin decides whether Claude gets how he said it beside what he said.
 * After each talk one question, and only then which it was. His sound stays in this page's memory for one turn; his words go to Claude and nowhere else, and are
 * gone with the page unless he copies them. What is kept is one line a talk: marks or not, got him or not, how long, what it cost.
 */
import { actionNode, type Does } from './kit/press/button.ts';
import { asPlain, asText, marks, measure } from './how-said.ts';
import { begins, kept, listen } from './how-said-ear.ts';
import { store } from './page-store.ts';
import { phone } from './saved.ts';
import { K } from './saved-keys.ts';
import { Echo } from './strength/buddy-echo.ts';
import { createBuddyVoice } from './strength/buddy-voice.ts';
import { costSaid, costUsd, tryClaude } from './talk-claude.ts';
import { createPartner, pieces } from './talk-partner.ts';
import { RULE, standing, toss } from './talk-trial.ts';
import { Floor } from './talk-turns.ts';
import { timer } from './word-times.ts';

const main = document.getElementById('said'), root = document.documentElement, TITLE = 'Think out loud';
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const h1 = (textContent) => el('h1', { textContent }), p = (textContent, className = '') => el('p', { textContent, className });
const button = (words, id, onPress, look?, does: Does = 'run') => actionNode(words, { does, type: 'button', id, class: look }, onPress);
const show = (...kids) => main.replaceChildren(...kids);
const is = (state) => { root.dataset.ready = 'how-said-talk'; root.dataset.state = state; };
const pause = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
/** After his press the last words may still be on their way, ms. */
const LATE_MS = 2500;
/** Before so many words nobody knows what is usual for him: only silences are marked. About half a minute of talk. */
const USUAL = 60;
/** Quiet for so long, and the page says what hands over, in case his words for it were misheard. It still waits. */
const LONG_MS = 8000;
/** A talk counts once Claude has answered this often. */
const COUNTS = 2;
/** One line for his Terminal: his own copy of the app beside the lifting one, answered by his own Claude Code. */
const LAPTOP = 'cd ~/Developer && { [ -d domestique-talk ] || git clone --depth 1 https://github.com/ejclark/domestique.git domestique-talk; } && cd domestique-talk && git pull -q --ff-only && npm run talk';

/** A voice of this computer's own: a browser's "Google" voices are spoken far away, and the answers hold his thoughts. Where there is none, the browser picks. */
function Spoken(text) {
  const u = new SpeechSynthesisUtterance(text), own = speechSynthesis.getVoices().filter((v) => v.localService && /^en\b/i.test(v.lang)), v = own.find((x) => x.default) ?? own[0];
  if (v) { u.voice = v; u.lang = v.lang; }
  return u;
}

const partner = createPartner({ storage: phone });
const judged = () => { try { return JSON.parse(phone.getItem(K.talkTrial)) ?? []; } catch { return []; } };
const clock = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec) % 60).padStart(2, '0')}`;
const cost = (usd) => (partner.by === 'laptop' ? 'On your own Claude plan' : `This talk: ${costSaid(usd)}`);

/** One talk, from the press to its end. */
async function talk() {
  is('opening');
  const marked = toss(), echo = new Echo(), floor = new Floor({ echo }), history = [], usual = [];
  let ears = null, n = 0, usd = 0, asked = 0, busy = false, heardHim = false, failed = null, over: (...a: any[]) => any = () => {};
  /** The sound of his turn, and the times of its words, worked out while he talks. */
  let turn = null;
  const begin = () => { turn = { at: n / 16000, parts: [], when: timer(ears.read) }; };
  const says = p('', 'whose'), its = p('', 'its'), live = el('div', { className: 'live' }), when = p('', 'small'), spent = p('', 'small'), note = p('', 'small');
  const voice = createBuddyVoice({ Utterance: Spoken, onHealth: (h) => { note.textContent = h === 'ok' ? '' : 'This computer’s voice didn’t speak. The answer is on the screen.'; } });
  const main1 = button('Over to you (Space)', 'turn', () => (floor.whose === 'his' ? hand() : floor.whose === 'claude' ? stop() : again()), 'last');
  const draw = () => {
    root.dataset.whose = floor.whose;
    says.textContent = busy || floor.whose === 'thinking' ? 'Thinking. Go on if you weren’t done.' : floor.whose === 'claude' ? 'Claude. Talk over it to stop it.' : failed ?? (floor.still > LONG_MS ? 'Still your turn. Done? Say “over to you”, or press Space.' : 'Your turn. Take your time.');
    if (floor.whose !== 'claude') live.textContent = floor.text.split(' ').slice(-26).join(' ');
    main1.textContent = floor.whose === 'claude' ? 'Stop, my turn (Space)' : floor.whose === 'thinking' ? 'Wait, I wasn’t done (Space)' : failed ? 'Ask again (Space)' : 'Over to you (Space)';
    its.hidden = floor.whose === 'claude' || !its.textContent;
    spent.textContent = cost(usd);
  };
  /** He goes on: what Claude was about to say is too early. */
  const again = () => { asked += 1; floor.back(); draw(); };
  const quiet = () => { floor.quiet(); ears.ear.still(false); begin(); draw(); };
  const stop = () => { if (floor.whose !== 'claude') return; voice.cut(); history.at(-1).cut = true; quiet(); };

  /** His words of this turn as Claude gets them. Both ways are worked out every time, so that a talk takes as long with the marks as without. */
  const written = async (lines) => {
    const own = lines.filter((l) => !l.over), words = await turn.when.words(own.map((l) => ({ ...l, from: l.from - turn.at })), ears.of);
    const x = new Float32Array(turn.parts.reduce((s, q) => s + q.length, 0));
    turn.parts.reduce((at, q) => { x.set(q, at); return at + q.length; }, 0);
    const now = measure(x, words), said = marks([...usual, ...now]).words.slice(usual.length);
    if (usual.length + now.length < USUAL) for (const w of said) { delete w.lean; delete w.pace; }
    const first = lines.filter((l) => l.over).map((l) => l.text), as = (f) => [...first, f({ words: said })].filter(Boolean).join(' ');
    const both = { plain: as(asPlain), marks: as(asText) };
    return { now, said: marked ? both.marks : both.plain, both };
  };

  /** Over to Claude. */
  async function hand() {
    if (busy || floor.whose !== 'his' || !floor.text) return;
    busy = true; failed = null; asked += 1;
    const mine = asked;
    draw();
    for (const until = performance.now() + LATE_MS; !floor.settled && performance.now() < until;) await pause(60);
    if (mine !== asked) { busy = false; return; }
    const lines = floor.take();
    draw();
    try {
      const w = await written(lines);
      busy = false;
      if (mine !== asked) return draw();
      const r = await partner.ask({ said: w.said, history });
      usd += costUsd(r.usage);
      if (mine !== asked) return draw();
      if (!r.text) { failed = r.why; floor.back(); return draw(); }
      usual.push(...w.now);
      await answer(r.text, w);
    } catch (err) { busy = false; over(err); }
  }

  async function answer(text, w) {
    const h = { said: w.said, both: w.both, reply: '', cut: false };
    history.push(h);
    floor.speaks();
    ears.ear.still(true);
    its.textContent = text;
    draw();
    for (const part of pieces(text)) {
      if (floor.whose !== 'claude' || history.at(-1) !== h) return;
      live.textContent = part;
      h.reply = `${h.reply} ${part}`.trim();
      echo.said(part);
      voice.say(part);
      while (voice.active() && !h.cut) await pause(60);
    }
    if (floor.whose === 'claude' && !h.cut) quiet();
  }

  let look = null;
  const close = () => { clearInterval(look); voice.cut(); ears?.close(); delete root.dataset.whose; document.removeEventListener('keydown', key); };
  /** Space is his press wherever he last clicked. */
  const key = (e) => { if (e.code === 'Space' && !e.repeat && e.target === document.body) { e.preventDefault(); main1.click(); } };
  try {
    ears = await listen({ show, title: TITLE, voice: () => heardHim, heard: (x) => {
      n += x.length;
      if (floor.whose !== 'claude' && turn) { turn.parts.push(x); turn.when.give(x); }
      when.textContent = clock(n / 16000);
    }, line: (d) => {
      heardHim = true;
      failed = null;
      const what = floor.line(d);
      if (what === 'cut') stop();
      if (what === 'more') again();
      draw();
    } });
    begin();
    draw();
    show(el('div', { className: 'top' }, ears.ear.node, el('div', {}, when, spent)), ears.ear.shout, says, live, its, note,
      p('Pauses are yours: it waits. Say “over to you”, ask it something, or press Space. “End the talk” ends it.', 'small'), main1, button('End the talk', 'end', () => over(), 'quiet'));
    main1.focus({ preventScroll: true });
    document.addEventListener('keydown', key);
    ears.start();
    is('talking');
    look = setInterval(() => { const how = busy ? null : floor.over(); if (floor.still > LONG_MS !== says.textContent.startsWith('Still')) draw(); if (how === 'end') over(); else if (how && !failed) hand(); }, 150);
    const err = await Promise.race([new Promise((ok) => { over = ok; }), ears.died]);
    if (err instanceof Error) throw err;
    asked += 1;
    close();
    judge({ marks: marked, sec: Math.round(n / 16000), usd: Math.round(usd * 1e5) / 1e5, by: partner.by }, history);
  } catch (err) {
    asked += 1;
    close();
    console.warn('think out loud', err?.name);
    const no = err?.name === 'NotAllowedError';
    show(h1(no ? 'It needs your microphone' : 'It stopped'), p(no ? 'Click the icon left of the address, allow the microphone, then try again.' : `It stopped at: ${String(err?.message ?? err).slice(0, 120)}. This talk doesn’t count.`), button('Try again', 'start', talk, 'last'));
    if (history.length) main.append(copyOf(history));
    is('stopped');
  }
}

/** The whole talk, to paste somewhere: the only way his words leave besides the answers. */
function copyOf(history) {
  const b = button('Copy the talk', 'copy', async () => {
    const text = history.map((h) => `Me: ${h.both.marks}\n\nClaude: ${h.reply}${h.cut ? ' (I cut in here)' : ''}`).join('\n\n');
    b.textContent = await navigator.clipboard.writeText(text).then(() => 'Copied', () => 'The copy was refused');
  }, 'no', 'send');
  return b;
}

/** The one question, and only then which it was. */
function judge(row, history) {
  if (history.length < COUNTS) {
    show(h1('That was a short one'), p(`A talk counts once Claude has answered ${COUNTS} times. ${cost(row.usd)}.`), button('Talk again', 'again', talk, 'last'), ...(history.length ? [copyOf(history)] : []));
    return is('short');
  }
  const answer = (got) => {
    const list = judged();
    if (got !== null) { list.push({ at: Date.now(), ...row, got }); phone.setItem(K.talkTrial, JSON.stringify(list)); }
    const all = el('p', { className: 'small', textContent: progress(list) });
    show(h1(row.marks ? 'This one had the marks' : 'This one had your words alone'), p(row.marks ? 'Claude saw your silences, the words you lean on and your changes of pace.' : 'Claude got the same words with nothing about how you said them.'), p(`${clock(row.sec)} of talk. ${cost(row.usd)}.`, 'small'), ...verdict(list), all,
      el('div', { className: 'row' }, button('Talk again', 'again', talk), copyOf(history)));
    main.querySelector('#again').focus({ preventScroll: true });
    is('told');
  };
  show(h1('Did it get what you meant?'), p('Think of the whole talk, not one answer. Then you see whether it had the marks.'), el('div', { className: 'two' }, button('Yes', 'yes', () => answer(true), undefined, 'save'), button('Not quite', 'no', () => answer(false), undefined, 'save')), button('Something broke, don’t count it', 'broke', () => answer(null), 'quiet'));
  is('judge');
}
const progress = (list) => `${list.length} of ${RULE.talks} talks judged. That many show a big difference, not a small one, and a small one isn’t worth keeping.`;
/** What the rule says, once it can. */
function verdict(list) {
  const s = standing(list);
  return s.verdict ? [el('p', {}, el('strong', { textContent: s.verdict === 'keep' ? 'The marks stay. ' : 'The marks go. ' }), `It got you in ${s.a} of ${s.m} talks with them and ${s.b} of ${s.n} without.`)] : [];
}

/** No key here yet: his own, pasted into this page, or his laptop's Claude plan. */
function door() {
  const input = el('input', { type: 'password', autocomplete: 'off', spellcheck: false, name: 'key' }), told = p('', 'small'), copy = button('Copy that line', 'line', async () => { copy.textContent = await navigator.clipboard.writeText(LAPTOP).then(() => 'Copied', () => 'The copy was refused'); }, 'no', 'send');
  const form = el('form', { onsubmit: async (e) => { e.preventDefault(); told.textContent = 'Trying it'; const r = await tryClaude(phone, input.value); told.textContent = r.text.replace(/^Connected\. Start a ride[^.]*: the mic comes on by itself\./, 'Connected.'); if (r.kept) begin(); } }, el('label', {}, 'Your own Claude key, best one with a low spending limit. It stays in this browser and goes only to Claude.', input), actionNode('Use this key', { does: 'save', type: 'submit', id: 'keep', class: 'no' }));
  told.setAttribute('role', 'status');
  show(h1('Who answers you?'), p('Free, on your own Claude plan: paste this into Terminal on your Mac. The page opens from there.'), el('pre', { textContent: LAPTOP }), copy, p('Or here, for less than 10 cents per ten minutes:'), form, told);
  is('door');
}

async function begin() {
  const no = await begins(show);
  if (no === 'again') return;
  if (no === 'stuck') { main.append(button('Load it again', 'start', () => location.reload(), 'last')); return is('unable'); }
  if (no) return is(no);
  if (!partner.ready()) return door();
  const ear = await store('have'), have = ear && await kept('have'), mb = ear ? 61 : 226, list = judged();
  show(h1('Think out loud, and hear an answer'), p('Talk as long as you like. A pause never ends your turn. Say “over to you”, ask it something, or press Space, and Claude answers. Talk over it to stop it.'), ...verdict(list),
    p(`A coin decides whether Claude gets how you say things or your words alone. You see which after you’ve said whether it got you. ${progress(list)}`, 'small'),
    p(`Your sound stays in this page. Your words go to Claude${partner.by === 'laptop' ? ', on your own plan' : ', for less than 10 cents per ten minutes'}. ${have ? '' : `The listener downloads once, ${mb} MB.`}`, 'small'),
    button(have ? 'Start talking' : `Download ${mb} MB and start`, 'start', talk, 'last'));
  main.querySelector('#start').focus({ preventScroll: true });
  is('start');
}
begin();
