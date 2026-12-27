-- Acceso desde la app: código de un solo uso que lleva la sesión del navegador a la app.
CREATE TABLE app_logins (
	code_hash TEXT PRIMARY KEY,
	person_id INTEGER NOT NULL REFERENCES people (id),
	challenge TEXT NOT NULL,
	expires_at INTEGER NOT NULL
) WITHOUT ROWID;

-- Móviles que reciben avisos. Van atados a la sesión: al salir o dar de baja, dejan de recibirlos.
CREATE TABLE devices (
	fid TEXT PRIMARY KEY,
	session_hash TEXT NOT NULL REFERENCES sessions (token_hash) ON DELETE CASCADE
) WITHOUT ROWID;
CREATE INDEX devices_session ON devices (session_hash);
