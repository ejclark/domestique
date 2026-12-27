/**
 * Settings: the rider's weight (kg or lb) and the FTP-per-kilo line under it.
 * Kept by weight.js.
 */
import { loadWeight, saveWeight, ftpWkgText } from './weight.js';

const $ = (id) => document.getElementById(id);

/** Wire the weight box; the hint follows both weight and FTP. @param {Storage} storage */
export function setupWeight(storage) {
  const input = $('weight');
  const unit = $('weight-unit');
  const hint = $('wkg-hint');
  if (!input || !unit || !hint) return;
  const fill = () => {
    const saved = loadWeight(storage);
    input.value = saved ? String(saved.value) : '';
    if (saved) unit.value = saved.unit;
  };
  fill();
  const show = () => (hint.textContent = ftpWkgText(Number($('ftp')?.value), loadWeight(storage)?.kg ?? null));
  const save = () => {
    const v = input.value.trim() === '' ? null : Number(input.value);
    if (!saveWeight(storage, v, unit.value) && v !== null) hint.textContent = 'That weight looks off. Check the number and the unit.';
    else show();
  };
  input.addEventListener('change', save);
  unit.addEventListener('change', save);
  $('ftp')?.addEventListener('change', show);
  globalThis.addEventListener?.('domestique:came', () => { if (document.activeElement !== input) { fill(); show(); } }); // set on another device
  show();
}
