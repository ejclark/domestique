# 0034 Views are generic; "focus" is a setting; the switcher scrolls

- Status: accepted
- Date: 2026-12-21
- Amends: 0025 (view charters)

## Context
Eric, Dec 21: "The focus view should fit on a single page"; "'focus' could be a feature/setting for a view template";
"by making focus a feature, the view becomes generic"; the four labeled text tabs "already breaking down with 4 views";
views let us "scale out and test/pilot/experiment on new views". He liked sketch B2's lap as its own view.

## Decision
- A charter may say `focus: true` (fits one screen, no scrolling; body[data-fit="one"]) and `pilot: true` (a trial view).
- The coached-moment view is renamed Sky (focus); Track (`lap`, focus, pilot) draws the same glance model as a velodrome
  (`src/track-view.js`). A view is a layout plus a lens (views.js): Track is Focus's layout with lens "lap".
- The pills become sideways-scrolling chips (`switcher.css`), so any number of views fits; swipes still step through them.

## Consequences
- New views add a charter, a lens or layout and a renderer reading the one ride state; no new tab markup pattern.
- The camera shoots Track (deploy-shots `track` screen).
- Next: a Segment view (Strava-style segments for PRs, P-355), and picking the coached metric by workout type (P-356).
