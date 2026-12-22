/**
 * The other live pages, opened after a deploy: the lifting page, Today, the parts gallery and pulse. The smoke ride opens
 * only the ride page, so a broken lifting page went unseen until someone used it (F-89, docs/ship-safety.md).
 *
 * Which pages: every .html the build ships, read from the source it was built from, so a rollback to a commit without a
 * page doesn't look for it. READY says how each page shows that its script ran; a shipped page with no line here fails
 * test/ship/smoke.test.js, so a new page can't go live unchecked.
 */
import { readdirSync } from 'node:fs';
import { launch, Cdp } from '../e2e/run.mjs';
import { PRIMARY } from '../e2e/devices.mjs';

/** Page to an in-page expression, true once the page's own script has drawn it (its bare HTML must read false). */
export const READY = {
  'strength.html': `document.documentElement.dataset.ready === 'strength'`,
  'today.html': `document.getElementById('today').children.length > 0`,
  'parts.html': `document.getElementById('gallery').children.length > 0`,
  'pulse.html': `/\\d/.test(document.getElementById('cadence-real').textContent)`,
};

/** The pages built from a source folder that the smoke ride doesn't open. @param {string} src @returns {string[]} */
export const otherPages = (src) => readdirSync(src).filter((f) => f.endsWith('.html') && f !== 'index.html').sort();

/**
 * Open each page as the owner's Pixel 6, side by side in one Chrome: it must draw itself and raise no error. A page that
 * doesn't is opened again up to `tries` times, `gap` ms apart, since Pages' edges can serve an old file for some seconds.
 * @param {string} base site URL, ending in / @param {string[]} pages @returns {Promise<Record<string, string>>} page to 'pass' or 'fail: why'
 */
export async function openPages(base, pages, { chrome = 'google-chrome', tries = 3, gap = 5000, ms = 10000 } = {}) {
  if (!pages.length) return {};
  const browser = await launch(chrome);
  const cdp = await Cdp.open(browser.ws);
  const open = async (page) => {
    if (!READY[page]) return 'fail: no READY line in tools/smoke/pages.mjs';
    const p = await cdp.page(PRIMARY);
    try {
      await p.go(`${base}${page}?t=${Date.now()}`);
      await p.waitFor(`document.readyState === 'complete' && (${READY[page]})`, 'the page to draw itself', ms);
      return p.errors.length ? `fail: page error: ${p.errors[0]}` : 'pass';
    } catch (err) {
      return `fail: ${p.errors[0] ?? err.message}`;
    } finally {
      await p.close();
    }
  };
  try {
    return Object.fromEntries(await Promise.all(pages.map(async (page) => {
      let said = await open(page);
      for (let n = 1; n < tries && said !== 'pass'; n++) {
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
