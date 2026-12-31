/**
 * A recogniser that runs inside the page, dressed as the browser's own (start, stop, result, end), so src/talk-listen.js and the whole app use it not
 * knowing. A test only: nothing of the app loads it, and it fetches its model from its maker. Runs in the page; the engine runs in a worker.
 */
const BLOCK = `registerProcessor('take', class extends AudioWorkletProcessor {
  constructor() { super(); this.a = new Float32Array(1600); this.n = 0; }
  process([[x]]) { if (x) for (const v of x) { this.a[this.n++] = v; if (this.n === 1600) { this.port.postMessage(this.a); this.a = new Float32Array(1600); this.n = 0; } } return true; }
});`;

let one = null;
/** The engine, once for the page: model loaded, sound flowing into it. */
function engine({ name, terms, tune, every, cut, track }) {
  one ??= (async () => {
    const at = performance.now(), add = window.micAdd, size = name.split('-')[1];
    const w = new Worker('/tools/mic/in-page-moonshine.js', { type: 'module' }), e = { w, on: null, passes: 0, busy: 0 };
    await new Promise((ok, no) => {
      w.onerror = (x) => { add('engine', { name, fail: x.message ?? 'the worker never started' }); no(new Error('engine')); };
      w.onmessage = ({ data: d }) => {
        if (d.k === 'ready') { add('engine', { name, took: Math.round(performance.now() - at) / 1000, bytes: d.bytes }); ok(); }
        else if (d.k === 'fail') { add('engine', { name, fail: d.why }); no(new Error(d.why)); }
        else if (d.k === 'pass') add('pass', { busy: Math.round(d.busy) / 1000, sound: d.sound, behind: d.behind });
        else e.on?.(d);
      };
      w.postMessage({ k: 'load', size, terms, tune, every, cut });
    });
    const ac = new AudioContext({ sampleRate: 16000 });
    await ac.audioWorklet.addModule(URL.createObjectURL(new Blob([BLOCK], { type: 'text/javascript' })));
    const stream = track ? new MediaStream([track]) : await navigator.mediaDevices.getUserMedia({ audio: true }), node = new AudioWorkletNode(ac, 'take');
    node.port.onmessage = ({ data }) => w.postMessage({ k: 'sound', x: data }, [data.buffer]);
    ac.createMediaStreamSource(stream).connect(node).connect(ac.destination);
    await ac.resume();
    return e;
  })();
  return one;
}

export class InPage extends EventTarget {
  constructor() { super(); this.lines = []; this.live = false; }

  say(type, more = {}) {
    const e = Object.assign(new Event(type), more);
    this.dispatchEvent(e);
  }

  async start(track) {
    let e;
    try { e = await engine({ ...window.micEngine, track }); } catch { this.say('error', { error: 'audio-capture' }); return this.say('end'); }
    if (this.dropped) return;
    this.live = true;
    e.on = (d) => this.take(d);
    this.say('start');
    this.say('audiostart');
  }

  /** Words of one line, growing or whole. */
  take({ text, done }) {
    if (!this.live || (!text.trim() && !this.open)) return;
    if (!this.open) { this.say('speechstart'); this.lines.push(null); this.open = true; }
    if (text.trim()) this.lines[this.lines.length - 1] = Object.assign([{ transcript: text, confidence: 0.9 }], { isFinal: done });
    if (done) this.open = false;
    if (this.lines.at(-1)) this.say('result', { resultIndex: this.lines.length - 1, results: this.lines });
  }

  stop() { this.shut(); }
  abort() { this.dropped = true; this.shut(); }
  shut() {
    if (!this.live) return;
    this.live = false;
    setTimeout(() => { this.say('audioend'); this.say('end'); }, 0);
  }
}
