CREATE TABLE people (
	id INTEGER PRIMARY KEY,
	email TEXT NOT NULL UNIQUE COLLATE NOCASE,
	name TEXT NOT NULL,
	active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
	created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Un registro por persona y día. Las semanas y los agregados se calculan desde aquí.
CREATE TABLE entries (
	person_id INTEGER NOT NULL REFERENCES people (id),
	day TEXT NOT NULL CHECK (day GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
	planned INTEGER NOT NULL DEFAULT 0 CHECK (planned IN (0, 1)),
	done INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0, 1)),
	note TEXT NOT NULL DEFAULT '' CHECK (length(note) <= 500),
	PRIMARY KEY (person_id, day)
) WITHOUT ROWID;
CREATE INDEX entries_day ON entries (day);

CREATE TABLE sessions (
	token_hash TEXT PRIMARY KEY,
	person_id INTEGER NOT NULL REFERENCES people (id),
	expires_at INTEGER NOT NULL
) WITHOUT ROWID;
