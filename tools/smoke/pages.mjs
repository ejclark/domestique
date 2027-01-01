/**
 * The other live pages, opened after a deploy: the lifting page, Today, the parts gallery and pulse. The smoke ride opens
 * only the ride page, so a broken lifting page went unseen until someone used it (F-89, docs/ship-safety.md).
 *
 * Which pages: every .html the build ships, read from the source it was built from, so a rollback to a commit without a
 * page doesn't look for it. READY says how each page shows that its script ran; a shipped page with no line here fails
 * test/ship/smoke.test.ts, so a new page can't go live unchecked.
 */
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { launch, Cdp } from '../e2e/run.mjs';
import { PRIMARY } from '../e2e/devices.mjs';

/** Page to an in-page expression, true once the page's own script has drawn it (its bare HTML must read false). */
export const READY = {
  'strength.html': `document.documentElement.dataset.ready === 'strength'`,
  'today.html': `document.getElementById('today').children.length > 0`,
  'dinner.html': `Boolean(document.querySelector('#app [data-act]'))`,
  'devices.html': `document.getElementById('devices').children.length > 0`,
  'index.html': `document.querySelectorAll('#apps a').length > 1`,
  'hear.html': `document.documentElement.dataset.ready === 'hear'`,
  'two-mics.html': `document.documentElement.dataset.ready === 'two-mics'`,
  'how-said.html': `document.documentElement.dataset.ready === 'how-said'`,
  'how-said-talk.html': `document.documentElement.dataset.ready === 'how-said-talk'`,
  'pulse.html': `/\\d/.test(document.getElementById('cadence-real').textContent)`,
};

/** Pages only an older commit ships: a rollback to one opens them too. */
const BEFORE = { 'apps.html': READY['index.html'] };

/** The pages built from a source folder that the smoke ride doesn't open (before ADR 0057 the ride page was index.html). */
export const otherPages = (src        )           => readdirSync(src).filter((f) => f.endsWith('.html') && f !== (existsSync(join(src, 'ride.html')) ? 'ride.html' : 'index.html')).sort();

/**
 * Open each page as the owner's Pixel 6, side by side in one Chrome: it must be this build's (its sheets carry `sha7`),
 * draw itself and raise no error. A page that doesn't is opened again until `retryMs` is up, since Pages' edges can serve
 * an old file for a while. No page gets longer than `ms` a time, even one that hangs: a check that never ends would
 * never put the last green build back.
 * @param base site URL, ending in / @returns page to 'pass' or 'fail: why'
 */
export async function openPages(base        , pages          , { chrome = 'google-chrome', sha7 = '', retryMs = 60000, gap = 3000, ms = 15000 }                                                                                  = {})                                  {
  if (!pages.length) return {};
  const until = Date.now() + retryMs;
  const browser = await launch(chrome).catch(() => launch(chrome));
  const cdp = await Cdp.open(browser.ws);
  const open = async (page) => {
    const ready = READY[page] ?? BEFORE[page];
    if (!ready) return 'fail: no READY line in tools/smoke/pages.mjs';
    const p = await cdp.page(PRIMARY);
    let timer;
    const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error('the page did not draw itself in time')), ms); });
    const drawn = p.go(`${base}${page}?t=${Date.now()}`).then(() => p.waitFor(`document.readyState === 'complete' && (${ready})`, 'the page to draw itself', ms));
    drawn.catch(() => {}); // when `late` won, this one still ends later
    try {
      await Promise.race([drawn, late]);
      if (p.errors.length) return `fail: page error: ${p.errors[0]}`;
      return !sha7 || await Promise.race([p.evaluate(`Boolean(document.querySelector('link[href*="?v=${sha7}"]'))`), late]) ? 'pass' : `fail: the page is not build ${sha7}`;
    } catch (err) {
      return `fail: ${p.errors.length ? `page error: ${p.errors[0]}` : err.message}`;
    } finally {
      clearTimeout(timer);
      p.close(); // not awaited: a hung page answers nothing, and the browser is stopped below
    }
  };
  try {
    return Object.fromEntries(await Promise.all(pages.map(async (page) => {
      let said = await open(page);
      while (said !== 'pass' && Date.now() + gap < until) {
        await new Promise((r) => setTimeout(r, gap));
        said = await open(page);
      }
      return [page, said];
    })));
  } finally {
    cdp.ws.close();
    await browser.stop();
  }
}
