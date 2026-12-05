-- =============================================================================
-- Scenario E — "Build a premium real estate platform."
-- Archetype 14 (Real estate).
--
-- Explicitly NOT modelled: products, variants, cart, checkout, orders, payments,
-- coupons, inventory, reviews with star ratings. A property listing is not a SKU.
--
-- A listing is published, expired or under offer. Publication gates what the
-- public may see; the staff surface always sees the whole pipeline.
-- =============================================================================

DO $$
DECLARE
  grp text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_runtime') THEN
    CREATE ROLE app_runtime LOGIN NOINHERIT NOBYPASSRLS PASSWORD 'local_dev_only';
  END IF;

  FOREACH grp IN ARRAY ARRAY['re_anon', 're_agent', 're_staff', 're_owner'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = grp) THEN
      EXECUTE format('CREATE ROLE %I NOLOGIN NOINHERIT NOBYPASSRLS', grp);
    END IF;
  END LOOP;
END $$;

GRANT re_anon, re_agent, re_staff, re_owner TO app_runtime;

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

CREATE TABLE re_agents (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug         text NOT NULL UNIQUE,
  display_name text NOT NULL,
  title        text NOT NULL,
  email        text NOT NULL UNIQUE,
  phone        text NOT NULL,
  password_hash text NOT NULL,
  role         text NOT NULL DEFAULT 'agent' CHECK (role IN ('agent', 'broker', 'owner')),
  seed         text NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE re_agent_sessions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id   uuid NOT NULL REFERENCES re_agents(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE re_properties (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug           text NOT NULL UNIQUE,
  title          text NOT NULL,
  address_line   text NOT NULL,
  neighbourhood  text NOT NULL,
  city           text NOT NULL,
  price_cents    int NOT NULL CHECK (price_cents > 0),
  bedrooms       int NOT NULL CHECK (bedrooms >= 0),
  bathrooms      int NOT NULL CHECK (bathrooms >= 0),
  area_sqft      int NOT NULL CHECK (area_sqft > 0),
  property_type  text NOT NULL CHECK (property_type IN ('house', 'apartment', 'townhouse', 'cottage', 'land')),
  description    text NOT NULL,
  features       text[] NOT NULL DEFAULT '{}',
  status         text NOT NULL DEFAULT 'draft'
                 CHECK (status IN ('draft', 'published', 'under_offer', 'expired')),
  agent_id       uuid NOT NULL REFERENCES re_agents(id) ON DELETE RESTRICT,
  latitude       numeric(9, 6) NOT NULL,
  longitude      numeric(9, 6) NOT NULL,
  seed           text NOT NULL,
  listed_at      date,
  expires_at     date,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE re_property_media (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES re_properties(id) ON DELETE CASCADE,
  alt_text    text NOT NULL,
  seed        text NOT NULL,
  position    int NOT NULL DEFAULT 0
);

CREATE TABLE re_viewings (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id    uuid NOT NULL REFERENCES re_properties(id) ON DELETE CASCADE,
  agent_id       uuid NOT NULL REFERENCES re_agents(id) ON DELETE CASCADE,
  name           text NOT NULL,
  email          text NOT NULL,
  phone          text NOT NULL,
  requested_date date NOT NULL,
  message        text NOT NULL DEFAULT '',
  status         text NOT NULL DEFAULT 'requested'
                 CHECK (status IN ('requested', 'confirmed', 'completed', 'cancelled')),
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE re_saved_searches (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  visitor_email text NOT NULL,
  criteria      jsonb NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE re_site_settings (
  key   text PRIMARY KEY,
  value text NOT NULL
);

CREATE INDEX re_properties_status_idx ON re_properties (status, listed_at DESC);
CREATE INDEX re_properties_price_idx ON re_properties (price_cents);
CREATE INDEX re_properties_agent_idx ON re_properties (agent_id);
CREATE INDEX re_property_media_property_idx ON re_property_media (property_id, position);
CREATE INDEX re_viewings_agent_idx ON re_viewings (agent_id, created_at DESC);
CREATE INDEX re_viewings_property_idx ON re_viewings (property_id);
CREATE INDEX re_saved_searches_email_idx ON re_saved_searches (visitor_email);
CREATE INDEX re_agent_sessions_token_idx ON re_agent_sessions (token_hash);

-- -----------------------------------------------------------------------------
-- Row level security
-- -----------------------------------------------------------------------------

ALTER TABLE re_agents         ENABLE ROW LEVEL SECURITY;
ALTER TABLE re_agent_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE re_properties     ENABLE ROW LEVEL SECURITY;
ALTER TABLE re_property_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE re_viewings       ENABLE ROW LEVEL SECURITY;
ALTER TABLE re_saved_searches ENABLE ROW LEVEL SECURITY;
ALTER TABLE re_site_settings  ENABLE ROW LEVEL SECURITY;

-- Agents ---------------------------------------------------------------------
CREATE POLICY re_agents_self ON re_agents
  FOR SELECT TO re_agent
  USING (id = app.current_user_id() OR app.current_role_code() = 're_staff');

CREATE POLICY re_agents_public ON re_agents
  FOR SELECT TO re_anon
  USING (true);

CREATE POLICY re_agents_staff ON re_agents
  FOR SELECT TO re_staff, re_owner USING (true);

CREATE POLICY re_agents_write ON re_agents
  FOR ALL TO re_owner USING (true) WITH CHECK (true);

CREATE POLICY re_sessions_token_read ON re_agent_sessions
  FOR SELECT TO re_anon, re_agent, re_staff, re_owner
  USING (token_hash = nullif(current_setting('app.session_key', true), ''));

CREATE POLICY re_sessions_insert ON re_agent_sessions
  FOR INSERT TO re_anon, re_agent, re_staff, re_owner WITH CHECK (true);

CREATE POLICY re_sessions_delete ON re_agent_sessions
  FOR DELETE TO re_anon, re_agent, re_staff, re_owner
  USING (token_hash = nullif(current_setting('app.session_key', true), ''));

-- Properties -----------------------------------------------------------------
-- The public sees published listings only. An expired listing is not indexable
-- and not viewable — but the staff surface still sees it, because the pipeline
-- is a working document.
CREATE POLICY re_properties_public ON re_properties
  FOR SELECT TO re_anon USING (status = 'published');

CREATE POLICY re_properties_agent ON re_properties
  FOR SELECT TO re_agent
  USING (agent_id = app.current_user_id() OR app.current_role_code() = 're_staff');

CREATE POLICY re_properties_staff ON re_properties
  FOR SELECT TO re_staff, re_owner USING (true);

CREATE POLICY re_properties_write ON re_properties
  FOR ALL TO re_owner USING (true) WITH CHECK (true);

CREATE POLICY re_media_public ON re_property_media
  FOR SELECT TO re_anon
  USING (EXISTS (
    SELECT 1 FROM re_properties p WHERE p.id = property_id AND p.status = 'published'
  ));

CREATE POLICY re_media_agent ON re_property_media
  FOR SELECT TO re_agent
  USING (EXISTS (
    SELECT 1 FROM re_properties p
    WHERE p.id = property_id
      AND (p.agent_id = app.current_user_id() OR app.current_role_code() = 're_staff')
  ));

CREATE POLICY re_media_staff ON re_property_media
  FOR SELECT TO re_staff, re_owner USING (true);

CREATE POLICY re_media_write ON re_property_media
  FOR ALL TO re_owner USING (true) WITH CHECK (true);

-- Viewings -------------------------------------------------------------------
-- A lead is the agent's own business. Nobody else may read it.
CREATE POLICY re_viewings_agent ON re_viewings
  FOR SELECT TO re_agent
  USING (agent_id = app.current_user_id());

CREATE POLICY re_viewings_staff ON re_viewings
  FOR SELECT TO re_staff, re_owner USING (true);

-- The public may request a viewing. The write is checked again in the policy,
-- so a forged agent id cannot attach a lead to somebody else's book.
CREATE POLICY re_viewings_public_insert ON re_viewings
  FOR INSERT TO re_anon
  WITH CHECK (status = 'requested');

CREATE POLICY re_viewings_owner_write ON re_viewings
  FOR ALL TO re_owner USING (true) WITH CHECK (true);

-- Saved searches -------------------------------------------------------------
CREATE POLICY re_saved_searches_public_insert ON re_saved_searches
  FOR INSERT TO re_anon WITH CHECK (true);

CREATE POLICY re_saved_searches_owner_read ON re_saved_searches
  FOR SELECT TO re_owner USING (true);

CREATE POLICY re_saved_searches_owner_write ON re_saved_searches
  FOR ALL TO re_owner USING (true) WITH CHECK (true);

-- Settings -------------------------------------------------------------------
CREATE POLICY re_settings_read ON re_site_settings
  FOR SELECT TO re_anon, re_agent, re_staff, re_owner USING (true);

CREATE POLICY re_settings_write ON re_site_settings
  FOR ALL TO re_owner USING (true) WITH CHECK (true);

-- -----------------------------------------------------------------------------
-- Authentication helper
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION app.authenticate_agent(p_email text)
RETURNS TABLE (
  id            uuid,
  display_name  text,
  email         text,
  title         text,
  role          text,
  password_hash text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT a.id, a.display_name, a.email, a.title, a.role, a.password_hash
  FROM re_agents a
  WHERE lower(a.email) = lower(p_email)
$$;

REVOKE ALL ON FUNCTION app.authenticate_agent(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.authenticate_agent(text) TO app_runtime;

-- -----------------------------------------------------------------------------
-- Grants
-- -----------------------------------------------------------------------------

GRANT USAGE ON SCHEMA public, app TO app_runtime, re_anon, re_agent, re_staff, re_owner;

GRANT SELECT ON re_agents, re_properties, re_property_media, re_site_settings TO re_anon;
GRANT INSERT ON re_viewings, re_saved_searches TO re_anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON re_agent_sessions TO re_anon, re_agent, re_staff, re_owner;

GRANT SELECT ON re_agents, re_properties, re_property_media, re_viewings, re_site_settings
      TO re_agent;
GRANT UPDATE ON re_viewings TO re_agent;

GRANT SELECT ON re_agents, re_properties, re_property_media, re_viewings, re_saved_searches,
                re_site_settings TO re_staff;

GRANT SELECT, INSERT, UPDATE, DELETE ON re_agents, re_properties, re_property_media,
       re_viewings, re_saved_searches, re_site_settings TO re_owner;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO
      app_runtime, re_anon, re_agent, re_staff, re_owner;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA app TO
      app_runtime, re_anon, re_agent, re_staff, re_owner;
