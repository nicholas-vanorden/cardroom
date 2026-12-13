-- Tournaments. Instants are ISO-8601 UTC strings, so they compare correctly as text.
-- Money is integer cents. Rebuy and Add-on columns are NULL when not offered.
CREATE TABLE tournaments (
	id INTEGER PRIMARY KEY,
	name TEXT NOT NULL,
	starts_at TEXT NOT NULL,
	registration_deadline TEXT NOT NULL,
	buy_in_cents INTEGER NOT NULL CHECK (buy_in_cents >= 0),
	rebuy_price_cents INTEGER CHECK (rebuy_price_cents >= 0),
	rebuy_period TEXT,
	add_on_price_cents INTEGER CHECK (add_on_price_cents >= 0),
	add_on_chips INTEGER CHECK (add_on_chips > 0),
	starting_chips INTEGER NOT NULL CHECK (starting_chips > 0),
	notes TEXT NOT NULL DEFAULT '',
	seat_limit INTEGER NOT NULL CHECK (seat_limit > 0),
	show_registrant_names INTEGER NOT NULL DEFAULT 0 CHECK (show_registrant_names IN (0, 1)),
	counts_toward_leaderboard INTEGER NOT NULL DEFAULT 1 CHECK (counts_toward_leaderboard IN (0, 1)),
	status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'cancelled')),
	results_posted_at TEXT,
	created_at TEXT NOT NULL,
	CHECK (registration_deadline <= starts_at),
	CHECK ((add_on_price_cents IS NULL) = (add_on_chips IS NULL))
);

CREATE INDEX tournaments_status_starts_at ON tournaments (status, starts_at);
