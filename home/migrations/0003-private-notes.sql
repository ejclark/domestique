-- What a person says about the app while lifting (ADR 0116): kept here, for them and whoever builds the app, and on no list. Such a row has its words in `body`
-- and no issue; one filed as an issue still has no words here. Taken out with the account, like everything of theirs.
ALTER TABLE notes ADD COLUMN body BLOB;
