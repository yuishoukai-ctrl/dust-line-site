-- Local D1 only. All times are Unix milliseconds.
-- Imported grants stay independent of local test orders. Never import Stripe
-- orders as permanent grants, otherwise a later refund cannot revoke access.
CREATE TABLE IF NOT EXISTS commerce_entitlements (
  member_id TEXT NOT NULL,
  issue_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('active','revoked','refunded')),
  expires_at INTEGER,
  PRIMARY KEY (member_id,issue_id)
);

CREATE TABLE IF NOT EXISTS commerce_orders (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL,
  issue_id TEXT NOT NULL CHECK(issue_id='issue-02'),
  price_id TEXT NOT NULL,
  amount_jpy INTEGER NOT NULL CHECK(amount_jpy=1480),
  session_id TEXT UNIQUE,
  payment_intent_id TEXT UNIQUE,
  status TEXT NOT NULL CHECK(status IN ('creating','open','processing','paid','expired','failed','refunded','disputed')),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  CHECK(status!='paid' OR (payment_intent_id IS NOT NULL AND session_id IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS commerce_one_checkout
  ON commerce_orders(member_id,issue_id) WHERE status IN ('creating','open','processing');
CREATE INDEX IF NOT EXISTS commerce_recent ON commerce_orders(member_id,created_at);
CREATE TABLE IF NOT EXISTS commerce_webhook_events (
  event_id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES commerce_orders(id),
  event_type TEXT NOT NULL,
  processed_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS commerce_parts_catalog (
  product_slug TEXT PRIMARY KEY,
  max_quantity INTEGER NOT NULL DEFAULT 10 CHECK(max_quantity BETWEEN 1 AND 10),
  enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1))
);
INSERT OR IGNORE INTO commerce_parts_catalog(product_slug,enabled) VALUES
  ('f450gs-radiator-guard',1),('f450gs-rear-master-cylinder-guard',1);
CREATE TABLE IF NOT EXISTS commerce_parts_reservations (
  id TEXT PRIMARY KEY,
  product_slug TEXT NOT NULL REFERENCES commerce_parts_catalog(product_slug),
  quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 10),
  contact_name TEXT NOT NULL CHECK(length(contact_name) BETWEEN 1 AND 80),
  contact_email TEXT NOT NULL CHECK(length(contact_email) BETWEEN 3 AND 254),
  email_key TEXT NOT NULL CHECK(length(email_key)=64),
  status TEXT NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','contacted','cancelled')),
  policy_version TEXT NOT NULL CHECK(policy_version='2026-10-13-v1'),
  consented_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS commerce_parts_one_active
  ON commerce_parts_reservations(product_slug,email_key) WHERE status!='cancelled';
CREATE TABLE IF NOT EXISTS commerce_parts_receipts (
  request_id TEXT PRIMARY KEY,
  reservation_id TEXT NOT NULL REFERENCES commerce_parts_reservations(id),
  fingerprint TEXT NOT NULL CHECK(length(fingerprint)=64),
  email_key TEXT NOT NULL CHECK(length(email_key)=64),
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS commerce_parts_recent ON commerce_parts_receipts(created_at,email_key);
