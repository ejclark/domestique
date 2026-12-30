/**
 * Bugs we once had, put back as the page is read (never on disk), to prove that the rules see them: a check that has never
 * caught anything proves nothing. Each has the shortest workout it shows in; test/chaos/ plays it with and without.
 */
const easy = { day: 'easy', superset: false, short: true, echo: false, follows: true, usual: 'set' };

export const PLANTS = {
  'empty-room': {
    name: 'empty-room', was: 'The clock promised to wait for “ready” at a new lift, and after four minutes said Go to an empty room (hunt row 2, Dec 24).',
    edits: [{ file: 'strength/buddy.js', from: 'const waiting = r.gate;', to: 'const waiting = r.gate && t - r.at < r.sec * 1000 + 60000;' }],
    case: { seed: 1, plan: easy, faults: [{ kind: 'away', at: 'rest3', after: 10, sec: 300 }] }, breaks: 'nobody:new-lift',
  },
  'old-line': {
    name: 'old-line', was: 'He said done, and the biggest words in the rest were still “Still going? Say coach, done” (hunt row 11, Dec 24).',
    edits: [{ file: 'strength/buddy.js', from: "this.reply('Still going? Say done when you finish.', { passing: true });", to: "this.reply('Still going? Say done when you finish.');" }, { file: 'strength/buddy.js', from: "if (this.answer && this.answer.set !== null && this.session.phase !== 'set'", to: "if (false && this.session.phase !== 'set'" }],
    case: { seed: 1, plan: easy, faults: [{ kind: 'away', at: 'set2', after: 10, sec: 200 }] }, breaks: 'next:old-line-up',
  },
  'full-storage': {
    name: 'full-storage', was: 'With no room to save, the finished lift and its only other copy were both thrown away (lesson 135, Dec 22).',
    edits: [{ file: 'strength/main.js', from: 'if (!demo && kept) dropOpen(phone);', to: 'if (!demo) dropOpen(phone);' }],
    case: { seed: 1, plan: easy, faults: [{ kind: 'storageFull', at: 'rest10', after: 5, sec: 0 }] }, breaks: 'kept:gone',
  },
  'swallowed': {
    name: 'swallowed', was: '“Two left”, and two seconds later, as the answer to it came in, “coach, pause”: it was taken for more talk, and nothing paused (Dec 30).',
    edits: [{ file: 'strength/buddy.js', from: '(named && ORDERS.includes(cmd.type))', to: 'false' }],
    case: { seed: 1, plan: easy, faults: [{ kind: 'twoThings', at: 'rest3', after: 12, gap: 2, line: 'coach, pause', cmd: 'pause' }] }, breaks: 'pause:not-heard',
  },
};
