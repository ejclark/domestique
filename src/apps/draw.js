/** The front door as HTML (index.html). Drawn from the list alone: no word here about any one app, so a new one needs no edit. */
import { esc, icon } from '../today/draw.js';

/** A page of this site, and nowhere else. */
const ours = (href) => /^(\.\/|[a-z0-9-]+\.html)([?#]|$)/.test(href ?? '');
const door = (d) => typeof d?.label === 'string' && ours(d.href);
/** Usable as an app? One that isn't is left out, and the rest still show. */
export const isApp = (a) => Boolean(a && typeof a.id === 'string' && a.id && typeof a.name === 'string' && a.name
  && (!a.open || (door(a.go) && (!a.pair || door(a.own)))));

function pictureOf(a) {
  try {
    return a.pic ? `<span class="ap-pic" data-pic="${esc(a.id)}">${a.pic()}</span>` : '';
  } catch {
    return ''; // an app with a broken picture still has its name and its door
  }
}

/** A picture is the tile, with the name on its darkened foot; what the app does is said to a screen reader, and shown where no picture is. */
function tile(a) {
  const pic = a.open ? pictureOf(a) : '';
  const words = (line) => `<b>${esc(a.name)}</b>${line ? `<span class="ap-line">${esc(line)}</span>` : ''}`;
  if (!a.open) return `<div class="ap-tile ap-shut">${words('Not open yet')}</div>`;
  if (!a.big) return `<a class="ap-tile${a.pair ? ' ap-pair' : ''}" data-app="${esc(a.id)}" href="${esc((a.pair ? a.own : a.go).href)}" aria-label="${esc(`${a.name}. ${a.line}`)}">${pic}${words(pic ? '' : a.line)}</a>`;
  const own = door(a.own) ? a.own : null; // yours is the button and the tile around it; a demo is a link under it, never the other way round
  return `<div class="ap-tile ap-big"><a href="${esc((own ?? a.go).href)}">${pic}${words(a.short ?? a.line)}<span class="ap-go">${esc((own ?? a.go).label)}</span></a>${own ? `<a class="ap-demo" href="${esc(a.go.href)}"><u>${esc(a.go.label)}</u>${a.go.note ? `<small>${esc(a.go.note)}</small>` : ''}</a>` : ''}</div>`;
}

const example = (a) => (a.open && a.pair ? `<a class="ap-demo ap-example" href="${esc(a.go.href)}"><u>${esc(a.go.label)}</u></a>` : '');

/** @param {object[]} apps */
export const drawApps = (apps) => `<div class="ap-list">${apps.filter(isApp).map(tile).join('')}</div>${apps.filter(isApp).map(example).join('')}`;

/** What was left open, above the list. @param {{label: string, href: string}[]} open */
export const drawOpen = (open) => open.map((o) => `<a class="ap-back" href="${esc(o.href)}">${esc(o.label)}${icon('next', 20)}</a>`).join('');

/** The same list as text, for readers who can't see it (ADR 0018). */
export const appsText = (apps) => apps.filter(isApp).map((a) => `${a.name} · ${a.open ? `${a.line} · ${[a.own, a.go].filter(door).map((d) => d.href).join(', ')}` : 'not open yet'}`).join('\n');
