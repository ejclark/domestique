# A release that couldn't be bundled would have gone out as it is, and green (Dec 31, ADR 0131)

The build fell back to plain scripts with a warning, so that going back never fails. The release took the same way out: npm down for a minute,
and every phone would have fetched the whole app twice. Going back, in turn, built the old commit with today's tools, the ones that may be at fault.
A fresh reader found both, after the release; the reading was owed before it.

Rule: a way out made for an emergency names the emergency (`WAY_BACK`), and everything else stops. Ask `node tools/kit/close.mjs --sha <head> --dry` who has to look before marking a release ready.
