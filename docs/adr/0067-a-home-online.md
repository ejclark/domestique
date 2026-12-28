# 0067 A home online: a copy of finished rides and lifts, on Cloudflare, by Google sign-in

- Status: accepted to build (the owner, Dec 22, 2026); not live: that waits for his accounts and his word
- Date: 2026-12-22
- Structural: the first server of our own, a sign-in, a new page (`devices.html`), a new workflow
- Changed by: ADR 0085 (it asks for the whole list, and copied means seen on it)
- Extends: ADR 0008 (the site stays static, no dependencies), 0065 (the door and the rows this copies). Changes the reasoning of 0004 on Strava

## Context
Everything is saved in one phone's browser. A lost phone loses it, and a laptop starts empty. Dinner for two, feedback without
GitHub, places near a visitor and posting to Strava each need somewhere online as well. Riding must go on needing no signal and no sign-in.

## Decision
- **The phone first, always.** A ride or lift is saved as before; a copy goes a few seconds later, never beside a ride or a lift
  (asked before every row). Any failure leaves the phone as it was, and the next page opened tries again.
- **`home/server.js`**, one file on Cloudflare Workers with one D1 database: rows by person, kind and id, squeezed on the phone and never
  opened there. Each person's changes carry a running number, so a device asks "what is new since 41?" and no clock decides what is news.
  Of two copies the newer `changed` wins, as ADR 0065 says.
- **What goes is a list, field by field** (`TRAVELS` in `src/home/sync.js`). What was said to the coach isn't on it, nor any key (since ADR 0109 a lift says when each set began and which of ten short asks were made; its words only as ADR 0111 says).
  Since Dec 26 `HUSH` beside it also takes out what only pain or feeling unwell leaves: why a set was cut short (it then looks like any set with fewer reps, with the same fields), that a lift
  was held light for it, the question on a ride, and the words the voice said. Copies sent before that are replaced once; reps, weights, dates and readings in them stay as they were.
  Known: on a sore day lighter weights go up as ordinary lift data. No field or label says why, but beside the numbers for next time, which stay as they were, somebody could guess.
- **Google sign-in and an invite list.** The server checks Google's signature itself; the emails that may enter are a secret, read at
  every request. Google's script loads on `devices.html` only. The device keeps a token of ours, the server only its fingerprint.
- **Off by one line.** `src/home/where.js` holds the address and the Google client ID. While it says null, no page mentions a home and nothing leaves the phone.
- **A lift from another device joins the lifting page's list**, and the newest sets the weights. A ride's bests count on arrival, so no device calls an old best new.
- **Ride feedback is the one thing that goes during a ride**: one short line at a time, by the outbox, never waited for (ADR 0053). `notes` in `where.js` switches it on.
- **Its own workflow** (`home.yml`): our tests, then the server in Cloudflare's own runtime, then live, and back to the one before if it doesn't answer.
- **The way in is a button at the top of the front door** (Dec 22, the owner: "shouldn't this sign in be part of the front door?"). "Sign in, By invite", since
  the list turns everyone else away; then "Your account" (since Dec 23 "You") with "Synced 4 min ago", "Syncing…" or "Will sync later". One drawing (`homeWay`, `wayHtml` in `follow.js`), so
  Past rides and the lifting page show the same one, never an email, never during a ride. It replaces a line at the foot that never said "sign in".

## The account page is about the account (Dec 23, 2026)
The owner cleared three test rides with "Delete the copies online". It deleted his account and signed him out, and the page only said "Deleted".
He then agreed a map of the whole app: what one app uses stays in it, what several use lives on one page, "You"; a delete sits beside what it deletes.
- **`devices.html` is "You".** Its title says signed in, signed out or deleted before anything else; Google's button never shows beside news of a sign-out.
- **What becomes of a ride is chosen at the ride** (ADR 0046), so "Copy now" is gone. A copy that failed says so and has "Try again".
- **A ride discarded before it was ever copied is never sent.** Until now it went, with every reading. One discarded later sends only the word that
  it is gone (`GONE` in `sync.js`), which replaces the readings at once, not after a week. Each device keeps its own copy to put back for a week.
  The server keeps nothing of a discarded row either, whatever an older page sends. A device that meets that word where it expected a ride never saves it over the ride.
- **"Delete my account…" opens a screen of its own**: what goes, what stays, the way to discard one ride, and Keep first. Taps in its first 0.7 s don't count.
- **One switch, "Copy online"**, for a rider who wants rides on the phone only (`domestique:home-off`, this device). Off, nothing new goes or comes; what is online stays.
- Signed out, with rides or lifts on the device or an account before, the door says "Nothing is copied", not "By invite" (Dec 26: he had been signed out for days and hadn't seen it). Other open tabs follow at once.
- **Signing in ends where it began** (Dec 26: it left him on the account page with a small link back). The way in carries its page's address (`src/home/return.js`, only our own three pages), and that spot then says "Signed in" and how copying goes. Opened by itself, the account page stays. On Lifting the way in stands beside the app's name on every screen size, not at the page's foot, so whoever comes back sees it and Start at once. A lift's end screen has no address: it is still there only if the browser kept the page.
- **Signed in or not is a shape, a title and a sentence at the top of "You"**, before Google's button. That button is kept under 200 px wide: wider, Google writes the name and address of an
  account that was here before on it, and he read that as signed in (Dec 26).
- Weighed: asking after each ride whether to copy it. A question every time, for an answer that rarely changes.
- Known gap: with copying off or signed out for over a week, a ride discarded meanwhile stays online until it is discarded again.
- A second security look (Dec 25, 2026) added: a row still on its way when its person deletes everything isn't kept; someone off the invite
  list can still delete or sign out; a lift or ride that comes in joins its list and bests at once, not when the whole round ends; and the
  service worker keeps only good answers, and gives its copy while the host is down.
- Next, not here: Garmin, the Claude key, day or night and feedback move to You.

## Options weighed (prices read Dec 22, 2026)
- **Cloudflare Workers and D1** (chosen): $0 for this size, errors and not a bill over the free limits, no machine to look after, exports as SQL.
- Supabase: sign-in built in, but a free project pauses after a quiet week, and never pausing is $25 a month.
- A small machine on Fly.io: $2.19 a month and up, easiest to leave, but backups and updates are ours.
- Sending everything to Strava first: since June 2026 its API asks the developer for a paid subscription and serves ten people at most.

## Consequences
- Whoever runs the account, and Cloudflare, could read the copies; the page says so before anyone signs in.
- Deleting removes a person's rows, devices and email at once; Cloudflare's go-back copies run out in 7 days on the free plan.
- Personal bests with no ride behind them, dinner and most settings don't travel yet. The numbers, kit, working weights and lifting plan do: ADR 0108.
- Every page under ejclark.github.io shares one browser storage, so another project there could read the sign-in, as it could the coach's key today. An address of our own would end that.
- A database change may only add. The server must answer the site version before and after it.
