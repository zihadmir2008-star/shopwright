-- =============================================================================
-- 0002_reserve_stock.sql — the platform reserves stock, the buyer does not
--
-- Reserving stock at checkout is a platform operation, not a buyer one. Giving
-- the buyer role UPDATE on mk_inventory would let it reserve stock for any
-- listing, including unpublished ones. Instead the write goes through a
-- SECURITY DEFINER function that takes a row lock, checks the availability and
-- returns -1 when there is not enough — so the caller can refuse the order.
-- =============================================================================

CREATE OR REPLACE FUNCTION app.reserve_stock(p_listing_id uuid, p_quantity int)
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_available int;
BEGIN
  SELECT on_hand - reserved
    INTO v_available
    FROM mk_inventory
   WHERE listing_id = p_listing_id
   FOR UPDATE;

  IF v_available IS NULL OR v_available < p_quantity THEN
    RETURN -1;
  END IF;

  UPDATE mk_inventory
     SET reserved = reserved + p_quantity
   WHERE listing_id = p_listing_id;

  RETURN v_available - p_quantity;
END $$;

REVOKE ALL ON FUNCTION app.reserve_stock(uuid, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.reserve_stock(uuid, int) TO
      app_runtime, mk_anon, mk_seller, mk_staff, mk_owner;
