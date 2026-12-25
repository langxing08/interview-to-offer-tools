-- Provider webhook event ids, for deduplicating retries (a redelivered
-- subscription.payment_succeeded must not extend a subscription twice).
CREATE TABLE IF NOT EXISTS pay_webhook_events (
  id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  received_at TEXT NOT NULL
);
