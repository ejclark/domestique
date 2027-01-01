/**
 * Post-deploy smoke ride. Does nothing unless the page was opened with
 * ?smoke=1. Then, once the app has booted, it rides the demo for a few
 * seconds, holds Stop, and checks the core demo path: the build stamp
 * shows, the live screen ticks, and the summary appears. The verdict is
 * written to <html data-smoke="pass"> or data-smoke="fail: why", which
 * tools/smoke/check.mjs reads from headless Chrome's --dump-dom.
 *
 * Kept apart from app.js on purpose: it only presses the buttons a rider
 * presses, so it tests the page as shipped.
 */

const RIDE_SEC = 6; // simulated seconds on the live screen before stopping
const HOLD_MS = 1200; // longer than Hold's own (kit/hold/end.js), so Stop always fires
const GIVE_UP_MS = 45000;

/**
 * Seconds shown on the ride clock ("1:05" -> 65).
 * @param {string} text
 * @returns {number}
 */
export function clockSec(text) {
  const parts = String(text).trim().split(':').map(Number);
  if (parts.some((n) => !Number.isFinite(n))) return 0;
  return parts.reduce((acc, n) => acc * 60 + n, 0);
}

/** Wait for a condition, polling every 250 ms. */
function until(ok, ms) {
  return new Promise((resolve, reject) => {
    const t0 = Date.now();
    const id = setInterval(() => {
      if (ok()) {
        clearInterval(id);
        resolve();
      } else if (Date.now() - t0 > ms) {
        clearInterval(id);
        reject(new Error('timed out'));
      }
    }, 250);
  });
}

/** Ride the demo and report on <html data-smoke>. */
async function ride() {
  const $ = (id) => document.getElementById(id);
  const root = document.documentElement;
  const errors = [];
  window.addEventListener('error', (e) => errors.push(e.message || 'error'));
  window.addEventListener('unhandledrejection', (e) => errors.push(String(e.reason)));
  const step = async (name, fn) => {
    root.dataset.smokeStep = name;
    await fn();
  };
  try {
    await step('booted', () => new Promise((r) => window.addEventListener('domestique:booted', r, { once: true })));
    await step('version', () => until(() => $('version')?.textContent && $('version').textContent !== 'dev', 5000));
    await step('start', async () => {
      $('demo').click();
      await until(() => document.body.dataset.riding === 'true', 5000);
    });
    await step('live', () => until(() => clockSec($('clock').textContent) >= RIDE_SEC, 20000));
    await step('stop', async () => {
      $('pause').click(); // Finish shows once paused
      const btn = $('start');
      btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      await new Promise((r) => setTimeout(r, HOLD_MS));
      btn.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    });
    await step('summary', () => until(() => !$('summary').hidden && $('sum-title').textContent.trim(), 5000));
    if (errors.length) throw new Error(`page error: ${errors[0]}`);
    root.dataset.smoke = 'pass';
  } catch (err) {
    root.dataset.smoke = `fail: ${root.dataset.smokeStep} ${err.message}`.slice(0, 200);
  }
}

if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('smoke') === '1') {
  setTimeout(() => {
    if (!document.documentElement.dataset.smoke) document.documentElement.dataset.smoke = `fail: ${document.documentElement.dataset.smokeStep ?? 'boot'} gave up`;
  }, GIVE_UP_MS);
  ride();
}
