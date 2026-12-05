-- =============================================================================
-- Scenario B — "Build a premium restaurant website."
-- Archetype 5 (Restaurant & hospitality) with Archetype 13 (Online booking).
-- Explicitly NOT modelled: products, variants, cart, checkout, orders,
-- inventory, coupons, shipping, payments, gift cards, deposits.
--
-- A restaurant has three things and no fourth: a MENU (content), RESERVATIONS
-- (time-bound capacity) and a GUEST BOOK (personal data). There is no product
-- model, so there is nothing to add to a cart and nothing to pay for. The
-- acceptance test asserts the absence of every commerce table.
--
-- Two secrets guard the guest book:
--   * `reference`   — the public reference a guest reads over the phone.
--   * `cancel_token` — issued with the booking; carries the authority to
--                      cancel it.
-- Both are published per request as `app.session_key`, and the row policies
-- match on them, so a direct table read by the public role returns nothing.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Runtime roles
-- Roles are cluster-wide in PostgreSQL, so each scenario app owns a distinct
-- namespace (rest_*) and the five workspaces share one local cluster safely.
-- -----------------------------------------------------------------------------

DO $$
DECLARE
  grp text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_runtime') THEN
    CREATE ROLE app_runtime LOGIN NOINHERIT NOBYPASSRLS PASSWORD 'local_dev_only';
  END IF;

  FOREACH grp IN ARRAY ARRAY['rest_anon', 'rest_staff', 'rest_owner'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = grp) THEN
      EXECUTE format('CREATE ROLE %I NOLOGIN NOINHERIT NOBYPASSRLS', grp);
    END IF;
  END LOOP;
END $$;

GRANT rest_anon, rest_staff, rest_owner TO app_runtime;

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
-- 2. Tables
-- -----------------------------------------------------------------------------

CREATE TABLE rest_staff (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  display_name  text NOT NULL,
  role          text NOT NULL DEFAULT 'host' CHECK (role IN ('owner', 'manager', 'host')),
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE rest_sessions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id   uuid NOT NULL REFERENCES rest_staff(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE rest_menu_sections (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  description text NOT NULL DEFAULT '',
  position    int NOT NULL DEFAULT 0
);

CREATE TABLE rest_menu_items (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id   uuid NOT NULL REFERENCES rest_menu_sections(id) ON DELETE CASCADE,
  slug         text NOT NULL UNIQUE,
  name         text NOT NULL,
  description  text NOT NULL,
  -- A dish may have no price. The tasting menu is sold as one fixed menu at
  -- the table, and some dishes are only ever served as part of it, so a null
  -- price is a legitimate state rather than missing data.
  price_cents  int CHECK (price_cents IS NULL OR price_cents >= 0),
  allergens    text[] NOT NULL DEFAULT '{}',
  dietary_tags text[] NOT NULL DEFAULT '{}',
  seed         text NOT NULL,
  position     int NOT NULL DEFAULT 0
);

-- Availability is its own table so staff can mark a dish sold out for one
-- service date WITHOUT editing the dish record. The dish is unchanged; only
-- this table says whether it is on tonight.
CREATE TABLE rest_dish_availability (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  menu_item_id uuid NOT NULL REFERENCES rest_menu_items(id) ON DELETE CASCADE,
  service_date date NOT NULL,
  status       text NOT NULL DEFAULT 'available'
               CHECK (status IN ('available', 'sold_out', 'pre_order_only')),
  note         text NOT NULL DEFAULT '',
  UNIQUE (menu_item_id, service_date)
);

CREATE TABLE rest_service_slots (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_date date NOT NULL,
  starts_at    time NOT NULL,
  capacity     int NOT NULL CHECK (capacity > 0),
  booked       int NOT NULL DEFAULT 0 CHECK (booked >= 0),
  status       text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  UNIQUE (service_date, starts_at)
);

CREATE TABLE rest_reservations (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference     text NOT NULL UNIQUE,
  -- A second secret, issued with the booking. The reference alone lets a
  -- guest READ their booking; this one carries the authority to CANCEL it.
  cancel_token  text NOT NULL,
  service_date  date NOT NULL,
  slot_id       uuid NOT NULL REFERENCES rest_service_slots(id),
  party_size    int NOT NULL CHECK (party_size BETWEEN 1 AND 12),
  name          text NOT NULL,
  email         text NOT NULL,
  phone         text NOT NULL DEFAULT '',
  notes         text NOT NULL DEFAULT '',
  allergy_notes text NOT NULL DEFAULT '',
  status        text NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending', 'confirmed', 'seated', 'completed', 'cancelled', 'no_show')),
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- The status history. Every transition writes one row, so the book can be
-- reconstructed after the fact.
CREATE TABLE rest_reservation_events (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reservation_id uuid NOT NULL REFERENCES rest_reservations(id) ON DELETE CASCADE,
  from_status    text,
  to_status      text NOT NULL,
  note           text NOT NULL DEFAULT '',
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE rest_site_settings (
  key   text PRIMARY KEY,
  value text NOT NULL
);

CREATE INDEX rest_menu_items_section_idx ON rest_menu_items (section_id, position);
CREATE INDEX rest_dish_availability_date_idx ON rest_dish_availability (service_date);
CREATE INDEX rest_service_slots_date_idx ON rest_service_slots (service_date, starts_at);
CREATE INDEX rest_reservations_date_idx ON rest_reservations (service_date);
CREATE INDEX rest_reservations_slot_idx ON rest_reservations (slot_id);
CREATE INDEX rest_reservation_events_reservation_idx ON rest_reservation_events (reservation_id, created_at);
CREATE INDEX rest_sessions_token_idx ON rest_sessions (token_hash);

-- -----------------------------------------------------------------------------
-- 3. Row level security
-- The policies are the boundary — the admin UI is not.
-- -----------------------------------------------------------------------------

ALTER TABLE rest_staff            ENABLE ROW LEVEL SECURITY;
ALTER TABLE rest_sessions          ENABLE ROW LEVEL SECURITY;
ALTER TABLE rest_menu_sections     ENABLE ROW LEVEL SECURITY;
ALTER TABLE rest_menu_items        ENABLE ROW LEVEL SECURITY;
ALTER TABLE rest_dish_availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE rest_service_slots     ENABLE ROW LEVEL SECURITY;
ALTER TABLE rest_reservations      ENABLE ROW LEVEL SECURITY;
ALTER TABLE rest_reservation_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE rest_site_settings     ENABLE ROW LEVEL SECURITY;

-- Staff and sessions ---------------------------------------------------------

CREATE POLICY rest_staff_select ON rest_staff
  FOR SELECT TO rest_staff, rest_owner
  USING (id = app.current_user_id() OR app.current_role_code() = 'rest_owner');

CREATE POLICY rest_staff_write ON rest_staff
  FOR ALL TO rest_owner USING (true) WITH CHECK (true);

-- A session row is looked up by the SHA-256 hash of the cookie token, which
-- the request publishes as `app.session_key`. Nothing else can read it.
CREATE POLICY rest_sessions_token_read ON rest_sessions
  FOR SELECT TO rest_anon, rest_staff, rest_owner
  USING (token_hash = nullif(current_setting('app.session_key', true), ''));

CREATE POLICY rest_sessions_insert ON rest_sessions
  FOR INSERT TO rest_anon, rest_staff, rest_owner WITH CHECK (true);

CREATE POLICY rest_sessions_delete ON rest_sessions
  FOR DELETE TO rest_anon, rest_staff, rest_owner
  USING (token_hash = nullif(current_setting('app.session_key', true), ''));

-- The menu -------------------------------------------------------------------

CREATE POLICY rest_sections_public_read ON rest_menu_sections
  FOR SELECT TO rest_anon, rest_staff, rest_owner USING (true);

-- The public menu omits a dish that is sold out for the service date the
-- request published as `app.service_date`. The rule lives here, in the
-- database, not in a WHERE clause the application might forget.
CREATE POLICY rest_menu_items_public_read ON rest_menu_items
  FOR SELECT TO rest_anon
  USING (
    NOT EXISTS (
      SELECT 1
      FROM rest_dish_availability a
      WHERE a.menu_item_id = rest_menu_items.id
        AND a.service_date = nullif(current_setting('app.service_date', true), '')::date
        AND a.status = 'sold_out'
    )
  );

-- Staff see every dish, sold out or not.
CREATE POLICY rest_menu_items_staff_read ON rest_menu_items
  FOR SELECT TO rest_staff, rest_owner USING (true);

-- The public sees availability for the published service date only.
CREATE POLICY rest_availability_public_read ON rest_dish_availability
  FOR SELECT TO rest_anon
  USING (service_date = nullif(current_setting('app.service_date', true), '')::date);

CREATE POLICY rest_availability_staff_all ON rest_dish_availability
  FOR ALL TO rest_staff, rest_owner USING (true) WITH CHECK (true);

-- Service slots --------------------------------------------------------------

CREATE POLICY rest_slots_public_read ON rest_service_slots
  FOR SELECT TO rest_anon USING (true);

CREATE POLICY rest_slots_staff_all ON rest_service_slots
  FOR ALL TO rest_staff, rest_owner USING (true) WITH CHECK (true);

-- The guest book -------------------------------------------------------------
-- The public may read exactly the booking whose reference (or cancel token)
-- this request published as `app.session_key`. A bulk read by the anonymous
-- role therefore returns zero rows, not a page of guest names.

CREATE POLICY rest_reservations_public_lookup ON rest_reservations
  FOR SELECT TO rest_anon
  USING (reference = nullif(current_setting('app.session_key', true), ''));

CREATE POLICY rest_reservations_public_cancel ON rest_reservations
  FOR SELECT TO rest_anon
  USING (cancel_token = nullif(current_setting('app.session_key', true), ''));

-- A new booking may only be written under a reference this request holds.
CREATE POLICY rest_reservations_public_insert ON rest_reservations
  FOR INSERT TO rest_anon
  WITH CHECK (reference = nullif(current_setting('app.session_key', true), ''));

-- The public may only move the status, and only on a booking it holds the
-- cancel token for. The column level grant below limits it to `status`, so a
-- guest cannot quietly enlarge their own party.
CREATE POLICY rest_reservations_public_update ON rest_reservations
  FOR UPDATE TO rest_anon
  USING (cancel_token = nullif(current_setting('app.session_key', true), ''))
  WITH CHECK (cancel_token = nullif(current_setting('app.session_key', true), ''));

CREATE POLICY rest_reservations_staff_read ON rest_reservations
  FOR SELECT TO rest_staff, rest_owner USING (true);

CREATE POLICY rest_reservations_staff_update ON rest_reservations
  FOR UPDATE TO rest_staff, rest_owner USING (true) WITH CHECK (true);

-- Reservation events ---------------------------------------------------------

CREATE POLICY rest_events_public_insert ON rest_reservation_events
  FOR INSERT TO rest_anon
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM rest_reservations r
      WHERE r.id = rest_reservation_events.reservation_id
        AND (
          r.reference = nullif(current_setting('app.session_key', true), '')
          OR r.cancel_token = nullif(current_setting('app.session_key', true), '')
        )
    )
  );

CREATE POLICY rest_events_staff_read ON rest_reservation_events
  FOR SELECT TO rest_staff, rest_owner USING (true);

CREATE POLICY rest_events_staff_insert ON rest_reservation_events
  FOR INSERT TO rest_staff, rest_owner WITH CHECK (true);

-- Site settings --------------------------------------------------------------

CREATE POLICY rest_settings_read ON rest_site_settings
  FOR SELECT TO rest_anon, rest_staff, rest_owner USING (true);

CREATE POLICY rest_settings_write ON rest_site_settings
  FOR ALL TO rest_owner USING (true) WITH CHECK (true);

-- -----------------------------------------------------------------------------
-- 4. Privileged functions
-- These carry the two operations the public role must not be able to perform
-- directly: taking a table out of a slot's capacity, and reading a password
-- hash. Both are SECURITY DEFINER with a pinned search_path, and both are
-- reachable only through EXECUTE.
-- -----------------------------------------------------------------------------

-- Claim capacity for a party.
--
-- This is the whole double-booking story, and it is one statement on purpose.
-- The UPDATE takes a row lock on the slot, so two guests racing for the last
-- table serialise here; the second one re-evaluates `booked + party_size <=
-- capacity` against the value the first one just wrote and loses. The public
-- role never gets UPDATE on rest_service_slots, so this function is the only
-- way the counter moves.
CREATE OR REPLACE FUNCTION app.claim_slot(p_slot_id uuid, p_party_size int, p_service_date date)
RETURNS TABLE (
  out_service_date date,
  out_starts_at    time,
  out_capacity     int,
  out_booked       int
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_slot rest_service_slots%ROWTYPE;
BEGIN
  UPDATE rest_service_slots
     SET booked = booked + p_party_size
   WHERE id = p_slot_id
     AND service_date = p_service_date
     AND status = 'open'
     AND booked + p_party_size <= capacity
  RETURNING * INTO v_slot;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  out_service_date := v_slot.service_date;
  out_starts_at    := v_slot.starts_at;
  out_capacity     := v_slot.capacity;
  out_booked       := v_slot.booked;
  RETURN NEXT;
END $$;

-- Give capacity back when a booking is cancelled. Returns the new booked
-- count, or -1 when the slot could not be released.
CREATE OR REPLACE FUNCTION app.release_slot(p_slot_id uuid, p_party_size int)
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_booked int;
BEGIN
  UPDATE rest_service_slots
     SET booked = booked - p_party_size
   WHERE id = p_slot_id
     AND booked >= p_party_size
  RETURNING booked INTO v_booked;

  IF NOT FOUND THEN
    RETURN -1;
  END IF;

  RETURN v_booked;
END $$;

-- Sign-in lookup. The staff table holds password hashes, so it is not
-- readable through the staff role's own SELECT policies. This function
-- exposes exactly one row to the sign-in path and nothing else.
CREATE OR REPLACE FUNCTION app.authenticate_staff(p_email text)
RETURNS TABLE (
  id            uuid,
  email         text,
  password_hash text,
  display_name  text,
  role          text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT s.id, s.email, s.password_hash, s.display_name, s.role
  FROM rest_staff s
  WHERE lower(s.email) = lower(p_email)
$$;

REVOKE ALL ON FUNCTION app.authenticate_staff(text) FROM PUBLIC;

-- -----------------------------------------------------------------------------
-- 5. Grants
-- Privileges are narrow on purpose; RLS then decides row by row.
--
-- Coarse table privilege plus row policy is the intended shape: the privilege
-- says "this role may ask", the policy says "which rows it may see". Note
-- that INSERT ... RETURNING needs SELECT privilege on the returned columns,
-- not just INSERT — which is why the public role holds SELECT on the tables
-- it writes to.
-- -----------------------------------------------------------------------------

GRANT USAGE ON SCHEMA public, app TO app_runtime, rest_anon, rest_staff, rest_owner;

-- The public ------------------------------------------------------------------
GRANT SELECT ON rest_menu_sections, rest_menu_items, rest_dish_availability,
                    rest_service_slots, rest_site_settings TO rest_anon;
GRANT SELECT, INSERT ON rest_reservations TO rest_anon;
-- Only the status may be changed by the public role: the rest of a booking is
-- the restaurant's record, not the guest's to edit.
GRANT UPDATE (status) ON rest_reservations TO rest_anon;
GRANT INSERT ON rest_reservation_events TO rest_anon;
GRANT SELECT, INSERT, DELETE ON rest_sessions TO rest_anon;

-- Staff ----------------------------------------------------------------------
-- Column level grant: the staff role never sees a password hash.
GRANT SELECT (id, email, display_name, role, created_at) ON rest_staff TO rest_staff, rest_owner;
GRANT SELECT ON rest_menu_sections, rest_menu_items, rest_dish_availability,
                    rest_service_slots, rest_site_settings,
                    rest_reservations, rest_reservation_events TO rest_staff;
GRANT INSERT, UPDATE, DELETE ON rest_dish_availability TO rest_staff;
GRANT UPDATE ON rest_reservations TO rest_staff;
GRANT INSERT ON rest_reservation_events TO rest_staff;
GRANT SELECT, INSERT, DELETE ON rest_sessions TO rest_staff;

-- Owner ----------------------------------------------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON rest_sessions, rest_menu_sections,
       rest_menu_items, rest_dish_availability, rest_service_slots,
       rest_reservations, rest_reservation_events, rest_site_settings TO rest_owner;
GRANT INSERT (email, password_hash, display_name, role) ON rest_staff TO rest_owner;
GRANT UPDATE (email, password_hash, display_name, role) ON rest_staff TO rest_owner;
GRANT DELETE ON rest_staff TO rest_owner;

-- Functions ------------------------------------------------------------------
GRANT EXECUTE ON FUNCTION app.current_user_id() TO app_runtime, rest_anon, rest_staff, rest_owner;
GRANT EXECUTE ON FUNCTION app.current_role_code() TO app_runtime, rest_anon, rest_staff, rest_owner;
GRANT EXECUTE ON FUNCTION app.claim_slot(uuid, int, date) TO rest_anon, rest_staff, rest_owner;
GRANT EXECUTE ON FUNCTION app.release_slot(uuid, int) TO rest_anon, rest_staff, rest_owner;
GRANT EXECUTE ON FUNCTION app.authenticate_staff(text) TO app_runtime;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_runtime, rest_anon, rest_staff, rest_owner;
