/**
 * The "Why Domestique" screen under More (brand idea C4): what a domestique
 * does in a race, the app's three promises, and every source its training
 * guidance comes from, each a link to the page it was read on. Built from
 * sources.js, so a new source shows up here without another edit.
 */

/** The three promises, in the order the screen shows them. */
export const PROMISES = [
  { name: 'Sets your pace', text: 'It holds you to the step’s target, or the band you set, and tells you when to ease off or push.' },
  { name: 'Speaks only when it counts', text: 'A new step, a heads-up before one, or drifting out of your target. Otherwise it stays quiet.' },
  { name: 'Every cue has a source', text: 'Each training rule names a published source, listed below. A rule with no source stays in Lab until research backs it.' },
];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The site a source came from, for its link text ("trainingpeaks.com"). */
export function siteOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\d*\./, '');
  } catch {
    return url;
  }
}

/**
 * The screen's HTML.
 * @param {Record<string, {url: string, note: string}>} sources
 */
export function whyHtml(sources) {
  const promises = PROMISES.map((p) => `<li><b>${esc(p.name)}.</b> ${esc(p.text)}</li>`).join('');
  const list = Object.values(sources)
    .map((s) => `<li>${esc(s.note)} <a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(siteOf(s.url))}</a></li>`)
    .join('');
  const n = Object.keys(sources).length;
  return `<p>In a bike race, a domestique rides for the team leader: sets the pace, keeps them out of the wind, fetches the bottles, and gets them to the finish with something left. Domestique does that job for you on the trainer.</p>
<ol class="why-promises">${promises}</ol>
<details class="why-sources"><summary>Where the advice comes from (${n} source${n === 1 ? "" : "s"})</summary><ol>${list}</ol></details>`;
}
