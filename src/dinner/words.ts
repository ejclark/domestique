/** Amounts, times and lists in words, for the Dinner app (dinner.html, ADR 0062). Pure. */
/** 1.5 -> "1 1/2", to the nearest cooking fraction. */
export const frac = n => { const w = Math.floor(n + 1e-9), r = n - w, t = ([[0, ''], [.125, '1/8'], [.25, '1/4'], [1 / 3, '1/3'], [.5, '1/2'], [2 / 3, '2/3'], [.75, '3/4'], [1, '']] satisfies [number, string][]).reduce((a, b) => Math.abs(b[0] - r) < Math.abs(a[0] - r) ? b : a); const W = w + (t[0] === 1 ? 1 : 0); return !W && !t[1] ? 'a pinch' : [W || '', t[1]].filter(Boolean).join(' '); };
/** Teaspoons in words, rounded up a touch so nobody runs short. */
export const spoon = tsp => { if (tsp < .1) return 'a pinch'; if (tsp < 3) return `${frac(tsp)} tsp`; if (tsp < 12) return `${frac(Math.ceil(tsp / 3 * 2 - 1e-9) / 2)} Tbsp`; const c = tsp / 48, w = Math.floor(c + 1e-9); return `${frac(w + [0, .25, 1 / 3, .5, 2 / 3, .75, 1].find(x => x >= c - w - 1e-6))} cup${c > 1 ? 's' : ''}`; };
/** 100 -> "1 hr 40 min" */
export const mins = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} hr${m % 60 ? ` ${m % 60} min` : ''}`;
/** ['a', 'b', 'c'] -> "a, b and c" */
export const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
