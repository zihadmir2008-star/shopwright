-- =============================================================================
-- Scenario D â€” "Build a modern multi-vendor marketplace."
-- Archetype 8 (Marketplaces).
--
-- Three things make a marketplace structurally different from a shop:
--   1. the seller is a user, not a product attribute;
--   2. the platform takes a commission, so there is a ledger and not just an
--      order total;
--   3. trust and safety is a first-class subsystem.
--
-- One buyer payment is split across several sellers. Shipping is charged per
-- seller, because sellers ship independently. The commission is snapshotted
-- onto the order line at purchase time, and the seller balance is derived from
-- the ledger rather than kept in a counter that drifts.
-- =============================================================================

DO $$
DECLARE
  grp text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_runtime') THEN
    CREATE ROLE app_runtime LOGIN NOINHERIT NOBYPASSRLS PASSWORD 'local_dev_only';
  END IF;

  FOREACH grp IN ARRAY ARRAY['mk_anon', 'mk_seller', 'mk_staff', 'mk_owner'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = grp) THEN
      EXECUTE format('CREATE ROLE %I NOLOGIN NOINHERIT NOBYPASSRLS', grp);
    END IF;
  END LOOP;
END $$;

GRANT mk_anon, mk_seller, mk_staff, mk_owner TO app_runtime;

CREATE SCHEMA IF NOT EXISTS app;

CREATE OR REPLACE FUNCTION app.current_user_id() RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('app.current_user_id', true), '')::uuid
$$;

CREATE OR REPLACE FUNCTION app.current_role_code() RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('app.current_role', true), '')
$$;

-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------

CREATE TABLE mk_operator_members (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         text NOT NULL UNIQUE,
  display_name  text NOT NULL,
  role          text NOT NULL DEFAULT 'operator'
                CHECK (role IN ('operator', 'trust_safety', 'finance')),
  password_hash text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE mk_operator_sessions (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operator_id  uuid NOT NULL REFERENCES mk_operator_members(id) ON DELETE CASCADE,
  token_hash   text NOT NULL UNIQUE,
  expires_at   timestamptz NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE mk_sellers (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug           text NOT NULL UNIQUE,
  shop_name      text NOT NULL,
  practice       text NOT NULL,
  location       text NOT NULL,
  category       text NOT NULL,
  accent         text NOT NULL DEFAULT '#9a6b3f',
  commission_bps int NOT NULL CHECK (commission_bps BETWEEN 0 AND 5000),
  status         text NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('pending', 'verified', 'suspended')),
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE mk_seller_members (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id     uuid NOT NULL REFERENCES mk_sellers(id) ON DELETE CASCADE,
  email         text NOT NULL UNIQUE,
  display_name  text NOT NULL,
  role          text NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'manager')),
  password_hash text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE mk_seller_sessions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_member_id uuid NOT NULL REFERENCES mk_seller_members(id) ON DELETE CASCADE,
  token_hash      text NOT NULL UNIQUE,
  expires_at      timestamptz NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE mk_buyers (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         text NOT NULL UNIQUE,
  display_name  text NOT NULL,
  password_hash text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE mk_buyer_sessions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id   uuid NOT NULL REFERENCES mk_buyers(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE mk_listings (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id     uuid NOT NULL REFERENCES mk_sellers(id) ON DELETE CASCADE,
  slug          text NOT NULL UNIQUE,
  title         text NOT NULL,
  description   text NOT NULL,
  craft         text NOT NULL,
  materials     text NOT NULL DEFAULT '',
  price_cents   int NOT NULL CHECK (price_cents > 0),
  currency      text NOT NULL DEFAULT 'GBP',
  lead_time_days int NOT NULL DEFAULT 7 CHECK (lead_time_days >= 0),
  status        text NOT NULL DEFAULT 'draft'
                CHECK (status IN ('draft', 'in_review', 'published', 'sold_out', 'removed')),
  seed          text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE mk_listing_images (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES mk_listings(id) ON DELETE CASCADE,
  alt_text   text NOT NULL,
  seed       text NOT NULL,
  position   int NOT NULL DEFAULT 0
);

CREATE TABLE mk_inventory (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL UNIQUE REFERENCES mk_listings(id) ON DELETE CASCADE,
  on_hand    int NOT NULL DEFAULT 0 CHECK (on_hand >= 0),
  reserved   int NOT NULL DEFAULT 0 CHECK (reserved >= 0)
);

CREATE TABLE mk_carts (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id    uuid REFERENCES mk_buyers(id) ON DELETE CASCADE,
  session_key text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE mk_cart_items (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id    uuid NOT NULL REFERENCES mk_carts(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES mk_listings(id) ON DELETE CASCADE,
  quantity   int NOT NULL CHECK (quantity > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (cart_id, listing_id)
);

CREATE TABLE mk_orders (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference     text NOT NULL UNIQUE,
  buyer_id      uuid NOT NULL REFERENCES mk_buyers(id) ON DELETE RESTRICT,
  status        text NOT NULL DEFAULT 'placed'
                CHECK (status IN ('placed', 'paid', 'shipped', 'completed', 'cancelled', 'refunded')),
  total_cents   int NOT NULL CHECK (total_cents >= 0),
  shipping_cents int NOT NULL CHECK (shipping_cents >= 0),
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE mk_order_items (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id        uuid NOT NULL REFERENCES mk_orders(id) ON DELETE CASCADE,
  listing_id      uuid NOT NULL REFERENCES mk_listings(id) ON DELETE RESTRICT,
  seller_id       uuid NOT NULL REFERENCES mk_sellers(id) ON DELETE RESTRICT,
  title_snapshot  text NOT NULL,
  unit_price_cents int NOT NULL CHECK (unit_price_cents > 0),
  quantity        int NOT NULL CHECK (quantity > 0),
  commission_cents int NOT NULL CHECK (commission_cents >= 0),
  shipping_cents  int NOT NULL CHECK (shipping_cents >= 0)
);

CREATE TABLE mk_payments (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id     uuid NOT NULL REFERENCES mk_orders(id) ON DELETE CASCADE,
  amount_cents int NOT NULL CHECK (amount_cents >= 0),
  status       text NOT NULL CHECK (status IN ('test_succeeded', 'test_failed')),
  reference    text NOT NULL UNIQUE,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE mk_payment_allocations (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id    uuid NOT NULL REFERENCES mk_payments(id) ON DELETE CASCADE,
  order_item_id uuid NOT NULL REFERENCES mk_order_items(id) ON DELETE CASCADE,
  amount_cents  int NOT NULL CHECK (amount_cents >= 0)
);

CREATE TABLE mk_payout_ledger (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id     uuid NOT NULL REFERENCES mk_sellers(id) ON DELETE CASCADE,
  order_item_id uuid REFERENCES mk_order_items(id) ON DELETE CASCADE,
  kind          text NOT NULL CHECK (kind IN ('earned', 'held', 'released', 'refunded', 'adjusted')),
  amount_cents  int NOT NULL,
  memo          text NOT NULL DEFAULT '',
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE mk_disputes (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id        uuid NOT NULL REFERENCES mk_orders(id) ON DELETE CASCADE,
  order_item_id   uuid NOT NULL REFERENCES mk_order_items(id) ON DELETE CASCADE,
  status          text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  reason          text NOT NULL,
  resolution_cents int NOT NULL DEFAULT 0,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE mk_site_settings (
  key   text PRIMARY KEY,
  value text NOT NULL
);

CREATE INDEX mk_listings_status_idx ON mk_listings (status, created_at DESC);
CREATE INDEX mk_listings_seller_idx ON mk_listings (seller_id);
CREATE INDEX mk_listings_craft_idx ON mk_listings (craft);
CREATE INDEX mk_inventory_listing_idx ON mk_inventory (listing_id);
CREATE INDEX mk_cart_items_cart_idx ON mk_cart_items (cart_id);
CREATE INDEX mk_order_items_order_idx ON mk_order_items (order_id);
CREATE INDEX mk_order_items_seller_idx ON mk_order_items (seller_id);
CREATE INDEX mk_payout_ledger_seller_idx ON mk_payout_ledger (seller_id);
CREATE INDEX mk_payment_allocations_payment_idx ON mk_payment_allocations (payment_id);
CREATE INDEX mk_disputes_order_idx ON mk_disputes (order_id);
CREATE INDEX mk_seller_sessions_token_idx ON mk_seller_sessions (token_hash);
CREATE INDEX mk_buyer_sessions_token_idx ON mk_buyer_sessions (token_hash);

-- -----------------------------------------------------------------------------
-- Helper functions
-- The seller's own scope is derived from the signed-in member, never from a
-- seller id sent by the client.
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION app.current_seller_id() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT m.seller_id FROM mk_seller_members m WHERE m.id = app.current_user_id()
$$;

CREATE OR REPLACE FUNCTION app.authenticate_operator(p_email text)
RETURNS TABLE (
  id            uuid,
  email         text,
  display_name  text,
  role          text,
  password_hash text
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT o.id, o.email, o.display_name, o.role, o.password_hash
  FROM mk_operator_members o
  WHERE lower(o.email) = lower(p_email)
$$;
CREATE OR REPLACE FUNCTION app.authenticate_seller_member(p_email text)
RETURNS TABLE (
  id            uuid,
  seller_id     uuid,
  email         text,
  display_name  text,
  role          text,
  password_hash text
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT m.id, m.seller_id, m.email, m.display_name, m.role, m.password_hash
  FROM mk_seller_members m
  WHERE lower(m.email) = lower(p_email)
$$;

CREATE OR REPLACE FUNCTION app.authenticate_buyer(p_email text)
RETURNS TABLE (
  id            uuid,
  email         text,
  display_name  text,
  password_hash text
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT b.id, b.email, b.display_name, b.password_hash
  FROM mk_buyers b
  WHERE lower(b.email) = lower(p_email)
$$;

REVOKE ALL ON FUNCTION app.authenticate_seller_member(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.authenticate_buyer(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.authenticate_seller_member(text) TO app_runtime;
GRANT EXECUTE ON FUNCTION app.authenticate_operator(text) TO app_runtime;
REVOKE ALL ON FUNCTION app.authenticate_operator(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.authenticate_buyer(text) TO app_runtime;

-- -----------------------------------------------------------------------------
-- Row level security
-- -----------------------------------------------------------------------------

ALTER TABLE mk_operator_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE mk_operator_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE mk_sellers         ENABLE ROW LEVEL SECURITY;
ALTER TABLE mk_seller_members  ENABLE ROW LEVEL SECURITY;
ALTER TABLE mk_seller_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE mk_buyers          ENABLE ROW LEVEL SECURITY;
ALTER TABLE mk_buyer_sessions  ENABLE ROW LEVEL SECURITY;
ALTER TABLE mk_listings        ENABLE ROW LEVEL SECURITY;
ALTER TABLE mk_listing_images  ENABLE ROW LEVEL SECURITY;
ALTER TABLE mk_inventory       ENABLE ROW LEVEL SECURITY;
ALTER TABLE mk_carts           ENABLE ROW LEVEL SECURITY;
ALTER TABLE mk_cart_items      ENABLE ROW LEVEL SECURITY;
ALTER TABLE mk_orders          ENABLE ROW LEVEL SECURITY;
ALTER TABLE mk_order_items     ENABLE ROW LEVEL SECURITY;
ALTER TABLE mk_payments        ENABLE ROW LEVEL SECURITY;
ALTER TABLE mk_payment_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE mk_payout_ledger   ENABLE ROW LEVEL SECURITY;
ALTER TABLE mk_disputes        ENABLE ROW LEVEL SECURITY;
ALTER TABLE mk_site_settings   ENABLE ROW LEVEL SECURITY;

CREATE POLICY mk_operator_members_self ON mk_operator_members
  FOR SELECT TO mk_staff USING (id = app.current_user_id());

CREATE POLICY mk_operator_members_write ON mk_operator_members
  FOR ALL TO mk_owner USING (true) WITH CHECK (true);

CREATE POLICY mk_operator_sessions_token ON mk_operator_sessions
  FOR SELECT TO mk_anon, mk_seller, mk_staff, mk_owner
  USING (token_hash = nullif(current_setting('app.session_key', true), ''));

CREATE POLICY mk_operator_sessions_insert ON mk_operator_sessions
  FOR INSERT TO mk_anon, mk_seller, mk_staff, mk_owner WITH CHECK (true);

CREATE POLICY mk_operator_sessions_delete ON mk_operator_sessions
  FOR DELETE TO mk_anon, mk_seller, mk_staff, mk_owner
  USING (token_hash = nullif(current_setting('app.session_key', true), ''));
-- Sellers --------------------------------------------------------------------
CREATE POLICY mk_sellers_public ON mk_sellers
  FOR SELECT TO mk_anon
  USING (status = 'verified');

CREATE POLICY mk_sellers_seller ON mk_sellers
  FOR SELECT TO mk_seller
  USING (id = app.current_seller_id() OR app.current_role_code() = 'mk_staff');

CREATE POLICY mk_sellers_staff ON mk_sellers
  FOR SELECT TO mk_staff, mk_owner USING (true);

CREATE POLICY mk_sellers_write ON mk_sellers
  FOR ALL TO mk_owner USING (true) WITH CHECK (true);

-- Seller members -------------------------------------------------------------
CREATE POLICY mk_seller_members_self ON mk_seller_members
  FOR SELECT TO mk_seller
  USING (id = app.current_user_id() OR app.current_role_code() = 'mk_staff');

CREATE POLICY mk_seller_members_staff ON mk_seller_members
  FOR SELECT TO mk_staff, mk_owner USING (true);

CREATE POLICY mk_seller_members_write ON mk_seller_members
  FOR ALL TO mk_owner USING (true) WITH CHECK (true);

-- Sessions -------------------------------------------------------------------
CREATE POLICY mk_seller_sessions_token ON mk_seller_sessions
  FOR SELECT TO mk_anon, mk_seller, mk_staff, mk_owner
  USING (token_hash = nullif(current_setting('app.session_key', true), ''));

CREATE POLICY mk_seller_sessions_insert ON mk_seller_sessions
  FOR INSERT TO mk_anon, mk_seller, mk_staff, mk_owner WITH CHECK (true);

CREATE POLICY mk_seller_sessions_delete ON mk_seller_sessions
  FOR DELETE TO mk_anon, mk_seller, mk_staff, mk_owner
  USING (token_hash = nullif(current_setting('app.session_key', true), ''));

CREATE POLICY mk_buyer_sessions_token ON mk_buyer_sessions
  FOR SELECT TO mk_anon, mk_seller, mk_staff, mk_owner
  USING (token_hash = nullif(current_setting('app.session_key', true), ''));

CREATE POLICY mk_buyer_sessions_insert ON mk_buyer_sessions
  FOR INSERT TO mk_anon, mk_seller, mk_staff, mk_owner WITH CHECK (true);

CREATE POLICY mk_buyer_sessions_delete ON mk_buyer_sessions
  FOR DELETE TO mk_anon, mk_seller, mk_staff, mk_owner
  USING (token_hash = nullif(current_setting('app.session_key', true), ''));

CREATE POLICY mk_buyers_self ON mk_buyers
  FOR SELECT TO mk_anon USING (id = app.current_user_id());

CREATE POLICY mk_buyers_staff ON mk_buyers
  FOR SELECT TO mk_staff, mk_owner USING (true);

-- Listings -------------------------------------------------------------------
CREATE POLICY mk_listings_public ON mk_listings
  FOR SELECT TO mk_anon USING (status = 'published');

CREATE POLICY mk_listings_seller ON mk_listings
  FOR SELECT TO mk_seller
  USING (seller_id = app.current_seller_id() OR app.current_role_code() = 'mk_staff');

CREATE POLICY mk_listings_staff ON mk_listings
  FOR SELECT TO mk_staff, mk_owner USING (true);

CREATE POLICY mk_listings_seller_insert ON mk_listings
  FOR INSERT TO mk_seller WITH CHECK (seller_id = app.current_seller_id());

CREATE POLICY mk_listings_owner_write ON mk_listings
  FOR ALL TO mk_owner USING (true) WITH CHECK (true);

CREATE POLICY mk_listing_images_public ON mk_listing_images
  FOR SELECT TO mk_anon
  USING (EXISTS (
    SELECT 1 FROM mk_listings l WHERE l.id = listing_id AND l.status = 'published'
  ));

CREATE POLICY mk_listing_images_seller ON mk_listing_images
  FOR SELECT TO mk_seller
  USING (EXISTS (
    SELECT 1 FROM mk_listings l
    WHERE l.id = listing_id
      AND (l.seller_id = app.current_seller_id() OR app.current_role_code() = 'mk_staff')
  ));

CREATE POLICY mk_listing_images_staff ON mk_listing_images
  FOR SELECT TO mk_staff, mk_owner USING (true);

CREATE POLICY mk_listing_images_write ON mk_listing_images
  FOR ALL TO mk_owner USING (true) WITH CHECK (true);

-- Inventory ------------------------------------------------------------------
CREATE POLICY mk_inventory_public ON mk_inventory
  FOR SELECT TO mk_anon
  USING (EXISTS (
    SELECT 1 FROM mk_listings l WHERE l.id = listing_id AND l.status = 'published'
  ));

CREATE POLICY mk_inventory_seller ON mk_inventory
  FOR SELECT TO mk_seller
  USING (EXISTS (
    SELECT 1 FROM mk_listings l
    WHERE l.id = listing_id
      AND (l.seller_id = app.current_seller_id() OR app.current_role_code() = 'mk_staff')
  ));

CREATE POLICY mk_inventory_staff ON mk_inventory
  FOR SELECT TO mk_staff, mk_owner USING (true);

CREATE POLICY mk_inventory_seller_write ON mk_inventory
  FOR ALL TO mk_seller
  USING (EXISTS (
    SELECT 1 FROM mk_listings l
    WHERE l.id = listing_id AND l.seller_id = app.current_seller_id()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM mk_listings l
    WHERE l.id = listing_id AND l.seller_id = app.current_seller_id()
  ));

-- Carts ----------------------------------------------------------------------
-- A guest cart is identified by the session key the request publishes; a
-- signed-in cart by the buyer id. Neither can see the other's cart.
CREATE POLICY mk_carts_own ON mk_carts
  FOR SELECT TO mk_anon
  USING (
    session_key = nullif(current_setting('app.session_key', true), '')
    OR buyer_id = app.current_user_id()
  );

CREATE POLICY mk_carts_insert ON mk_carts
  FOR INSERT TO mk_anon WITH CHECK (true);

CREATE POLICY mk_carts_update ON mk_carts
  FOR UPDATE TO mk_anon
  USING (
    session_key = nullif(current_setting('app.session_key', true), '')
    OR buyer_id = app.current_user_id()
  )
  WITH CHECK (true);

CREATE POLICY mk_cart_items_own ON mk_cart_items
  FOR SELECT TO mk_anon
  USING (EXISTS (
    SELECT 1 FROM mk_carts c
    WHERE c.id = cart_id
      AND (
        c.session_key = nullif(current_setting('app.session_key', true), '')
        OR c.buyer_id = app.current_user_id()
      )
  ));

CREATE POLICY mk_cart_items_insert ON mk_cart_items
  FOR INSERT TO mk_anon
  WITH CHECK (EXISTS (
    SELECT 1 FROM mk_carts c
    WHERE c.id = cart_id
      AND (
        c.session_key = nullif(current_setting('app.session_key', true), '')
        OR c.buyer_id = app.current_user_id()
      )
  ));

CREATE POLICY mk_cart_items_update ON mk_cart_items
  FOR UPDATE TO mk_anon
  USING (EXISTS (
    SELECT 1 FROM mk_carts c
    WHERE c.id = cart_id
      AND (
        c.session_key = nullif(current_setting('app.session_key', true), '')
        OR c.buyer_id = app.current_user_id()
      )
  ))
  WITH CHECK (true);

CREATE POLICY mk_cart_items_delete ON mk_cart_items
  FOR DELETE TO mk_anon
  USING (EXISTS (
    SELECT 1 FROM mk_carts c
    WHERE c.id = cart_id
      AND (
        c.session_key = nullif(current_setting('app.session_key', true), '')
        OR c.buyer_id = app.current_user_id()
      )
  ));

-- Orders ---------------------------------------------------------------------
CREATE POLICY mk_orders_buyer ON mk_orders
  FOR SELECT TO mk_anon USING (buyer_id = app.current_user_id());

CREATE POLICY mk_orders_staff ON mk_orders
  FOR SELECT TO mk_staff, mk_owner USING (true);

CREATE POLICY mk_orders_insert ON mk_orders
  FOR INSERT TO mk_anon WITH CHECK (buyer_id = app.current_user_id());

CREATE POLICY mk_orders_staff_update ON mk_orders
  FOR UPDATE TO mk_staff, mk_owner USING (true) WITH CHECK (true);

-- Order items ----------------------------------------------------------------
-- A seller sees only the lines of its own listings. A buyer sees the lines of
-- its own orders.
CREATE POLICY mk_order_items_buyer ON mk_order_items
  FOR SELECT TO mk_anon
  USING (EXISTS (
    SELECT 1 FROM mk_orders o WHERE o.id = order_id AND o.buyer_id = app.current_user_id()
  ));

CREATE POLICY mk_order_items_seller ON mk_order_items
  FOR SELECT TO mk_seller
  USING (seller_id = app.current_seller_id() OR app.current_role_code() = 'mk_staff');

CREATE POLICY mk_order_items_staff ON mk_order_items
  FOR SELECT TO mk_staff, mk_owner USING (true);

CREATE POLICY mk_order_items_insert ON mk_order_items
  FOR INSERT TO mk_anon
  WITH CHECK (EXISTS (
    SELECT 1 FROM mk_orders o WHERE o.id = order_id AND o.buyer_id = app.current_user_id()
  ));

CREATE POLICY mk_order_items_staff_update ON mk_order_items
  FOR UPDATE TO mk_staff, mk_owner USING (true) WITH CHECK (true);

-- Payments -------------------------------------------------------------------
CREATE POLICY mk_payments_buyer ON mk_payments
  FOR SELECT TO mk_anon
  USING (EXISTS (
    SELECT 1 FROM mk_orders o WHERE o.id = order_id AND o.buyer_id = app.current_user_id()
  ));

CREATE POLICY mk_payments_staff ON mk_payments
  FOR SELECT TO mk_staff, mk_owner USING (true);

CREATE POLICY mk_payments_insert ON mk_payments
  FOR INSERT TO mk_anon
  WITH CHECK (EXISTS (
    SELECT 1 FROM mk_orders o WHERE o.id = order_id AND o.buyer_id = app.current_user_id()
  ));

CREATE POLICY mk_allocations_buyer ON mk_payment_allocations
  FOR SELECT TO mk_anon
  USING (EXISTS (
    SELECT 1 FROM mk_payments p
    JOIN mk_orders o ON o.id = p.order_id
    WHERE p.id = payment_id AND o.buyer_id = app.current_user_id()
  ));

CREATE POLICY mk_allocations_staff ON mk_payment_allocations
  FOR SELECT TO mk_staff, mk_owner USING (true);

CREATE POLICY mk_allocations_insert ON mk_payment_allocations
  FOR INSERT TO mk_anon
  WITH CHECK (EXISTS (
    SELECT 1 FROM mk_payments p
    JOIN mk_orders o ON o.id = p.order_id
    WHERE p.id = payment_id AND o.buyer_id = app.current_user_id()
  ));

-- Payout ledger --------------------------------------------------------------
-- The heart of the marketplace. A seller sees only its own entries, and its
-- balance is the sum of them.
CREATE POLICY mk_ledger_seller ON mk_payout_ledger
  FOR SELECT TO mk_seller
  USING (seller_id = app.current_seller_id() OR app.current_role_code() = 'mk_staff');

CREATE POLICY mk_ledger_staff ON mk_payout_ledger
  FOR SELECT TO mk_staff, mk_owner USING (true);

CREATE POLICY mk_ledger_insert ON mk_payout_ledger
  FOR INSERT TO mk_anon
  WITH CHECK (EXISTS (
    SELECT 1 FROM mk_order_items oi
    JOIN mk_orders o ON o.id = oi.order_id
    WHERE oi.id = order_item_id AND o.buyer_id = app.current_user_id()
  ));

CREATE POLICY mk_ledger_seller_insert ON mk_payout_ledger
  FOR INSERT TO mk_seller WITH CHECK (seller_id = app.current_seller_id());

CREATE POLICY mk_ledger_staff_insert ON mk_payout_ledger
  FOR INSERT TO mk_staff WITH CHECK (true);

-- Disputes -------------------------------------------------------------------
CREATE POLICY mk_disputes_buyer ON mk_disputes
  FOR SELECT TO mk_anon
  USING (EXISTS (
    SELECT 1 FROM mk_orders o WHERE o.id = order_id AND o.buyer_id = app.current_user_id()
  ));

CREATE POLICY mk_disputes_seller ON mk_disputes
  FOR SELECT TO mk_seller
  USING (EXISTS (
    SELECT 1 FROM mk_order_items oi
    WHERE oi.id = order_item_id AND oi.seller_id = app.current_seller_id()
  ));

CREATE POLICY mk_disputes_staff ON mk_disputes
  FOR SELECT TO mk_staff, mk_owner USING (true);

CREATE POLICY mk_disputes_insert ON mk_disputes
  FOR INSERT TO mk_anon
  WITH CHECK (EXISTS (
    SELECT 1 FROM mk_order_items oi
    JOIN mk_orders o ON o.id = oi.order_id
    WHERE oi.id = order_item_id AND o.buyer_id = app.current_user_id()
  ));

CREATE POLICY mk_disputes_update ON mk_disputes
  FOR UPDATE TO mk_staff, mk_owner USING (true) WITH CHECK (true);

-- Settings -------------------------------------------------------------------
CREATE POLICY mk_settings_read ON mk_site_settings
  FOR SELECT TO mk_anon, mk_seller, mk_staff, mk_owner USING (true);

CREATE POLICY mk_settings_write ON mk_site_settings
  FOR ALL TO mk_owner USING (true) WITH CHECK (true);

-- -----------------------------------------------------------------------------
-- Grants
-- -----------------------------------------------------------------------------

GRANT USAGE ON SCHEMA public, app TO app_runtime, mk_anon, mk_seller, mk_staff, mk_owner;

GRANT SELECT ON mk_sellers, mk_listings, mk_listing_images, mk_inventory, mk_site_settings
      TO mk_anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON mk_carts, mk_cart_items TO mk_anon;
GRANT SELECT, INSERT ON mk_orders, mk_order_items, mk_payments, mk_payment_allocations,
                mk_payout_ledger, mk_disputes TO mk_anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON mk_seller_sessions, mk_buyer_sessions, mk_operator_sessions
      TO mk_anon, mk_seller, mk_staff, mk_owner;

GRANT SELECT ON mk_sellers, mk_seller_members, mk_listings, mk_listing_images, mk_inventory,
                mk_order_items, mk_payout_ledger, mk_disputes, mk_site_settings TO mk_seller;
GRANT INSERT, UPDATE ON mk_listings, mk_inventory, mk_payout_ledger TO mk_seller;

GRANT SELECT ON mk_operator_members, mk_sellers, mk_seller_members, mk_buyers, mk_listings, mk_listing_images,
                mk_inventory, mk_carts, mk_cart_items, mk_orders, mk_order_items, mk_payments,
                mk_payment_allocations, mk_payout_ledger, mk_disputes, mk_site_settings TO mk_staff;
GRANT INSERT, UPDATE ON mk_payout_ledger, mk_disputes, mk_orders TO mk_staff;

GRANT SELECT, INSERT, UPDATE, DELETE ON mk_sellers, mk_seller_members, mk_buyers, mk_listings,
       mk_listing_images, mk_inventory, mk_carts, mk_cart_items, mk_orders, mk_order_items,
       mk_payments, mk_payment_allocations, mk_payout_ledger, mk_disputes, mk_site_settings
       TO mk_owner;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO
      app_runtime, mk_anon, mk_seller, mk_staff, mk_owner;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA app TO
      app_runtime, mk_anon, mk_seller, mk_staff, mk_owner;

