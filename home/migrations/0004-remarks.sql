-- What was called out about the app, found in somebody's words (ADR 0122): which part, what is the matter, and which note says so. The public list has `ref` and never
-- the note; whoever fixes it reads the words with it, here. `rung`: when it was handed to the list. Taken out with the account.
CREATE TABLE remarks (ref TEXT PRIMARY KEY, note TEXT NOT NULL, person INTEGER NOT NULL, app TEXT NOT NULL, what TEXT NOT NULL, build TEXT NOT NULL, at INTEGER NOT NULL, rung INTEGER, UNIQUE (note, what));
