-- A Retired Weekly Tournament is no longer held: it's off the public page and takes no new
-- Weekly Results, but its past Weekly Results still count in their Series. It can be restored.
ALTER TABLE weekly_tournaments ADD COLUMN retired INTEGER NOT NULL DEFAULT 0 CHECK (retired IN (0, 1));
