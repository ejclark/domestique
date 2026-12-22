/** The front door as HTML (index.html). Drawn from the list alone: no word here about any one app, so a new one needs no edit. */
import { esc, icon } from '../today/draw.js';

/** A page of this site, and nowhere else. */
const ours = (href) => /^(\.\/|[a-z0-9-]+\.html)([?#]|$)/.test(href ?? '');
/** Usable as an app? One that isn't is left out, and the rest still show. */
export const isApp = (a) => Boolean(a && typeof a.id === 'string' && a.id && typeof a.name === 'string' && a.name
  && (!a.open || (typeof a.go?.label === 'string' && ours(a.go?.href))));

function pictureOf(a) {
  try {
    return a.pic ? `<span class="ap-pic" data-pic="${esc(a.id)}">${a.pic()}</span>` : '';
  } catch {
    return ''; // an app with a broken picture still has its name and its door
  }
}

function tile(a) {
  const words = `<b>${esc(a.name)}</b>${a.open ? `<span class="ap-line">${esc(a.line)}</span>` : '<span class="ap-line">Not open yet</span>'}`;
  if (!a.open) return `<div class="ap-tile ap-shut">${words}</div>`;
  if (!a.big) return `<a class="ap-tile" data-app="${esc(a.id)}" href="${esc(a.go.href)}" aria-label="${esc(`${a.name}. ${a.line}`)}">${pictureOf(a)}${words}</a>`;
  return `<div class="ap-tile ap-big"><a href="${esc(a.go.href)}">${pictureOf(a)}${words}<span class="ap-go">${esc(a.go.label)}${a.go.note ? `<small>${esc(a.go.note)}</small>` : ''}</span></a>${a.own && ours(a.own.href) ? `<a class="ap-own" href="${esc(a.own.href)}">${esc(a.own.label)}</a>` : ''}</div>`;
}

/** @param {object[]} apps @param {{href: string, label: string, line: string}} tour */
export function drawApps(apps, tour) {
  const rail = ['moon', 'bike', 'bell'].map((n) => `<i>${icon(n, 22)}</i>`).join('');
  return `<div class="ap-list">${apps.filter(isApp).map(tile).join('')}</div>`
    + `<a class="ap-tour" data-app="today" href="${esc(tour.href)}"><span class="ap-rail" aria-hidden="true">${rail}</span><span class="ap-words"><b>${esc(tour.label)}</b><span class="ap-line">${esc(tour.line)}</span></span>${icon('next', 20)}</a>`;
}

/** What was left open, above the list. @param {{label: string, href: string}[]} open */
export const drawOpen = (open) => open.map((o) => `<a class="ap-back" href="${esc(o.href)}">${esc(o.label)}${icon('next', 20)}</a>`).join('');

/** The same list as text, for readers who can't see it (ADR 0018). */
export const appsText = (apps, tour) => [...apps.filter(isApp).map((a) => `${a.name} · ${a.open ? `${a.line} · ${a.go.href}` : 'not open yet'}`), `${tour.label} · ${tour.href}`].join('\n');
