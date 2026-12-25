/**
 * The start screen's pages (ADR 0055). The start screen itself is one short path: preflight, workout, go. Everything
 * else is a page behind the menu, one at a time, each with its own address (#past), so the phone's Back closes it.
 *
 * Eric, Dec 22: the folds at the foot were "tacked on at the end", "adding to a very long scroll"; Demo and Build & test
 * had "a lot of overlap". So a pretend ride lives in Demo only, and Build & test holds only the tools for building the app.
 * Hidden menus are used less than links that show (Nielsen Norman Group, 2016; ADR 0055), so nothing a ride needs may live here:
 * a guessed number shows in the preflight, and the power curve opens from the target line it explains.
 *
 * A section says which pages it is on with data-in="past"; start-pages.css hides whatever isn't data-shown.
 * PAGES, pageOf and menuHtml are pure; setupPages wires them to the page.
 */

import { WAITING } from './lab-state.js';
import { pageFor } from './experiments.js';

/**
 * Each page: its title, the question it answers, and its line in the menu (none: it opens from where it belongs). `from`:
 * the page and the place on it that its way back leads to.
 */
export const PAGES = {
  menu: { title: 'Menu', question: 'Where is everything that is not this ride?' },
  past: { title: 'Past rides', question: 'What have I ridden, and how did it go?', line: 'What you rode and how it went' },
  curve: { title: 'Your power', question: 'What do my targets rest on, and am I getting stronger?', line: 'Your best power for each length, and what targets rest on' },
  prefs: { title: 'Settings', question: 'Where do I change my numbers, the coach or a connection?', line: 'Your numbers, the coach, ride screens, experiments, intervals.icu' },
  demo: { title: 'Demo', question: 'What is a ride like, with no bike or sensors?', line: 'Watch a ride, no bike or sensors needed' },
  feedback: { title: 'Send feedback', question: 'How do I say what is wrong or missing?', line: 'What was wrong, missing or annoying' },
  why: { title: 'Why Domestique', question: 'What is this, and can I trust it?', line: 'What it is and what it rests on' },
  build: { title: 'Build & test', question: 'What can I try or check while building the app?', line: 'For building the app: samples, parts, logs' },
  ride: { title: 'Your ride', question: 'How did that ride go?' },
  // each experiment on trial opens on a page of its own (experiments.js)
  ...Object.fromEntries(WAITING.map((e) => [pageFor(e.id), { title: e.name, question: 'What do I get, where does it show, and do I want to try it?', from: ['prefs', 'set-lab'] }])),
};

/** The page an address asks for, or '' for the start screen. @param {string} hash */
export const pageOf = (hash) => {
  const key = String(hash ?? '').replace(/^#/, '');
  return Object.hasOwn(PAGES, key) ? key : '';
};

const esc = (t) => t.replace(/&/g, '&amp;');
/** The menu's rows, in the order of PAGES. */
export const menuHtml = () => Object.entries(PAGES).filter(([, p]) => p.line)
  .map(([key, p]) => `<a class="menu-row" href="#${key}"><b>${esc(p.title)}</b><small>${esc(p.line)}</small></a>`).join('');

let show = null; // set once wired

/**
 * Open a page, or '' for the start screen, as if its link was tapped.
 * @param {keyof typeof PAGES|''} page
 * @param {string} [at] an element's id to open to: its folds open and it scrolls into view; a box takes the cursor
 */
export function goPage(page, at) {
  show?.(page, at);
}

/** Wire the pages. @param {Window} win */
export function setupPages(win = globalThis) {
  const doc = win.document;
  const body = doc.body;
  const $ = (id) => doc.getElementById(id);
  let page = null;
  let aim = null;
  $('menu').innerHTML = menuHtml();

  function draw() {
    let next = pageOf(win.location.hash);
    if (next === 'ride' && $('summary').hidden) next = ''; // an old address, with no ride open
    const moved = next !== page;
    const back = PAGES[page]?.from; // from an experiment's page, Settings opens where it was left
    if (moved && back && next === back[0]) aim ??= back[1];
    page = next;
    if (page) body.dataset.page = page;
    else delete body.dataset.page;
    // a demo is always played for you, and nothing else is
    body.dataset.sim = String(page === 'demo');
    $('page-title').textContent = page ? PAGES[page].title : '';
    doc.querySelectorAll('[data-in]').forEach((el) => {
      const on = Boolean(page) && el.dataset.in.split(' ').includes(page);
      el.toggleAttribute('data-shown', on);
      if (on && el.tagName === 'DETAILS' && !el.dataset.fold) el.open = true;
    });
    if (moved) win.scrollTo?.({ top: 0, behavior: 'instant' });
    if (moved && page) $('page-title').focus({ preventScroll: true });
    if (aim) {
      const el = $(aim);
      for (let d = el?.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true;
      el?.scrollIntoView?.({ block: el.matches('input, select') ? 'center' : 'start', behavior: 'instant' });
      if (el?.matches('input, select')) el.focus({ preventScroll: true });
      aim = null;
    }
  }
  /** One step from the menu to a page: Back then leads to the start screen, not to the menu again. */
  const replace = (hash) => {
    win.history.replaceState(win.history.state, '', hash);
    draw();
  };
  show = (to, at = null) => {
    aim = at;
    if (to === pageOf(win.location.hash)) return draw();
    if (!to) return replace(win.location.pathname + win.location.search);
    win.location.hash = to;
    win.history.replaceState({ inside: true }, ''); // so the way back is the phone's own step back
  };
  doc.addEventListener('click', (e) => {
    const link = e.target instanceof win.Element ? e.target.closest('a[href^="#"]') : null;
    const to = link ? pageOf(link.getAttribute('href')) : '';
    if (!to) return;
    e.preventDefault();
    if (page === 'menu') replace(`#${to}`);
    else show(to, link.dataset.at);
  });
  $('page-back').addEventListener('click', () => {
    if (win.history.state?.inside) win.history.back();
    else if (PAGES[page]?.from) replace(`#${PAGES[page].from[0]}`);
    else show('');
  });
  win.addEventListener('hashchange', draw);
  draw();
}

if (globalThis.document?.getElementById('menu')) setupPages();
