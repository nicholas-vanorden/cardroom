-- Weekly Tournaments: recurring slots, not Tournaments (ADR 0006).
-- day_of_week is 0 (Sunday) to 6 (Saturday). start_time is Card Room wall-clock time, "HH:MM".
CREATE TABLE weekly_tournaments (
	id INTEGER PRIMARY KEY,
	name TEXT NOT NULL CHECK (name <> ''),
	day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
	start_time TEXT NOT NULL CHECK (start_time GLOB '[01][0-9]:[0-5][0-9]' OR start_time GLOB '2[0-3]:[0-5][0-9]'),
	note TEXT NOT NULL DEFAULT ''
);
