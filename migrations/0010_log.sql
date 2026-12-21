-- The Log (ADR 0009): what Admins, Players and the system did, kept for 90 days.
-- at is an ISO-8601 UTC string. actor is the Admin's email, the Player's name, or null for the
-- system. The ids have no foreign keys, so an entry outlives the Tournament or Player it names.
CREATE TABLE log_entries (
	id INTEGER PRIMARY KEY,
	at TEXT NOT NULL,
	kind TEXT NOT NULL CHECK (kind IN ('admin', 'player', 'system')),
	level TEXT NOT NULL CHECK (level IN ('info', 'warning', 'error')),
	actor TEXT,
	message TEXT NOT NULL,
	tournament_id INTEGER,
	player_id INTEGER,
	related_player_id INTEGER
);

CREATE INDEX log_entries_at ON log_entries (at, id);
