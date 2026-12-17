-- Local rehearsal evidence only. Not read by the current site or mail delivery.
CREATE TABLE migration_preferences (
  member_id TEXT PRIMARY KEY NOT NULL REFERENCES member_accounts(id),
  locale TEXT,
  notify_new_issues INTEGER NOT NULL CHECK(notify_new_issues IN (0,1)),
  notify_events INTEGER NOT NULL CHECK(notify_events IN (0,1))
);

-- Audit evidence, never a second access grant.
CREATE TABLE migration_order_modes (
  order_id TEXT PRIMARY KEY NOT NULL REFERENCES commerce_orders(id),
  mode TEXT NOT NULL CHECK(mode IN ('test','live'))
);
CREATE TABLE migration_entitlement_sources (
  member_id TEXT NOT NULL REFERENCES member_accounts(id),
  issue_id TEXT NOT NULL,
  source TEXT NOT NULL CHECK(source IN ('free','support','admin','google_play','apple_app_store','stripe')),
  status TEXT NOT NULL CHECK(status IN ('active','refunded','revoked')),
  expires_at INTEGER,
  PRIMARY KEY(member_id,issue_id)
);

CREATE TABLE migration_withdrawal_history (
  id TEXT PRIMARY KEY NOT NULL,
  member_id TEXT NOT NULL UNIQUE REFERENCES member_accounts(id),
  status TEXT NOT NULL CHECK(status IN ('requested','processing','completed')),
  requested_at TEXT NOT NULL,
  completed_at TEXT,
  CHECK((status='completed')=(completed_at IS NOT NULL))
);
