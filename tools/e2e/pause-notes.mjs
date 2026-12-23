/**
 * Feedback said on a ride and sent from a pause (Eric, Dec 22: a fix can start while he still rides), with the made-up world of the
 * pilot rehearsal: say it, pause, one tap to GitHub's page (only noted, never opened), ride on. The ride waits in its second meanwhile,
 * nothing under the thumb moves, what went isn't asked for again at the end, and a page Chrome dropped behind GitHub's still has it all.
 */
import { ANSWERS, check, clean, connect, realRide, ride, same, stage } from './swap.mjs';

const card = `document.getElementById('pause-notes')`;
const shown = `${card}.checkVisibility() && ${card}.innerText`;
const box = (sel) => `(({ top, bottom, height }) => ({ top, bottom, height }))(document.querySelector('${sel}').getBoundingClientRect())`;

export const pauseNotesScenario = (serve) => ({
  name: 'feedback sent from a pause',
  long: true,
  async run(p) {
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.opened = []; window.open = (url) => { window.opened.push(url); return null; };` });
    const s = await stage(p, serve);
    try {
      await realRide(p, s);
      const one = await ride(p, { min: 7, script: [{ at: 200, open: true, say: 'feedback the beeps are too loud over the class' }], answers: ANSWERS });
      check((await s.says()).some((x) => /Pause to (send|look at) it/.test(x)), `the coach never said a pause can send it: ${JSON.stringify(one.log?.slice(-4))}`);
      check(!(await p.evaluate(shown)), 'the card is up while riding');
      await s.pause();
      await s.run(1200);
      const words = await p.evaluate(shown);
      check(/beeps are too loud/i.test(words) && /Send this note/.test(words) && /This is public/.test(words), `paused, it shows: ${words}`);
      const [c, bar, go] = [await p.evaluate(box('#pause-notes')), await p.evaluate(box('.controls')), await p.evaluate(box('#pause-notes .send-go'))];
      check(c.bottom <= bar.top && c.top > 0 && go.height >= 56, `the card is not clear above Resume: ${JSON.stringify([c, bar, go])}`);
      const was = await s.see();
      await p.tap('#pause-notes .send-go');
      await s.run(20000); // in GitHub's tab
      const [url, ...more] = await p.evaluate('opened');
      const q = url && new URL(url).searchParams;
      check(url && !more.length && q.get('title').startsWith('Feedback: ') && /beeps are too loud/i.test(q.get('feedback')), `GitHub's page: ${url} and ${more.length} more`);
      check(!p.requests.some((u) => /github\.com|script\.google/.test(u)), 'a real request went out');
      same(was, await s.see(), 'back from GitHub');
      check(/Opened in GitHub.*Open again/s.test(await p.evaluate(shown)), `sent, it says: ${await p.evaluate(shown)}`);
      check((await p.evaluate(box('.controls'))).top === bar.top, 'the bar with Pause in it moved');
      await p.tap('#pause');
      await s.run(1000);
      check(!(await p.evaluate(shown)) && (await s.see()).paused === 'false', 'the card stayed, or the ride did not go on');
      // well after "How did pausing go?", 28 s in: said on top of the answer to that, words fall where the microphone reopens and are lost
      const two = await ride(p, { min: 4, script: [{ at: 90, open: true, say: 'feedback the clock is hard to read' }], answers: ANSWERS });
      await s.pause();
      await s.run(1200);
      const next = await p.evaluate(shown);
      check(/clock is hard to read/i.test(next) && !/beeps/i.test(next), `the second pause shows: ${next}; ${JSON.stringify(two.log.slice(-14))}`);
      // sent, and Chrome drops the page behind GitHub's tab
      await p.tap('#pause-notes .send-go');
      const left = await s.see();
      const gone = p.go(`${s.url}ride.html`);
      await new Promise((r) => setTimeout(r, 500)); // here Chrome asks before leaving a ride; Android drops a page without asking
      await p.send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {});
      await gone;
      await p.waitFor('window.started', 'the page after Chrome dropped it');
      await s.run(1500);
      const kept = await p.evaluate(`({ samples: JSON.parse(localStorage.getItem('ride-coach:current-log')).samples.length, says: document.getElementById('finish').innerText, sent: JSON.parse(localStorage.getItem('ride-coach:send-notes')).map((n) => n.state).join() })`);
      check(kept.samples >= left.samples && /Resume/.test(kept.says) && !/Your feedback/.test(kept.says) && kept.sent === 'opened,opened', `after the page was dropped: ${JSON.stringify([kept, left.samples])}`);
      await clean(p);
      return { minutes: Math.round(left.sec / 60), title: q.get('title') };
    } finally {
      s.close();
    }
  },
});
