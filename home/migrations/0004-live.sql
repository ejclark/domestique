-- The workout open on a person's phone, for a second screen that follows it (ADR 0128): one row each, replaced as it changes and gone when it is over.
CREATE TABLE live (
  person INTEGER PRIMARY KEY,
  begun INTEGER NOT NULL, -- which workout: when it began, by the phone's clock
  v INTEGER NOT NULL,     -- its version, always growing
  at INTEGER NOT NULL,    -- when the phone was last heard, by the server's clock
  skew INTEGER NOT NULL,  -- the server's clock less the phone's, the least seen
  body BLOB NOT NULL      -- squeezed on the phone, never opened here
);
