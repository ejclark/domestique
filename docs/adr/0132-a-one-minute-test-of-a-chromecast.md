# 0132 A one-minute test on the TV, to find out whether a Chromecast can draw the 3D lifter

- Status: proposed, a trial (the owner said on Dec 31, 2026 that he is open to casting straight from the phone, and to the one-time $5 for it)
- Date: 2026-12-31
- Structural: two pages of their own that no menu shows, and Google's Cast software on both
- Extends: 0128 (which weighed casting from the phone's page and left it out for the account and the fee)

## Context
He wants the workout on the gym TV with only the phone. A web page can open a page of ours on a Chromecast, but only one that is registered with Google.
What Google's own pages say (read Dec 31, 2026):
- "WebGL and Chrome Native Client (NaCL) are not currently supported", and a Cast device has "memory, CPU and GPU limitations" (User experience, last updated Oct 24, 2024). It names no generation and no number.
- A Chromecast shows a page on "a 720p graphics plane"; Android TV may show it at up to 1080p (Core features).
- Films: H.264 High up to level 4.1 at 30 pictures a second in 1080p on the first two generations, more on every later one (Supported media).
- A page that isn't published opens only on a device registered to the same account (Registration).

So the 3D lifter may well not run, and recordings should. Only the device can say.

## Decision
- **`cast-tv.html` runs by itself**: the 3D lifter live for 15 s, a recording of the same three reps for 15 s, then both side by side with one line on top. It names the device, its Chrome and its graphics chip.
- **The live one uses the phone's settings**, the lighter ones, and falls back to the plainer lifter by the workout page's own rule. The recording is drawn with the laptop's: that is what a recording can give.
- **Smooth is what it is in a workout**: 29 pictures a second (`strength/in3d.js`), and at most 1 in 100 later than 50 ms. The 1 is our pick, not a published number.
- **`cast.html` is one button.** The TV page's number stands in `src/cast-settings.js` alone, and is no secret.
- **Google's files come from Google**, as it asks, and only on these two pages. The TV page asks for its file only on a Cast device.
- **It goes the day it is answered.** If casting is the way, the real TV screen gets a decision of its own; it would build on 0128, which already carries an open workout from one screen to another.

## Rejected
- Our own films as the recording: they say H.264 level 5.0, above what Google lists for the older Chromecasts, and are square.
- Building the TV workout first: the 3D is what decides its shape.

## What it costs
$5 once, his to pay, and an account that is his to open. In the site: two small pages and one film. Nothing on the workout pages changes.
