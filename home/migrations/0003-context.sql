-- What a public issue leaves out (ADR 0110): the words behind it, squeezed on the device and never opened here, under a reference that says nothing.
-- workout: whose words they are, so that they go when it is thrown away or its words are deleted. Older notes have none of the three.
ALTER TABLE notes ADD COLUMN ref TEXT;
ALTER TABLE notes ADD COLUMN workout TEXT;
ALTER TABLE notes ADD COLUMN body BLOB;
CREATE UNIQUE INDEX notes_ref ON notes (ref) WHERE ref IS NOT NULL;
-- Workouts whose words were deleted: an idea filed later, from a device that hasn't heard, brings none back.
CREATE TABLE forgotten (person INTEGER NOT NULL, workout TEXT NOT NULL, PRIMARY KEY (person, workout));
