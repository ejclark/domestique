/**
 * Everything the apps save on this phone, by name: the one list (ADR 0065). A name isn't spelled anywhere else, and
 * test/saved.test.ts fails when one is. The names themselves never change: the phone already holds data under them, and
 * an older page, after a rollback, looks for it there.
 *
 * What may happen to each, by kind:
 *   record   never lost; may go online one day
 *   open     never lost; a ride or lift not finished or not yet filed, so it stays here
 *   setting  the rider's choice; may go online one day
 *   device   about this phone, or private to it: stays here
 *   key      a key or an invite: goes to its own service and nowhere else
 *   scratch  can be thrown away
 * Rides and lifts are rows, not values: records() in saved.ts.
 */
const LIST = {
  // the ride
  rideLog: ['ride-coach:current-log', 'open', 'the ride under way, or the last one, every reading'],
  unfiled: ['ride-coach:unfiled:', 'open', 'a kept ride not yet in Past rides, one name each', 'starts'],
  bests: ['domestique:bests', 'record', 'best power for each length of time'],
  steady: ['domestique:steady', 'record', 'steady efforts, for "last time"'],
  bestMph: ['ride-coach:best-mph', 'record', 'top speed'],
  rideHome: ['ride-coach:ride-home', 'record', 'rides already sent to Garmin'],
  feedback: ['ride-coach:feedback', 'record', 'what the rider said about each ride'],
  checks: ['ride-coach:checks', 'device', 'which features have been asked about'],
  quiz: ['ride-coach:quiz', 'open', 'the effort questions of the ride under way'],
  swap: ['domestique:swap', 'open', 'where a ride stood when the page took an update (this tab)'],
  // the rider's settings
  coach: ['ride-coach:coach', 'setting', 'power or heart rate, the bands, FTP and max heart rate'],
  plan: ['ride-coach:plan', 'setting', 'the workout picked'],
  planAt: ['ride-coach:plan-at', 'setting', 'when it was picked: on that day it stands, whatever the night was'],
  level: ['ride-coach:level:', 'setting', 'how hard each workout is set', 'starts'],
  comeback: ['ride-coach:comeback', 'setting', 'eased numbers after a break'],
  autoLap: ['ride-coach:auto-lap', 'setting', 'when a lap ends by itself'],
  cueSec: ['ride-coach:cue-sec', 'setting', 'how often the coach speaks'],
  calMph: ['ride-coach:cal-mph', 'setting', 'speed used to guess speed from power'],
  calWatts: ['ride-coach:cal-watts', 'setting', 'power used to guess speed from power'],
  wheelMm: ['ride-coach:wheel-mm', 'setting', 'how far the wheel rolls in one turn, for the speed sensor'],
  riderName: ['ride-coach:rider-name', 'setting', 'name on a group ride'],
  weight: ['domestique:weight', 'setting', 'body weight'],
  week: ['domestique:week', 'setting', 'the days and hours of a week'],
  theme: ['ride-coach:theme', 'setting', 'day, night or by the phone'],
  partPicks: ['domestique:parts-picks', 'setting', 'the look picked for each part'],
  partViews: ['domestique:parts-views', 'setting', 'views the rider put together'],
  viewsAdded: ['domestique:views-added', 'setting', 'ride screens added in Settings'],
  says: ['ride-coach:says', 'setting', 'what the coach says that can be switched off'],
  carry: ['ride-coach:carry', 'device', 'whether a workout starts where its last ride ended'],
  // this phone's own
  device: ['ride-coach:device:', 'device', 'the paired strap, pedals and speed sensor', 'starts'],
  view: ['ride-coach:view', 'device', 'the ride screen last used'],
  viewFirst: ['ride-coach:view-first', 'device', 'left by older versions: the ride screen had moved off Bars once'],
  lab: ['ride-coach:lab', 'device', 'experiments switched on'],
  labMode: ['ride-coach:lab-mode', 'device', 'on; off on a phone whose Lab was last switched off'],
  buzz: ['ride-coach:buzz', 'device', 'vibration on or off'],
  glanceWords: ['ride-coach:glance-words', 'device', 'what to do in words on Loop'],
  openMic: ['ride-coach:open-mic', 'device', 'listening switched off'],
  showRestore: ['ride-coach:show-restore', 'device', 'the setting to put back after "Show me"'],
  sendAuto: ['ride-coach:send-as-i-ride', 'device', 'left by older versions: feedback went on the public list as it was said'],
  sendNotes: ['ride-coach:send-notes', 'device', 'left by older versions: feedback that waited to be sent'],
  homeMark: ['domestique:home-mark', 'device', 'which rides and lifts the home online has'],
  homeSets: ['domestique:home-sets', 'device', 'numbers and lifting setup as last agreed with the home online, and what they were before'],
  homeWas: ['domestique:home-was', 'device', 'whose rides and lifts these are, once signed in'],
  homeOff: ['domestique:home-off', 'device', 'copying online switched off'],
  talkLog: ['ride-coach:talk-log', 'device', 'the coach’s report: what it heard and said'],
  talkTrial: ['domestique:talk-trial', 'device', 'talks out loud with Claude: which had the marks, whether it got him, how long and what it cost; never a word of them'],
  // keys
  claude: ['ride-coach:claude', 'key', 'the rider’s own Claude key'],
  icu: ['ride-coach:icu', 'key', 'the rider’s intervals.icu key'],
  homeSignIn: ['domestique:home-sign-in', 'key', 'this device’s sign-in to the home online'],
  invite: ['ride-coach:invite', 'key', 'left by older versions: an invite to send feedback'],
  // lifting, dinner. Kit, program, weights and the last lifts share one value, so it stays here as it is; each lift is a row too
  strength: ['domestique:strength:v2', 'device', 'kit, program, working weights and the last 60 lifts; what of it goes online is named in home/sets-fit.js'],
  liftOpen: ['domestique:strength:open', 'open', 'the lift under way'],
  liftHere: ['domestique:strength:here', 'scratch', 'the lift under way is on in this tab (this tab)'],
  liftOwn: ['domestique:strength:own', 'device', 'when the workout this device last showed the others began: never followed here as somebody else’s'],
  liftDone: ['domestique:strength:done', 'scratch', 'the workout just finished, for its summary after a refresh (this tab)'],
  buddyLog: ['domestique:strength:buddy', 'device', 'the gym buddy’s report: what it heard and said'],
  liftSend: ['domestique:strength:send-notes', 'device', '"off" when what is said on a ride or in a workout is not to go to the account'],
  liftBody: ['domestique:strength:body', 'device', 'energy after each workout, tape readings and what hurt before one, on this phone only'],
  liftWarm: ['domestique:strength:warm-up', 'device', '"off", or when the warm-up before a workout last ended'],
  dinner: ['domestique:dinner', 'record', 'both people’s dinner picks, and tonight’s'],
  dinnerTest: ['domestique:dinner-test', 'scratch', 'a practice round of the dinner game'],
  // can be thrown away
  icuLast: ['ride-coach:icu-last', 'scratch', 'the last read from intervals.icu'],
  entry: ['domestique:entry', 'scratch', 'how the start screen opens'],
  dragged: ['ride-coach:dragged', 'scratch', 'the target’s grips have been used'],
  closes: ['ride-coach:closes', 'scratch', 'why boxes were closed'],
  voiceErrors: ['ride-coach:voice-errors', 'scratch', 'the last voice errors'],
  tour: ['domestique:tour', 'scratch', 'stops of the tour opened (this tab)'],
  updatedTo: ['domestique:updated-to', 'scratch', 'the version this page last tried (this tab)'],
  bootRetry: ['domestique:boot-retry', 'scratch', 'a page that didn’t start was tried again (this tab; used in ride.html and strength.html)'],
  hearAt: ['domestique:hear-at', 'scratch', 'where the phone test was (hear.html), while it runs: the phone may close the page'],
};

/** The name each is saved under. One that `starts` a name takes the rest after it: K.device + 'hr'. */
export const K = Object.freeze(Object.fromEntries(Object.entries(LIST).map(([id, [name]]) => [id, name])));

/** The list, for reading. */
export const SAVED: {id: string, name: string, kind: string, what: string, starts: boolean}[] = Object.entries(LIST).map(([id, [name, kind, what, starts]]) => ({ id, name, kind, what, starts: Boolean(starts) }));

/** What a saved name is, or null when it isn't on the list. */
export const kindOf = (name: string): string|null => SAVED.find((s) => (s.starts ? name.startsWith(s.name) && name !== s.name : name === s.name))?.kind ?? null;

/** Whether a value may ever be sent to a server of ours: a yes-list, so a key or a name nobody listed is a no. */
export const mayTravel = (name: string) => ['record', 'setting'].includes(kindOf(name));
