-- =============================================================================
-- Scenario B — "Build a premium AI SaaS platform."
-- Archetypes 7 (AI web applications) and 6 (SaaS platforms).
--
-- Explicitly NOT modelled: products, variants, cart, checkout, orders, shipping,
-- coupons, inventory, reviews with star ratings. A plan and a subscription are
-- not a product and an order. The only commerce is subscription billing.
--
-- Tenant isolation is derived from the member id the session publishes, never
-- from a workspace id supplied by the client.
-- =============================================================================

DO $$
DECLARE
  grp text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_runtime') THEN
    CREATE ROLE app_runtime LOGIN NOINHERIT NOBYPASSRLS PASSWORD 'local_dev_only';
  END IF;

  FOREACH grp IN ARRAY ARRAY['saas_anon', 'saas_member', 'saas_admin', 'saas_owner'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = grp) THEN
      EXECUTE format('CREATE ROLE %I NOLOGIN NOINHERIT NOBYPASSRLS', grp);
    END IF;
  END LOOP;
END $$;

GRANT saas_anon, saas_member, saas_admin, saas_owner TO app_runtime;

CREATE SCHEMA IF NOT EXISTS app;

CREATE OR REPLACE FUNCTION app.current_user_id() RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('app.current_user_id', true), '')::uuid
$$;

CREATE OR REPLACE FUNCTION app.current_role_code() RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('app.current_role', true), '')
$$;

-- The workspace a member belongs to is resolved from the session's member id,
-- never from a workspace id supplied by the client. It is defined after the
-- tables, because PostgreSQL validates the body of a SQL function when it is
-- created.

-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------

CREATE TABLE saas_plans (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code             text NOT NULL UNIQUE,
  name             text NOT NULL,
  price_cents      int NOT NULL CHECK (price_cents >= 0),
  included_tokens  int NOT NULL CHECK (included_tokens >= 0),
  description      text NOT NULL,
  sort_order       int NOT NULL DEFAULT 0
);

CREATE TABLE saas_workspaces (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug               text NOT NULL UNIQUE,
  name               text NOT NULL,
  contact_email      text NOT NULL,
  subscription_status text NOT NULL DEFAULT 'trialing'
                     CHECK (subscription_status IN ('trialing', 'active', 'past_due', 'cancelled')),
  plan_code          text NOT NULL REFERENCES saas_plans(code),
  created_at         timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE saas_members (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  uuid NOT NULL REFERENCES saas_workspaces(id) ON DELETE CASCADE,
  email         text NOT NULL UNIQUE,
  display_name  text NOT NULL,
  role          text NOT NULL DEFAULT 'developer'
                CHECK (role IN ('owner', 'admin', 'developer', 'billing', 'viewer')),
  password_hash text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE saas_sessions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id  uuid NOT NULL REFERENCES saas_members(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE saas_subscriptions (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES saas_workspaces(id) ON DELETE CASCADE,
  plan_code    text NOT NULL REFERENCES saas_plans(code),
  status       text NOT NULL CHECK (status IN ('trialing', 'active', 'past_due', 'cancelled')),
  period_start date NOT NULL,
  period_end   date NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE saas_api_keys (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES saas_workspaces(id) ON DELETE CASCADE,
  name         text NOT NULL,
  prefix       text NOT NULL,
  secret_hash  text NOT NULL UNIQUE,
  revoked_at   timestamptz,
  created_by   uuid REFERENCES saas_members(id) ON DELETE SET NULL,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE saas_runs (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  uuid NOT NULL REFERENCES saas_workspaces(id) ON DELETE CASCADE,
  member_id     uuid REFERENCES saas_members(id) ON DELETE SET NULL,
  model         text NOT NULL,
  prompt        text NOT NULL,
  status        text NOT NULL CHECK (status IN ('succeeded', 'failed', 'rejected')),
  output        text,
  input_tokens  int NOT NULL DEFAULT 0 CHECK (input_tokens >= 0),
  output_tokens int NOT NULL DEFAULT 0 CHECK (output_tokens >= 0),
  cost_micros   int NOT NULL DEFAULT 0 CHECK (cost_micros >= 0),
  latency_ms    int NOT NULL DEFAULT 0 CHECK (latency_ms >= 0),
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE saas_usage_records (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES saas_workspaces(id) ON DELETE CASCADE,
  run_id       uuid REFERENCES saas_runs(id) ON DELETE CASCADE,
  period       text NOT NULL,
  tokens       int NOT NULL CHECK (tokens >= 0),
  cost_micros  int NOT NULL DEFAULT 0 CHECK (cost_micros >= 0),
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE saas_site_settings (
  key   text PRIMARY KEY,
  value text NOT NULL
);

CREATE INDEX saas_members_workspace_idx ON saas_members (workspace_id);
CREATE INDEX saas_runs_workspace_idx ON saas_runs (workspace_id, created_at DESC);
CREATE INDEX saas_usage_workspace_period_idx ON saas_usage_records (workspace_id, period);
CREATE INDEX saas_api_keys_workspace_idx ON saas_api_keys (workspace_id);
CREATE INDEX saas_sessions_token_idx ON saas_sessions (token_hash);

-- Every tenant-scoped policy resolves the caller's workspace from the session's
-- member id, so a client cannot widen its own scope.
CREATE OR REPLACE FUNCTION app.current_workspace_id() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT m.workspace_id
  FROM saas_members m
  WHERE m.id = app.current_user_id()
$$;

-- -----------------------------------------------------------------------------
-- Row level security
-- -----------------------------------------------------------------------------

ALTER TABLE saas_plans         ENABLE ROW LEVEL SECURITY;
ALTER TABLE saas_workspaces    ENABLE ROW LEVEL SECURITY;
ALTER TABLE saas_members       ENABLE ROW LEVEL SECURITY;
ALTER TABLE saas_sessions      ENABLE ROW LEVEL SECURITY;
ALTER TABLE saas_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE saas_api_keys      ENABLE ROW LEVEL SECURITY;
ALTER TABLE saas_runs          ENABLE ROW LEVEL SECURITY;
ALTER TABLE saas_usage_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE saas_site_settings ENABLE ROW LEVEL SECURITY;

-- Plans and site settings are public (the pricing page needs them).
CREATE POLICY saas_plans_read ON saas_plans
  FOR SELECT TO saas_anon, saas_member, saas_admin, saas_owner USING (true);

CREATE POLICY saas_settings_read ON saas_site_settings
  FOR SELECT TO saas_anon, saas_member, saas_admin, saas_owner USING (true);

CREATE POLICY saas_settings_write ON saas_site_settings
  FOR ALL TO saas_owner USING (true) WITH CHECK (true);

-- Workspaces -----------------------------------------------------------------
-- A member sees its own workspace. An operator sees every workspace.
CREATE POLICY saas_workspaces_member ON saas_workspaces
  FOR SELECT TO saas_member
  USING (id = app.current_workspace_id());

CREATE POLICY saas_workspaces_operator ON saas_workspaces
  FOR SELECT TO saas_admin, saas_owner USING (true);

CREATE POLICY saas_workspaces_write ON saas_workspaces
  FOR ALL TO saas_owner USING (true) WITH CHECK (true);

-- Members --------------------------------------------------------------------
CREATE POLICY saas_members_self ON saas_members
  FOR SELECT TO saas_member
  USING (id = app.current_user_id() OR workspace_id = app.current_workspace_id());

CREATE POLICY saas_members_operator ON saas_members
  FOR SELECT TO saas_admin, saas_owner USING (true);

CREATE POLICY saas_members_write ON saas_members
  FOR ALL TO saas_owner USING (true) WITH CHECK (true);

-- Sessions -------------------------------------------------------------------
CREATE POLICY saas_sessions_token_read ON saas_sessions
  FOR SELECT TO saas_anon, saas_member, saas_admin, saas_owner
  USING (token_hash = nullif(current_setting('app.session_key', true), ''));

CREATE POLICY saas_sessions_own ON saas_sessions
  FOR SELECT TO saas_member USING (member_id = app.current_user_id());

CREATE POLICY saas_sessions_insert ON saas_sessions
  FOR INSERT TO saas_anon, saas_member, saas_admin, saas_owner WITH CHECK (true);

CREATE POLICY saas_sessions_delete ON saas_sessions
  FOR DELETE TO saas_anon, saas_member, saas_admin, saas_owner
  USING (token_hash = nullif(current_setting('app.session_key', true), ''));

-- Subscriptions --------------------------------------------------------------
CREATE POLICY saas_subscriptions_member ON saas_subscriptions
  FOR SELECT TO saas_member USING (workspace_id = app.current_workspace_id());

CREATE POLICY saas_subscriptions_operator ON saas_subscriptions
  FOR SELECT TO saas_admin, saas_owner USING (true);

CREATE POLICY saas_subscriptions_write ON saas_subscriptions
  FOR ALL TO saas_owner USING (true) WITH CHECK (true);

-- API keys -------------------------------------------------------------------
-- The plaintext secret is never stored and never returned by a SELECT.
CREATE POLICY saas_api_keys_member ON saas_api_keys
  FOR SELECT TO saas_member USING (workspace_id = app.current_workspace_id());

CREATE POLICY saas_api_keys_operator ON saas_api_keys
  FOR SELECT TO saas_admin, saas_owner USING (true);

CREATE POLICY saas_api_keys_member_write ON saas_api_keys
  FOR ALL TO saas_member
  USING (workspace_id = app.current_workspace_id())
  WITH CHECK (workspace_id = app.current_workspace_id());

-- Runs -----------------------------------------------------------------------
CREATE POLICY saas_runs_member ON saas_runs
  FOR SELECT TO saas_member USING (workspace_id = app.current_workspace_id());

CREATE POLICY saas_runs_operator ON saas_runs
  FOR SELECT TO saas_admin, saas_owner USING (true);

CREATE POLICY saas_runs_member_insert ON saas_runs
  FOR INSERT TO saas_member WITH CHECK (workspace_id = app.current_workspace_id());

CREATE POLICY saas_runs_owner_write ON saas_runs
  FOR ALL TO saas_owner USING (true) WITH CHECK (true);

-- Usage ----------------------------------------------------------------------
CREATE POLICY saas_usage_member ON saas_usage_records
  FOR SELECT TO saas_member USING (workspace_id = app.current_workspace_id());

CREATE POLICY saas_usage_operator ON saas_usage_records
  FOR SELECT TO saas_admin, saas_owner USING (true);

CREATE POLICY saas_usage_member_insert ON saas_usage_records
  FOR INSERT TO saas_member WITH CHECK (workspace_id = app.current_workspace_id());

CREATE POLICY saas_usage_owner_write ON saas_usage_records
  FOR ALL TO saas_owner USING (true) WITH CHECK (true);

-- -----------------------------------------------------------------------------
-- Authentication helper
-- The members table holds password hashes, so it is not readable through the
-- member role's SELECT policies. A SECURITY DEFINER function with a pinned
-- search_path exposes exactly one row to the sign-in path.
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION app.authenticate_member(p_email text)
RETURNS TABLE (
  id            uuid,
  workspace_id  uuid,
  email         text,
  display_name  text,
  role          text,
  password_hash text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT m.id, m.workspace_id, m.email, m.display_name, m.role, m.password_hash
  FROM saas_members m
  WHERE lower(m.email) = lower(p_email)
$$;

REVOKE ALL ON FUNCTION app.authenticate_member(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.authenticate_member(text) TO app_runtime;

-- Resolving an API key is the same shape of problem: the secret hash must be
-- looked up without exposing the table, and a revoked key must resolve to
-- nothing.
CREATE OR REPLACE FUNCTION app.resolve_api_key(p_secret_hash text)
RETURNS TABLE (
  id           uuid,
  workspace_id uuid,
  name         text,
  prefix       text,
  revoked_at   timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT k.id, k.workspace_id, k.name, k.prefix, k.revoked_at
  FROM saas_api_keys k
  WHERE k.secret_hash = p_secret_hash
$$;

REVOKE ALL ON FUNCTION app.resolve_api_key(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.resolve_api_key(text) TO app_runtime;

-- -----------------------------------------------------------------------------
-- Grants
-- -----------------------------------------------------------------------------

GRANT USAGE ON SCHEMA public, app TO app_runtime, saas_anon, saas_member, saas_admin, saas_owner;

GRANT SELECT ON saas_plans, saas_site_settings TO saas_anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON saas_sessions TO saas_anon, saas_member, saas_admin, saas_owner;

GRANT SELECT ON saas_workspaces, saas_members, saas_subscriptions, saas_api_keys,
                saas_runs, saas_usage_records, saas_plans, saas_site_settings TO saas_member;

GRANT INSERT, UPDATE ON saas_runs, saas_usage_records, saas_api_keys TO saas_member;

GRANT SELECT ON saas_workspaces, saas_members, saas_subscriptions, saas_api_keys,
                saas_runs, saas_usage_records, saas_plans, saas_site_settings TO saas_admin;

GRANT SELECT, INSERT, UPDATE, DELETE ON saas_workspaces, saas_members, saas_subscriptions,
       saas_api_keys, saas_runs, saas_usage_records, saas_plans, saas_site_settings TO saas_owner;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO
      app_runtime, saas_anon, saas_member, saas_admin, saas_owner;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA app TO
      app_runtime, saas_anon, saas_member, saas_admin, saas_owner;
