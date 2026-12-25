-- Only ever add in a later file: the server of a moment ago still reads this shape while a new one goes out.
CREATE TABLE people (id INTEGER PRIMARY KEY AUTOINCREMENT, google TEXT UNIQUE NOT NULL, email TEXT NOT NULL);
CREATE TABLE devices (token TEXT PRIMARY KEY, person INTEGER NOT NULL, since INTEGER NOT NULL);
CREATE INDEX devices_person ON devices (person);
CREATE TABLE rows (
  person INTEGER NOT NULL, kind TEXT NOT NULL, id TEXT NOT NULL,
  changed INTEGER NOT NULL, -- when, by the device's clock: of two copies the newer wins
  seq INTEGER NOT NULL,     -- the person's own running number: "what is new since 41?"
  gone INTEGER,             -- when it was discarded
  body BLOB,                -- squeezed on the device, never opened here; empty a week after a discard
  PRIMARY KEY (person, kind, id)
);
CREATE INDEX rows_seq ON rows (person, seq);
