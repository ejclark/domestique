# 0062 Dinner joins the site: an app with a theme of its own, and no place kept in it

- Status: accepted (the owner asked for it on the front door, and said yes to it going live, Dec 22); its look is replaced by 0063
- Date: 2026-12-22
- Structural: a new page (`dinner.html`), and the first app that doesn't wear the shared theme

## Context
The front door listed Dinner as "Not open yet" while a picture game for it already ran as a private page: two people tap what
looks good, pass the phone, and get the dinner they both want, with a recipe and a shopping list. The owner: "Don't we have
enough to at least ship what's there ... for at least exploration." That page also held places to order from around one
address. On a public site they say where someone lives, and for a visitor hours away, or anyone on holiday, they are wrong:
"I would treat that as a bug."

## Options weighed
- **For ordering in: a map search around the visitor** (chosen). A link, no key, no cost; the map finds where they are by itself.
- A list of nearby places from an outside service: what he wants next. It needs a small server to keep a key, and lookups can cost money.
- The saved list, labelled with its town: wrong for nearly everyone, and it names the town.
- **For the look: keep its own** (chosen). He liked it, and theming is his boundary for variety. Redrawing it in the shared theme buys nothing for a kitchen.

## Decision
- `dinner.html`, code in `src/dinner/`, one entry in `src/apps/list.js`. "All apps", the update note, day and night, and the date
  format are the shared parts. Its colours stand in the first block of `dinner.css`, which also gives those parts the names they read.
- No place, town or address in the page. `takeout.js` turns the food into a map search; places appear only when someone types
  them in. `test/acceptance/dinner.test.js` allows links to the recipes, photo pages, licences and that map, nothing else.
- A real list later joins in one function, `placesFor` in `main.js`.
- Picks stay in the visitor's browser under two names of its own. Nothing is sent, and nothing in it places an order.
- Photos are from Wikimedia Commons, each licence checked, credited in the app. The front door shows one relit, credited at the foot of that page (Dec 27, 2026; before that a CC0 one).
- The end-to-end check plays a whole game (`tools/e2e/dinner.mjs`), and each deploy pictures it at four moments.

## Consequences
- Two people's picks need one phone; there is no account and nothing carries over from the private page.
- A change to a shared part must hold in two themes; the end-to-end check opens "All apps" on each page.
- Recipes are retold in short with a link to their source. A source that moves its page breaks a link, and nothing checks that yet.
