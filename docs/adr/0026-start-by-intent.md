# 0026 The start screen opens by intent: Ride, Demo, Build & test

- Status: superseded by 0055
- Date: 2026-12-20
- Amends: 0012 (the first visit's question is unchanged)

## Context
The start screen had grown to one long scroll (about six phone screens on a
Pixel 6): readiness, the ride, sensors, every workout card, the practice
rides, past rides, power curve, More, Settings, Lab, Event log. The owner:
"It is a huge scroll with way to much content overload. This requires
structure. First, workout ride vs application development.. you generally
only need to connect sensors in an actual ride.. or occasional testing on
the hardware" (Dec 20, 12:29 AM CST); "The simulation mode should be reached
to demo"; "Demo mode serves a purpose of upselling our product to our peers
as well as testing."

## Decision
Under the brand, three answers (`src/entry-intent.js`, remembered on the
phone, Ride by default), each with a charter like the ride views (ADR 0025):
- Ride: readiness, the ride and Start, my numbers, sensors, the picked
  workout (Change workout opens the list), past rides, power curve, why,
  settings.
- Demo: Show me a ride first at full size (the pitch to a peer, no setup),
  why Domestique, Simulate any workout with the workout to play (testing).
- Build & test: sensors for a hardware check, the workout and Start, More,
  Lab, settings, Event log.
`entry.css` routes sections; tail sections say which answers they belong to
with `data-for`. The first visit (`data-entry="choose"`) shows its question
before any of this.

## Consequences
- The Ride path is about two screens instead of six.
- Labels kept ("Simulate any workout") so frozen task questions still read.
