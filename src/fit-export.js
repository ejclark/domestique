/**
 * The summary's "Save for Garmin or Strava" button: writes the ride shown in
 * the summary as a FIT file (fit-write.js) and hands it to the browser's
 * download. Nothing leaves the phone; the rider imports the file on Garmin
 * Connect (Import Data) or Strava (Upload activity).
 */
import { rideToFit, fitName } from './fit-write.js';
import { markHome, loadHome } from './ride-home.js';
import { phone } from './saved.js';
import { say } from './kit/say/said.js';

let shown = null;

/** The ride the summary is showing now, or null to hide the button. @param {{id?: number, samples: object[], events?: object[], movingMs?: number|null}|null} ride */
export function showExport(ride) {
  shown = ride?.samples?.length ? ride : null;
  const box = document.getElementById('sum-fit-box');
  if (box) box.hidden = !shown;
  drawHome();
}

/** "It's there already" shows only while nothing says so; then the line says what is known. */
function drawHome() {
  const [btn, said] = ['sum-home', 'sum-home-said'].map((id) => document.getElementById(id));
  if (!btn || !said) return;
  const home = Boolean(shown?.id) && loadHome(phone).includes(shown.id);
  btn.hidden = !shown?.id || home;
  say(said, home ? 'Noted: this ride is taken care of.' : '');
}

/**
 * Wire the buttons once.
 * @param {(type: string, detail?: object) => void} note the event log
 * @param {() => void} [onHome] a ride's file was made, or the rider said their watch has it
 */
export function setupFitExport(note, onHome = () => {}) {
  const home = () => {
    if (!shown?.id) return;
    markHome(phone, shown.id);
    drawHome();
    onHome();
  };
  document.getElementById('sum-home')?.addEventListener('click', home);
  const btn = document.getElementById('sum-fit');
  if (!btn) return;
  btn.addEventListener('click', () => {
    if (!shown) return;
    try {
      const bytes = rideToFit(shown);
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.ant.fit' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = fitName(shown.samples[0].t);
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      home();
      note('fit-export', { bytes: bytes.length, laps: (shown.events ?? []).filter((e) => e.type === 'lap').length });
    } catch (err) {
      note('fit-export-error', { error: String(err) });
    }
  });
}
