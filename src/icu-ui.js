/**
 * Settings: connect intervals.icu (icu.js) and show where it stands
 * (icu-status.js). The athlete ID and key are typed here, kept only on this
 * phone, and sent only to intervals.icu. The key box never shows the key
 * again: a line under it says a key is saved and its last four characters.
 * The last read (never the key) is kept on this phone too, so the block
 * shows its state and time when Settings opens. Nothing here writes the key
 * to the event log.
 */
import { loadIcu, saveIcu, forgetIcu, readIcu } from './icu.js';
import { isClaudeKey, notForIcu, KEPT_CLAUDE } from './key-kind.js';
import { icuStatus, icuBestsLine } from './icu-status.js';
import { historyView } from './icu-history-view.js';
import { readinessView } from './readiness.js';
import { comebackOffer, comebackState } from './comeback.js';

/** Comeback zones in use or set aside on this phone: {from, to, at} or {skip: 'day:watts'}. */
export const COMEBACK = 'ride-coach:comeback';
import { stampAnchor } from './baseline.js';
import { mountReady, storedPicks } from './part-adapt.js';

export const ICU_LAST = 'ride-coach:icu-last';
const $ = (id) => document.getElementById(id);

function loadLast(storage) {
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
function renderHistory(v) {
  const box = $('curve-history');
  if (!box) return;
  box.hidden = !v;
  if (!v) return;
  $('curve-history-head').textContent = v.head;
  $('curve-history-lines').replaceChildren(...v.lines.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
  put($('curve-history-action'), v.action);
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

/** The start-screen glance (index.html #ready-today), above Show me a ride. */
function renderReadyToday(read, now) {
  const box = $('ready-today');
  if (!box) return;
  const g = read?.wellness ? readinessView(read.wellness, now, read.ridesWithPower90 ?? 0)?.glance : null;
  box.hidden = !g;
  if (!g) return;
  $('ready-today-sum').textContent = g.summary;
  $('ready-today-lines').replaceChildren(...g.lines.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
  if ($('ready-today-parts')) mountReady($('ready-today-parts'), $('ready-today-lines'), read.wellness, now, storedPicks(globalThis.localStorage)); // parts library, blind round 3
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
    el.head.textContent = s.head;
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
    renderHistory(historyView(last.good, Date.now()));
    renderReadiness(last.good, Date.now());
    renderReadyToday(last.good, Date.now());
    renderComeback();
    return s;
  };

  const readNow = async () => {
    const kept = loadIcu(storage);
    if (!kept) {
      render();
      el.head.textContent = 'Paste your API key first.';
      el.head.dataset.state = 'error';
      return;
    }
    el.head.textContent = 'Reading from intervals.icu…';
    el.head.dataset.state = 'busy';
    el.connect.disabled = true;
    const read = await readIcu(kept);
    el.connect.disabled = false;
    last = { read, good: read.ok ? read : last.good };
    storage.setItem(ICU_LAST, JSON.stringify(last));
    undo = null;
    render();
  };

  /** Say so and keep nothing. */
  const refuse = (why) => {
    el.key.value = '';
    el.head.textContent = why;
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
    el.head.textContent = 'Key forgotten on this phone. Not connected.';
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

  /** The comeback offer or its state, under today's readiness on the start screen. */
  const cbBox = $('comeback');
  const cbLoad = () => { try { return JSON.parse(storage.getItem(COMEBACK)) ?? {}; } catch { return {}; } };
  function renderComeback() {
    if (!cbBox) return;
    const cb = cbLoad();
    const btn = { use: $('comeback-use'), skip: $('comeback-skip'), undo: $('comeback-undo') };
    if (cb.to && coach.anchors.power === cb.to) {
      const st = comebackState(cb, Date.now());
      $('comeback-text').textContent = st.text;
      btn.use.hidden = btn.skip.hidden = true;
      btn.undo.hidden = false;
      btn.undo.textContent = `Back to ${cb.from} W`;
      cbBox.hidden = false;
      return;
    }
    const o = last.good ? comebackOffer({ ftp: coach.anchors.power, eftp: last.good.eftp, now: Date.now() }) : null;
    if (!o || cb.skip === `${o.lastDay}:${o.estimate}`) { cbBox.hidden = true; return; }
    $('comeback-text').textContent = o.text;
    btn.use.textContent = o.label;
    btn.skip.textContent = o.keep;
    btn.use.hidden = btn.skip.hidden = false;
    btn.undo.hidden = true;
    cbBox.hidden = false;
    cbBox.dataset.offer = JSON.stringify(o);
  }
  if (cbBox) {
    $('comeback-use').addEventListener('click', () => {
      const o = JSON.parse(cbBox.dataset.offer ?? 'null');
      if (!o) return;
      storage.setItem(COMEBACK, JSON.stringify({ from: o.from, to: o.estimate, at: Date.now(), prevAt: coach.anchorsAt?.power ?? null }));
      coach.anchors.power = o.estimate;
      stampAnchor((coach.anchorsAt ??= {}), 'power', Date.parse(`${o.lastDay}T12:00:00Z`));
      syncBoxes();
      onChange();
      render();
    });
    $('comeback-skip').addEventListener('click', () => {
      const o = JSON.parse(cbBox.dataset.offer ?? 'null');
      if (o) storage.setItem(COMEBACK, JSON.stringify({ skip: `${o.lastDay}:${o.estimate}` }));
      renderComeback();
    });
    $('comeback-undo').addEventListener('click', () => {
      const cb = cbLoad();
      if (!cb.from) return;
      coach.anchors.power = cb.from;
      coach.anchorsAt ??= {};
      if (cb.prevAt) coach.anchorsAt.power = cb.prevAt;
      storage.removeItem(COMEBACK);
      syncBoxes();
      onChange();
      render();
    });
  }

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
