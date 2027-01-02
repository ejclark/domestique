# Architecture decision records

One file per structural decision, numbered `NNNN-kebab-title.md` (next free
number; never reuse one). Write or update one in the same push as any
structural judgment call, and for any call a later builder would otherwise undo by
accident (a data source, a test method, who owns what). If a record already covers
it, update that one, or just name it with the trailer below. A reversed decision gets
a new record; the old one stays, with its status set to `superseded by NNNN`.

Facts, not hopes: cite the files, measures or quotes that forced the choice, one line
per option weighed, and say what gets harder. `proposed` while the owner must choose,
`accepted` once it shipped. Under about 40 lines; detail belongs in the doc it points to.

The table below ends with 0127: later records have no row, `npm run info` lists them all from
their own title and status.

Structural, as `node .claude/kit-check.mjs` reads it: a commit that touches
`.github/workflows/`, `src/*state*.ts` or `package.json`, adds a top-level
folder or `.html` page, or carries a `Structural: yes` trailer
(`Structural: no` opts a routine edit out). It passes when it touches
`docs/adr/` or names the covering record with an `ADR: NNNN` trailer.

Public repo: no names, keys, account IDs or health numbers in a record.

## Template
```md
# NNNN Title in plain words

- Status: proposed | accepted | superseded by NNNN
- Date: YYYY-MM-DD

## Context
What forced a choice: the problem, the constraint, the evidence.

## Decision
What we do, stated so a cold session can follow it.

## Options weighed
- Option: one line on why not (or why).

## Consequences
What gets easier, what gets harder, what to watch.
```

## Index
| # | Decision | Status |
|---|---|---|
| [0001](0001-ship-safety.md) | Ship safety: gate, smoke, auto-revert, one-step rollback | accepted |
| [0002](0002-external-data-live-check.md) | External data through a live check that prints only pass/fail | accepted |
| [0003](0003-no-personal-data-in-repo.md) | No personal data in the public repo | accepted |
| [0004](0004-garmin-via-intervals-icu.md) | Garmin as source of truth, reached via intervals.icu | accepted |
| [0005](0005-blind-measurement.md) | Measurement: frozen tasks, blind riders, separate key judge | accepted |
| [0006](0006-workstreams-own-files.md) | Parallel workstreams own files; full tests after every rebase | accepted |
| [0007](0007-shared-base-product-lines.md) | Shared base plus product lines, in one app | accepted |
| [0008](0008-static-site-no-build.md) | Static site, no build step, no dependencies | accepted; what goes live is bundled since 0131 |
| [0009](0009-docs-only-pushes-skip-deploy.md) | Docs-only pushes test but skip the deploy | accepted |
| [0010](0010-one-learning-loop.md) | One learning loop, a ratcheting bar, owner signals kept private | superseded by 0117 |
| [0011](0011-metric-parts-library.md) | Metric displays as a parts library: atoms, gauges, clusters, screens | accepted |
| [0012](0012-start-screen-first-question.md) | The start screen asks one question first, then the setup on one screen | accepted |
| [0013](0013-technique-pictures.md) | Lift technique pictures: one engine, one file per lift, picture first | accepted |
| [0014](0014-pwa-or-native-shell.md) | Stay a web app now (it covers the owner's Pixel 6); a thin native shell only when evidence asks | proposed |
| [0015](0015-severity-candidates-and-heldout-rotation.md) | One rider's severity 3 is a candidate until confirmed; held-out sets rotate every two rounds | accepted |
| [0016](0016-deploy-stall-watch.md) | Watch for deploys that stall | superseded by 0117 |
| [0017](0017-expert-review-lenses.md) | Expert reviewers as lenses: a file router, one skill, checklists on demand | accepted |
| [0018](0018-dual-audience.md) | Dual audience: agents read first, people still traverse | accepted |
| [0019](0019-shared-push-clean-checkout.md) | One shared push that tests a clean checkout | accepted |
| [0020](0020-evals-layer.md) | Evals: behavior cases (Given / When / Then) scored over many samples | accepted |
| [0021](0021-board-moves-on-events.md) | The project board moves on GitHub events | superseded by 0117 |
| [0022](0022-shadcn-ideas-not-stack.md) | Take shadcn/ui's ideas (token jobs, shown composition), not its React stack | accepted |
| [0023](0023-efficiency-budgets-self-correct.md) | Efficiency budgets file their own breaches and ratchet tighter | superseded by 0117 |
| [0024](0024-union-merged-ledgers-id-check.md) | Union-merged ledgers, checked for id clashes after every rebase | accepted |
| [0025](0025-view-charters.md) | Each ride view answers one question, written as a charter | accepted |
| [0026](0026-start-by-intent.md) | The start screen opens by intent: Ride, Demo, Build & test | superseded by 0055 |
| [0027](0027-lab-exits.md) | Every lab experiment leaves by a door: graduate or retire, each with an exit test | accepted |
| [0028](0028-retest-changed-screens.md) | Re-test only the task screens that changed, plus a drift sample | accepted |
| [0029](0029-panel-riders-per-task-budget.md) | Ride a batch as a panel in one agent; budget rider start-load per task | accepted |
| [0030](0030-themed-lessons-index.md) | Group the LESSONS Rules index by theme, each line citing its entries; keep it under 5 KB | accepted |
| [0031](0031-pixel-start-summary-and-summary-bottom-line.md) | Pixel riders shoot start and the strap-only summary; the summary render opens with its bottom line; ad-hoc pixel rounds are direction only | accepted |
| [0036](0036-talk-to-the-coach.md) | Talk to the coach: the page calls Claude with the rider's own key | accepted |
| [0037](0037-coach-strip.md) | The coach's strip: one reserved place, 72 px, at the foot of every ride view | accepted |
| [0038](0038-gym-buddy.md) | Gym buddy: the phone runs the lifts, Claude only talks between sets | accepted |
| [0039](0039-settings-by-voice.md) | Settings by voice: a short fixed list, checked on the phone; laps are the first | accepted |
| [0040](0040-lifting-page-look.md) | The lifting page looks like the ride views, and a workout is one screen | accepted |
| [0042](0042-reps-from-the-watch.md) | Reps from the watch: Garmin counts, the gym buddy names the lift, the lifter taps Save | accepted |
| [0043](0043-thumb-press-on-android.md) | Press the ride buttons through a real Android, on an emulator in CI, with the old bug as a control | accepted |
| [0044](0044-picture-rounds.md) | Picture rounds: riders judge a drawn view from its picture, keyed from the ride's facts | accepted |
| [0045](0045-body-map.md) | A body map picks what to lift, and nudges against the plan, not by fewest sets | accepted |
| [0046](0046-finish-and-keep-every-ride.md) | One open ride at a time: Save keeps it, Discard deletes it, a closed page loses nothing | accepted |
| [0047](0047-today-page-one-list.md) | Today is one list every system joins, on its own page (its door: 0057) | accepted |
| [0048](0048-pull-requests-merge-on-the-gate.md) | A ready pull request merges itself once its checks are green | accepted |
| [0049](0049-end-to-end-in-the-gate.md) | The end-to-end check runs in the gate, and the check after a deploy opens every page | accepted |
| [0050](0050-dial-shares-the-gauge-riders-own-view.md) | One shared gauge in every ride view, and riders have a view of their own on a group ride | accepted |
| [0051](0051-pages-update-themselves-on-return.md) | A page picks up a newer version when you come back to it, never during a ride or a lift | accepted |
| [0052](0052-an-open-workout-survives-a-closed-page.md) | A closed page loses no part of a workout: lifts wait to be resumed, rides go back to their interval | accepted |
| [0053](0053-riders-feedback.md) | Riders' feedback: one line, read back, a ride's worth in one issue, through a small relay to a public list, checked by plain code before it can start a build | replaced by 0120 |
| [0054](0054-short-questions-mid-ride.md) | A few short questions during a trainer ride, asked and graded on the phone | accepted |
| [0055](0055-start-screen-one-path-and-a-menu.md) | The start screen is one path (preflight, workout, go); everything else is a page behind a menu | accepted |
| [0056](0056-hush-the-coach.md) | Hush: one tap or "quiet" and the coach says nothing; two lines still get through; practice rides start hushed | accepted |
| [0057](0057-one-front-door-from-one-list.md) | One front door: a list of apps, an example day that joins them, and one link for strangers and riders | accepted |
| [0058](0058-features-bring-their-own-check.md) | Every ride feature brings its own check in one small entry, and the ride asks about it | accepted |
| [0059](0059-a-fix-that-reaches-the-bike.md) | A fix that reaches the bike during the ride: a trial copy, offered on an easy stretch | proposed, not built |
| [0060](0060-ride-screen-one-button-and-a-stack.md) | The ride screen: Overview first, one button that never moves, the steps stacked, mic and voice as switches on top, a pause that ends by itself | accepted |
| [0061](0061-a-paused-ride-takes-an-update.md) | A paused ride can take a newer version and come back to the same second | accepted |
| [0062](0062-dinner-an-app-with-its-own-theme.md) | Dinner joins the site with a theme of its own; ordering in is a map search around the visitor, and no place is kept | accepted |
| [0063](0063-one-family-a-colour-and-a-texture-each.md) | One family: one ground, one go button, one line at the top; a colour and a texture for each app | accepted |
| [0064](0064-the-lab-is-a-mode.md) | The Lab is a mode over every ride screen, with a last stop people swipe into; the line is five views and riders add the rest | accepted |
| [0065](0065-one-way-to-save.md) | One way to save: one door, one list of what is saved, one row per ride or lift | accepted |
| [0066](0066-an-update-never-interrupts.md) | An update mid-ride leaves the ride alone, also when what is saved changes shape; a release check from the live version | accepted |
| [0067](0067-a-home-online.md) | A home online: a copy of finished rides and lifts on Cloudflare, by Google sign-in; the phone always saves first | accepted to build, not live |
| [0068](0068-the-lab-is-part-of-settings.md) | The Lab is part of Settings: a page per experiment, a beaker on the ride only while one is on; Bars goes | accepted |
| [0069](0069-scripts-measure-one-plain-question-reads.md) | Scripts measure distance and movement on today's screens; a fresh reader gets one plain question, no rules | accepted |
| [0070](0070-the-kit-reaches-cloud-jobs-as-a-plugin.md) | Our four helpers reach cloud jobs as a plugin whose root is `.claude/agents/`; skills stay out | accepted |
| [0071](0071-asked-before-done-fixed-on-the-third.md) | A fresh reader is asked "can he now do the thing?" before a push is closed; the third miss of a kind starts its own fix | accepted, on trial to Jan 14 |
| [0072](0072-the-lift-coach-keeps-the-clock.md) | The lifting page says how long is left, why this rest, and GO; an easy day after two weeks away; a day counts at half its sets | accepted |
| [0073](0073-gear-is-a-thing-and-moves-obey-the-body.md) | In the lift animations gear is a thing that keeps its shape, bodies move from their joints, and rules check every frame of every lift | accepted |
| [0074](0074-four-short-days-on-a-calendar.md) | Four short lifting days on a calendar that slides after a missed one; phones on the old three days move to it, one tap back | accepted |
| [0075](0075-one-plug-for-the-coachs-mind.md) | One plug for the coach's thinking: the API, or Claude Code on the owner's laptop, which serves the lifting page to itself | proposed |
| [0076](0076-progress-lives-in-past-lifts-and-stays-on-the-phone.md) | Your progress is the first page of Lifting’s Past room; tape and energy never leave the phone; a judgment waits for enough data | accepted |
| [0077](0077-the-screen-counts-with-the-lifter.md) | The set screen counts with the lifter, keeps one finish time, and teaches less as a lift is known | accepted to build, not live |
| [0078](0078-what-the-coach-teaches-is-data-in-three-layers.md) | What the coach teaches is data in three layers (every lift, a family that moves alike, the lift); a still says the spoken words, and each line names a source or is marked common practice | proposed |
| [0079](0079-the-lifter-is-drawn-in-ink-behind-one-switch.md) | The lifter is drawn in ink on the same solved joints, behind one switch; a look only paints | accepted, in draft |
| [0080](0080-the-way-in-starts-where-a-person-does.md) | The way into a lift starts standing with empty hands, as data beside the lift; a screen makes one call, `leadIn(id)` | accepted, in draft |
| [0081](0081-the-coach-warns-and-the-lifter-decides.md) | The coach names a big step before it is taken and the lifter decides; what hurts is asked at Start and stays on the phone | accepted to build, not live |
| [0087](0087-a-drawing-is-held-to-a-technique-sheet.md) | Every lift drawing is measured against a sourced technique sheet; a wrong one, or a lift with no sheet, fails the tests | proposed |
| [0086](0086-rule-changes-meet-a-whole-season.md) | A change of lifting rules meets a whole season of made-up lifters, through the app's own files; it can show a rule breaks, never that anyone gets stronger | accepted, in draft |
| [0083](0083-no-lifting-screen-ships-unseen.md) | No lifting screen ships that no critic has looked at: a receipt per version, checked by plain code in the push tool and CI | accepted, look again Jan 14 |
| [0088](0088-the-big-screen-is-handed-things-and-holds-still.md) | The TV page takes what it is handed by a call or a file, never an address; what comes by itself waits in line | accepted, in draft |
| [0089](0089-a-new-lift-is-taught-in-the-rest-before-it.md) | A lift that is new gets one cue in the rest before it: the mistake, the fix, the reason; and one question after it, where they felt it | accepted to build, in draft |
| [0093](0093-a-whole-first-lift-is-lived-before-it-ships.md) | Thirteen made-up lifters live the whole first workout; what they did is checked against what was saved | accepted, in draft |
| [0096](0096-the-lifter-is-one-3d-body.md) | The lifter is one real 3D body, and a lift is a pose list for it; the flat figure takes over when 3D can't run | accepted, in draft |
| [0090](0090-nothing-goes-on-his-tv-unjudged.md) | A clip, picture or page is judged before it reaches his TV: settled rules as free code, one helper on moving frames, a door in the tools | accepted, look again Jan 14 |
| [0085](0085-copied-means-seen-there.md) | A workout counts as copied once it is seen on the home's own list; what is only on this phone is named; the look only adds | accepted |
| [0094](0094-no-ride-screen-ships-unseen.md) | No ride screen or spoken line ships that no critic has looked at: three readers, and only the one whose material changed reads again | accepted, look again Jan 14 |
| [0098](0098-rides-are-broken-on-purpose.md) | Rides are broken on purpose: a few plain rules, seeded trouble in the real page, no AI; a fixed set in every push, new rides every night | accepted |
| [0104](0104-the-laptop-signs-in-through-the-public-page.md) | Lifts from the owner's laptop reach the phone: it signs in once through a small window of the public page, and copies by way of its own server | proposed, in draft |
| [0099](0099-the-finish-is-your-own-climb.md) | The end of a workout is his own climb since day one, a step a workout, and what went up most; then how hard it was, 1 to 10, which is only kept | proposed, in draft |
| [0103](0103-a-browser-is-asked-for-on-github.md) | A browser is asked for on GitHub, and a held draft may go up unread | accepted |
| [0105](0105-the-browser-run-goes-out-in-parts.md) | The gate goes out in parts, a machine each: the browser run in three, the tests in three | accepted |
| [0107](0107-the-steps-are-the-control.md) | A lift's steps are the way to see it again; the how-to page is gone from a workout | accepted |
| [0106](0106-one-frame-for-a-whole-workout.md) | One frame for a whole workout on a big screen: nothing changes places, and he stays at the end | accepted |
| [0100](0100-you-talk-to-the-coach-as-to-a-trainer.md) | You talk to the lifting coach as to a trainer, with no name first: the words, the moment and the other talk in the room say who a line is for, and in doubt it asks "Was that for me?" | proposed, in draft |
| [0107](0107-every-lifting-screen-has-an-address.md) | Every lifting screen has an address; a whole workout is one of them, and Back leaves it on | accepted, in draft |
| [0108](0108-four-words-set-the-pace.md) | Four words set the pace of a workout: ready, wait, back, note; the microphone shows what it heard | proposed, in draft |
| [0109](0109-a-workout-in-two-or-three-goes.md) | A workout stays open until the day is over: what is left is offered again, each go is saved on its own and read as one, and leftovers go without a word | accepted to build, in draft |
| [0110](0110-a-held-draft-does-not-fail.md) | A draft that only owes a critics' reading passes under another name than the check a merge asks for; a look that says no is an answer | accepted |
| [0111](0111-the-garage-has-its-own-colors-and-one-hand.md) | The lifting pages have their own colors by job, green paint for finished, and one brush that draws every mark, icon and line | accepted to build, in draft |
| [0113](0113-checks-sit-on-a-bench-before-they-go.md) | Checks that caught nothing on lifting sit on a bench, off by default, and come back when a miss shows they would have caught it; a repeated complaint is fixed or asked | accepted, look again Jan 24 |
| [0114](0114-a-lift-in-a-loop-is-a-film.md) | A lift that goes round for ever is one shared part, played from a film of the 3D lifter, not from the live 3D | accepted to build, in draft |
| [0115](0115-clothes-are-a-layer-on-the-skin.md) | The lifter's tank is numbers on the skin's own points and bones, its look is data, and tank or bare is one choice kept on the phone | accepted to build |
| [0116](0116-what-you-call-out-mid-lift-is-kept.md) | What a lifter calls out in a workout goes by itself to their private account in the home online, on no list; what is about their body stays on the device | accepted; the server first, then the page |
| [0117](0117-no-process-somebody-has-to-keep-alive.md) | No process that somebody has to keep alive: a check blocks the release or it goes; a finding ends the same day as a draft or an issue | accepted |
| [0118](0118-a-pause-needs-no-reason.md) | The lifting coach moves the workout by voice and nothing else: pause works at any point and never asks why | accepted |
| [0120](0120-what-you-say-stays-with-the-ride-or-workout.md) | What you say to either coach stays with that ride or workout, in the private account: no word first, no public list, the coach's own record is what waits | accepted; live only on a yes of its own |
| [0119](0119-a-hearing-test-for-the-phone.md) | A three-minute hearing test: can a phone turn lifting words into commands by itself, with music on? A trial page that goes once answered | accepted |
| [0119](0119-a-lesson-is-a-judge-over-the-whole-app.md) | A fault he named that code can show becomes a small judge in test/lessons/, proven both ways, and the release check sends it over the whole app | accepted |
| [0121](0121-one-man-in-films-and-app.md) | One man in the films and the app: modeled once, slimmed by script, on the app's own bones; one switch for every page and picture | accepted |
| [0122](0122-called-out-becomes-a-clean-issue.md) | Something wrong with the app, called out mid-workout, becomes a public issue by itself: a small reader picks, Claude has the last look, in a fixed list of our own words, tied by a random ID to the words in the private database | accepted |
| [0124](0124-a-release-says-which-drafts-it-takes-in.md) | A release says of every draft whose work it takes in that it closes it, or why it stays; GitHub closes it with the merge | accepted |
| [0125](0125-a-lesson-is-a-file-of-its-own.md) | A new lesson is a file of its own, so that two pull requests never clash over the last line of LESSONS.md | accepted |
| [0126](0126-the-same-files-are-tested-once.md) | A merge that leaves main with the very files its pull request passed `test` with ships at once; anything else is tested again on main | accepted |
| [0123](0123-the-lifts-are-the-first-screen.md) | On a phone held upright today's lifts are Lifting's first screen, each with picture and weight; a tap makes one large, the rest stands under them | accepted |
| [0105](0105-the-browser-run-goes-out-in-parts.md) | The browser run in the gate goes out in three parts, a machine each | accepted |
| [0127](0127-his-numbers-are-kept-online-too.md) | FTP, heart rate limits, weight, equipment, working weights and the lifting plan are kept online too; taken before anything is sent, never written over unseen, and asked about when two devices differ | accepted |
| [0128](0128-a-second-screen-follows-the-phone.md) | A second screen follows the workout open on the phone | accepted |
| [0130](0130-nothing-goes-out-bigger-than-it-has-to-be.md) | Every sent file is packed again in each release; one that could be smaller with nothing lost, or a kind nobody has a rule for, stops it. The build takes our notes out | accepted |
| [0131](0131-a-release-is-bundled.md) | A release is bundled with Rspack into pieces named by what is in them, and a phone fetches only the ones that changed. The source stays plain files | accepted |
| [0132](0132-plain-questions-before-a-paid-reader.md) | Eight plain questions are asked by a script of every moment of a workout of each kind and of a ride, in the release check and before any paid reader; shared code may name no more single lifts | accepted |
| [0134](0134-the-report-goes-by-itself.md) | The report of a workout goes to the lifter's own account by itself once the workout is over, and waits on the device until it is there; what is about a body, what hurts and what Claude answered stay | accepted |
| [0135](0135-every-piece-on-every-screen-is-accounted-for.md) | Every piece on every screen the release's walks open is drawn by the library, named as new on purpose, or not accounted for; one that main's source doesn't have stops the release | accepted |
| [0142](0142-only-what-a-page-reaches-stays.md) | A part goes into the library with the screen that draws it, and each is imported by its own name, so the bundler drops what no page uses. 20 of 24 pieces and their gallery are out | accepted |
| [0142](0142-only-what-a-page-reaches-stays.md) | A part goes into the library with the screen that draws it, and each is imported by its own name, so the bundler drops what no page uses; the release check refuses new unused code, barrels and lists that keep everything. 20 of 24 pieces and their gallery are out | accepted |
| [0154](0154-coach-reviews-how-the-code-is-built.md) | Coach reviews how the code is built at the end of a turn, before a push and at a release: no forbidden import between folders, and no more hard-to-follow code than the change started from; every other rule is shown, and one finding at a time can be marked fine with its reason | accepted |
| [0155](0155-a-quick-check-before-a-commit.md) | Before a commit a check of 2 to 4 s asks what the change touches: types, how it is built, the tests nearest to it, and whether the commit says why; the push tests what changed on a clean checkout, and the whole suite runs once, on GitHub | accepted |
| [0156](0156-one-first-screen-for-lifting.md) | Lifting has one first screen at every size: when on the left, what on the right, a day a press; another day's workout can be taken into today, and nothing is saved before Start | accepted |
| [0157](0157-a-light-day-is-that-days-only.md) | A weight taken lighter for a day is that day's only and comes back by itself, with a word of why; lighter again or "stay at 30" makes it theirs at once; one lowered for something that hurts never comes back by this |
| [0160](0160-the-next-workout-is-made-around-what-was-done.md) | A workout cut short comes back with only what was missed; where that would push another workout out of the week, the missed lifts trade into that one, same length. One line says so and one press undoes it |
| [0161](0161-gear-changes-and-the-lifts-stay.md) | Gear is one record; a change says what it does to the lifts before it counts, for today or from now on, and the lifts stay | accepted |
