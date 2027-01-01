/**
 * Settings: connect intervals.icu (icu.js) and show where it stands
 * (icu-status.js). The athlete ID and key are typed here, kept only on this
 * phone, and sent only to intervals.icu. The key box never shows the key
 * again: a line under it says a key is saved and its last four characters.
 * The last read (never the key) is kept on this phone too, so the block
 * shows its state and time when Settings opens. Nothing here writes the key
 * to the event log.
 */
import { loadIcu, saveIcu, forgetIcu, readIcu, ICU_LAST } from './icu.js';
import { isClaudeKey, notForIcu, KEPT_CLAUDE } from './key-kind.js';
import { icuStatus, icuBestsLine } from './icu-status.js';
import { historyView } from './icu-history-view.js';
import { readinessView } from './readiness.js';
import { comebackOffer, comebackState, easeNow, isEased, loadComeback, COMEBACK } from './comeback.js';

import { stampAnchor } from './baseline.js';
import { mountReady } from './ready-parts.js';
import { savedPicks } from './part-picks.js';
import { phone } from './saved.js';
import { say } from './kit/say/said.js';

const $ = (id) => document.getElementById(id);

/** The last read of intervals.icu, and the last one that worked. */
export function loadLast(storage) {
  try {
    return JSON.parse(storage.getItem(ICU_LAST)) ?? { read: null, good: null };
  } catch {
    return { read: null, good: null };
  }
}

const cell = (tag, text, sub) => {
  const el = document.createElement(tag);
  el.textContent = text;
  if (sub) {
    const s = document.createElement('span');
    s.className = 'icu-when';
    s.textContent = sub;
    el.append(s);
  }
  return el;
};

/** Read on page open when a key is saved and the last read is missing or over an hour old. */
export const shouldAutoRead = (kept, read, now) => !!kept && (!read || !Number.isFinite(read.at) || now - read.at > 3600000);

const put = (el, text) => {
  el.textContent = text ?? '';
  el.hidden = !text;
};

/** "How your bests changed" (icu-history-view.js) in Your power curve. */
function renderHistory(v, eased) {
  const box = $('curve-history');
  if (!box) return;
  box.hidden = !v;
  if (!v) return;
  $('curve-history-head').textContent = v.head;
  $('curve-history-lines').replaceChildren(...v.lines.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
  put($('curve-history-action'), eased ? '' : v.action); // eased already: "set FTP to that" is done
}

/** "Today's readiness" (readiness.js): Garmin HRV, sleep and resting heart rate against your own normal. */
function renderReadiness(read, now) {
  const box = $('icu-ready');
  if (!box) return;
  const v = read?.wellness ? readinessView(read.wellness, now, read.ridesWithPower90 ?? 0) : null;
  box.hidden = !v;
  if (!v) return;
  box.dataset.state = v.state;
  $('icu-ready-head').textContent = v.head;
  $('icu-ready-lines').replaceChildren(...v.lines.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
}

/** The start-screen glance (ride.html #ready-today), on top of the workout it helps pick. */
function renderReadyToday(read, now) {
  const box = $('ready-today');
  if (!box) return;
  const g = read?.wellness ? readinessView(read.wellness, now, read.ridesWithPower90 ?? 0)?.glance : null;
  box.hidden = !g;
  if (!g) return;
  const [call, ...more] = g.summary.split(' \u00b7 ');
  $('ready-today-sum').textContent = call;
  $('ready-today-more').textContent = `${more.join(' \u00b7 ')}, from Garmin`;
  $('ready-today-lines').replaceChildren(...g.lines.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
  if ($('ready-today-parts')) mountReady($('ready-today-parts'), $('ready-today-lines'), read.wellness, now, savedPicks(phone)); // parts library, blind round 3
}

/**
 * @param {{coach: import('./coach.js').Coach & {anchors: object, anchorsAt?: object}, storage: Storage, onChange: () => void}} p
 */
export function setupIcu({ coach, storage, onChange }) {
  const el = Object.fromEntries(['athlete', 'key', 'key-state', 'connect', 'forget', 'head', 'table', 'rows', 'compare', 'in-use', 'use', 'undo', 'curve', 'next'].map((k) => [k, $(`icu-${k}`)]));
  if (Object.values(el).some((e) => !e)) return;
  let last = loadLast(storage);
  let undo = null;

  const render = () => {
    const kept = loadIcu(storage);
    if (kept && kept.athlete !== '0') el.athlete.value = kept.athlete;
    el.key.value = '';
    el.key.placeholder = kept ? 'paste a new key to replace it' : 'paste your key';
    put(el['key-state'], kept ? `Key saved on this phone, ending ${String(kept.key).slice(-4)}.` : '');
    el.forget.hidden = !kept;
    el.connect.textContent = kept ? 'Read again' : 'Connect and read';

    const here = { ftp: coach.anchors.power, ftpAt: coach.anchorsAt?.power ?? null, lthr: coach.anchors.lthr ?? null, lthrAt: coach.anchorsAt?.lthr ?? null };
    const s = icuStatus(last.read, here, { now: Date.now(), kept: !!kept, lastGood: last.good });
    say(el.head, s.head);
    el.head.dataset.state = s.state;
    el.rows.replaceChildren(...(s.rows ?? []).map((r) => {
      const tr = document.createElement('tr');
      const th = cell('th', r.label);
      th.scope = 'row';
      tr.append(th, cell('td', r.icu, r.icuWhen), cell('td', r.here, r.hereWhen));
      return tr;
    }));
    el.table.hidden = !s.rows;
    put(el.compare, s.compare);
    put(el['in-use'], s.inUse);
    put(el.use, s.use?.label);
    el.undo.hidden = !undo;
    put(el.curve, s.curve?.text);
    put(el.next, s.curve?.next);
    const curveIcu = $('curve-icu'); // "Your power curve" shows the same bests, with their source
    if (curveIcu) put(curveIcu, icuBestsLine(last.good));
    renderComeback(); // first: it may ease the FTP that the rest speaks of
    renderHistory(historyView(last.good, Date.now()), isEased(loadComeback(storage), coach.anchors.power));
    renderReadiness(last.good, Date.now());
    renderReadyToday(last.good, Date.now());
    return s;
  };

  const readNow = async () => {
    const kept = loadIcu(storage);
    if (!kept) {
      render();
      say(el.head, 'Paste your API key first.');
      el.head.dataset.state = 'error';
      return;
    }
    say(el.head, 'Reading from intervals.icu…');
    el.head.dataset.state = 'busy';
    el.connect.disabled = true;
    const read = await readIcu(kept);
    el.connect.disabled = false;
    last = read.ok ? { read, good: read } : { ...last, read }; // nights that Today read since (ride-pick.js keepNights) go with a good read only
    storage.setItem(ICU_LAST, JSON.stringify(last));
    undo = null;
    render();
    window.dispatchEvent(new Event('domestique:read'));
  };

  /** Say so and keep nothing. */
  const refuse = (why) => {
    el.key.value = '';
    say(el.head, why, { again: true });
    el.head.dataset.state = 'error';
  };
  el.connect.addEventListener('click', () => {
    const why = notForIcu(el.key.value);
    if (why) return refuse(why);
    if (el.key.value.trim()) saveIcu(storage, { athlete: el.athlete.value, key: el.key.value });
    readNow();
  });

  el.forget.addEventListener('click', () => {
    forgetIcu(storage);
    storage.removeItem(ICU_LAST);
    el.athlete.value = '';
    last = { read: null, good: null };
    undo = null;
    render();
    say(el.head, 'Key forgotten on this phone. Not connected.');
  });

  el.use.addEventListener('click', () => {
    const s = render();
    if (!s.use) return;
    const good = last.good;
    undo = { anchors: { ...coach.anchors }, at: { ...(coach.anchorsAt ?? {}) } };
    coach.anchorsAt ??= {};
    if (s.use.ftp) {
      coach.anchors.power = s.use.ftp;
      stampAnchor(coach.anchorsAt, 'power', good?.ftpSince ? Date.parse(`${good.ftpSince}T12:00:00Z`) : Date.now());
    }
    if (s.use.lthr) {
      coach.anchors.lthr = s.use.lthr;
      stampAnchor(coach.anchorsAt, 'lthr', good?.lthrSince ? Date.parse(`${good.lthrSince}T12:00:00Z`) : Date.now());
    }
    syncBoxes();
    onChange();
    render();
  });

  el.undo.addEventListener('click', () => {
    if (!undo) return;
    coach.anchors = undo.anchors;
    coach.anchorsAt = undo.at;
    undo = null;
    syncBoxes();
    onChange();
    render();
  });

  /** Keep the FTP and threshold boxes in Settings in step with what coaches. */
  function syncBoxes() {
    const ftpBox = $('ftp');
    if (ftpBox) ftpBox.value = String(coach.anchors.power);
    const lthrBox = $('lthr');
    if (lthrBox) lthrBox.value = coach.anchors.lthr ? String(coach.anchors.lthr) : '';
  }

  /** Set the FTP that coaches, and tell the page. */
  function useFtp(watts, at) {
    coach.anchors.power = watts;
    coach.anchorsAt ??= {};
    if (at) stampAnchor(coach.anchorsAt, 'power', at);
    syncBoxes();
    onChange();
    render();
  }

  /** Coming back after a break (comeback.js): eased by itself once, or offered on the power page after the rider took it back. */
  const cbBox = $('comeback');
  const ease = (o) => {
    storage.setItem(COMEBACK, JSON.stringify({ from: o.from, to: o.estimate, at: Date.now(), day: o.lastDay, prevAt: coach.anchorsAt?.power ?? null }));
    useFtp(o.estimate, Date.parse(`${o.lastDay}T12:00:00Z`));
  };
  const cbOffer = () => (last.good ? comebackOffer({ ftp: coach.anchors.power, eftp: last.good.eftp, now: Date.now() }) : null);
  function renderComeback() {
    $('rests-ftp').textContent = `Your targets rest on FTP ${coach.anchors.power} W, the power you can hold for about an hour.`;
    window.dispatchEvent(new Event('domestique:numbers'));
    if (!cbBox) return;
    const cb = loadComeback(storage);
    const [use, undo] = [$('comeback-use'), $('comeback-undo')];
    const o = cbOffer();
    // never under a rider mid-ride: the next look at the start screen does it
    if (easeNow(o, cb, coach.anchorsAt?.power ?? null, Date.now() - (last.good?.at ?? 0)) && document.body.dataset.riding !== 'true') return ease(o);
    const eased = isEased(cb, coach.anchors.power);
    cbBox.hidden = !eased && !o;
    use.hidden = eased;
    undo.hidden = !eased;
    if (eased) {
      $('comeback-text').textContent = comebackState(cb, Date.now()).text;
      undo.textContent = `Back to ${cb.from} W`;
    } else if (o) {
      $('comeback-text').textContent = o.text;
      use.textContent = o.label;
    }
  }
  if (cbBox) {
    $('comeback-use').addEventListener('click', () => {
      const o = cbOffer();
      if (o) ease(o);
    });
    $('comeback-undo').addEventListener('click', () => {
      const cb = loadComeback(storage);
      if (!cb.from) return;
      const day = cb.day ?? last.good?.eftp?.at(-1)?.day;
      storage.setItem(COMEBACK, JSON.stringify(day ? { skip: `${day}:${cb.to}` } : {})); // taken back: not eased again for this break
      useFtp(cb.from, null);
      if (cb.prevAt) coach.anchorsAt.power = cb.prevAt;
      else delete coach.anchorsAt.power;
      onChange();
      render();
    });
  }

  globalThis.addEventListener?.('domestique:came', render); // the numbers may have come from another device (home/follow.js)
  render();
  // kept before this box turned Claude keys down: drop it unsent, whatever it was going to read
  if (isClaudeKey(loadIcu(storage)?.key)) {
    forgetIcu(storage);
    render();
    refuse(KEPT_CLAUDE);
  }
  // With a key saved, read on its own when the page opens, so the rider never has to tap to see
  // where things stand (Eric, Dec 19: "You should be able to open this and get it yourself").
  if (shouldAutoRead(loadIcu(storage), last.read, Date.now())) readNow();
  // FTP or threshold typed elsewhere in Settings changes the comparison
  document.addEventListener('change', (e) => {
    if (e.target?.id === 'ftp' || e.target?.id === 'lthr') setTimeout(render, 0);
  });
}
