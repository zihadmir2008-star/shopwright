-- =============================================================================
-- 0002_submission_token.sql — make the two public write paths RLS-safe
--
-- `INSERT ... RETURNING id` is evaluated against the SELECT policies as well as
-- the INSERT policy, so a role that may insert but may not select receives
-- "new row violates row-level security policy".
--
-- Rather than grant the public role a blanket SELECT on the guest-book tables,
-- each submission carries a single-use token. The request publishes that token
-- as `app.session_key`, and the policies allow exactly one thing: insert a row
-- that carries the current token, and read that row back. Every other lead and
-- every other saved search stays invisible to the public role.
-- =============================================================================

ALTER TABLE re_viewings
  ADD COLUMN IF NOT EXISTS submission_token text NOT NULL DEFAULT '';
ALTER TABLE re_saved_searches
  ADD COLUMN IF NOT EXISTS submission_token text NOT NULL DEFAULT '';

DROP POLICY IF EXISTS re_viewings_public_insert ON re_viewings;
DROP POLICY IF EXISTS re_saved_searches_public_insert ON re_saved_searches;

CREATE POLICY re_viewings_public_insert ON re_viewings
  FOR INSERT TO re_anon
  WITH CHECK (
    status = 'requested'
    AND submission_token = nullif(current_setting('app.session_key', true), '')
  );

CREATE POLICY re_viewings_public_read ON re_viewings
  FOR SELECT TO re_anon
  USING (submission_token = nullif(current_setting('app.session_key', true), ''));

CREATE POLICY re_saved_searches_public_insert ON re_saved_searches
  FOR INSERT TO re_anon
  WITH CHECK (submission_token = nullif(current_setting('app.session_key', true), ''));

CREATE POLICY re_saved_searches_public_read ON re_saved_searches
  FOR SELECT TO re_anon
  USING (submission_token = nullif(current_setting('app.session_key', true), ''));

GRANT SELECT ON re_viewings, re_saved_searches TO re_anon;
