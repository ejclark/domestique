# What the owner's reactions taught every screen

He judges screens on his phone, by eye and in motion. Each reaction becomes the cheapest check that would have caught it, written for every
cluster and view and not the one screen, so the next screen starts out passing it. His words themselves stay private.

Rules so far, each from Eric (Dec 20-21), with where it is checked:
| Rule | Checked in |
|---|---|
| A picture must read with no explanation in a 2-second look | comprehension check (docs/deprivation-test.md) |
| The live screen is the sketch, where a view is held to one: same size, place, font (none is since Bars left, ADR 0068) | test/fidelity.test.js |
| The picture carries the instruction; words are an option, off by default | glance.test.js |
| What's next is always on screen | glance.test.js |
| Gauges of one type share one drawing; a view that differs says why, an experiment is free to vary (ADR 0050) | dial-riders.test.js |
| A gauge's look (colours, line weights) sits apart from its shape, so a theme can change it; never what a colour means | dial-riders.test.js |
| Motion must run: a drawing keeps one shape from second to second | glance.test.js, clusters.test.js |
| A missing sensor says so in words, never a made-up 0 | clusters.test.js |
| One kind of information per cluster: lead number folded, detail open | clusters.test.js |
| Judge motion and taps live (a replayed ride), not only still pictures | tools/proto/clusters.html, a short recording |
| Readable while bouncing: every live figure is large; small text holds labels only | clusters.test.js |
| Numbers of one kind sit together; an average sits by its live number | clusters.test.js |
| During the ride, show where you are now; charts over time belong to the after-ride read | clusters.test.js |
| Every zoned metric reads the same way: the live number plus where you are in its zone (no trend arrow) | clusters.test.js |
| Where you are and where you should be never look alike; colour is never the only signal (aim: cyan outline + word) | clusters.test.js |
| Every mark on the ride screen says what to do with no explanation (no dotted line you can't act on) | clusters.test.js |
| Each colour has one job, and as few as possible: zones quiet; light = where you are, cyan = where to aim | clusters.test.js |
| Time left and the next step are on every ride view, in one place; the next target shows in the last 20 s | clusters.test.js |
| "On target" means inside the asked watts or beats, never "in the right zone"; off it, the screen says push or ease and by how much | clusters.test.js |
| Only the number the coach is coaching carries a target; its act stands by the biggest number on any view | cluster-views.test.js |
| Heart rate is listed before power, all things equal; the number the ride is coached by leads for the whole ride, so power does when the target is in watts | cluster-views.test.js |
| The coach's strip comes up over Pause, moves nothing below it and never covers the numbers | tools/proto |
| Focus on: a view fits one phone screen with the browser bars showing, no scrolling | tools/proto, fit check at 412 x 780 |
| The lifting page keeps these rules too: one screen, one number a cell, light = where you are, cyan = what to aim for | live-ui.test.js, tools/deploy-shots/lift.mjs |
