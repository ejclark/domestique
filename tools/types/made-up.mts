/**
 * A stand-in for something whole: a page with only the two things a test needs, an answer with only `ok`. The checker still holds every part that is
 * given against the real thing, so a misspelled name or a wrong kind is a mistake as before; only what was left out is let go. `madeUp(x)` takes the
 * kind from where it is used. Never for what the app itself hands round: there, what is missing is the mistake.
 */
type Part<T> = T extends (...a: infer A) => infer R ? (...a: A) => Part<R> : T extends Promise<infer P> ? Promise<Part<P>> : T extends readonly (infer I)[] ? readonly Part<I>[] : T extends HTMLCollection ? T | readonly Part<HTMLElement>[] : T extends NodeListOf<infer N> ? T | readonly Part<N>[] : T extends object ? { [K in keyof T]?: Part<T[K]> } : T;
export const madeUp = <T,>(part: Part<NoInfer<T>>): T => part as T;
