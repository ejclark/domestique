/**
 * Settings: set FTP and max heart rate from Garmin rides. Pick one or more
 * .fit files (or the .zip from Garmin Connect's Export Original), see what
 * they say, then tap to use the numbers. Nothing is uploaded: the files
 * are read on the phone.
 */

import { parseFit, fitsFromZip } from './fit.js';
import { baselines, baselineText } from './baselines.js';
import { say } from './kit/say/said.js';
import { loadLast } from './icu-ui.js';
import { phone } from './saved.js';

const $ = (id) => document.getElementById(id);

/**
 * Read every picked file into parsed rides; files that aren't rides are skipped.
 * @param {FileList|File[]} files
 */
async function readRides(files) {
  const rides = [];
  for (const file of files) {
    const buf = await file.arrayBuffer();
    const fits = /\.zip$/i.test(file.name) ? await fitsFromZip(buf).catch(() => []) : [buf];
    for (const fit of fits) {
      try {
        rides.push(parseFit(fit));
      } catch {
        // not a FIT activity; skip it
      }
    }
  }
  return rides;
}

/** Wire the picker, the result line and the Use button. */
export function setupFitImport() {
  const input = $('fit-files');
  const out = $('fit-result');
  const use = $('fit-use');
  if (!input || !out || !use) return;
  let pick = null;

  input.addEventListener('change', async () => {
    use.hidden = true;
    say(out, 'Reading…');
    const rides = await readRides(input.files ?? []);
    if (!rides.length) {
      say(out, 'No Garmin rides found in those files. Pick .fit files, or the .zip from Export Original.');
      return;
    }
    const b = baselines(rides, loadLast(phone).good?.ftp ?? null);
    say(out, baselineText(b));
    pick = b.suggest;
    const what = [pick.ftp && `FTP ${pick.ftp}`, pick.maxHr && `max heart rate ${pick.maxHr}`].filter(Boolean);
    use.textContent = `Use ${what.join(' and ')}`;
    use.hidden = what.length === 0;
  });

  use.addEventListener('click', () => {
    for (const [id, value] of [['ftp', pick?.ftp], ['max-hr', pick?.maxHr]]) {
      if (!value) continue;
      $(id).value = String(value);
      $(id).dispatchEvent(new Event('change'));
    }
    use.hidden = true;
    say(out, `${out.textContent} Saved.`);
  });
}
