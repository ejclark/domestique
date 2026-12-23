-- Ride feedback filed as issues (ADR 0053): which note became which issue. The words are on the public list, never here.
CREATE TABLE notes (id TEXT PRIMARY KEY, person INTEGER NOT NULL, day TEXT NOT NULL, at INTEGER NOT NULL, issue INTEGER);
CREATE INDEX notes_day ON notes (day);
