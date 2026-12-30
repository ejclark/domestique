/**
 * What the screen looked like at a moment of a made-up workout: the stand-in document written out as HTML, put into the
 * real page with the real sheets, and photographed by headless Chrome at the laptop's size. For the critics, and for a find
 * that has to be seen. Not part of the fast run.
 */
import { writeFileSync } from 'node:fs';
import { findChrome, launch, serve, Cdp } from '../e2e/run.mjs';
import { MAC_LAPTOP } from '../e2e/devices.mjs';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const VOID = new Set(['INPUT', 'BR', 'IMG', 'HR', 'META', 'LINK']);

/** One element of dom.mjs as HTML, as it stands now. */
export function toHtml(e) {
  if (typeof e === 'string') return esc(e);
  const cls = e.className;
  const data = Object.entries(e.dataset).map(([k, v]) => ` data-${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}="${esc(v)}"`).join('');
  const attrs = Object.entries(e.attrs).filter(([k]) => k !== 'class').map(([k, v]) => ` ${k}="${esc(v)}"`).join('');
  const tag = e.tagName.toLowerCase();
  const open = `<${tag}${e.id ? ` id="${esc(e.id)}"` : ''}${cls ? ` class="${esc(cls)}"` : ''}${e.hidden ? ' hidden' : ''}${data}${attrs}>`;
  if (VOID.has(e.tagName)) return open;
  return `${open}${e.innerHTML ?? ''}${esc(e.own)}${e.children.map((c) => (c == null ? '' : toHtml(c))).join('')}</${tag}>`;
}

/** @param {{html: string, to: string}[]} shots body's inside, and where the picture goes @returns {Promise<boolean>} false: no Chrome here */
export async function photograph(shots) {
  const chrome = findChrome();
  if (!chrome) return false;
  const web = await serve();
  const browser = await launch(chrome);
  try {
    const cdp = await Cdp.open(browser.ws);
    for (const s of shots) {
      const page = await cdp.page({ ...MAC_LAPTOP, metrics: { ...MAC_LAPTOP.metrics, deviceScaleFactor: 1 } });
      await page.send('Emulation.setScriptExecutionDisabled', { value: true });
      await page.go(`${web.url}strength.html`);
      await new Promise((ok) => setTimeout(ok, 700));
      const { root } = await page.send('DOM.getDocument', { depth: 1 });
      const { nodeId } = await page.send('DOM.querySelector', { nodeId: root.nodeId, selector: 'body' });
      await page.send('DOM.setOuterHTML', { nodeId, outerHTML: s.html });
      await new Promise((ok) => setTimeout(ok, 500));
      const { data } = await page.shot({ format: 'png' });
      writeFileSync(s.to, Buffer.from(data, 'base64'));
      await page.close();
    }
    return true;
  } finally {
    await browser.stop();
    web.close();
  }
}
