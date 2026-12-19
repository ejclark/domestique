# 0004 Garmin as source of truth, reached via intervals.icu

- Status: accepted
- Date: 2026-12-19

## Context
The owner keeps all training data in the Garmin ecosystem (trainer rides
reach Garmin and Strava). Garmin's developer APIs admit approved business
partners, not individuals building their own app. Strava's API needs a
token server for a static site and its terms bar feeding data to AI.
intervals.icu syncs from Garmin (rides and wellness: sleep, HRV, resting
heart rate) and offers a personal API key.

## Decision
Read the owner's Garmin data through intervals.icu with Garmin linked
there. Where sources conflict (rides, FTP, threshold heart rate, sleep,
HRV), the Garmin-sourced value wins and the screen names its source
(`src/sources.js`). Domestique's own rides export as FIT so they can go back
into Garmin and keep the record whole.

## Options weighed
- Garmin API directly: closed to individuals.
- Strava: token server, AI-use terms, no wellness data.
- Manual Garmin export (`src/fit.js` reads it): no wellness and a chore each time.

## Consequences
One more service in the chain, and its settings matter (Garmin link,
wellness download on). Activities that reached intervals.icu only via
Strava may lack data the API can return. Every number keeps a source label
so a mismatch is visible.
