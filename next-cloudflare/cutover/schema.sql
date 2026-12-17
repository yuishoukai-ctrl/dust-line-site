-- Install in a NEW dedicated database after the three schema files in build.mjs.
-- No "active" default. A missing row blocks the candidate.
CREATE TABLE cutover_state (
  id INTEGER PRIMARY KEY CHECK(id=1),
  binding_id TEXT NOT NULL,
  mode TEXT NOT NULL CHECK(mode IN ('test','live')),
  phase TEXT NOT NULL CHECK(phase IN ('frozen','pilot','active')),
  price_id TEXT NOT NULL,
  signup_enabled INTEGER NOT NULL DEFAULT 0 CHECK(signup_enabled IN (0,1))
);
CREATE TABLE withdrawal_notice (
  member_id TEXT PRIMARY KEY REFERENCES member_withdrawals(member_id),
  request_id TEXT NOT NULL UNIQUE,
  delivered_at INTEGER
);
-- Supabase records historical event IDs without an order link. Never guess the link.
CREATE TABLE transfer_prior_events (
  event_id TEXT PRIMARY KEY, mode TEXT NOT NULL CHECK(mode IN ('test','live')),
  event_type TEXT NOT NULL, processed_at TEXT NOT NULL
);
CREATE TABLE transfer_prior_orders (
  id TEXT PRIMARY KEY REFERENCES commerce_orders(id), status TEXT NOT NULL
);
CREATE TABLE transfer_baseline (
  id INTEGER PRIMARY KEY CHECK(id=1), binding_id TEXT NOT NULL, digest TEXT NOT NULL
);
CREATE TABLE transfer_member_details (
  id TEXT PRIMARY KEY REFERENCES member_accounts(id), display_name TEXT, registered_at TEXT NOT NULL
);
-- Preserve source timestamps at full precision, separately from operational millisecond times.
CREATE TABLE transfer_parts_history (
  reservation_id TEXT PRIMARY KEY REFERENCES commerce_parts_reservations(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  consented_at TEXT NOT NULL,
  receipt_created_at TEXT NOT NULL,
  source_digest TEXT NOT NULL CHECK(length(source_digest)=64)
);
-- Unconfirmed new accounts have no implicit mailing consent.
CREATE TRIGGER new_preferences AFTER UPDATE OF email_confirmed_at ON member_accounts
WHEN old.email_confirmed_at IS NULL AND new.email_confirmed_at IS NOT NULL
BEGIN
  INSERT INTO migration_preferences(member_id,locale,notify_new_issues,notify_events)
  VALUES(new.id,'ja-JP',0,0) ON CONFLICT(member_id) DO NOTHING;
END;
CREATE TRIGGER new_mode AFTER INSERT ON commerce_orders
WHEN EXISTS (SELECT 1 FROM cutover_state WHERE id=1)
BEGIN
  INSERT INTO migration_order_modes(order_id,mode) SELECT new.id,mode FROM cutover_state WHERE id=1;
END;
