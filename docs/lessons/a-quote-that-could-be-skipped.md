# A quote that could be skipped

Dec 31, 2026. The release joins a page's style sheets and turns `url(icons/a.png)` into `url(../icons/a.png)`, but not a drawing in the sheet itself (`url("data:…")`). The pattern was
`url\((["']?)(?!data:|…)`: when the check after the quote said no, the pattern went back, left the optional quote out, saw `"data:` and said yes. So every small mark in quotes became
`url(../"data:…")`, which no browser reads, and on the live site only, each was a plain square. All checks ran on the source, where they are fine; looking at the live page found it.

Rule: a "not followed by" goes before what is optional, never after it. And what only a release does to a file (joins, slims, renames) is checked on the built file, as `test/ship/bundle.test.js` now does for every address in every sheet.
