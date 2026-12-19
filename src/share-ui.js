/**
 * The summary's "Share a picture of this ride" button: shows the card
 * (share-card-draw.js) under the button and opens the phone's share sheet
 * with it, or downloads it where the browser can't share files. Nothing is
 * sent anywhere unless the rider picks an app in their share sheet.
 */
import { shareModel } from './share-card.js';
import { cardBlob } from './share-card-draw.js';

let shown = null;

/** The ride the summary shows now, or null to hide the button. */
export function showShare(ride) {
  shown = ride?.samples?.length ? ride : null;
  const box = document.getElementById('sum-share-box');
  if (box) box.hidden = !shown;
  const img = document.getElementById('sum-share-img');
  if (img) {
    img.hidden = true;
    img.removeAttribute('src');
  }
}

/** Wire the button once. @param {(type: string, detail?: object) => void} note */
export function setupShare(note) {
  const btn = document.getElementById('sum-share');
  if (!btn) return;
  btn.addEventListener('click', async () => {
    if (!shown) return;
    try {
      const m = shareModel(shown);
      const blob = await cardBlob(m);
      const url = URL.createObjectURL(blob);
      const img = document.getElementById('sum-share-img');
      if (img) {
        img.src = url;
        img.alt = `${m.title}. ${m.stats.map(([k, v]) => `${k} ${v}`).join(', ')}.`;
        img.hidden = false;
      }
      const name = `domestique-${m.date.replace(/[^A-Za-z0-9]+/g, '-').toLowerCase()}.png`;
      const file = new File([blob], name, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: m.title });
        note('share-card', { how: 'share' });
      } else {
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        document.body.append(a);
        a.click();
        a.remove();
        note('share-card', { how: 'download' });
      }
    } catch (err) {
      if (err?.name !== 'AbortError') note('share-card-error', { error: String(err) });
    }
  });
}
