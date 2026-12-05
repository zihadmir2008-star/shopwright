-- =============================================================================
-- 0003_seller_lines.sql — two privileges the route-level smoke test found
--
-- The per-application test suites exercise the service layer. They missed two
-- defects that only appear when a real HTTP request arrives:
--
--   1. `mk_anon` had no privilege on `mk_buyers`, so resolving a buyer's
--      session raised "permission denied for table mk_buyers" and every buyer
--      page returned 500. The row policy `mk_buyers_self` already restricts
--      the role to its own row, so granting SELECT is safe: an anonymous
--      caller with no session sees nothing.
--
--   2. `mk_seller` had no privilege on `mk_orders`, because a seller must
--      not read an order row — it carries the buyer's identity and the total
--      across every maker. Granting the privilege would leak it.
--
--      The right shape is a narrow function that returns the seller's own
--      lines with only the two order columns a seller legitimately needs: the
--      reference and the status. SECURITY DEFINER lets it read mk_orders
--      without granting the role anything on that table.
-- =============================================================================

GRANT SELECT ON mk_buyers TO mk_anon;

CREATE OR REPLACE FUNCTION app.seller_order_lines()
RETURNS TABLE (
  id              uuid,
  order_id        uuid,
  listing_id      uuid,
  title_snapshot  text,
  unit_price_cents int,
  quantity        int,
  commission_cents int,
  shipping_cents  int,
  order_reference text,
  order_status    text,
  created_at      timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT oi.id,
         oi.order_id,
         oi.listing_id,
         oi.title_snapshot,
         oi.unit_price_cents,
         oi.quantity,
         oi.commission_cents,
         oi.shipping_cents,
         o.reference,
         o.status,
         o.created_at
  FROM mk_order_items oi
  JOIN mk_orders o ON o.id = oi.order_id
  WHERE oi.seller_id = app.current_seller_id()
  ORDER BY o.created_at DESC
$$;

REVOKE ALL ON FUNCTION app.seller_order_lines() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.seller_order_lines() TO app_runtime, mk_seller, mk_staff, mk_owner;
