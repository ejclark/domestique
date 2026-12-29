/**
 * "Know my voice" on the laptop's lifting page (ADR 0119), a trial that is off until it is switched on in Plan and settings. On, the next Start asks for
 * the sample first, once: three lines read out loud, about 15 seconds. From then on a line in another voice is let pass: not acted on, not kept.
 * The switch off, or Forget my voice, takes the sample away for good.
 */
import { Ear, forget, saved } from './ear.js';

const mark = document.querySelector('meta[name="local-mark"]').content;
const ON = 'domestique:know-my-voice';
const NEED = 10; // seconds of voice: 20 and 30 did no better
const LINES = ['That last set felt heavy, but the next one should be fine.', 'Tell me when to rest, and tell me when to go.', 'Ready. Done. Go back. Ten reps. Five pounds lighter.'];
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const post = (op) => fetch('/local/voice', { method: 'POST', headers: { 'content-type': 'application/json', 'x-coach-laptop': mark }, body: JSON.stringify({ op }) }).then((r) => (r.ok ? r.json() : { error: true })).catch(() => ({ error: true }));
const on = () => localStorage.getItem(ON) === 'yes';

let session = null;
/** The model, opened once; about half a second. */
async function model(data, frames) {
  session ??= (async () => {
    const ort = await import('/local/voice/ort.wasm.min.mjs');
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.wasmPaths = '/local/voice/';
    return { ort, run: await ort.InferenceSession.create('/local/voice/titanet-small.onnx', { executionProviders: ['wasm'] }) };
  })();
  session.catch(() => { session = null; });
  const { ort, run } = await session;
  const out = await run.run({ audio_signal: new ort.Tensor('float32', data, [1, 80, frames]), length: new ort.Tensor('int64', BigInt64Array.of(BigInt(frames)), [1]) }, ['embs']);
  return out.embs.data;
}

const ear = new Ear({ storage: localStorage, model });
/** What the app asks (src/strength/buddy-ui.js): null while the trial is off or has no sample, and then everything is as it was. */
globalThis.domestiqueWhose = () => (on() && ear.mine ? ear : null);

/* ---------- the switch ---------- */
const box = el('input', { type: 'checkbox', id: 'my-voice' }), line = el('span'), again = el('button', { type: 'button', className: 'st-ghost', id: 'my-voice-forget', textContent: 'Forget my voice' });
const row = el('div', { id: 'my-voice-row' }, el('label', { className: 'st-switch' }, box, line), again);
const buddy = document.getElementById('listen').closest('label'), under = buddy.nextElementSibling;
(under?.matches('.st-set-under') ? under : buddy).after(row); // what goes where stays with the gym buddy
const draw = (words = '') => {
  box.checked = on();
  again.hidden = !ear.mine;
  line.replaceChildren(el('b', { textContent: 'Know my voice (trial)' }), words || (!on() ? 'Off: songs and other people can work the coach.' : ear.mine ? 'The coach answers to you and lets songs and other people pass.' : 'Your next Start asks you to read three lines first.'));
};
box.addEventListener('change', async () => {
  if (!box.checked) { localStorage.removeItem(ON); return draw(); }
  box.disabled = true;
  draw('Getting two files, 55 MB, only this once.');
  box.checked = true;
  const got = await post('bring');
  box.disabled = false;
  if (got.here) localStorage.setItem(ON, 'yes');
  draw(got.here ? '' : "It couldn't get its files. Check the internet, then switch it on again.");
});
again.addEventListener('click', () => { forget(localStorage); ear.mine = null; localStorage.removeItem(ON); draw(); });

/* ---------- the sample, before the first workout with it on ---------- */
const bar = el('progress', { max: 1, value: 0 }), say = el('p', { className: 'st-sub', role: 'status' }), go = el('button', { type: 'button', className: 'st-primary', textContent: 'Start reading' }), later = el('button', { type: 'button', className: 'st-ghost', textContent: 'Not now' });
const sheet = el('section', { id: 'my-voice-sheet', className: 'st-sheet', role: 'dialog', hidden: true },
  el('div', { className: 'st-sheet-bar' }, el('h1', { id: 'my-voice-title', textContent: 'Read this out loud, once' }), later),
  el('p', { className: 'st-sub', textContent: 'About 15 seconds, as you would talk in a workout. The coach learns your voice from it. Only numbers are kept, on this laptop; the sound is thrown away.' }),
  el('div', { id: 'my-voice-lines' }, ...LINES.map((textContent) => el('p', { textContent }))), bar, say, go);
sheet.setAttribute('aria-labelledby', 'my-voice-title');
bar.setAttribute('aria-label', 'How much of your voice it has');
document.querySelector('main').append(sheet);
document.head.append(el('style', { textContent: '#my-voice-lines p { font-size: 26px; line-height: 1.35; margin: 10px 0; } #my-voice-sheet progress { width: 100%; height: 14px; accent-color: var(--lime); } #my-voice-row { display: flex; align-items: center; gap: 12px; } #my-voice-forget { flex: none; width: auto; }' }));

/** @returns {Promise<boolean>} is there a sample now? */
const ask = () => new Promise((done) => {
  const stop = new AbortController(), pick = document.getElementById('pick');
  const end = (ok) => { stop.abort(); sheet.hidden = true; pick.hidden = false; go.disabled = false; bar.value = 0; say.textContent = ''; draw(); done(ok); };
  pick.hidden = true;
  sheet.hidden = false;
  go.focus();
  later.onclick = () => { ear.close(); end(false); };
  go.onclick = async () => {
    go.disabled = true;
    say.textContent = 'Listening. If the bar isn’t full at the end, read them again.';
    try {
      if (await ear.learn(NEED, (share) => { bar.value = share; if (share === 1) say.textContent = 'Got it.'; }, stop.signal)) end(true);
    } catch (err) {
      console.error('my voice', err);
      go.disabled = false;
      say.textContent = err?.name === 'NotAllowedError' ? "Chrome doesn't let this page use the microphone. Allow it beside the address, then press Start reading." : "That didn't work. Press Start reading to try again.";
    }
  };
});
document.addEventListener('click', async (e) => {
  const start = e.target.closest?.('#start, #start-day');
  if (!start || !on() || ear.mine || e.detail === -1) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (!(await ask())) localStorage.removeItem(ON); // said not now: this workout goes on without it
  draw();
  start.click();
}, true);
draw();
