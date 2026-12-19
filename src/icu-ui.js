/**
 * Settings: connect intervals.icu (icu.js). The athlete ID and key are typed
 * here, kept only on this phone, and sent only to intervals.icu. The key box
 * never shows the key again: once kept, it shows only its last four
 * characters as a placeholder. Nothing here writes the key to the event log.
 */
import { loadIcu, saveIcu, forgetIcu, maskKey, readIcu, icuText } from './icu.js';
import { stampAnchor } from './baseline.js';

const $ = (id) => document.getElementById(id);

/**
 * @param {{coach: import('./coach.js').Coach & {anchors: object, anchorsAt?: object}, storage: Storage, onChange: () => void}} p
 */
export function setupIcu({ coach, storage, onChange }) {
  const athlete = $('icu-athlete');
  const key = $('icu-key');
  const connect = $('icu-connect');
  const forget = $('icu-forget');
  const out = $('icu-result');
  const use = $('icu-use');
  if (!athlete || !key || !connect || !forget || !out || !use) return;
  let last = null;

  const show = () => {
    const kept = loadIcu(storage);
    athlete.value = kept && kept.athlete !== '0' ? kept.athlete : athlete.value;
    key.value = '';
    key.placeholder = kept ? `kept: ${maskKey(kept.key)}` : 'paste your key';
    forget.hidden = !kept;
  };

  connect.addEventListener('click', async () => {
    if (key.value.trim()) saveIcu(storage, { athlete: athlete.value, key: key.value });
    const kept = loadIcu(storage);
    show();
    if (!kept) {
      out.textContent = 'Paste your API key first.';
      return;
    }
    out.textContent = 'Reading from intervals.icu…';
    connect.disabled = true;
    last = await readIcu(kept);
    connect.disabled = false;
    out.textContent = icuText(last, coach.anchors.power);
    use.hidden = !(last.ok && last.ftp && last.ftp !== coach.anchors.power);
  });

  forget.addEventListener('click', () => {
    forgetIcu(storage);
    athlete.value = '';
    last = null;
    use.hidden = true;
    out.textContent = 'Key forgotten on this phone.';
    show();
  });

  use.addEventListener('click', () => {
    if (!last?.ok || !last.ftp) return;
    coach.anchors.power = last.ftp;
    stampAnchor((coach.anchorsAt ??= {}), 'power', last.ftpSince ? Date.parse(`${last.ftpSince}T12:00:00Z`) : Date.now());
    if (last.lthr) {
      coach.anchors.lthr = last.lthr;
      stampAnchor(coach.anchorsAt, 'lthr', Date.now());
    }
    const ftpBox = $('ftp');
    if (ftpBox) ftpBox.value = String(last.ftp);
    const lthrBox = $('lthr');
    if (lthrBox && last.lthr) lthrBox.value = String(last.lthr);
    use.hidden = true;
    out.textContent = `${icuText(last, last.ftp)} Now in use here.`;
    onChange();
  });

  show();
}
