-- Weekly Results and Series (ADR 0006). Points are calculated when read and never stored.
-- Instants are ISO-8601 UTC strings. Dates are Card Room calendar dates, "YYYY-MM-DD".

-- A Series is current until ended_at is set. At most one Series is current at a time.
-- Its date range comes from its Weekly Results and isn't stored.
CREATE TABLE series (
	id INTEGER PRIMARY KEY,
	number INTEGER NOT NULL UNIQUE CHECK (number > 0),
	ended_at TEXT
);

CREATE UNIQUE INDEX series_one_current ON series ((ended_at IS NULL)) WHERE ended_at IS NULL;

-- One Weekly Result per Weekly Tournament per date. Its Series is set when it's first posted
-- and never changes.
CREATE TABLE weekly_results (
	id INTEGER PRIMARY KEY,
	weekly_tournament_id INTEGER NOT NULL REFERENCES weekly_tournaments (id),
	date TEXT NOT NULL CHECK (date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
	series_id INTEGER NOT NULL REFERENCES series (id),
	created_at TEXT NOT NULL,
	UNIQUE (weekly_tournament_id, date)
);

CREATE INDEX weekly_results_series ON weekly_results (series_id);

-- Each Player who played, once per Weekly Result. place is null for a Player who didn't cash;
-- equal places are allowed (ties and Chops).
CREATE TABLE weekly_result_players (
	weekly_result_id INTEGER NOT NULL REFERENCES weekly_results (id),
	player_id INTEGER NOT NULL REFERENCES players (id),
	place INTEGER CHECK (place > 0),
	PRIMARY KEY (weekly_result_id, player_id)
);

CREATE INDEX weekly_result_players_player ON weekly_result_players (player_id);
