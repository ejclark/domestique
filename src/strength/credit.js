/** One line for whose work is shown: what it is, its name, by whom, under which license, and that we changed it. */
const link = (url, text) => `<a href="${url}" target="_blank" rel="noopener">${text}</a>`;
/** @param {{what: string, from: string, by: string, license: string, at?: string, url?: string}} c */
export const credit = (c) => `${c.what}: “${c.at ? link(c.at, c.from) : c.from}” by ${c.by}, ${c.url ? link(c.url, c.license) : c.license}, changed.`;
