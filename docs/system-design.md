# Domestique system design

Status: proposal for review (Dec 17, 2026). Nothing here is built yet.

Domestique grew one feature at a time: sensors, coach, voice, workouts,
pivots, zones, the output map, haptics. Each one reads the live numbers in
its own way and `app.js` wires them together by hand. This design puts every
feature on one organized data model, so they work as a system, and so a
second rider (paired mode) is more of the same data rather than a new app.

## 1. One ride state, many readers

```
 sources ──▶ signals ──▶ ride metrics ──▶ coach ──▶ outputs
 (devices)   (per sec)   (so far)         (decide)  (voice, buzz, screen)
                ▲                           ▲
                └──────── intent ───────────┘
                    (plan, band, level)
```

- **Only sources write signals.** A sensor, the demo ride and a log replay
  are all sources, so the demo, the replay harness and a real ride run the
  same code past this line.
- **Everything else reads.** A view, a voice line or a buzz never computes
  its own version of a number. If two places show "power", it's the same
  power, from the same place, with the same freshness.
- **Intent is separate from what happened.** The plan, the band and the
  difficulty level say what *should* happen; signals and metrics say what
  *did*. The coach is the only thing that compares the two.

## 2. The data model

Each layer is owned by one module and has one shape. Per rider:

| Layer | What it holds | Owner | Changes |
| --- | --- | --- | --- |
| Rider | name, color, FTP, max HR, zones | profile | rarely |
| Sources | devices and what each can send | sensors | on connect/drop |
| Signals | hr, rr, watts, rpm, torque, mph, balance, breath; e-bike: motor watts, battery, assist | signals | every second |
| Ride metrics | time, avg/NP, kJ, time in zones, drift, reserve, load | metrics | every second |
| Intent | plan, current step, band, level | workout | on step or dial change |
| Coach state | zone, gap, phase (rolling/stopped), last nudge | coach | every second |

Every signal carries **where it came from** (measured, estimated, simulated)
and **how fresh it is**. "mph est." and "breathing (est.)" already do this by
hand; the model makes it universal, so a stale number greys out everywhere
at once and the coach never steers on a dead sensor.

A group layer sits above the riders for paired mode (section 5).

## 3. Information architecture: what the rider sees

The screen answers four questions, always in the same places:

| Question | Answered by | Shown in |
| --- | --- | --- |
| **Now:** am I on target, and what do I change? | hero dial (gap to band) + output map (cadence or resistance) | Focus, All |
| **Next:** what's coming? | step countdown, next band ghosted | dial ring, workout strip |
| **So far:** how is this ride going? | time in band, load, NP, kJ | All |
| **Body:** how much do I have left? | reserve above FTP, drift, breathing, balance | All, Trends |

Views stay **lenses** over the same state: Focus = Now + Next, All = every
question as numbers, Trends = Now and Body over time. A lens may hide a
question; it never invents its own numbers.

The same four questions organize the **voice**. Each topic has one owner:

| Topic | Owner | Example |
| --- | --- | --- |
| Now | coach | "Ease 10 watts." |
| Next | workout | "Rest in 10 seconds, under 110 watts." |
| Body | pivots | "Feeling strong. Add a minute, or rest on time?" |
| So far | status | "12 minutes in band so far." |

Rule: a lower-priority topic doesn't repeat what a higher one just said.
The replay harness found the status line saying "Over your band" every
minute right after the coach's "Ease 3 beats"; under this rule the status
line would skip "where" while a nudge on it is fresh.

## 4. Code shape

- `src/state.js` (new): the ride state, `riders[]` plus `group`, and a
  small subscribe/notify so outputs redraw when their slice changes.
- `src/signals.js` (new): turns source events into the per-second signals
  (today this lives inside `app.js`: 3 s power, 10 s balance, speed source).
- Renderers take the state, not globals: `renderHero(state.rider)`.
- `app.js` shrinks to: build state, connect sources, start the clock.
- The replay harness drives the same state, so every feature, paired mode
  included, can be checked against the simulated riders before a real ride.

Migration, each step shippable on its own with no visible change until 3:

1. Add the state with one rider; `app.js` writes to it instead of `live`.
2. Move renderers and the coach to read from it, one module at a time.
3. Rider profile (name, color, FTP, max HR) in settings.
4. Paired mode.

## 5. Paired mode

Like a dive computer that tracks up to 8 divers: each rider has their own
numbers, band and coach, and a leader screen shows everyone.

**Per rider:** their own sources, signals, metrics, band (from their own FTP
and max HR, so 70% means 70% for each), and coach.

**Group layer:**
- **Together:** effort gap between riders as % of each one's own FTP, and
  on rides with speed, the speed gap. "Together" means same effort, not same
  watts.
- **Group voice:** one line per event, addressed by name only when it's for
  one rider: "Eric, ease 10 watts." Lines for both stay unaddressed.
- **E-bike:** the Como's motor fills the gap, so its rider can match the
  group's speed at their own effort. The coach reads assist level and
  battery, so "battery under 20%" is a group event (turn for home).

**Screen:** Focus shows one compact dial row per rider (name, number, band,
gap), with the group line on top. All shows each rider's So far side by side.

### What the Como 4.0 sends

- Specialized's spec lists a MasterMind TCD with Bluetooth on the Como 4.0.
- Specialized says every Turbo motor senses speed, rider power and cadence
  and broadcasts them over ANT+. Chrome can't read ANT+.
- Over Bluetooth, an open-source Home Assistant integration reads rider
  power, motor power, cadence, speed, battery and assist mode from Turbo
  bikes including the Como family, through notifications that look
  Specialized's own (some bikes need a pairing key). Not yet confirmed: whether
  the Como also offers the standard Bluetooth power service that Domestique
  reads today. A one-minute scan with a Bluetooth scanner app answers it.

### Open questions

- Who rides paired, and where: two indoor bikes side by side, or outdoors
  with the e-bike? This decides one phone for both (indoors, easy) or one
  phone per rider linked over the internet (outdoors, more work).
- Who hears the voice: one shared speaker, or each rider's own headphones?

## Sources

- Specialized support, Turbo wireless connectivity:
  https://support.specialized.com/turbo/en/turbo-full-power-systems/wireless-connectivity
- Specialized Turbo Como 4.0 spec: https://www.specialized.com/turbo-como-40/p/4277417
- Home Assistant Specialized Turbo integration:
  https://www.home-assistant.io/integrations/specialized_turbo/
