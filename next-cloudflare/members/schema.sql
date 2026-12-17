CREATE TABLE IF NOT EXISTS member_accounts (
  id TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL UNIQUE CHECK (email = lower(trim(email))),
  email_confirmed_at TEXT,
  signup_consented_at TEXT,
  suspended INTEGER NOT NULL DEFAULT 0 CHECK (suspended IN (0, 1))
);

CREATE TABLE IF NOT EXISTS member_challenges (
  token_hash TEXT PRIMARY KEY NOT NULL,
  browser_hash TEXT NOT NULL,
  member_id TEXT NOT NULL UNIQUE REFERENCES member_accounts(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  intent TEXT NOT NULL CHECK (intent IN ('login', 'signup')),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS member_challenges_expiry ON member_challenges(expires_at);

CREATE TABLE IF NOT EXISTS member_sessions (
  session_hash TEXT PRIMARY KEY NOT NULL,
  member_id TEXT NOT NULL REFERENCES member_accounts(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS member_sessions_expiry ON member_sessions(expires_at);
CREATE INDEX IF NOT EXISTS member_sessions_owner ON member_sessions(member_id);

CREATE TABLE IF NOT EXISTS member_withdrawals (
  member_id TEXT PRIMARY KEY NOT NULL REFERENCES member_accounts(id) ON DELETE RESTRICT,
  requested_at INTEGER NOT NULL DEFAULT (unixepoch())
);
