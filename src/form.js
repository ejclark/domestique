/**
 * How saved data changes shape without stopping anyone (ADR 0066). First choice: add, don't change. A new field with a default
 * needs nothing here. When what is there has to mean something else, add a step below: the form goes up by one, and older data
 * is brought up as it is read. Data that says no form is form 1, which is everything saved before this.
 */

/** Steps for the ride under way (ride-log.js, and what swap.js leaves beside it), oldest first: each takes data one form up. A step that rewrites what was there keeps the old text until the ride is filed. */
export const UNDER_WAY = [];
/** The oldest form of a ride under way this version can go on with. Raise it only when a ride can't be carried: this version is then offered once the ride has ended, as with a lift. The build puts it in version.json. */
export const CARRIES_FROM = 1;

/** The form these steps lead to. @param {Function[]} steps */
export const formOf = (steps) => steps.length + 1;

/** Saved data in today's form. Data from a newer version than this one is left as it is. @param {object|null} data @param {((data: object) => object)[]} steps */
export const bringUp = (data, steps) => (data && steps.length ? steps.slice((data.form ?? 1) - 1).reduce((d, step) => ({ ...step(d), form: (d.form ?? 1) + 1 }), data) : data);

/** May the ride on this page go on in the version now live? @param {{carries?: number}} live version.json @param {number} [form] the ride's */
export const goesOn = ({ carries = 1 }, form = formOf(UNDER_WAY)) => form >= carries;
