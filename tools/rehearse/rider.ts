/** One thing that happens at a second of the ride: see script below. */
export type Deed = { at: number, say?: string, tap?: string, over?: boolean, open?: boolean, aim?: number, run?: string };

/**
 * A rider who does what the coach says: rides the watts last asked for, by voice, with a heart that follows
 * (src/heart-model.ts). In the page, handed over as text. It taps nothing by itself; `script` says when it talks or taps.
 * On a built site our scripts are bundled away, so the stage lays them down elsewhere and says where (window.ownScripts).
 * @param o
 *   min: how long to ride; at: seconds into this stretch; over: wait for the coach to be speaking first; open: wait for the microphone,
 *   for a check of what comes after a word: Chrome closes it after 8 quiet seconds and a word said in the 0.25 s until it is back is lost (ear.lost); answers: to a line of the
 *   coach's, by a piece of it: what the rider says once it has been said, or which of the strip's answers they tap (-1: the last), or something done on the page (run, as text); aim: from here on they ride these watts
 */
export async function rider({ min, script = [], ftp = 200, answers = [] }: {min: number, script?: Deed[], ftp?: number, answers?: [string, string|{tap?: number, run?: string}][]}) {
  const r = window.rehearsal;
  const { bodyOf, heartStep } = await import(new URL(`${window.ownScripts ?? 'src'}/heart-model.js`, location.href).href);
  const body = bodyOf({ hr: 190, power: ftp, lthr: 173 });
  const log = [];
  const from = r.now();
  let saysAt = r.says.length;
  let aim = window.riderAim ?? 120;
  let hr = r.ble.hr ?? 95;
  let left: (Deed & { answer?: number })[] = script.map((s) => ({ ...s }));
  let shown = '';
  while (r.now() - from < min * 60000) {
    await r.run(1000);
    const t = (r.now() - from) / 1000;
    for (; saysAt < r.says.length; saysAt++) {
      const { text } = r.says[saysAt];
      const a = answers.find(([bit]) => text.includes(bit));
      if (a) left.push({ at: t + text.split(' ').length * 0.37 + 2, ...(typeof a[1] === 'string' ? { say: a[1] } : a[1].run ? { run: a[1].run } : { answer: a[1].tap }) });
      log.push([r.sec(), 'it says', text]);
      const band = /(\d+) to (\d+) watts/.exec(text);
      const top = /under (\d+) watts/.exec(text);
      if (/ in \d+ seconds, then/.test(text)) continue; // a heads-up is not yet the change
      if (band) aim = (Number(band[1]) + Number(band[2])) / 2;
      else if (top && /Rest/.test(text)) aim = Number(top[1]) - 12;
      else if (/Pick it up|Add a gear/.test(text)) aim += 12; // coached by beats: a little more, a little less
      else if (/Back off|Ease|ease/.test(text) && !/ to about (\d+) watts/.test(text)) aim -= 8;
      window.riderAim = aim;
    }
    const paused = document.body.dataset.paused === 'true';
    const w = paused ? 0 : aim + 6 * Math.sin(t / 7);
    r.ble.watts = Math.round(r.ble.watts === null ? w : r.ble.watts + (w - r.ble.watts) * 0.4);
    r.ble.rpm = paused ? 0 : 88;
    if (paused) r.ble.watts = 0;
    hr = heartStep(hr, { watts: r.ble.watts, sec: t, body });
    r.ble.hr = Math.round(hr);
    left = left.filter((s) => {
      if (t < s.at || (s.open && !r.ear.open) || (s.over && !speechSynthesis.speaking && t < s.at + 240)) return true;
      if (s.say) { r.ear.say(s.say); log.push([r.sec(), s.over ? 'I say over it' : 'I say', s.say]); }
      if (s.answer !== undefined) { const b = [...document.querySelectorAll('#talk-canned button')].filter((x) => x.getClientRects().length).at(s.answer); log.push([r.sec(), 'I tap', b?.textContent ?? 'nothing there']); b?.click(); }
      if (s.aim) aim = window.riderAim = s.aim;
      if (s.run) { new Function(s.run)(); log.push([r.sec(), 'I do', s.run.slice(0, 60)]); }
      if (s.tap) { document.querySelector(s.tap).click(); log.push([r.sec(), 'I tap', s.tap]); }
      return false;
    });
    const now = document.getElementById('talk-said')?.textContent ?? '';
    if (now !== shown) { shown = now; if (now) log.push([r.sec(), 'strip', now]); }
  }
  return { log, clock: document.getElementById('clock').textContent };
}
