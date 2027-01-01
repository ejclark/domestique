/**
 * A lifter who follows the gym buddy through a whole workout by voice alone, in the page (it is handed over as text, so
 * it can't import anything). It reads only what a lifter could: the screen and what is said out loud.
 * @param o plan: something other than the usual for a
 *   moment, line by line, by "<nth working set>:rest" or "<nth working set>:set"; stopAt: come back after this many sets are done;
 *   again: "ready" is said again while the workout still waits for it, as a person does; setSec: how long a set takes them, seconds a rep and seconds before the first
 */
export async function lifter({ plan = {}, stopAt = Infinity, maxMin = 90, again = false, setSec = [3.5, 4] }                                                                                                                  = {}) {
  const r = window.rehearsal;
  const $ = (id) => document.getElementById(id);
  const seen = (id) => ($(id)?.getClientRects().length ?? 0) > 0;
  const log = [];
  const end = r.now() + maxMin * 60000;
  let key = '';
  let since = r.now();
  let said        = {};
  let paused = null;
  let saysAt = r.says.length;
  let sets = Number(window.lifterSets ?? 0);
  const say = (text) => { log.push([r.sec(), 'I say', text]); r.ear.say(text); };
  const did        = {};
  /** The unusual lines for this moment, in turn, each `gap` s after the one before. @returns still at it, so nothing usual is said */
  const other = (at, first, t)          => {
    const lines = plan[at];
    if (!lines) return false;
    const d = (did[at] ??= { n: 0, last: first - 9 });
    if (d.n >= lines.length) return false;
    if (t >= d.last + 9 && !speechSynthesis.speaking) {
      say(lines[d.n]);
      d.n += 1;
      d.last = t;
    }
    return true;
  };
  while (r.now() < end) {
    await r.run(250);
    for (; saysAt < r.says.length; saysAt++) log.push([r.sec(), 'it says', r.says[saysAt].text]);
    if (!seen('live')) return { log, sets, over: true };
    const screen = $('live').dataset.screen;
    const k = `${screen}|${$('sets-done').textContent.split(' · ')[0]}|${$('exercise').textContent}|${screen === 'rest' ? $('next').textContent : $('label').textContent.split(' · ')[0]}`;
    if (k !== key) {
      key = k;
      since = r.now();
      said = {};
      log.push([r.sec(), 'screen', k]);
    }
    const t = (r.now() - since) / 1000;
    const once = (id, at, text) => { if (t < at || said[id]) return false; said[id] = true; if (text) say(text); return true; };
    /**
     * "Ready", once: the page has to take the first one it hears. Chrome's microphone closes after a silence and opens again a moment later,
     * and a word said in between is lost to any page; then nothing happens, and like anybody they say it again (once in 40 whole lifts, Dec 27).
     */
    const ready = (at, t) => {
      const missed = r.ear.lost.length; // before he speaks
      if (once('ready', at, 'ready')) return void Object.assign(said, { missed, at: t });
      if (!said.ready || t <= said.at + 8 || (!again && missed === said.missed)) return;
      if (missed !== said.missed) log.push([r.sec(), 'the microphone was closed', r.ear.lost.slice(said.missed).join(' ')]);
      Object.assign(said, { missed, at: t });
      say('ready');
    };
    const talking = speechSynthesis.speaking;
    if (seen('still')) { // paused, for as long as they like
      paused ??= r.now();
      if (r.now() - paused > 20000 && !talking) { say('carry on'); paused = r.now(); }
      continue;
    }
    if (paused) since += r.now() - paused; // the clock stood still, and so did they
    paused = null;
    if (screen === 'ready') { // "ready" is no answer to what hurts
      if (talking) continue;
      if (/Anything hurting/.test($('ask-box')?.textContent ?? '') && !$('ask-box').hidden) once('hurts', 30, 'no'); else ready(45, t);
      continue;
    }
    if (screen === 'set') {
      if (sets >= stopAt) return { log, sets, over: false };
      const reps = Number(/(\d+)\+? reps/.exec($('target').textContent)?.[1] ?? 10);
      if (!said.done && other(`${sets + 1}:set`, reps * 2, t)) continue;
      if (once('done', reps * setSec[0] + setSec[1], 'done')) { if (!/Warm-up/i.test($('label').textContent)) sets += 1; window.lifterSets = sets; }
      else if (said.done && t > said.again) say('done');
      if (said.done && !said.again) said.again = reps * setSec[0] + setSec[1] + 10;
      continue;
    }
    if (screen === 'rest' || screen === 'checkin') {
      if (sets >= stopAt) return { log, sets, over: false };
      if (other(`${sets}:rest`, 8, t)) continue;
      const asked = r.says.slice(-3).find((s) => /left|tank|many more/.test(s.text) && r.now() - s.at < 9000 && s.end);
      if (asked && !talking && r.now() - asked.end > 1500 && !said.left) { said.left = true; say('two left'); continue; }
      if ($('live').dataset.held === 'true' && !talking) ready(55, t);
    }
  }
  return { log, sets, over: false, timedOut: true };
}
