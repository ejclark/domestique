/** An object whose keys aren't written down yet. Each use is a hole that the ratchet counts (tools/types/check.mts): write the shape instead. */
type Loose = Record<string, any>;

/*
 * What a page's own things are, said more loosely than the browser's own list: a found element is taken for any of the elements we use. Each line is a hole too,
 * and goes the day the last place that leans on it says which element it means. A name that no element of ours has is still a mistake.
 */
/** What an element of its own kind has on top. */
type Only<T, Known> = Pick<T, Exclude<keyof T, keyof Known>>;
type Found = Anyone & Only<HTMLButtonElement, Anyone> & Only<HTMLCanvasElement, Anyone> & Only<HTMLDialogElement, Anyone>;
type Anyone = HTMLElement & { filmed?: object; srcObject: MediaProvider|null; reset(): void; value: any; checked: boolean; disabled: boolean; open: boolean; files: any; src: string; alt: string; href: string; type: any; name: string; width: any; height: any; min: string; max: string; step: string; placeholder: string; content: string;
  select(): void; showModal(): void; show(): void; close(how?: string): void; returnValue: string; getContext(kind: string, how?: any): any; toDataURL(kind?: string, how?: number): string; form: any; options: any; selectedIndex: number; elements: any;
  play(): Promise<void>; pause(): void; load(): void; currentTime: number; paused: boolean; ended: boolean; muted: boolean; readyState: number; duration: number; poster: string; playbackRate: number; videoWidth: number; videoHeight: number; naturalWidth: number; naturalHeight: number; complete: boolean; loop: boolean;
  getTotalLength(): number; getPointAtLength(at: number): DOMPoint; getBBox(): DOMRect; viewBox: any; contentWindow: any; contentDocument: any };
interface ParentNode { querySelector(ask: string): Found; querySelectorAll(ask: string): NodeListOf<Found> }
interface Document { getElementById(id: string): Found }
interface Element { closest(ask: string): Found }
interface EventTarget { className?: string; remove?(): void; closest?(ask: string): Found; id?: string; dataset?: DOMStringMap; value?: any; nextElementSibling?: any; checked?: boolean }
/** What our own parts of a page tell each other. came: it is the home's own copy, so it needn't go back. */
interface WindowEventMap { 'domestique:kept': CustomEvent<{ came?: boolean } | null>; 'domestique:round': CustomEvent<{ did: string, at?: number }>; 'domestique:set': CustomEvent<null>; 'domestique:show': CustomEvent<{ source: import('../src/show.ts').ShowRide, plan: string }> }
interface Window { MutationObserver: typeof MutationObserver; Element: typeof Element }
/** What a rehearsal leaves on the page for the walk to read (tools/rehearse). */
interface Window { rehearsal?: Loose }
/** What the walks and rehearsals of tools/ leave on a page for themselves: who turns its clock, what was heard, how far a made-up rider or lifter is. */
interface Window {
  lifterSets?: number; seenRows?: object[]; steadyLate?: number; walkNow?: () => string; seer?: () => void; lookerByText?: boolean; stillOf?: (which: string) => object;
  picture?: (at: number) => unknown; shot?: (at: number) => unknown; total?: number; clock?: object; way?: object; ready?: boolean; roomNoise?: unknown[]; ownScripts?: string; riderAim?: number;
  micLog?: object[]; micAdd?: (kind: string, more?: object) => unknown; micMark?: (kind: string) => unknown; micPlay?: () => void; micEngine?: unknown; micEars?: new () => import('../tools/mic/run.mts').Worn; ears?: { start(): void; stop(): void }; micGaps?: number[];
  gym?: import('../tools/rehearse/gym-lifters.ts').Gym; walking?: import('../tools/rehearse/hear.mts').Walking;
  gymPaint?: () => void; gymOffline?: boolean; gymPaused?: Set<string>; chaos?: Loose;
}
/** What the critics' walks leave on a page (tools/critic): what holds its styles to our clock, who reads it, and the made-up rider. */
interface Window { steady?: { step(): Promise<void>; now(): void; rest(): void }; looker?: object; walkRider?: { aim: number|null; off: number; band: string; lost: Record<string, string> } }
/** Node's own, in the tests: a line that doesn't keep them running. */
interface BroadcastChannel { unref?(): void }
/** The body map, as a page of tools/ asks for it: by its address on the site. */
declare module '*/tools/lifter3d/body-map.js' { export const dayLevels: typeof import('../tools/lifter3d/body-map.ts').dayLevels, makeBodyMap: typeof import('../tools/lifter3d/body-map.ts').makeBodyMap, MAP: typeof import('../tools/lifter3d/body-map.ts').MAP; }
/** Not installed here: tools/lifter3d/vendor.mts is told where it is when it packs the parts the lifter uses. */
declare module 'three';
/** Our own element that loops a lift, with the picture that stands there until it moves. */
interface HTMLElementTagNameMap { 'lift-loop': HTMLElement & { still?: HTMLImageElement } }
interface Navigator { userAgentData?: any; connection?: any; bluetooth?: any; standalone?: boolean }
type BluetoothDevice = any;
declare var domestiqueHome: any, webkitSpeechRecognition: any, SpeechRecognition: any, clients: any, registration: any, skipWaiting: any, MediaStreamTrackProcessor: any;

/** Where the phone keeps things, as much of it as somebody asks for: to read only, to read and write, or to take away too. The browser's own `localStorage` is one, and so is a made-up one in a test. */
type ReadsShelf = Pick<Storage, 'getItem'>;
type KeepsShelf = Pick<Storage, 'getItem' | 'setItem'>;
type Shelf = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
/** And one whose things are gone through one by one. */
type ListsShelf = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>;
/** Asking a server, as much of its answer as we read: the browser's own `fetch` is one, and so is a made-up server in a test. */
type Asks<Read extends keyof Response = 'ok' | 'status' | 'json'> = (url: string | URL | Request, how?: RequestInit) => Promise<Pick<Response, Read>>;
/** A line to be spoken, as much of it as a made-up voice in a test keeps: what it says, and whom it tells when it starts and ends. */
type Spoken = { text: string; onstart?: (e?: object) => void; onend?: (e?: object) => void; onerror?: (e?: object) => void; rate?: number; volume?: number; voice?: object; lang?: string };
/** What a service worker is told: that it may take its time, and what a page asks for. The files that run as one read these off `self`. */
type Lasts = Event & { waitUntil(done: Promise<unknown>): void };
type Asked = Lasts & { request: Request; respondWith(answer: Response | Promise<Response>): void };
interface WindowEventMap { install: Lasts; activate: Lasts; fetch: Asked }
