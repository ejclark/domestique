/**
 * Done, and nothing to copy (ADR 0134): two made-up lifters go through a whole workout by voice, each in a real browser with nothing shared, against the real server on
 * this computer. One presses Done with signal. The other's account can't be reached from before the end; Done, the tab is closed, and only then is there signal again:
 * the page is opened once more. What the account holds is then held against what Copy report gives. Made-up lines only.
 */
import { serveHome } from '../home/stand-in.mts';
import { worldSource } from '../rehearse/world.ts';
import { lifter } from '../rehearse/lifter.ts';
import { PRIMARY } from './devices.mts';
import { Cdp, findChrome, launch } from './run.mts';

const SAID = 'the clock is hard to read from down here';
const PLAN = { '1:rest': [SAID], '2:rest': ['five pounds lighter'], '4:rest': ['more time'] };
const ready = `document.documentElement.dataset.ready === 'strength' && window.rehearsal`;
/** Without its first lines, which say when it was made, and without what Copy alone gives: the question about what hurts, and the words of an echo or a noise. */
const bare = (text) => text.slice(text.indexOf('\n## ')).split('\n').filter((l) => !l.includes('(what hurts: kept out of the report)'))
  .map((l) => (/^[\d.]+ heard .*"act":"(echo|noise)"/.test(l) ? l.replace(/"(text|mine)":"(\\.|[^"\\])*",?/g, '') : l.replace(/: heard \d+,/, ': heard,'))).join('\n').trim();
const COPY = `[...document.querySelectorAll('#buddy-report button, #buddy-reports button')].find((b) => b.textContent === 'Copy report').click()`;

async function one({ cdp, base, home, person, cut }: {cut: boolean; cdp?: any; base?: any; home?: any; person?: any }) {
  const source = `globalThis.domestiqueHome = ${JSON.stringify({ home: home.url, google: 'trial-client' })}; ${worldSource({ home: home.url })}`;
  const open = async (at, beside?) => {
    const p = await cdp.page(PRIMARY, { beside });
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source });
    await p.go(`${base}${at}`);
    await p.waitFor(ready, 'the lifting page');
    return p;
  };
  const stored = () => home.db.prepare("SELECT id, body FROM notes WHERE person = ? AND id LIKE '%:report-%'").all(person.person).map((r) => ({ id: r.id, ...JSON.parse(r.body) }));
  const copied = async (p) => { await p.evaluate(COPY); return bare(await p.waitFor('rehearsal.copied', 'what Copy report gives')); };
  const wait = async (p, ok, what, ms = 20000) => { for (const t = Date.now(); !ok(); await p.evaluate('rehearsal.run(500)')) if (Date.now() - t > ms) throw new Error(what); };
  let p = await open('strength.html');
  await p.evaluate(`localStorage.setItem('domestique:home-sign-in', ${JSON.stringify(JSON.stringify(person))}); localStorage.setItem('domestique:strength:v2', JSON.stringify({ usual: { at: Date.now(), weights: {} } }))`);
  await p.go(`${base}strength.html?go`);
  await p.waitFor(`location.search === '?go' && ${ready}`, 'the lifting page again');
  await p.tap('#start');
  await p.evaluate(`window.practice = (${lifter})(${JSON.stringify({ plan: PLAN, maxMin: 100, again: true, setSec: [2.5, 6] })}).then((r) => { window.practiced = r; }, (e) => { window.practiced = { error: String(e?.stack ?? e) }; }); 0`);
  if (cut) { await p.send('Network.setBlockedURLs', { urls: [`${home.url}/*`] }); }
  const lived = await p.waitFor('window.practiced', 'the end of the workout', 200_000);
  if (!lived.over) throw new Error(`the workout never ended: ${lived.error ?? ''}`);
  if (stored().length && cut) throw new Error('something got through while the signal was cut');
  const quick = `document.getElementById('sum-copy').hidden`;
  if (cut) {
    await p.evaluate('rehearsal.run(1500)');
    if (await p.evaluate(quick)) throw new Error('no signal, and no Copy report beside Done');
  } else {
    await wait(p, () => stored().length === 1, 'the workout is over, and its report never came');
    await p.evaluate('rehearsal.run(500)');
    if (!(await p.evaluate(quick))) throw new Error('it is in the account, and Copy report still stands beside Done');
  }
  await p.tap('#again');
  if (cut) { // the tab goes while the signal is still out
    await p.evaluate('rehearsal.run(1000)');
    const was = p;
    p = await cdp.page(PRIMARY, { beside: was });
    await was.go('about:blank');
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source });
    if (stored().length) throw new Error('it is there before there was signal');
    await was.send('Network.setBlockedURLs', { urls: [] });
    await p.go(`${base}strength.html?back`);
    await p.waitFor(ready, 'the lifting page, opened again');
  }
  const copy = await copied(p);
  const state = `JSON.stringify([Date.now(), Object.keys(localStorage), JSON.parse(localStorage.getItem('domestique:strength:buddy') ?? '[]').map((w) => [w.at, w.of, w.whole, w.over, w.filed, w.lines.length]), document.getElementById('buddy-reports')?.textContent.slice(0, 200)])`;
  if (cut) await wait(p, () => stored().length === 1, 'signal again, the page open, and nothing came').catch(async (e) => { throw new Error(`${e.message}: ${await p.evaluate(state)} ${p.lost.join(', ')} ${p.requests.filter((u) => u.startsWith(home.url)).join(' ')}`); });
  await wait(p, () => stored().some((r) => bare(r.text) === copy), `the account has not what Copy report gives: ${stored().map((r) => bare(r.text).length)} letters, not ${copy.length}`);
  const rows = stored(), [{ text }] = rows;
  if (rows.length !== 1) throw new Error(`${rows.length} reports of one workout`);
  if (!text.includes(SAID) || !/ mic \{/.test(text) || !/"screen"|"weight":/.test(text)) throw new Error('the report lacks what was said, or when the microphone was open');
  const asked = p.requests.filter((u) => u === `${home.url}/note`).length;
  await p.evaluate('rehearsal.run(120000)');
  const more = p.requests.filter((u) => u === `${home.url}/note`).length - asked;
  if (more > 1) throw new Error(`${more} more requests in two quiet minutes`);
  if (p.errors.length) throw new Error(p.errors[0]);
  return { cut, letters: text.length, lines: text.split('\n').length, held: /^lines kept on the device: (\d+)$/m.exec(text)?.[1] };
}

/** A function, since run.mts and this file bring in each other. */
export function reportSentScenario() {
  return {
    name: 'Done sends the whole report, from two devices, one with the signal cut',
    here: true, // its home is a server on this machine
    long: true,
    async run(_, base) {
      const h = await serveHome(new URL(base).origin), browsers = [];
      try {
        return await Promise.all(([['rider@example.com', false], ['partner@example.com', true]] as const).map(async ([email, cut]) => {
          const person = await (await fetch(`${h.url}/signin`, { method: 'POST', headers: { origin: new URL(base).origin }, body: JSON.stringify({ credential: h.card(email) }) })).json();
          const browser = await launch(findChrome());
          browsers.push(browser);
          return one({ cdp: await Cdp.open(browser.ws), base, home: h, person, cut });
        }));
      } finally { h.close(); await Promise.all(browsers.map((b) => b.stop())); }
    },
  };
}
