# 0110 An idea said in a workout becomes a clean public issue and a private half

- Status: proposed (a held draft; the owner, Dec 27, 2026: the issue carries the idea, its full context stays somewhere secured and is joined to it)
- Date: 2026-12-27
- Structural: three columns on the server's `notes` table and a small one of its own, `forgotten` (`home/migrations/0003-context.sql`), one new address (`GET /note/<ref>`), a new screen part in Past workouts
- Extends: ADR 0109 (the transcript and its marks), 0067 (the home online), the feedback door (`home/notes.js`)

## Context
Ideas come up in the middle of a set, in half sentences, among talk about everything else. The repository is public. A clean line alone loses what was meant; the talk itself says
who was lifting, when, and how they felt. The first plan had code clean the line and file it unseen; a critic showed that no word list catches what people say about their health.

## Decision
- **Nothing is filed without a look.** Under Past workouts an idea has "Make it an issue". It opens both halves side by side: the line everybody can read, and the words only the
  lifter can. One button sends the two.
- **Public:** the line, the build, and `Context: <22 letters>`. With that last line gone it still makes sense. The line starts out as Claude's rewrite, shown only if it holds no run of
  five of the lifter's words, no number and nothing about a body; else the box is empty. What the lifter types is theirs: it gets one question, never a no.
- **Private:** the talk within half a minute of the idea, each line with a tick. What the coach took for pain, or what names a body part, starts unticked: it stays on the device and
  the half says how many were left. The lists only set the ticks; they decide nothing.
- **The reference opens nothing.** It is 128 random bits from the server. `GET /note/<ref>` answers only the person it belongs to; to anybody else it is as if there were none.
- **Filed once.** A workout and a mark always ask under the same name, and the server looks for its own reference among the issues before it files again. The oldest that
  carries it counts, since a stranger can copy the line only once it is there to read.
- **Deleting reaches it.** Deleting what was said, throwing the workout away, taking the issue back or deleting the account empties the private half. The public line stays: it is public.
  The server remembers that a workout's words were deleted, so a device that hasn't heard, or a try that was cut off, brings none back. (A security reader found six ways round the first draft.)
- **Signed out** there is no private half: the page offers the line on GitHub's own form. The laptop passes on ideas from a lift and nothing else.

## Options weighed
- The words in the issue, encrypted: public for good, and one lost key opens them all.
- A private repository for them: a second place to delete from, and a wider key on the server.
- A row of their own: a page that doesn't know the kind stops copying with "unreadable".
- Filing unseen when the filters pass: 27 of 30 made-up health lines went through the one we had.

## Consequences
- A session building an idea sees the clean line. Reading the private half from there needs a sign-in or key of its own: not built, the owner's to decide.
- A workout thrown away and put back does not send the private half again; the words are still in its transcript.
- Known: a short quote, or a trait nobody listed, can still stand in a line the lifter approves. That is what the look is for.
- Look again after ten ideas: how many lines were changed by hand, and did a builder need the private half?
