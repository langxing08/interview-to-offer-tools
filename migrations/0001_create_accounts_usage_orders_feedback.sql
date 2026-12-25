-- Interview to Offer Tools: accounts, metered usage, 7-day feedback logs, orders.
-- Applied with: npx wrangler d1 migrations apply DB --env preview --remote  (and --env production)

CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  google_sub TEXT UNIQUE NOT NULL,
  email TEXT NOT NULL,
  tier TEXT NOT NULL DEFAULT 'free',
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS usage_counters (
  visitor_id TEXT,
  account_id TEXT NOT NULL,
  route TEXT NOT NULL,
  period TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (account_id, route, period)
);
CREATE INDEX IF NOT EXISTS idx_usage_account ON usage_counters (account_id, route, period);

CREATE TABLE IF NOT EXISTS cloud_feedback_logs (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  feedback_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_feedback_expiry ON cloud_feedback_logs (expires_at);

CREATE TABLE IF NOT EXISTS pay_orders (
  id TEXT PRIMARY KEY,
  account_id TEXT,
  plan TEXT NOT NULL,
  amount_usd REAL NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  billing_period TEXT NOT NULL,
  status TEXT NOT NULL,
  provider_order_id TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_orders_provider ON pay_orders (provider_order_id);
CREATE INDEX IF NOT EXISTS idx_orders_account ON pay_orders (account_id);
