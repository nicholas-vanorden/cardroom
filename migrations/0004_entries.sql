-- Results: each Tournament's Entries, and when its Results were posted.
-- Money is integer cents. Instants are ISO-8601 UTC strings.

-- Null until an Admin first saves Results; set back to null when they're removed.
ALTER TABLE tournaments ADD COLUMN results_posted_at TEXT;

-- One Entry per Player per Tournament. place and payout_cents are both set for an Entry that
-- cashed and both null for one that didn't. Equal places are allowed (ties and Chops).
CREATE TABLE entries (
	id INTEGER PRIMARY KEY,
	tournament_id INTEGER NOT NULL REFERENCES tournaments (id),
	player_id INTEGER NOT NULL REFERENCES players (id),
	rebuys INTEGER NOT NULL CHECK (rebuys >= 0),
	took_add_on INTEGER NOT NULL CHECK (took_add_on IN (0, 1)),
	place INTEGER CHECK (place > 0),
	payout_cents INTEGER CHECK (payout_cents >= 0),
	UNIQUE (tournament_id, player_id),
	CHECK ((place IS NULL) = (payout_cents IS NULL))
);

CREATE INDEX entries_player ON entries (player_id);
