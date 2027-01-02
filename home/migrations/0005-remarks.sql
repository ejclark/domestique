-- What was called out about the app, found in somebody's words (ADR 0122): which part, what is the matter, and which note says so. The public list has `ref` and never
-- the note; whoever fixes it reads the words with it, here. `rung`: when the chat was told of it. `looked`: when Claude read the words and decided; `filed`: what went on the list, empty when
-- it was no remark. One with no `looked` still waits, whoever slept through the bell. Taken out with the account.
CREATE TABLE remarks (ref TEXT PRIMARY KEY, note TEXT NOT NULL, person INTEGER NOT NULL, app TEXT NOT NULL, what TEXT NOT NULL, build TEXT NOT NULL, at INTEGER NOT NULL, rung INTEGER, looked INTEGER, filed TEXT, UNIQUE (note, what));
