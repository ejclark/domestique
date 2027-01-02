/**
 * The phone test (hear.html, ADR 0159): one button, then it leads. Can one fast listener serve phone and laptop alike, beside the 3D lifter and the coach's voice?
 * It brings the reader, the finder of speech and the program that runs them (about 62 MB) from this site, checks each file, starts the lifter, has fourteen orders said,
 * four of them while the coach talks, and one sentence, and ends on one verdict and a report to copy. The sound is worked on in hear-worker.ts and thrown away, and nothing is sent.
 * What spoils the test itself (he leaves the page, another app takes the microphone) stops it and is said; what it couldn't try is "not tested", never a yes or a no.
 */
import { actionNode } from './kit/press/button.ts';
import { verdict } from './hear.ts';
import type { Seen } from './hear.ts';
import { COACH, OVER_COACH, SAY, SENTENCE } from './hear-lines.ts';
import { ear, letGo, listenBy, open, shut, ways } from './hear-mic.ts';
import type { Line } from './hear-mic.ts';
import { AT, EAR as FILES } from './reader-files.ts';
import { K } from './saved-keys.ts';
import { phone } from './saved.ts';
import { paint, prepare, state } from './strength/in3d.ts';
import { parseHeard } from './strength/heard.ts';

/** So long he has for a line, ms; then it is missed. */
const WAIT_MS = 5000;

const main = document.getElementById('hear');
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const show = (...kids) => { main.replaceChildren(...kids); main.querySelector('button')?.focus({ preventScroll: true }); };
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
const press = (...labels) => new Promise((ok) => {
  main.append(el('div', { className: 'two' }, ...labels.map((textContent, i) => actionNode(textContent, { does: 'run', type: 'button', class: i ? 'no' : 'all' }, () => ok(i)))));
  main.querySelector<HTMLElement>('.two button').focus({ preventScroll: true });
});

/** No answer for this long and it says so, instead of a bar that stands still. */
const STALL_MS = 30000;
const soon = (what, name) => { let t; return Promise.race([what, new Promise((_, no) => { t = setTimeout(() => no(new Error(`${name}: no answer`)), STALL_MS); })]).finally(() => clearTimeout(t)); };
/** Are they on the site? Asked before the phone is asked for its microphone. */
const there = () => Promise.all(Object.keys(FILES).map(async (name) => { const r = await soon(fetch(new URL(name, AT), { method: 'HEAD', cache: 'no-store' }), name); if (!r.ok) throw new Error(`${name}: ${r.status}`); }));

async function bring(onShare: (share: number) => void): Promise<Record<string, ArrayBuffer>> {
  const all = Object.values(FILES).reduce((a, [size]) => a + size, 0), got: Loose = {};
  let n = 0;
  for (const [name, [size, sha]] of Object.entries(FILES)) {
    const r = await soon(fetch(new URL(name, AT), { cache: 'no-store' }), name); // or the browser keeps 60 MB of its own accord
    if (!r.ok) throw new Error(`${name}: ${r.status}`);
    const b = new Uint8Array(size);
    let i = 0;
    for (const reader = r.body.getReader(); ;) {
      const { done, value } = await soon(reader.read(), name);
      if (done) break;
      if (i + value.length > size) throw new Error(`${name}: too long`);
      b.set(value, i);
      i += value.length;
      n += value.length;
      onShare(n / all);
    }
    const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((x) => x.toString(16).padStart(2, '0')).join('');
    if (i !== size || hash !== sha) throw new Error(`${name}: not the file that was tested`);
    got[name] = b.buffer;
  }
  return got;
}

const big = (small, word) => show(stage, el('div', { className: 'say' }, el('p', { textContent: small }), el('b', { textContent: word })));

/* ---------- the lifter ---------- */
const stage = el('div', { className: 'stage' });
let gaps: number[] = [], drawing = false;
/** He curls until the test is over, and every picture's distance from the last is written down. */
function lift() {
  drawing = true;
  let was = 0;
  requestAnimationFrame(function next(t) {
    if (!drawing) return;
    if (was) gaps.push(t - was);
    paint(stage, { ex: 'curl', lb: 20, k: (1 - Math.cos(t / 900)) / 2 }, was ? t - was : 16);
    was = t;
    requestAnimationFrame(next);
  });
}
const pictures = () => { const g = gaps; gaps = []; return { fps: g.length ? (1000 * g.length) / g.reduce((a, x) => a + x, 0) : 0, worst: g.length ? Math.max(...g) : 0 }; };

/* ---------- what was said ---------- */
const plain = (t) => t.toLowerCase().replace(/[^a-z0-9' ]/g, '');
const means = (t) => { const p = parseHeard(t); return p ? JSON.stringify(p) : plain(t); };
/** What came for one line. hit: the one that was asked for; wrong: how many were taken for another order; sound: did the microphone pick anything up, made out or not */
type Came = { got: Line[], hit: Line|null, wrong: number, sound: boolean };
/** One line, until it comes or the time is over. */
const listen = (want: string|null, over: Promise<unknown>) => new Promise<Came>((ok) => {
  const from = performance.now(), got: Line[] = [];
  let sound = false;
  const end = (hit: Line|null) => { if (ear.line === mine) ear.line = () => {}; ok({ got, hit, wrong: got.filter((d) => d.order && d !== hit).length, sound }); };
  const mine = (d: Line) => {
    if (d.after > performance.now() - from) return; // said before it was asked for
    sound = true;
    if (!d.text) return;
    got.push(d);
    if (want === SENTENCE ? d.sec > 1.5 : want !== null && means(d.text) === means(want)) end(d);
  };
  ear.line = mine;
  void over.then(() => end(null));
});
/** Did the coach's voice ever start? A phone without an English one says nothing, and then nothing was tested. */
let spoke = false;
/** The coach says this. @returns over when he is, or when he never starts */
const speak = (text: string) => new Promise<void>((ok) => {
  const u = new SpeechSynthesisUtterance(text), late = setTimeout(ok, 4000);
  Object.assign(u, { lang: 'en-US', onstart: () => { spoke = true; clearTimeout(late); setTimeout(ok, 25000); }, onend: () => ok(), onerror: () => ok() });
  speechSynthesis.speak(u);
});
/** Of a sentence's words, how many came. */
const words = (text) => { const has = plain(text).split(/\s+/); return plain(SENTENCE).split(' ').filter((w) => has.includes(w)).length; };

/**
 * Where the test is, in a few words and nothing else, kept while the page is in front. A phone that closes the page for want of memory says nothing; leaving it, loading it again or going elsewhere does,
 * and that takes the mark away. So one that is still there at the next opening, in whatever tab, is a page that the phone closed by itself.
 */
function kept(to?: string|null) {
  try {
    const was = phone.getItem(K.hearAt);
    if (to) phone.setItem(K.hearAt, to); else if (to === null) phone.removeItem(K.hearAt);
    return was;
  } catch { return null; }
}
const fell = kept();
let at: string|null = null;
const mark = (to: string|null) => { at = to; if (to === null || document.visibilityState === 'visible') kept(to); };

/** He left while it measured. */
class Left extends Error {}
function whyNot(err) {
  if (err?.name === 'NotAllowedError') return 'The phone needs your yes to use the microphone. Press the icon beside the address, allow the microphone, then start again.';
  if (err instanceof Left) return 'You left the page, or the screen went off, and then it can’t measure. Start again and stay on it to the end.';
  return `Take a screenshot and send it to Claude. It stopped at: ${String(err?.message ?? err).slice(0, 120)}`;
}

type Said = Came & { line: string, over: boolean };
/** The same promise, or the end of the test if something breaks. */
type Or = <T>(x: Promise<T>) => Promise<T>;
/** The fourteen lines, one at a time. */
async function lines(or: Or) {
  const rows: Said[] = [], n = SAY.length;
  for (const [i, line] of SAY.entries()) {
    const over = i >= n - OVER_COACH;
    mark(`line ${i + 1} of ${n}`);
    const coach = over ? speak(COACH[i % 2]) : null;
    if (over) await or(pause(700));
    big(over ? 'Say it while the coach talks' : `Say, ${i + 1} of ${n}`, line);
    const came = await or(listen(line, pause(WAIT_MS))), last = came.got.at(-1)?.text;
    rows.push({ line, over, ...came });
    big(`${came.hit ? 'Heard' : 'Missed'}, ${i + 1} of ${n}`, came.hit ? `✓ ${came.hit.text}` : last ? `It heard “${last}”` : 'It heard nothing');
    await or(Promise.all([coach, pause(600)]));
  }
  return rows;
}

const wait = (h1: string, text: string, ...more: HTMLElement[]) => show(el('h1', { textContent: h1 }), el('p', { textContent: text }), ...more);
/** The files, and the lifter on the stage, measured with nobody listening. */
async function ready(or: Or) {
  const bar = el('progress', { max: 1, value: 0 }), t0 = performance.now();
  bar.setAttribute('aria-label', 'How much has come');
  wait('Getting ready', 'It brings 62 MB. Put the phone where it stands when you lift.', bar);
  const files = await bring((share) => { bar.value = share; }), broughtSec = Math.round((performance.now() - t0) / 1000);
  wait('The lifter is coming', 'A few seconds more.');
  mark('starting the lifter');
  await or(Promise.race([prepare(['curl']), pause(25000)]));
  show(stage, el('h1', { textContent: 'Watch him for a moment' }), el('p', { textContent: 'This is how smoothly he moves with nobody listening.' }));
  lift();
  await or(pause(1500));
  const { ready: there, man } = state();
  pictures();
  await or(pause(5000));
  return { files, broughtSec, first: { ready: there, man }, before: pictures() };
}

/** What he sees last: the verdict, and the report to copy. */
function ending(seen: Seen, sentence: string, more: object) {
  const v = verdict(seen), report = JSON.stringify({ test: 'phone-ear 2', ok: v.ok, title: v.title, ...more }), say = el('p', { className: 'small' });
  show(el('h1', { textContent: v.title }),
    el('ul', {}, ...v.rows.map((r) => { const li = el('li', {}, el('b', { textContent: `${r.name}: ` }), r.text); li.dataset.ok = r.ok === null ? 'none' : r.ok ? 'yes' : 'no'; return li; })),
    el('p', { textContent: `Your sentence came out as “${sentence || 'nothing'}”.` }),
    el('p', { textContent: 'Copy the report and paste it in your chat with Claude: it decides whether the coach gets this listener.' }),
    actionNode('Copy the report', { does: 'run', type: 'button', class: 'last' }, async () => { const ok = await navigator.clipboard.writeText(report).then(() => true, () => false); say.textContent = ok ? 'Copied. Now paste it in your chat with Claude.' : 'It couldn’t be copied. Take a screenshot instead.'; }), say,
    el('p', { className: 'small', textContent: 'The report holds the words it wrote down. No sound was kept or sent.' }),
    el('p', { className: 'small', textContent: 'Listener: NVIDIA Conformer-CTC Small, CC BY 4.0, packed by sherpa-onnx, and Silero, MIT.' }));
  Object.assign(document.documentElement.dataset, { report, result: v.ok ? 'yes' : 'no' });
}

/** From the microphone's yes to the last line. @param closing what has to be closed afterwards, the last one first @returns what to show then */
async function test(or: Or, no: (e: Error) => void, closing: (() => unknown)[]) {
  await there();
  const { found, headset } = await ways();
  closing.push(() => letGo(found[0].id).catch(() => {})); // the music goes back to how it was
  const { files, broughtSec, first, before } = await ready(or), t = performance.now();
  mark('starting the listener');
  closing.push(shut);
  await or(open(files));
  const loadedMs = Math.round(performance.now() - t);
  ear.fail = no;
  const mic = await or(listenBy(found));
  closing.push(mic.close);
  show(stage, el('h1', { textContent: 'Say each line you see' }), el('p', { textContent: 'Fourteen short ones, in your normal voice. For the last four the coach’s voice talks at the same time: just keep going. One longer sentence comes at the end.' }));
  await or(press('Ready'));
  pictures();
  const rows = await lines(or);
  big('Say nothing, let the coach talk', 'Shh');
  const own = await or(listen(null, speak(COACH.join(' ')).then(() => pause(1500))));
  mark('the sentence');
  show(stage, el('div', { className: 'say' }, el('p', { textContent: 'Now read this out loud' }), el('b', { className: 'long', textContent: SENTENCE })));
  const talk = await or(listen(SENTENCE, pause(12000))), during = pictures(), three = state();
  const heard = (r: Said) => Boolean(r.hit) && (r.over || !r.wrong), hits = rows.filter(heard), over = rows.filter((r) => r.over);
  const seen: Seen = {
    alone: hits.filter((r) => !r.over).length, ofAlone: rows.length - over.length, over: hits.filter((r) => r.over).length, ofOver: over.length, secs: hits.map((r) => r.hit.after / 1000),
    before: before.fps, during: during.fps, worst: during.worst, first, last: { ready: three.ready, man: three.man }, why: three.why, fell,
    spoke, picked: own.sound, headset, wrong: over.reduce((n, r) => n + r.wrong, own.wrong),
  };
  const sentence = talk.hit?.text ?? talk.got.map((d) => d.text).join(' ');
  return () => ending(seen, sentence, {
    ...seen, heard: `${hits.length}/${rows.length}`, lines: rows.map((r) => [r.line, r.over ? 'over coach' : '', r.hit ? Math.round(r.hit.after) : null, r.got.map((d) => `${d.text}${d.order ? '' : ' (talk)'}`).join(' | ')]),
    readMs: hits.map((r) => Math.round(r.hit.took)), lateMs: Math.round(ear.late), coachAlone: own.got.map((d) => [d.text, d.order]), sentence: [sentence, `${words(sentence)}/${plain(SENTENCE).split(' ').length}`],
    lifter: { frameMs: three.frameMs, loadMs: three.loadMs, fps: three.fps }, mic: [mic.name, mic.way.how], broughtSec, loadedMs, cores: navigator.hardwareConcurrency, agent: navigator.userAgent,
  });
}

/** One at a time: two would share the ear. */
let busy = false;
async function run() {
  if (busy) return;
  busy = true;
  spoke = false;
  wait('Getting ready', 'If the phone asks for the microphone, say yes.');
  let no: (e: Error) => void = () => {}, lock = null, end: () => void;
  const broke = new Promise<never>((_, x) => { no = x; }), or: Or = (x) => Promise.race([x, broke]), closing: (() => unknown)[] = [];
  broke.catch(() => {});
  const awake = async () => { lock = await navigator.wakeLock?.request('screen').catch(() => null); };
  const turned = () => {
    if (document.visibilityState === 'visible') { kept(at); return void awake(); }
    kept(null);
    if (at !== 'getting ready') no(new Left('left')); // the files may come while he is elsewhere; what is measured may not
  };
  const gone = () => { kept(null); };
  document.addEventListener('visibilitychange', turned);
  addEventListener('pagehide', gone);
  try {
    await awake();
    mark('getting ready');
    end = await test(or, no, closing);
  } catch (err) {
    console.warn('phone test', err);
    end = () => {
      wait('The test stopped', whyNot(err), actionNode('Start again', { does: 'run', type: 'button', class: 'last' }, run));
      document.documentElement.dataset.result = 'stopped';
    };
  }
  document.removeEventListener('visibilitychange', turned);
  removeEventListener('pagehide', gone);
  mark(null);
  drawing = false;
  lock?.release?.();
  globalThis.speechSynthesis?.cancel();
  for (const close of closing.reverse()) await close();
  busy = false;
  end();
}

mark(null);
show(el('h1', { textContent: 'Can your phone hear you for the coach?' }),
  ...(fell ? [el('p', { className: 'fell', textContent: `Last time the phone closed the page at “${fell}”, and it may have run out of memory. Try once more: the report will say so too.` })] : []),
  el('p', { textContent: 'Three minutes. You say fourteen short lines while the 3D lifter moves, and it shows what it heard and how fast.' }),
  el('p', { className: 'small', textContent: 'It downloads 62 MB, so use Wi-Fi. Turn the sound up, and if you lift with a headset, put it on. It asks for your microphone; the sound stays on this phone and isn’t kept.' }),
  actionNode('Start', { does: 'run', type: 'button', id: 'start', class: 'last' }, run));
document.documentElement.dataset.ready = 'hear';
