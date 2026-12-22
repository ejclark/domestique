/**
 * The way back to the front door, at the top of every app however it was opened (ADR 0057): "All apps", which is the
 * base address. `?from=tour` says "The example day" instead.
 * Never on a live ride or workout. Eric, Dec 22: "there's no way back to the front page ... I'm stuck."
 * On the ride page `?play=ride` starts the guided demo (show.js), and says what comes next when it ends.
 */
import { VIEWS } from '../views.js';

const TOUR_KEY = 'domestique:tour';
const VIEW_KEY = 'ride-coach:view'; // views.js, which opens on the first one until someone picks another

/** @param {string} search @returns {{from: 'apps'|'tour', play: boolean}} */
export function readFrom(search) {
  const q = new URLSearchParams(search ?? '');
  return { from: q.get('from') === 'tour' ? 'tour' : 'apps', play: q.get('play') === 'ride' };
}

/** The stops of the tour opened on this visit. @param {Storage} [session] */
export function seen(session = globalThis.sessionStorage) {
  try {
    const v = JSON.parse(session.getItem(TOUR_KEY));
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}
export function see(stop, session = globalThis.sessionStorage) {
  try { session.setItem(TOUR_KEY, JSON.stringify([...new Set([...seen(session), stop])])); } catch { /* private mode: nothing is ticked */ }
}

export const BACK = { apps: { href: './', label: 'All apps' }, tour: { href: 'today.html?from=tour', label: 'The example day' } };
const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
/** The family's mark: the lead rider in lime, the three behind in the page's own colour (--app), then the app's name. */
export const markSvg = '<svg class="fam-mark" viewBox="6 14 86 70" aria-hidden="true"><polygon points="59,17 89,17 78,29 48,29"/><polygon points="45,34 75,34 64,46 34,46"/><polygon points="31,51 61,51 50,63 20,63"/><polygon points="17,68 47,68 36,80 6,80"/></svg>';
export const nameHtml = (title) => `<span class="fr-name">${markSvg}${title.split(' · ').at(-1)}</span>`;
export const barHtml = (from) => `<a href="${BACK[from].href}">${arrow}${BACK[from].label}</a>`;

/** What stands on the page while the demo waits for a tap, and when it is over. */
export const askHtml = () => '<h2 tabindex="-1">A 2-minute practice ride</h2><p>Turn your sound on. The big number is how hard you push, and the bright arc is where the coach wants you.</p><button type="button" class="fr-go" data-from="start">Start the ride</button>';
export function endHtml(from) {
  const [title, on] = from === 'tour' ? ['The ride is done', 'Back to the example day'] : ['That was the bike coach', 'See the other apps'];
  return `<h2 tabindex="-1">${title}</h2><p>It called every change, and spoke up when the rest was ridden too hard. On your own bike, a heart rate strap is enough.</p><a class="fr-go" href="${BACK[from].href}">${on}</a><a class="fr-other" href="ride.html">Ride with my own bike</a><button type="button" class="fr-other" data-from="look">Look at this ride</button>`;
}
/** The line over the demo, in place of the workout's name and length. */
export const KEY_LINE = 'Practice ride. The big number is how hard you push. The bright arc is where to be.';

/**
 * May this page speak without a tap of its own? Chrome lets a tap on the page before count; Safari doesn't, and says
 * nothing at all, so silence means no.
 * @returns {Promise<boolean>}
 */
export function maySpeak(g = globalThis, ms = 900) {
  if (!g.speechSynthesis || !g.SpeechSynthesisUtterance) return Promise.resolve(true); // no voice either way: don't ask for a tap that changes nothing
  return new Promise((yes) => {
    const u = new g.SpeechSynthesisUtterance(' ');
    u.volume = 0;
    u.onstart = u.onend = () => yes(true);
    u.onerror = (e) => yes(e?.error !== 'not-allowed');
    setTimeout(() => yes(false), ms);
    g.speechSynthesis.speak(u);
  });
}

/** The guided ride, for a visitor from the front door. */
function setupPlay(from) {
  const $ = (id) => document.getElementById(id);
  const over = document.createElement('section');
  over.className = 'fr-over';
  over.hidden = true;
  document.body.append(over);
  const say = (html) => { over.innerHTML = html; over.hidden = false; over.querySelector('h2').focus(); };
  const view = localStorage.getItem(VIEW_KEY);
  const lend = !view || view === VIEWS[0]; // the gauge on the tile is the one they get, for this demo; a view someone picked stays
  const start = () => {
    over.hidden = true;
    // Started once: Back or a reload finds the ride page, not the same ride starting over
    history.replaceState(history.state, '', `${location.pathname}${from === 'tour' ? '?from=tour' : ''}`);
    if (lend) {
      document.querySelector('[data-view-pill="dial"]')?.click();
      localStorage.setItem(VIEW_KEY, VIEWS[0]); // the click saves its pick; put theirs back now, since they may leave mid-ride
    }
    $('show-ride').click();
    if (lend || view === 'dial') $('show-note').textContent = KEY_LINE;
  };
  over.addEventListener('click', (e) => {
    const what = e.target.closest('[data-from]')?.dataset.from;
    if (what === 'start') start();
    if (what === 'look') { over.hidden = true; $('summary')?.scrollIntoView({ block: 'start' }); }
  });
  new MutationObserver(() => {
    if (document.body.dataset.show !== 'done') return;
    if (from === 'tour') see('ride');
    say(endHtml(from));
  }).observe(document.body, { attributes: true, attributeFilter: ['data-show'] });
  addEventListener('hashchange', () => { if (!location.hash) over.hidden = true; }); // Back leaves the end screen for the ride behind it
  maySpeak().then((ok) => (ok ? start() : say(askHtml())));
}

/** The ride page has the mark and its name in a header of its own. */
const menuBar = () => document.querySelector('.brandbar .menu-go');

function setup() {
  const { from, play } = readFrom(location.search);
  const bar = document.createElement('nav');
  bar.className = 'fr-bar setup-only';
  bar.setAttribute('aria-label', 'Way back');
  bar.innerHTML = (menuBar() ? '' : nameHtml(document.title)) + (from === 'tour' && document.getElementById('today') ? barHtml('apps') : barHtml(from));
  // the lifting page's first screen, so it goes when a workout starts; the ride page's own header, where it takes no
  // height from the one-screen path (the tour's longer words don't fit there); else the top of the page
  const menu = menuBar();
  const host = document.getElementById('pick');
  if (host) {
    host.prepend(bar);
    if (from === 'tour') document.getElementById('start')?.addEventListener('click', () => see('lift'));
  } else if (menu && from === 'apps') menu.before(bar);
  else (document.querySelector('main') ?? document.body.firstElementChild).before(bar);
  if (play && document.getElementById('show-ride')) {
    const go = () => setupPlay(from);
    if (document.body.dataset.booted) go();
    else addEventListener('domestique:booted', go, { once: true });
  }
}

if (globalThis.document?.body) setup();
