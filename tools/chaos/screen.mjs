/** What can be read off the page at this moment, by a person or a rule. @param {import('./world.mjs').Tab} tab */
export function readScreen(tab) {
  const $ = tab.byId;
  const text = (id) => ($[id]?.shown ? $[id].seen.replace(/\s+/g, ' ').trim() : '');
  const sheet = ['tech', 'gear', 'body', 'usual'].find((id) => $[id]?.shown) ?? null;
  const where = $.live.shown ? 'live' : $.summary.shown ? 'summary' : $.pick.shown ? 'pick' : sheet ?? 'blank';
  if (where !== 'live') return { where, sheet, phase: null, open: where === 'pick' && $['open-lift'].shown, openSub: text('open-sub'), title: text('sum-title'), saved: text('sum-saved') };
  const phase = $.live.dataset.screen ?? null;
  const progress = text('progress');
  const m = /(\d+) of (\d+) sets/.exec(progress);
  const wait = text('wait');
  const label = text('label').split(' · ')[0]; // what follows it counts down
  if (!/^Now the /.test(label)) tab.setLabel = label; // halfway a one-sided set the label names the other arm: still the same set
  return {
    where, sheet, phase, progress, wait, still: Boolean($.still?.shown), // nobody there for a good while: it says so over everything
    done: m ? Number(m[1]) : 0, total: m ? Number(m[2]) : 0,
    elapsed: / · (\S+)$/.exec(progress)?.[1] ?? null, by: /^Done by (.*)$/.exec(text('left'))?.[1] ?? null,
    left: text('left'), label: text('label'), exercise: text('exercise'), target: text('target'), clock: text('clock'),
    next: text('next'), nextName: (phase === 'rest' && nameIn($.next)) || '', nextTarget: phase === 'rest' ? pieceOf($.next, 'st-next-target') : '', nextSet: phase === 'rest' ? pieceOf($.next, 'st-next-set') : '',
    ask: $.ask.shown, loads: $['load-pick'].shown, doneShown: $.done.shown, doneText: text('done'), skip: text('skip'),
    gate: phase === 'rest' && $.live.dataset.wait === 'true', paused: Boolean($.still?.shown) && /^Paused/.test(text('still-title')),
    bar: text('buddy-state'), words: text('buddy-words'), said: text('coach-said-text') || text('talk-said'), asks: text('question'), counting: $.live.dataset.count ?? '', go: $.go.shown, finish: text('finish'), mic: $['buddy-mic']?.dataset.state ?? null,
    key: `${phase}|${m?.[1] ?? 0}|${phase === 'rest' ? text('next').slice(0, 60) : tab.setLabel}|${text('exercise')}`,
  };
}
const find = (el, cls) => { for (const c of el.children) { if (typeof c === 'string') continue; if (` ${c.className ?? ''} `.includes(` ${cls} `)) return c; const d = find(c, cls); if (d) return d; } return null; };
const pieceOf = (el, cls) => find(el, cls)?.seen.replace(/\s+/g, ' ').trim() ?? '';
const nameIn = (el) => pieceOf(el, 'st-next-name');

/** "10 reps each side × 17.5 lb each hand" as numbers. */
export function targetOf(text) {
  const reps = Number(/^(?:\d+ (?:of|\/) )?(\d+)/.exec(text)?.[1] ?? NaN);
  const weight = Number(/×\s*([\d.]+)\s*lb/.exec(text)?.[1] ?? NaN);
  return { reps: Number.isFinite(reps) ? reps : null, weight: Number.isFinite(weight) ? weight : 0, side: /each side|first side|(right|left) (arm|leg|side)/.test(text) };
}
/** Everything on the screen, for a look for "undefined" and its like. */
export const allText = (tab) => tab.document.body.seen;
