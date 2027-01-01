/**
 * Settings → "Copy diagnostics": one tap copies a JSON blob an agent needs to
 * debug this phone without screenshots: build version, browser and OS,
 * feature support (Bluetooth, speech, wake lock), the settings that shape
 * coaching (mode, FTP, max and threshold heart rate), and the intervals.icu
 * calls made since the page opened: path, status, time and field shapes
 * (names and types, never values), and why sheets, dialogs and voice lines
 * went away (close-reasons.js: counts by surface x reason, the last few).
 *
 * Never in the blob: the API key, athlete id, names, e-mail or places. Paths
 * show the athlete as {id} and drop date queries; every string is passed
 * through shape.js redact() as a last guard.
 *
 * Loads before app.js so the call observer wraps fetch before Settings reads
 * on page open; it returns the original promise and never changes a call.
 */
import { shapeLines, redact } from './shape.js';
import { voiceErrors } from './voice-errors.js';
import { closes as closeLog } from './close-reasons.js';
import { phone } from './saved.js';
import { K } from './saved-keys.js';
import { say } from './kit/say/said.js';

/** Close records carried in the blob (the summary covers all kept). */
const LAST_CLOSES = 20;

const ICU = /^https:\/\/intervals\.icu\/api\/v1\/athlete\/[^/?]*/;
const MAX_CALLS = 8;
/** Calls seen since the page opened (newest last). */
export const calls = [];

/**
 * An intervals.icu address with the athlete as {id} and only the curve and
 * type queries kept (dates dropped). Null for any other address.
 * @param {string} url @returns {string|null}
 */
export function scrubPath(url) {
  if (!ICU.test(url)) return null;
  const u = new URL(url);
  const path = u.pathname.replace(/^\/api\/v1\/athlete\/[^/]*/, '/athlete/{id}');
  const keep = ['type', 'curves'].filter((k) => u.searchParams.has(k)).map((k) => `${k}=${u.searchParams.get(k)}`);
  return keep.length ? `${path}?${keep.join('&')}` : path;
}

/**
 * Wrap fetch so intervals.icu calls are noted (status, ms, field shapes).
 * @param {{fetch: typeof fetch}} win @param {object[]} log @param {() => number} [clock]
 */
export function observeFetch(win, log, clock = () => performance.now()) {
  const orig = win.fetch;
  win.fetch = function observed(input, init) {
    const p = orig.call(this, input, init);
    const path = scrubPath(typeof input === 'string' ? input : input?.url ?? '');
    if (!path) return p;
    const t0 = clock();
    const note = (entry) => {
      log.push({ path, ms: Math.round(clock() - t0), ...entry });
      if (log.length > MAX_CALLS) log.shift();
    };
    p.then(
      (res) => {
        const entry = { status: res.status, ok: res.ok };
        res.clone().json().then((j) => note({ ...entry, shape: shapeLines(j) }), () => note(entry));
      },
      (err) => note({ status: 0, ok: false, error: err?.name ?? 'error' }),
    );
    return p;
  };
}

const json = (storage, key) => {
  try {
    return JSON.parse(storage.getItem(key));
  } catch {
    return null;
  }
};

/**
 * The diagnostics blob. Pure apart from what it is handed.
 * @param {{nav: Navigator, win: object, storage: Storage, version: string, log: object[], now: number,
 *   closes?: {summary: () => object, recent: () => object[]}}} env closes: a close log (close-reasons.js); none, null in the blob
 */
export function diagnostics({ nav, win, storage, version, log, now, closes = null }) {
  const coach = json(storage, K.coach) ?? {};
  const last = json(storage, K.icuLast)?.read ?? null;
  const has = (b) => !!b;
  const blob = {
    kind: 'domestique-diagnostics',
    build: version,
    at: new Date(now).toISOString(),
    browser: { userAgent: nav.userAgent, platform: nav.userAgentData?.platform ?? nav.platform ?? '', mobile: nav.userAgentData?.mobile ?? null, screen: win.screen ? `${win.screen.width}x${win.screen.height}@${win.devicePixelRatio ?? 1}` : '' },
    features: {
      bluetooth: 'bluetooth' in nav,
      speechOut: 'speechSynthesis' in win,
      speechIn: has(win.SpeechRecognition || win.webkitSpeechRecognition),
      wakeLock: 'wakeLock' in nav,
      vibrate: 'vibrate' in nav,
      serviceWorker: 'serviceWorker' in nav,
      installed: has(win.matchMedia?.('(display-mode: standalone)').matches),
    },
    settings: {
      mode: coach.mode === 'power' ? 'power' : 'hr',
      ftp: coach.anchors?.power ?? null,
      maxHr: coach.anchors?.hr ?? null,
      lthr: coach.anchors?.lthr ?? null,
      ftpSetOn: has(coach.anchorsAt?.power),
      cueSec: storage.getItem(K.cueSec),
      mock: win.document?.documentElement?.dataset?.mock ?? null,
    },
    icu: {
      keySaved: has(json(storage, K.icu)?.key),
      lastRead: last && {
        ok: last.ok,
        minutesAgo: Number.isFinite(last.at) ? Math.round((now - last.at) / 60000) : null,
        error: last.error ?? null,
        ftp: has(last.ftp),
        lthr: has(last.lthr),
        ftpSince: has(last.ftpSince),
        curveWindow: last.curve?.window ?? null,
        curveLengths: last.curve?.bests?.length ?? 0,
        rides: last.rides ?? null,
      },
      calls: log.slice(),
    },
    voice: { errors: voiceErrors(storage), voices: win.speechSynthesis?.getVoices?.().filter((v) => /^en\b/i.test(v.lang)).map((v) => `${v.lang}${v.localService ? ' local' : ' network'}${v.default ? ' default' : ''}`).slice(0, 12) ?? [] },
    closes: closes && { summary: closes.summary(), last: closes.recent().slice(-LAST_CLOSES) },
  };
  return redact(blob);
}

/** Wire the Settings button: copy, or show the blob to copy by hand. */
function setup() {
  const btn = document.getElementById('diag-copy');
  const note = document.getElementById('diag-note');
  const box = document.getElementById('diag-text');
  if (!btn || !box) return;
  btn.addEventListener('click', async () => {
    const text = JSON.stringify(diagnostics({ nav: navigator, win: window, storage: phone, version: document.getElementById('version')?.textContent ?? 'dev', log: calls, now: Date.now(), closes: closeLog() }), null, 1);
    box.value = text;
    const kb = `${(text.length / 1024).toFixed(1)} KB`;
    try {
      await navigator.clipboard.writeText(text);
      box.hidden = true;
      say(note, `Copied ${kb}. No keys, ids or names inside. Paste it into the chat.`, { again: true });
    } catch {
      box.hidden = false;
      box.select();
      say(note, `Couldn't copy here: the ${kb} below is selected, copy it by hand.`, { again: true });
    }
  });
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  observeFetch(window, calls);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup, { once: true });
  else setup();
}
