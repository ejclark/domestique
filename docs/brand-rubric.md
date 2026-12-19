# Domestique brand rubric

Version 1, Dec 19, 2026. A short test for judging branding ideas as they come
up, then Domestique's current brand scored against it. Research lane, docs
only. Ranked opportunities are in [research-backlog.md](research-backlog.md)
under "Brand".

## What makes a good brand (the short version)
- **A few distinctive assets, kept for years.** Ehrenberg-Bass (Romaniuk) judges each asset (color, mark, shape, sound, character) by *fame* (do people link it to you without the name?) and *uniqueness* (does it point only to you?). Keep a core of about 3 to 5, evolve them slowly, retire the ones that point to everybody, and resist novelty for its own sake [B1].
- **Coherent everywhere.** Wheeler's brand ideals: vision, meaning, authenticity, differentiation, durability, coherence, flexibility, commitment, value [B2]. Coherence and durability are where small products slip: every screen, sound and file should feel like one thing.
- **A voice people trust.** NN/g found tone shifts how friendly, trustworthy and desirable a brand feels; trust explained about 52% of desirability, friendliness about 8% more. Casual, conversational, moderately enthusiastic copy did best; playful copy hurt trust in a serious field [B3][B4].
- **True to the sport.** Rapha launched with an exhibition called "The Kings of Pain" and built its brand on cyclists' suffering and sacrifice, with stores as community hubs [B5]. Whoop insists its athletes share their real data and humanizes "a bazillion data points" with personal stories [B6].
- **Moments people share.** Strava's orange-and-white screens spread on social feeds; its personalized Year in Sport recap drew 2.6M shares in 2024 [B7][B8].

## The rubric
Score each 0 to 3: 0 missing, 1 present but inconsistent, 2 solid, 3 a strength others would copy. Judge at the system level (start screen, ride screen, voice, icon, summary together), and judge any new idea by whether it raises a score without lowering another.

| # | Criterion | Test question | Source |
|---|---|---|---|
| R1 | **Promise** | Can a rider say in one sentence what Domestique does for them, and how it differs? | Wheeler: vision, differentiation [B2] |
| R2 | **Core assets** | Are there 3 to 5 assets (mark, color, type, sound, phrase) used the same way everywhere, and does each point only to Domestique? | Romaniuk [B1] |
| R3 | **Coherence** | Would a screenshot of any screen, or a voice line heard alone, read as Domestique? | Wheeler: coherence [B2] |
| R4 | **One meaning per element** | Does each color, shape and motion keep one job across every screen? | Eric's principle: every visual has a purpose; Tufte |
| R5 | **Voice** | Is the voice set on NN/g's four dimensions, and does every line (spoken and written) sound like it? | NN/g [B3][B4] |
| R6 | **Proof** | Are its claims backed, and can the rider see that? | Whoop [B6], NN/g trust finding [B4] |
| R7 | **Share moment** | Is there one thing a rider would show a friend, and does it carry the brand when shown? | Strava [B7][B8] |
| R8 | **Flexibility** | Does it hold up in day and night, at icon size, on a lock screen, and as voice only? | Wheeler: flexibility [B2] |
| R9 | **Durability** | Are core assets frozen and evolved, not replaced each round? | Romaniuk: evolve, don't replace [B1] |

Quick check for a new idea: which criterion does it raise, which could it lower, and does it add an asset (sprawl) or strengthen one already in the core?

## Domestique today (scored harshly)
Read from main on Dec 19 (theme.css, index.html, manifest, icons, cue and voice code) and the builder's latest day-mode Focus screenshots.

| # | Score | What we saw |
|---|---|---|
| R1 Promise | 2 | The name (the teammate who sets your pace) and tagline "Rides beside you. Speaks when it counts." are clear and different from Peloton's class-led or Zwift's game-led pitch. But the promise is voice-led, and the ride screen leads with dense visuals, so the product doesn't yet feel like the tagline |
| R2 Core assets | 1 | Candidates: the Echelon paceline mark with the lead rider lit lime, navy night, lime/amber/cyan jobs, Space Grotesk numerals, the wind streaks. They aren't used the same way: the app icon lights the lead bar lime, but the page's mark draws all four bars cyan from a hard-coded color. The zone pastel rainbow and generic purple/crimson metric colors are shared category cues: they point at every training app |
| R3 Coherence | 1 | The start screen reads as Wind Tunnel; the day-mode ride screen doesn't (purple power, crimson heart rate, pastel zone chips, mint pill). About 64 hard-coded colors sit outside theme.css across seven stylesheets, so the brand isn't one source |
| R4 One meaning | 1 | Wind Tunnel says lime is "on target", cyan is "the plan". On Focus, green also means zone 3 and blue means zone 2, next to a green "on target" check and a cyan dotted target box. Same color, two jobs, inches apart |
| R5 Voice | 2 | Spoken lines follow the "good car navigation" rule (events speak, chatter doesn't), short and matter-of-fact. No written voice chart, and some screen words are jargon ("in guide") |
| R6 Proof | 2 | A real strength in code: every default cue names a source and a test fails if one doesn't. The rider barely sees it, so it isn't yet part of the brand |
| R7 Share moment | 0 | No share card after the ride, and the page has no description or preview image, so a link sent to a coworker shows a bare title |
| R8 Flexibility | 2 | Day and night modes, maskable icon, voice through headphones. Icon at small size reads as bars rather than riders |
| R9 Durability | 1 | Logo deferred (fine), but rounds have restyled colors and marks often. Nothing written says which assets are frozen |

**Total: 12 of 27.** Harsh on purpose; the bar rises as these get fixed.

## Mood per product line (Dec 19, ADR 0007)
Each line (ADR 0007) gets one mood colour of its own, beside the Wind Tunnel
core rather than replacing it. Rule: a mood is identity only, on a line's
titles and a side rule, never on a number, a state or a button, so lime,
amber, red and cyan keep one job (R4). The core assets (navy, lime/amber/cyan
jobs, the mark, Space Grotesk numerals) stay the same in every line (R2, R9).

| Line | Mood | Night | Day | Feeling it should carry |
|---|---|---|---|---|
| Ride coach | sand (the power colour) | `--power` | `--power` | calm, exact: the Wind Tunnel itself |
| Recovery | sage | `#7fb7a4` | `#2f6f5c` | calm, organic, unhurried |
| Strength | raspberry | `#ff5fa0` | `#b02a5a` | high energy, effort |
| Fuel | grain | `#d4b06a` | `#6e5a12` | warm, homely, food |

Tokens live in `theme.css` (`--mood-*`, used by `parts.css [data-line]`).
Checks: `npm run audit` and `test/parts/mood.test.js` hold each mood at least
20 dE from every status (lime, amber, red, cyan), zone (periwinkle), power
(sand) and heart-rate (orchid) colour, night and day, and 4.5:1 on its panel.
The audit also simulates protan, deutan and tritan vision and asks 10 dE
between a mood and every colour job, and between moods.

**First reading (Dec 19): clash for colour-blind riders.** Normal vision
passes everywhere (closest: night recovery to cyan 26, day recovery to cyan
24). Simulated: day fuel and day lime collapse for deutan riders (3 dE) and
nearly for protan (7, and 8 to amber); day recovery sits 5 from cyan for
tritan riders; night recovery and strength sit 3 apart for deutan riders.
Severity 2, because a mood never stands alone (its line's name is beside
it), but a deutan rider could read a fuel title as "on target". A searched
set that clears every check, 4.5:1 included, moving each colour 2 to 15 dE:
night strength `#f86090`; day recovery `#285048`, strength `#b83060`, fuel
`#786830` (night recovery and fuel unchanged). Not applied: it changes how
two moods look by day, so it waits for before/after screenshots and the
gauge-library builder's eye. Backlog: "Line moods for colour-blind riders".

Scored against the rubric: moods raise R1 (each line feels like what it
does) and could lower R2/R3 (more colours, more sprawl) unless they stay on
titles only; that limit is what keeps the trade positive.

## Draft voice chart (for R5)
On NN/g's four dimensions [B3]: **casual** (not formal), **serious** with dry warmth (not funny), **respectful** (never irreverent about effort), **matter-of-fact** (enthusiasm saved for real records).
- Tone words: calm, exact, on your side, brief.
- Anti-words: hype, cute, scolding, jargon.
- Spoken: numbers and one action ("Ease 15 watts"). Praise only for a real event ("New 5-minute best").
- Written: plain names for metrics ("light load", not "TSS 42"), sources one tap away.
- Rapha's lesson in our register: respect the suffering, don't sell it.

## Sources
- B1. Distinctive Brand Assets framework (Ehrenberg-Bass, Romaniuk), summary. https://umbrex.com/resources/frameworks/marketing-frameworks/distinctive-brand-assets-framework-ehrenberg-bass/ ; book: Romaniuk, Building Distinctive Brand Assets (OUP). https://www.oup.com.au/books/higher-education/management-and-marketing/9780190337148-building-distinctive-brand-assets-ebook
- B2. Wheeler, Designing Brand Identity (Wiley); the nine ideals are from the book, not re-read today. https://www.wiley-vch.de/en/areas-interest/art-culture/designing-brand-identity-978-1-119-98481-8
- B3. NN/g, The four dimensions of tone of voice. https://www.nngroup.com/articles/tone-of-voice-dimensions/
- B4. NN/g, The impact of tone of voice on users' brand perception. https://www.nngroup.com/articles/tone-voice-users/
- B5. Design Week, Rapha: building a brand through creativity (2014). https://www.designweek.co.uk/issues/march-2014/rapha-building-a-brand-through-creativity-2/
- B6. the5krunner, How Whoop shapes its brand identity (2025, summit talk write-up). https://the5krunner.com/2025/02/15/how-whoop-shapes-its-brand-identity/
- B7. NoGood, Strava marketing strategy. https://nogood.io/blog/strava-marketing-strategy
- B8. Rive, Strava Year in Sport built with Rive. https://rive.app/blog/strava-year-in-sport-built-with-rive
