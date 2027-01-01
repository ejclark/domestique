/** An object whose keys aren't written down yet. Each use is a hole that the ratchet counts (tools/types/check.mts): write the shape instead. */
type Loose = Record<string, any>;

/*
 * What a page's own things are, said more loosely than the browser's own list: a found element is taken for any of the elements we use. Each line is a hole too,
 * and goes the day the last place that leans on it says which element it means. A name that no element of ours has is still a mistake.
 */
type Found = HTMLElement & { value: any; checked: boolean; disabled: boolean; open: boolean; files: any; src: string; href: string; type: string; name: string; width: any; height: any; min: string; max: string; step: string; placeholder: string; content: string;
  select(): void; showModal(): void; show(): void; close(how?: string): void; returnValue: string; getContext(kind: string, how?: any): any; toDataURL(kind?: string, how?: number): string; form: any; options: any; selectedIndex: number; elements: any;
  play(): Promise<void>; pause(): void; load(): void; currentTime: number; paused: boolean; ended: boolean; muted: boolean; readyState: number; duration: number; poster: string; playbackRate: number; videoWidth: number; videoHeight: number; naturalWidth: number; naturalHeight: number; complete: boolean; loop: boolean;
  getTotalLength(): number; getPointAtLength(at: number): DOMPoint; getBBox(): DOMRect; viewBox: any; contentWindow: any; contentDocument: any };
interface ParentNode { querySelector(ask: string): Found; querySelectorAll(ask: string): NodeListOf<Found> }
interface Document { getElementById(id: string): Found }
interface Element { closest(ask: string): Found }
interface EventTarget { closest?(ask: string): Found; id?: string; dataset?: DOMStringMap; value?: any; nextElementSibling?: any }
interface Navigator { userAgentData?: any; connection?: any; bluetooth?: any; standalone?: boolean }
type BluetoothDevice = any;
declare var domestiqueHome: any, webkitSpeechRecognition: any, SpeechRecognition: any, clients: any, registration: any, skipWaiting: any, MediaStreamTrackProcessor: any;
