-- Players, their Registrations, and the email outbox.
-- Instants are ISO-8601 UTC strings, so they compare correctly as text.

-- A Player has no account (ADR 0003). Email is stored trimmed and lowercased, and is unique
-- when present; Players added by an Admin (walk-ins, phone-ins) may have none.
CREATE TABLE players (
	id INTEGER PRIMARY KEY,
	first_name TEXT NOT NULL CHECK (first_name <> ''),
	last_name TEXT NOT NULL CHECK (last_name <> ''),
	email TEXT UNIQUE CHECK (email IS NULL OR email = lower(trim(email))),
	phone TEXT,
	created_at TEXT NOT NULL
);

-- created_at (then id) sets the Waitlist order. confirmation_queued_at throttles resent
-- confirmation emails.
CREATE TABLE registrations (
	id INTEGER PRIMARY KEY,
	tournament_id INTEGER NOT NULL REFERENCES tournaments (id),
	player_id INTEGER NOT NULL REFERENCES players (id),
	status TEXT NOT NULL CHECK (status IN ('confirmed', 'waitlisted', 'cancelled')),
	source TEXT NOT NULL CHECK (source IN ('online', 'admin')),
	cancel_token TEXT NOT NULL UNIQUE,
	created_at TEXT NOT NULL,
	cancelled_at TEXT,
	confirmation_queued_at TEXT,
	CHECK ((status = 'cancelled') = (cancelled_at IS NOT NULL))
);

-- A Player has at most one Registration that isn't cancelled per Tournament.
CREATE UNIQUE INDEX registrations_one_active_per_player
	ON registrations (tournament_id, player_id) WHERE status <> 'cancelled';

CREATE INDEX registrations_tournament_status ON registrations (tournament_id, status, created_at);

-- Email waiting to be sent (spec #3). Domain changes write here in the same database write, and
-- a scheduled sender delivers unsent rows oldest first through Resend (ADR 0004).
-- data is JSON for the template.
CREATE TABLE outbox_emails (
	id INTEGER PRIMARY KEY,
	recipient TEXT NOT NULL,
	kind TEXT NOT NULL,
	data TEXT NOT NULL,
	created_at TEXT NOT NULL,
	sent_at TEXT,
	attempts INTEGER NOT NULL DEFAULT 0,
	last_error TEXT
);

CREATE INDEX outbox_emails_unsent ON outbox_emails (sent_at, id);
