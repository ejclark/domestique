/**
 * The summary's "Save for Garmin or Strava" button: writes the ride shown in
 * the summary as a FIT file (fit-write.js) and hands it to the browser's
 * download. Nothing leaves the phone; the rider imports the file on Garmin
 * Connect (Import Data) or Strava (Upload activity).
 */
import { rideToFit, fitName } from './fit-write.js';

let shown = null;

/** The ride the summary is showing now, or null to hide the button. @param {{samples: object[], events?: object[], movingMs?: number|null}|null} ride */
export function showExport(ride) {
  shown = ride?.samples?.length ? ride : null;
  const box = document.getElementById('sum-fit-box');
  if (box) box.hidden = !shown;
}

/** Wire the button once. @param {(type: string, detail?: object) => void} note the event log */
export function setupFitExport(note) {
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
      note('fit-export', { bytes: bytes.length, laps: (shown.events ?? []).filter((e) => e.type === 'lap').length });
    } catch (err) {
      note('fit-export-error', { error: String(err) });
    }
  });
}
