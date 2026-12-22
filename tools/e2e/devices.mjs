/**
 * The devices every browser check renders on. The owner rides with a Pixel 6
 * (Android, Chrome) and works on a MacBook Pro; he has no iPhone (ADR 0014).
 * So the Pixel 6 in Chrome is the primary viewport for e2e, the audit's
 * physical sizes, pixel riders and deploy shots, and a Mac laptop browser is
 * the second, checked nightly (docs/e2e.md).
 *
 * Each device is a DevTools `Emulation.setDeviceMetricsOverride` argument
 * plus the user agent and the screen density the audit needs.
 */

/**
 * Pixel 6: 1080 × 2400 px panel at about 411 ppi; Android density 2.625
 * (xxhdpi), so 1080 / 2.625 ≈ 412 × 915 CSS px.
 * Sources: https://blisk.io/devices/details/google-pixel-6 and
 * https://yesviz.com/devices/google-pixel-6/ (both list 412 × 915 CSS px,
 * DPR 2.625, 1080 × 2400, ~411 ppi). 915 is the whole screen; with Chrome's
 * address bar showing the page is PAGE_HEIGHT.
 */
export const PIXEL_6 = {
  id: 'pixel6',
  name: 'Pixel 6, Chrome',
  metrics: { width: 412, height: 915, deviceScaleFactor: 2.625, mobile: true },
  ppi: 411,
  touch: true,
  userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  platform: 'Linux armv8l',
};

/**
 * What the page gets on Eric's Pixel 6 with Chrome's address bar showing, from his own screenshots (Dec 21): 864 x 1920 px
 * for 412 x 915, the page starting 213 px down, so 915 - 213 / 2.1 = 813. A ride is one screen that doesn't scroll, so the
 * bar never hides: this, not 915, is what he rides with, and Stop was cut off at it.
 */
export const PAGE_HEIGHT = 813;

/**
 * MacBook Pro 14" in Chrome: the default scaled display is 1512 × 982 points
 * at 2× (Apple's tech specs: 3024 × 1964 native); the macOS menu bar and
 * Chrome's tab strip and toolbar take about 120, leaving about 1512 × 860 for
 * the page. Second viewport: before and after a ride, not on the bike.
 */
export const MAC_LAPTOP = {
  id: 'mac',
  name: 'MacBook Pro, Chrome',
  metrics: { width: 1512, height: 860, deviceScaleFactor: 2, mobile: false },
  ppi: 254,
  touch: false,
  userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  platform: 'MacIntel',
};

/** Primary first. */
export const DEVICES = [PIXEL_6, MAC_LAPTOP];
export const PRIMARY = PIXEL_6;

/**
 * Devices named on the command line: undefined → the primary, "all" → every
 * device, else a comma list of ids. Throws on an unknown id.
 * @param {string} [arg] @returns {typeof DEVICES}
 */
export function pickDevices(arg) {
  if (!arg) return [PRIMARY];
  if (arg === 'all') return DEVICES;
  return arg.split(',').map((id) => {
    const d = DEVICES.find((x) => x.id === id.trim());
    if (!d) throw new Error(`unknown device "${id}" (known: ${DEVICES.map((x) => x.id).join(', ')}, all)`);
    return d;
  });
}

/**
 * The DevTools calls that make a page this device.
 * @param {(method: string, params?: object) => Promise<unknown>} send
 * @param {typeof PIXEL_6} device
 */
export async function emulate(send, device) {
  await send('Emulation.setDeviceMetricsOverride', device.metrics);
  await send('Emulation.setTouchEmulationEnabled', device.touch ? { enabled: true, maxTouchPoints: 5 } : { enabled: false });
  await send('Emulation.setUserAgentOverride', { userAgent: device.userAgent, platform: device.platform });
}
