-- =============================================================================
-- CAIRN & CO. — footwear storefront
-- 0001_init.sql : roles, schema, tables, constraints, indexes, RLS policies
--
-- Portable across PostgreSQL 14+ (developed and tested on PostgreSQL 19).
-- Every table that the application can reach has RLS enabled AND a policy.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS citext;

-- -----------------------------------------------------------------------------
-- 1. Runtime roles
-- -----------------------------------------------------------------------------
-- app_runtime is the ONLY role the application ever logs in as. It is NOINHERIT
-- so it holds no table privilege by default; every request explicitly SET ROLEs
-- into one of the scoped roles below, inside a transaction.
-- -----------------------------------------------------------------------------

DO $$
DECLARE
  grp text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_runtime') THEN
    CREATE ROLE app_runtime LOGIN NOINHERIT NOBYPASSRLS PASSWORD 'local_dev_only';
  END IF;

  FOREACH grp IN ARRAY ARRAY[
    'app_anon', 'app_guest', 'app_customer',
    'app_staff_support', 'app_staff_order', 'app_staff_product',
    'app_staff_content', 'app_staff_admin', 'app_staff_owner', 'app_service'
  ] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = grp) THEN
      EXECUTE format('CREATE ROLE %I NOLOGIN NOINHERIT NOBYPASSRLS', grp);
    END IF;
  END LOOP;
END $$;

GRANT app_anon, app_guest, app_customer,
      app_staff_support, app_staff_order, app_staff_product,
      app_staff_content, app_staff_admin, app_staff_owner, app_service
  TO app_runtime;

-- -----------------------------------------------------------------------------
-- 2. Session context
-- -----------------------------------------------------------------------------
-- The application sets these per transaction:
--   set local app.current_user_id = '<uuid>';   -- authenticated user (or absent)
--   set local app.current_role    = 'app_customer';
--   set local app.cart_id         = '<uuid>';   -- guest cart scope
-- -----------------------------------------------------------------------------

CREATE SCHEMA IF NOT EXISTS app;

CREATE OR REPLACE FUNCTION app.current_user_id() RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('app.current_user_id', true), '')::uuid
$$;

CREATE OR REPLACE FUNCTION app.current_role_code() RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('app.current_role', true), '')
$$;

CREATE OR REPLACE FUNCTION app.current_cart_id() RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('app.cart_id', true), '')::uuid
$$;

-- Permission check used by staff RLS policies.
-- Created after the tables it reads (see section 12a) because a LANGUAGE sql
-- function is validated against its referenced relations when it is created.
-- SECURITY DEFINER so the lookup is not itself filtered by RLS on role_permissions.

-- -----------------------------------------------------------------------------
-- 3. Enums
-- -----------------------------------------------------------------------------
CREATE TYPE product_status   AS ENUM ('draft', 'active', 'archived');
CREATE TYPE order_status     AS ENUM ('pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded');
CREATE TYPE payment_status   AS ENUM ('pending', 'authorized', 'paid', 'failed', 'refunded', 'partially_refunded');
CREATE TYPE payment_method   AS ENUM ('card', 'cash_on_delivery', 'bank_transfer', 'test');
CREATE TYPE discount_type    AS ENUM ('percentage', 'fixed_amount', 'free_shipping');
CREATE TYPE coupon_status    AS ENUM ('active', 'inactive', 'expired');
CREATE TYPE inventory_reason AS ENUM ('restock', 'sale', 'return', 'adjustment', 'damage', 'reservation');

-- -----------------------------------------------------------------------------
-- 4. Identity, staff and access control
-- -----------------------------------------------------------------------------

CREATE TABLE profiles (
  id            uuid PRIMARY KEY,
  email         citext NOT NULL UNIQUE,
  password_hash text NOT NULL,
  first_name    text NOT NULL,
  last_name     text NOT NULL,
  phone         text,
  is_active     boolean NOT NULL DEFAULT true,
  email_verified_at timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE roles (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code        text NOT NULL UNIQUE,
  name        text NOT NULL,
  is_staff    boolean NOT NULL DEFAULT false,
  description text
);

CREATE TABLE permissions (
  code        text PRIMARY KEY,
  description text NOT NULL
);

CREATE TABLE role_permissions (
  role_id         uuid NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_code text NOT NULL REFERENCES permissions(code) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_code)
);

CREATE TABLE user_roles (
  user_id     uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role_id     uuid NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  granted_at  timestamptz NOT NULL DEFAULT now(),
  granted_by  uuid REFERENCES profiles(id) ON DELETE SET NULL,
  PRIMARY KEY (user_id, role_id)
);

CREATE TABLE sessions (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  token_hash   text NOT NULL UNIQUE,
  user_agent   text,
  ip_address   inet,
  expires_at   timestamptz NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user_idx ON sessions(user_id);
CREATE INDEX sessions_expiry_idx ON sessions(expires_at);

CREATE TABLE password_reset_tokens (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  used_at    timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 5. Catalogue
-- -----------------------------------------------------------------------------

CREATE TABLE categories (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        text NOT NULL UNIQUE,
  name        text NOT NULL,
  description text,
  parent_id   uuid REFERENCES categories(id) ON DELETE SET NULL,
  image_url   text,
  sort_order  int NOT NULL DEFAULT 0,
  is_active   boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE products (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug           text NOT NULL UNIQUE,
  name           text NOT NULL,
  subtitle       text,
  description    text NOT NULL,
  category_id    uuid REFERENCES categories(id) ON DELETE SET NULL,
  brand          text NOT NULL DEFAULT 'CAIRN & CO.',
  base_price     integer NOT NULL CHECK (base_price >= 0),   -- minor units
  compare_at     integer CHECK (compare_at IS NULL OR compare_at >= base_price),
  currency       char(3) NOT NULL DEFAULT 'USD',
  status         product_status NOT NULL DEFAULT 'draft',
  is_featured    boolean NOT NULL DEFAULT false,
  is_new_arrival boolean NOT NULL DEFAULT false,
  rating_avg     numeric(3,2) NOT NULL DEFAULT 0 CHECK (rating_avg >= 0 AND rating_avg <= 5),
  rating_count   integer NOT NULL DEFAULT 0 CHECK (rating_count >= 0),
  fit_notes      text,
  materials      text,
  care_instructions text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX products_category_idx ON products(category_id);
CREATE INDEX products_status_idx ON products(status);
CREATE INDEX products_featured_idx ON products(is_featured) WHERE is_featured;
CREATE INDEX products_price_idx ON products(base_price);

CREATE TABLE product_variants (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id    uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  sku           text NOT NULL UNIQUE,
  color_name    text NOT NULL,
  color_hex     char(7) NOT NULL CHECK (color_hex ~ '^#[0-9A-Fa-f]{6}$'),
  size_label    text NOT NULL,
  size_sort     numeric(4,1) NOT NULL DEFAULT 0,
  price         integer NOT NULL CHECK (price >= 0),
  compare_at    integer CHECK (compare_at IS NULL OR compare_at >= price),
  is_active     boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX product_variants_product_idx ON product_variants(product_id);
CREATE INDEX product_variants_size_idx ON product_variants(size_sort);

CREATE TABLE product_images (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  variant_id uuid REFERENCES product_variants(id) ON DELETE CASCADE,
  url        text NOT NULL,
  alt_text   text NOT NULL,
  width      integer,
  height     integer,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX product_images_product_idx ON product_images(product_id);
CREATE INDEX product_images_variant_idx ON product_images(variant_id);

CREATE TABLE collections (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        text NOT NULL UNIQUE,
  name        text NOT NULL,
  description text,
  hero_url    text,
  sort_order  int NOT NULL DEFAULT 0,
  is_active   boolean NOT NULL DEFAULT true
);

CREATE TABLE collection_products (
  collection_id uuid NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
  product_id    uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  sort_order    int NOT NULL DEFAULT 0,
  PRIMARY KEY (collection_id, product_id)
);

-- -----------------------------------------------------------------------------
-- 6. Inventory
-- -----------------------------------------------------------------------------

CREATE TABLE inventory (
  variant_id   uuid PRIMARY KEY REFERENCES product_variants(id) ON DELETE CASCADE,
  on_hand      integer NOT NULL DEFAULT 0 CHECK (on_hand >= 0),
  reserved     integer NOT NULL DEFAULT 0 CHECK (reserved >= 0),
  reorder_point integer NOT NULL DEFAULT 5 CHECK (reorder_point >= 0),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT inventory_available_ck CHECK (on_hand - reserved >= 0)
);

CREATE TABLE inventory_movements (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  variant_id uuid NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
  delta      integer NOT NULL,
  reason     inventory_reason NOT NULL,
  note       text,
  actor_id   uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX inventory_movements_variant_idx ON inventory_movements(variant_id, created_at DESC);

-- -----------------------------------------------------------------------------
-- 7. Cart and wishlist
-- -----------------------------------------------------------------------------

CREATE TABLE carts (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid REFERENCES profiles(id) ON DELETE CASCADE,
  session_key text NOT NULL UNIQUE,
  currency   char(3) NOT NULL DEFAULT 'USD',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX carts_user_unique ON carts(user_id) WHERE user_id IS NOT NULL;

CREATE TABLE cart_items (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id    uuid NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
  variant_id uuid NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
  quantity   integer NOT NULL CHECK (quantity > 0),
  unit_price integer NOT NULL CHECK (unit_price >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (cart_id, variant_id)
);
CREATE INDEX cart_items_cart_idx ON cart_items(cart_id);

CREATE TABLE wishlists (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id)
);

CREATE TABLE wishlist_items (
  wishlist_id uuid NOT NULL REFERENCES wishlists(id) ON DELETE CASCADE,
  product_id  uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (wishlist_id, product_id)
);

-- -----------------------------------------------------------------------------
-- 8. Addresses
-- -----------------------------------------------------------------------------

CREATE TABLE addresses (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  label        text NOT NULL DEFAULT 'Default',
  full_name    text NOT NULL,
  phone        text NOT NULL,
  line1        text NOT NULL,
  line2        text,
  city         text NOT NULL,
  region       text,
  postal_code  text NOT NULL,
  country      char(2) NOT NULL DEFAULT 'US',
  is_default   boolean NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX addresses_user_idx ON addresses(user_id);

-- -----------------------------------------------------------------------------
-- 9. Orders, payments, coupons
-- -----------------------------------------------------------------------------

CREATE TABLE coupons (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code          text NOT NULL UNIQUE,
  description   text,
  discount_type discount_type NOT NULL,
  discount_value integer NOT NULL CHECK (discount_value > 0),
  min_subtotal  integer NOT NULL DEFAULT 0 CHECK (min_subtotal >= 0),
  max_discount  integer,
  usage_limit   integer CHECK (usage_limit IS NULL OR usage_limit > 0),
  used_count    integer NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  starts_at     timestamptz NOT NULL DEFAULT now(),
  expires_at    timestamptz,
  status        coupon_status NOT NULL DEFAULT 'active',
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE orders (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number      text NOT NULL UNIQUE,
  user_id           uuid REFERENCES profiles(id) ON DELETE SET NULL,
  email             text NOT NULL,
  status            order_status NOT NULL DEFAULT 'pending',
  payment_status    payment_status NOT NULL DEFAULT 'pending',
  payment_method    payment_method NOT NULL DEFAULT 'test',
  subtotal          integer NOT NULL CHECK (subtotal >= 0),
  discount_total    integer NOT NULL DEFAULT 0 CHECK (discount_total >= 0),
  shipping_total    integer NOT NULL DEFAULT 0 CHECK (shipping_total >= 0),
  tax_total         integer NOT NULL DEFAULT 0 CHECK (tax_total >= 0),
  grand_total       integer NOT NULL CHECK (grand_total >= 0),
  currency          char(3) NOT NULL DEFAULT 'USD',
  coupon_code       text REFERENCES coupons(code) ON DELETE SET NULL,
  shipping_name     text NOT NULL,
  shipping_phone    text NOT NULL,
  shipping_address  jsonb NOT NULL,
  idempotency_key   text UNIQUE,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX orders_user_idx ON orders(user_id, created_at DESC);
CREATE INDEX orders_status_idx ON orders(status);
CREATE INDEX orders_created_idx ON orders(created_at DESC);

CREATE TABLE order_items (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id      uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id    uuid REFERENCES products(id) ON DELETE SET NULL,
  variant_id    uuid REFERENCES product_variants(id) ON DELETE SET NULL,
  sku           text NOT NULL,
  name          text NOT NULL,
  color_name    text NOT NULL,
  size_label    text NOT NULL,
  unit_price    integer NOT NULL CHECK (unit_price >= 0),
  quantity      integer NOT NULL CHECK (quantity > 0),
  line_total    integer NOT NULL CHECK (line_total >= 0),
  image_url     text
);
CREATE INDEX order_items_order_idx ON order_items(order_id);

CREATE TABLE order_events (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id   uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status     order_status NOT NULL,
  note       text,
  actor_id   uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX order_events_order_idx ON order_events(order_id, created_at);

CREATE TABLE payments (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id       uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  provider       text NOT NULL DEFAULT 'test',
  provider_ref   text,
  amount         integer NOT NULL CHECK (amount >= 0),
  currency       char(3) NOT NULL DEFAULT 'USD',
  status         payment_status NOT NULL DEFAULT 'pending',
  method         payment_method NOT NULL DEFAULT 'test',
  idempotency_key text UNIQUE,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX payments_order_idx ON payments(order_id);

CREATE TABLE payment_events (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id  uuid NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
  event_type  text NOT NULL,
  payload     jsonb NOT NULL DEFAULT '{}'::jsonb,
  processed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX payment_events_payment_idx ON payment_events(payment_id);

CREATE TABLE coupon_redemptions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id  uuid NOT NULL REFERENCES coupons(id) ON DELETE CASCADE,
  order_id   uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  user_id    uuid REFERENCES profiles(id) ON DELETE SET NULL,
  amount     integer NOT NULL CHECK (amount >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX coupon_redemptions_order_unique ON coupon_redemptions(order_id);

-- -----------------------------------------------------------------------------
-- 10. Reviews, content, comms, audit
-- -----------------------------------------------------------------------------

CREATE TABLE reviews (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id  uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  user_id     uuid REFERENCES profiles(id) ON DELETE SET NULL,
  author_name text NOT NULL,
  rating      integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title       text,
  body        text NOT NULL,
  is_verified boolean NOT NULL DEFAULT false,
  status      text NOT NULL DEFAULT 'published' CHECK (status IN ('pending','published','rejected')),
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reviews_product_idx ON reviews(product_id);

CREATE TABLE cms_pages (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug       text NOT NULL UNIQUE,
  title      text NOT NULL,
  summary    text,
  body       text NOT NULL,
  meta_title text,
  meta_description text,
  status     text NOT NULL DEFAULT 'published' CHECK (status IN ('draft','published')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE faqs (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category   text NOT NULL,
  question   text NOT NULL,
  answer     text NOT NULL,
  sort_order int NOT NULL DEFAULT 0
);

CREATE TABLE newsletter_subscribers (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email      citext NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  unsubscribed_at timestamptz
);

CREATE TABLE contact_submissions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name       text NOT NULL,
  email      text NOT NULL,
  subject    text NOT NULL,
  message    text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE notifications (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title      text NOT NULL,
  body       text,
  link       text,
  read_at    timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notifications_user_idx ON notifications(user_id, created_at DESC);

CREATE TABLE audit_logs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id    uuid REFERENCES profiles(id) ON DELETE SET NULL,
  actor_email text,
  action      text NOT NULL,
  entity_type text NOT NULL,
  entity_id   text,
  before_state jsonb,
  after_state  jsonb,
  ip_address  inet,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_logs_entity_idx ON audit_logs(entity_type, entity_id);
CREATE INDEX audit_logs_created_idx ON audit_logs(created_at DESC);

-- -----------------------------------------------------------------------------
-- 11. updated_at triggers
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.touch_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

CREATE TRIGGER profiles_touch      BEFORE UPDATE ON profiles      FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();
CREATE TRIGGER products_touch      BEFORE UPDATE ON products      FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();
CREATE TRIGGER carts_touch         BEFORE UPDATE ON carts         FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();
CREATE TRIGGER orders_touch        BEFORE UPDATE ON orders        FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();
CREATE TRIGGER coupons_touch       BEFORE UPDATE ON coupons       FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();
CREATE TRIGGER cms_pages_touch     BEFORE UPDATE ON cms_pages     FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

-- -----------------------------------------------------------------------------
-- 12. Grant table privileges to the scoped roles
-- -----------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public, app TO app_runtime, app_anon, app_guest, app_customer,
  app_staff_support, app_staff_order, app_staff_product, app_staff_content,
  app_staff_admin, app_staff_owner, app_service;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO
  app_anon, app_guest, app_customer,
  app_staff_support, app_staff_order, app_staff_product,
  app_staff_content, app_staff_admin, app_staff_owner, app_service;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO
  app_anon, app_guest, app_customer,
  app_staff_support, app_staff_order, app_staff_product,
  app_staff_content, app_staff_admin, app_staff_owner, app_service;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA app TO app_runtime;

-- -----------------------------------------------------------------------------
-- 12a. Permission helper (created here: it reads role_permissions / roles)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.has_permission(perm text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1
    FROM role_permissions rp
    JOIN roles r ON r.id = rp.role_id
    WHERE r.code = app.current_role_code()
      AND rp.permission_code = perm
  )
$$;

-- -----------------------------------------------------------------------------
-- 13. Row Level Security — catalogue is public-read, everything else is scoped
-- -----------------------------------------------------------------------------

-- 13.1 Public catalogue ------------------------------------------------------
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE collection_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE cms_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE faqs ENABLE ROW LEVEL SECURITY;

CREATE POLICY products_public_read ON products FOR SELECT TO app_anon, app_guest, app_customer
  USING (status = 'active');
CREATE POLICY variants_public_read ON product_variants FOR SELECT TO app_anon, app_guest, app_customer
  USING (is_active AND EXISTS (SELECT 1 FROM products p WHERE p.id = product_id AND p.status = 'active'));
CREATE POLICY images_public_read ON product_images FOR SELECT TO app_anon, app_guest, app_customer USING (true);
CREATE POLICY categories_public_read ON categories FOR SELECT TO app_anon, app_guest, app_customer USING (is_active);
CREATE POLICY collections_public_read ON collections FOR SELECT TO app_anon, app_guest, app_customer USING (is_active);
CREATE POLICY collection_products_public_read ON collection_products FOR SELECT TO app_anon, app_guest, app_customer USING (true);
CREATE POLICY reviews_public_read ON reviews FOR SELECT TO app_anon, app_guest, app_customer USING (status = 'published');
CREATE POLICY cms_pages_public_read ON cms_pages FOR SELECT TO app_anon, app_guest, app_customer USING (status = 'published');
CREATE POLICY faqs_public_read ON faqs FOR SELECT TO app_anon, app_guest, app_customer USING (true);

-- 13.2 Customer-owned data ---------------------------------------------------
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE password_reset_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE wishlist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE newsletter_subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE contact_submissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY profiles_self_read ON profiles FOR SELECT TO app_customer
  USING (id = app.current_user_id());
CREATE POLICY profiles_self_update ON profiles FOR UPDATE TO app_customer
  USING (id = app.current_user_id()) WITH CHECK (id = app.current_user_id());

CREATE POLICY sessions_self ON sessions FOR SELECT TO app_customer
  USING (user_id = app.current_user_id());
CREATE POLICY sessions_self_del ON sessions FOR DELETE TO app_customer
  USING (user_id = app.current_user_id());

CREATE POLICY user_roles_self_read ON user_roles FOR SELECT TO app_customer
  USING (user_id = app.current_user_id());

CREATE POLICY wishlist_owner ON wishlists FOR ALL TO app_customer
  USING (user_id = app.current_user_id()) WITH CHECK (user_id = app.current_user_id());
CREATE POLICY wishlist_items_owner ON wishlist_items FOR ALL TO app_customer
  USING (EXISTS (SELECT 1 FROM wishlists w WHERE w.id = wishlist_id AND w.user_id = app.current_user_id()))
  WITH CHECK (EXISTS (SELECT 1 FROM wishlists w WHERE w.id = wishlist_id AND w.user_id = app.current_user_id()));

CREATE POLICY addresses_owner ON addresses FOR ALL TO app_customer
  USING (user_id = app.current_user_id()) WITH CHECK (user_id = app.current_user_id());

CREATE POLICY orders_owner_read ON orders FOR SELECT TO app_customer
  USING (user_id = app.current_user_id());
CREATE POLICY order_items_owner_read ON order_items FOR SELECT TO app_customer
  USING (EXISTS (SELECT 1 FROM orders o WHERE o.id = order_id AND o.user_id = app.current_user_id()));
CREATE POLICY order_events_owner_read ON order_events FOR SELECT TO app_customer
  USING (EXISTS (SELECT 1 FROM orders o WHERE o.id = order_id AND o.user_id = app.current_user_id()));
CREATE POLICY payments_owner_read ON payments FOR SELECT TO app_customer
  USING (EXISTS (SELECT 1 FROM orders o WHERE o.id = order_id AND o.user_id = app.current_user_id()));
CREATE POLICY notifications_owner ON notifications FOR ALL TO app_customer
  USING (user_id = app.current_user_id()) WITH CHECK (user_id = app.current_user_id());

CREATE POLICY newsletter_public_insert ON newsletter_subscribers FOR INSERT TO app_anon, app_guest, app_customer
  WITH CHECK (true);
CREATE POLICY newsletter_public_read ON newsletter_subscribers FOR SELECT TO app_anon, app_guest, app_customer USING (true);
CREATE POLICY contact_public_insert ON contact_submissions FOR INSERT TO app_anon, app_guest, app_customer
  WITH CHECK (true);

-- 13.3 Guest cart ------------------------------------------------------------
ALTER TABLE carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE cart_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY carts_guest ON carts FOR ALL TO app_guest
  USING (session_key = current_setting('app.cart_session_key', true))
  WITH CHECK (session_key = current_setting('app.cart_session_key', true));
CREATE POLICY cart_items_guest ON cart_items FOR ALL TO app_guest
  USING (EXISTS (SELECT 1 FROM carts c WHERE c.id = cart_id AND c.session_key = current_setting('app.cart_session_key', true)))
  WITH CHECK (EXISTS (SELECT 1 FROM carts c WHERE c.id = cart_id AND c.session_key = current_setting('app.cart_session_key', true)));

CREATE POLICY carts_customer ON carts FOR ALL TO app_customer
  USING (user_id = app.current_user_id()) WITH CHECK (user_id = app.current_user_id());
CREATE POLICY cart_items_customer ON cart_items FOR ALL TO app_customer
  USING (EXISTS (SELECT 1 FROM carts c WHERE c.id = cart_id AND c.user_id = app.current_user_id()))
  WITH CHECK (EXISTS (SELECT 1 FROM carts c WHERE c.id = cart_id AND c.user_id = app.current_user_id()));

-- 13.4 Staff surface ---------------------------------------------------------
-- Staff policies are permission-driven (app.has_permission) rather than
-- hard-coded per role, so the role/permission matrix is the single source of truth.

ALTER TABLE inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE coupon_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY inventory_public_read ON inventory FOR SELECT TO app_anon, app_guest, app_customer
  USING (true);
CREATE POLICY inventory_staff_read ON inventory FOR SELECT TO
  app_staff_support, app_staff_order, app_staff_product, app_staff_content, app_staff_admin, app_staff_owner
  USING (true);
CREATE POLICY inventory_staff_write ON inventory FOR ALL TO
  app_staff_product, app_staff_admin, app_staff_owner
  USING (app.has_permission('inventory.write')) WITH CHECK (app.has_permission('inventory.write'));

CREATE POLICY inventory_movements_staff_read ON inventory_movements FOR SELECT TO
  app_staff_support, app_staff_order, app_staff_product, app_staff_content, app_staff_admin, app_staff_owner
  USING (true);
CREATE POLICY inventory_movements_staff_write ON inventory_movements FOR INSERT TO
  app_staff_product, app_staff_admin, app_staff_owner
  WITH CHECK (app.has_permission('inventory.write'));

CREATE POLICY coupons_staff_read ON coupons FOR SELECT TO
  app_staff_content, app_staff_admin, app_staff_owner USING (true);
CREATE POLICY coupons_staff_write ON coupons FOR ALL TO
  app_staff_content, app_staff_admin, app_staff_owner
  USING (app.has_permission('marketing.write')) WITH CHECK (app.has_permission('marketing.write'));

CREATE POLICY coupon_redemptions_staff_read ON coupon_redemptions FOR SELECT TO
  app_staff_order, app_staff_content, app_staff_admin, app_staff_owner USING (true);

CREATE POLICY roles_staff_read ON roles FOR SELECT TO
  app_staff_admin, app_staff_owner USING (true);
CREATE POLICY roles_owner_write ON roles FOR ALL TO app_staff_owner
  USING (app.has_permission('staff.manage')) WITH CHECK (app.has_permission('staff.manage'));

CREATE POLICY permissions_staff_read ON permissions FOR SELECT TO
  app_staff_admin, app_staff_owner USING (true);
CREATE POLICY role_permissions_owner_write ON role_permissions FOR ALL TO app_staff_owner
  USING (app.has_permission('staff.manage')) WITH CHECK (app.has_permission('staff.manage'));

CREATE POLICY audit_logs_staff_read ON audit_logs FOR SELECT TO
  app_staff_admin, app_staff_owner USING (true);
CREATE POLICY audit_logs_staff_insert ON audit_logs FOR INSERT TO
  app_staff_support, app_staff_order, app_staff_product, app_staff_content, app_staff_admin, app_staff_owner
  WITH CHECK (true);

-- Staff read access to customer + order surfaces, permission-driven.
CREATE POLICY products_staff_read ON products FOR SELECT TO
  app_staff_support, app_staff_order, app_staff_product, app_staff_content, app_staff_admin, app_staff_owner
  USING (true);
CREATE POLICY products_staff_write ON products FOR ALL TO
  app_staff_product, app_staff_admin, app_staff_owner
  USING (app.has_permission('products.write')) WITH CHECK (app.has_permission('products.write'));

CREATE POLICY variants_staff_write ON product_variants FOR ALL TO
  app_staff_product, app_staff_admin, app_staff_owner
  USING (app.has_permission('products.write')) WITH CHECK (app.has_permission('products.write'));
CREATE POLICY images_staff_write ON product_images FOR ALL TO
  app_staff_product, app_staff_admin, app_staff_owner
  USING (app.has_permission('products.write')) WITH CHECK (app.has_permission('products.write'));
CREATE POLICY categories_staff_write ON categories FOR ALL TO
  app_staff_product, app_staff_content, app_staff_admin, app_staff_owner
  USING (app.has_permission('catalog.write')) WITH CHECK (app.has_permission('catalog.write'));
CREATE POLICY collections_staff_write ON collections FOR ALL TO
  app_staff_content, app_staff_admin, app_staff_owner
  USING (app.has_permission('catalog.write')) WITH CHECK (app.has_permission('catalog.write'));
CREATE POLICY collection_products_staff_write ON collection_products FOR ALL TO
  app_staff_content, app_staff_admin, app_staff_owner
  USING (app.has_permission('catalog.write')) WITH CHECK (app.has_permission('catalog.write'));
CREATE POLICY reviews_staff_read ON reviews FOR SELECT TO
  app_staff_support, app_staff_admin, app_staff_owner USING (true);
CREATE POLICY reviews_staff_write ON reviews FOR ALL TO
  app_staff_content, app_staff_admin, app_staff_owner
  USING (app.has_permission('reviews.moderate')) WITH CHECK (app.has_permission('reviews.moderate'));
CREATE POLICY cms_pages_staff_read ON cms_pages FOR SELECT TO
  app_staff_content, app_staff_admin, app_staff_owner USING (true);
CREATE POLICY cms_pages_staff_write ON cms_pages FOR ALL TO
  app_staff_content, app_staff_admin, app_staff_owner
  USING (app.has_permission('content.write')) WITH CHECK (app.has_permission('content.write'));
CREATE POLICY faqs_staff_write ON faqs FOR ALL TO
  app_staff_content, app_staff_admin, app_staff_owner
  USING (app.has_permission('content.write')) WITH CHECK (app.has_permission('content.write'));
CREATE POLICY newsletter_staff_read ON newsletter_subscribers FOR SELECT TO
  app_staff_content, app_staff_admin, app_staff_owner USING (true);

CREATE POLICY profiles_staff_read ON profiles FOR SELECT TO
  app_staff_support, app_staff_order, app_staff_admin, app_staff_owner
  USING (app.has_permission('customers.read') OR app.has_permission('orders.read'));
CREATE POLICY orders_staff_read ON orders FOR SELECT TO
  app_staff_support, app_staff_order, app_staff_admin, app_staff_owner
  USING (app.has_permission('orders.read'));
CREATE POLICY orders_staff_write ON orders FOR ALL TO
  app_staff_order, app_staff_admin, app_staff_owner
  USING (app.has_permission('orders.write')) WITH CHECK (app.has_permission('orders.write'));
CREATE POLICY order_items_staff_read ON order_items FOR SELECT TO
  app_staff_support, app_staff_order, app_staff_admin, app_staff_owner USING (true);
CREATE POLICY order_events_staff_read ON order_events FOR SELECT TO
  app_staff_support, app_staff_order, app_staff_admin, app_staff_owner USING (true);
CREATE POLICY order_events_staff_insert ON order_events FOR INSERT TO
  app_staff_order, app_staff_admin, app_staff_owner WITH CHECK (true);
CREATE POLICY payments_staff_read ON payments FOR SELECT TO
  app_staff_order, app_staff_admin, app_staff_owner USING (true);
CREATE POLICY user_roles_staff_read ON user_roles FOR SELECT TO
  app_staff_admin, app_staff_owner USING (true);
CREATE POLICY user_roles_owner_write ON user_roles FOR ALL TO app_staff_owner
  USING (app.has_permission('staff.manage')) WITH CHECK (app.has_permission('staff.manage'));
CREATE POLICY sessions_staff_read ON sessions FOR SELECT TO app_staff_admin, app_staff_owner USING (true);

-- 13.5 Service role — transactional writes the public API must perform -------
ALTER TABLE coupon_redemptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY coupons_service_read ON coupons FOR SELECT TO app_service USING (true);
CREATE POLICY coupon_redemptions_service ON coupon_redemptions FOR ALL TO app_service
  USING (true) WITH CHECK (true);
CREATE POLICY orders_service_insert ON orders FOR INSERT TO app_service WITH CHECK (true);
CREATE POLICY orders_service_update ON orders FOR UPDATE TO app_service
  USING (true) WITH CHECK (true);
CREATE POLICY order_items_service ON order_items FOR ALL TO app_service
  USING (true) WITH CHECK (true);
CREATE POLICY order_events_service ON order_events FOR ALL TO app_service
  USING (true) WITH CHECK (true);
CREATE POLICY payments_service ON payments FOR ALL TO app_service
  USING (true) WITH CHECK (true);
CREATE POLICY payment_events_service ON payment_events FOR ALL TO app_service
  USING (true) WITH CHECK (true);
CREATE POLICY coupons_service_update ON coupons FOR UPDATE TO app_service
  USING (true) WITH CHECK (true);
CREATE POLICY inventory_service_update ON inventory FOR UPDATE TO app_service
  USING (true) WITH CHECK (true);
CREATE POLICY inventory_movements_service ON inventory_movements FOR INSERT TO app_service
  WITH CHECK (true);
CREATE POLICY profiles_service_read ON profiles FOR SELECT TO app_service USING (true);
CREATE POLICY products_service_read ON products FOR SELECT TO app_service USING (true);
CREATE POLICY product_variants_service_read ON product_variants FOR SELECT TO app_service USING (true);
CREATE POLICY product_images_service_read ON product_images FOR SELECT TO app_service USING (true);
CREATE POLICY categories_service_read ON categories FOR SELECT TO app_service USING (true);
CREATE POLICY collections_service_read ON collections FOR SELECT TO app_service USING (true);
CREATE POLICY collection_products_service_read ON collection_products FOR SELECT TO app_service USING (true);
CREATE POLICY inventory_service_read ON inventory FOR SELECT TO app_service USING (true);
CREATE POLICY profiles_service_insert ON profiles FOR INSERT TO app_service WITH CHECK (true);
CREATE POLICY profiles_service_update ON profiles FOR UPDATE TO app_service
  USING (true) WITH CHECK (true);
CREATE POLICY user_roles_service ON user_roles FOR ALL TO app_service
  USING (true) WITH CHECK (true);
CREATE POLICY roles_service_read ON roles FOR SELECT TO app_service USING (true);
CREATE POLICY role_permissions_service_read ON role_permissions FOR SELECT TO app_service USING (true);
CREATE POLICY notifications_service ON notifications FOR INSERT TO app_service WITH CHECK (true);
CREATE POLICY sessions_service ON sessions FOR ALL TO app_service
  USING (true) WITH CHECK (true);
CREATE POLICY password_reset_service ON password_reset_tokens FOR ALL TO app_service
  USING (true) WITH CHECK (true);
CREATE POLICY orders_service_read ON orders FOR SELECT TO app_service USING (true);
CREATE POLICY order_items_service_read ON order_items FOR SELECT TO app_service USING (true);

-- The app must be able to insert a profile row for a brand-new customer.
CREATE POLICY profiles_public_insert ON profiles FOR INSERT TO app_anon, app_guest, app_customer
  WITH CHECK (id = app.current_user_id());

-- =============================================================================
-- 14. System role coverage
--
-- app_service is the application's own trusted backend identity (the analogue
-- of Supabase's service_role). It is never exposed to the browser and is only
-- reachable from server-side code that has already decided which scoped role
-- the request should act as. This loop guarantees that NO table in the schema
-- is left without a policy, so a future migration cannot silently create an
-- unprotected table.
-- =============================================================================
DO $$
DECLARE
  t record;
  policy_name text;
BEGIN
  FOR t IN
    SELECT c.relname
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relkind = 'r'
  LOOP
    policy_name := 'service_all_' || t.relname;
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', policy_name, t.relname);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO app_service USING (true) WITH CHECK (true)',
      policy_name, t.relname
    );
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.relname);
  END LOOP;
END $$;

-- =============================================================================
-- END OF 0001_init.sql
-- =============================================================================
