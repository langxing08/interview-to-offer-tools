-- pay_orders gains the checkout-session columns the Waffo flow needs:
-- the provider session id the return route is called back with, the store and
-- mode the order belongs to, and the unique grant key (provider order + store
-- + mode) the idempotent grant relies on.

ALTER TABLE pay_orders ADD COLUMN provider_session_id TEXT;
ALTER TABLE pay_orders ADD COLUMN store_id TEXT;
ALTER TABLE pay_orders ADD COLUMN mode TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_grant ON pay_orders (provider_order_id, store_id, mode);
