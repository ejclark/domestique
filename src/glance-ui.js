/**
 * Runs the glance test (glance.js) over the Focus dial during a ride.
 *
 * Each round: the dial is covered ("Look at the dial"), shown for one
 * second, covered again, and one question asks what a reading said. The
 * answer is read off the dial both when it appears and when it's covered,
 * so a number that ticks over mid-glance still counts. After ten rounds
 * the score per reading is shown and kept on this phone, and the Lab group
 * shows the last result.
 */

import { FLASH_MS, ROUNDS, PICKS, numberChoices, score } from './glance.js';

const KEY = 'ride-coach:glance';
const NAMES = { big: 'Big number', side: 'Lower-left number', cadence: 'Cadence', pill: 'Pill', target: 'Target' };
const READY_MS = 1500;
const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** The last result, as one line for the Lab group, or ''. */
export function lastLine(storage = globalThis.localStorage) {
  try {
    const r = JSON.parse(storage?.getItem(KEY) ?? 'null');
    return r ? `Last glance test: ${r.score.map((s) => `${NAMES[s.key]} ${s.right}/${s.of}`).join(', ')}` : '';
  } catch {
    return '';
  }
}

/** Wire the Test button on the dial and the Lab group's last result. */
export function setupGlance() {
  const btn = $('glance-btn');
  const box = $('glance');
  if (!btn || !box) return;
  const last = $('glance-last');
  if (last) last.textContent = lastLine();
  let running = false;

  const show = (state, html = '') => {
    box.dataset.state = state;
    box.hidden = state === 'off';
    box.innerHTML = html;
  };

  /** One answer from the rider: resolves with the choice tapped. */
  const ask = (q, choices) => new Promise((resolve) => {
    show('ask', `<p class="gl-q">${q}</p><div class="gl-choices">${choices.map((c) => `<button data-c="${c}">${c}</button>`).join('')}</div><button class="gl-skip" data-c="">Couldn't read it</button>`);
    box.onclick = (e) => {
      const c = e.target?.closest?.('button')?.dataset?.c;
      if (c === undefined) return;
      box.onclick = null;
      resolve(c);
    };
  });

  btn.addEventListener('click', async () => {
    if (running) return;
    running = true;
    const rounds = [];
    for (let i = 0; i < ROUNDS && document.body.dataset.riding === 'true'; i++) {
      show('cover', `<p class="gl-q">Round ${i + 1} of ${ROUNDS}</p><p>Look at the dial when it appears.</p>`);
      await wait(READY_MS);
      // Ask about a reading that's on the dial now, taking turns
      const live = PICKS.filter((p) => p.read(document) !== null);
      const pick = live[i % live.length];
      if (!pick) break;
      const before = pick.read(document);
      show('flash');
      await wait(FLASH_MS);
      const after = pick.read(document);
      const choices = pick.choices ? pick.choices() : numberChoices(Number(before));
      if (!pick.choices && !choices.includes(Number(after))) choices[choices.indexOf(Number(before)) === 0 ? 1 : 0] = Number(after);
      const got = await ask(pick.ask, choices);
      rounds.push({ key: pick.key, right: got !== '' && (got === String(before) || got === String(after)) });
    }
    const s = score(rounds);
    localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), score: s }));
    if (last) last.textContent = lastLine();
    show('done', `<p class="gl-q">What you could read</p><ul>${s.map((r) => `<li data-ok="${r.right === r.of}"><b>${NAMES[r.key]}</b> ${r.right} of ${r.of}</li>`).join('')}</ul><button data-c="close">Done</button>`);
    box.onclick = (e) => {
      if (e.target?.closest?.('button')) show('off');
    };
    running = false;
  });
}
