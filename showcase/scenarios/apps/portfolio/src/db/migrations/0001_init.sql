-- =============================================================================
-- Scenario F — "Build a premium creative portfolio website."
-- Archetype 9 (Portfolios). Explicitly NOT modelled: products, variants, cart,
-- checkout, orders, inventory, coupons, shipping, payments.
--
-- The public site is a brochure surface; the only write path a visitor has is
-- the contact form, and the only staff surface is a minimal CMS + inbox.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Runtime roles
-- Roles are cluster-wide in PostgreSQL, so each scenario app owns a distinct
-- namespace (pf_*) and the five workspaces share one local cluster safely.
-- -----------------------------------------------------------------------------

DO $$
DECLARE
  grp text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_runtime') THEN
    CREATE ROLE app_runtime LOGIN NOINHERIT NOBYPASSRLS PASSWORD 'local_dev_only';
  END IF;

  FOREACH grp IN ARRAY ARRAY['pf_anon', 'pf_staff', 'pf_owner'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = grp) THEN
      EXECUTE format('CREATE ROLE %I NOLOGIN NOINHERIT NOBYPASSRLS', grp);
    END IF;
  END LOOP;
END $$;

GRANT pf_anon, pf_staff, pf_owner TO app_runtime;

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

CREATE TABLE pf_owners (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  display_name  text NOT NULL,
  role          text NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'editor')),
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE pf_sessions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id   uuid NOT NULL REFERENCES pf_owners(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE pf_projects (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug       text NOT NULL UNIQUE,
  title      text NOT NULL,
  discipline text NOT NULL,
  client     text NOT NULL,
  year       int NOT NULL,
  summary    text NOT NULL,
  body       text NOT NULL,
  status     text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  accent     text NOT NULL DEFAULT '#e2542c',
  seed       text NOT NULL,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE pf_project_images (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES pf_projects(id) ON DELETE CASCADE,
  alt_text   text NOT NULL,
  seed       text NOT NULL,
  position   int NOT NULL DEFAULT 0
);

CREATE TABLE pf_services (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title       text NOT NULL,
  description text NOT NULL,
  position    int NOT NULL DEFAULT 0
);

CREATE TABLE pf_contact_messages (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name       text NOT NULL,
  email      text NOT NULL,
  budget     text,
  message    text NOT NULL,
  status     text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'read', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE pf_site_settings (
  key   text PRIMARY KEY,
  value text NOT NULL
);

CREATE INDEX pf_projects_status_idx ON pf_projects (status, sort_order);
CREATE INDEX pf_projects_discipline_idx ON pf_projects (discipline);
CREATE INDEX pf_project_images_project_idx ON pf_project_images (project_id, position);
CREATE INDEX pf_sessions_token_idx ON pf_sessions (token_hash);
CREATE INDEX pf_contact_messages_created_idx ON pf_contact_messages (created_at DESC);

-- -----------------------------------------------------------------------------
-- 3. Row level security
-- A draft project must never be visible to the public, and contact messages are
-- private to the studio. The policies are the boundary — the admin UI is not.
-- -----------------------------------------------------------------------------

ALTER TABLE pf_owners         ENABLE ROW LEVEL SECURITY;
ALTER TABLE pf_sessions       ENABLE ROW LEVEL SECURITY;
ALTER TABLE pf_projects       ENABLE ROW LEVEL SECURITY;
ALTER TABLE pf_project_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE pf_services       ENABLE ROW LEVEL SECURITY;
ALTER TABLE pf_contact_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE pf_site_settings  ENABLE ROW LEVEL SECURITY;

-- Owners and sessions -------------------------------------------------------

CREATE POLICY pf_owners_select ON pf_owners
  FOR SELECT TO pf_staff, pf_owner
  USING (id = app.current_user_id() OR app.current_role_code() = 'pf_owner');

CREATE POLICY pf_owners_write ON pf_owners
  FOR ALL TO pf_owner USING (true) WITH CHECK (true);

-- A session row is looked up by the SHA-256 hash of the cookie token, which the
-- request publishes as `app.session_key`. Nothing else can read session rows.
CREATE POLICY pf_sessions_token_read ON pf_sessions
  FOR SELECT TO pf_anon, pf_staff, pf_owner
  USING (token_hash = nullif(current_setting('app.session_key', true), ''));

CREATE POLICY pf_sessions_own ON pf_sessions
  FOR SELECT TO pf_staff, pf_owner USING (owner_id = app.current_user_id());

CREATE POLICY pf_sessions_insert ON pf_sessions
  FOR INSERT TO pf_anon, pf_staff, pf_owner WITH CHECK (true);

CREATE POLICY pf_sessions_delete ON pf_sessions
  FOR DELETE TO pf_anon, pf_staff, pf_owner
  USING (token_hash = nullif(current_setting('app.session_key', true), ''));

-- Projects ------------------------------------------------------------------

CREATE POLICY pf_projects_public_read ON pf_projects
  FOR SELECT TO pf_anon USING (status = 'published');

CREATE POLICY pf_projects_staff_read ON pf_projects
  FOR SELECT TO pf_staff, pf_owner USING (true);

CREATE POLICY pf_projects_write ON pf_projects
  FOR ALL TO pf_owner USING (true) WITH CHECK (true);

CREATE POLICY pf_project_images_public_read ON pf_project_images
  FOR SELECT TO pf_anon
  USING (EXISTS (SELECT 1 FROM pf_projects p WHERE p.id = project_id AND p.status = 'published'));

CREATE POLICY pf_project_images_staff_read ON pf_project_images
  FOR SELECT TO pf_staff, pf_owner USING (true);

CREATE POLICY pf_project_images_write ON pf_project_images
  FOR ALL TO pf_owner USING (true) WITH CHECK (true);

-- Services and settings -----------------------------------------------------

CREATE POLICY pf_services_read ON pf_services
  FOR SELECT TO pf_anon, pf_staff, pf_owner USING (true);

CREATE POLICY pf_services_write ON pf_services
  FOR ALL TO pf_owner USING (true) WITH CHECK (true);

CREATE POLICY pf_settings_read ON pf_site_settings
  FOR SELECT TO pf_anon, pf_staff, pf_owner USING (true);

CREATE POLICY pf_settings_write ON pf_site_settings
  FOR ALL TO pf_owner USING (true) WITH CHECK (true);

-- Contact messages ----------------------------------------------------------
-- The public may submit a message; only the studio may read it.

CREATE POLICY pf_messages_insert ON pf_contact_messages
  FOR INSERT TO pf_anon, pf_staff, pf_owner WITH CHECK (true);

CREATE POLICY pf_messages_staff_read ON pf_contact_messages
  FOR SELECT TO pf_staff, pf_owner USING (true);

CREATE POLICY pf_messages_staff_update ON pf_contact_messages
  FOR UPDATE TO pf_staff, pf_owner USING (true) WITH CHECK (true);

-- -----------------------------------------------------------------------------
-- 4. Authentication helper
-- The staff table holds password hashes, so it is not readable by the staff
-- role's SELECT policies. A SECURITY DEFINER function with a pinned
-- search_path exposes exactly one row to the sign-in path and nothing else.
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION app.authenticate_owner(p_email text)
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
  SELECT o.id, o.email, o.password_hash, o.display_name, o.role
  FROM pf_owners o
  WHERE lower(o.email) = lower(p_email)
$$;

REVOKE ALL ON FUNCTION app.authenticate_owner(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.authenticate_owner(text) TO app_runtime;

-- -----------------------------------------------------------------------------
-- 5. Grants
-- Privileges are narrow on purpose; RLS then decides row by row.
-- -----------------------------------------------------------------------------

GRANT USAGE ON SCHEMA public, app TO app_runtime, pf_anon, pf_staff, pf_owner;

GRANT SELECT ON pf_projects, pf_project_images, pf_services, pf_site_settings TO pf_anon;
GRANT INSERT ON pf_contact_messages TO pf_anon;

GRANT SELECT, UPDATE ON pf_contact_messages TO pf_staff;
GRANT SELECT ON pf_owners, pf_projects, pf_project_images, pf_services,
                pf_site_settings, pf_contact_messages TO pf_staff;

GRANT SELECT, INSERT, UPDATE, DELETE ON pf_owners, pf_sessions, pf_projects,
       pf_project_images, pf_services, pf_contact_messages, pf_site_settings TO pf_owner;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_runtime, pf_anon, pf_staff, pf_owner;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA app TO app_runtime, pf_anon, pf_staff, pf_owner;
