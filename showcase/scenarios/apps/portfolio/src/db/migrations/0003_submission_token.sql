-- =============================================================================
-- 0003_submission_token.sql — make the public write path RLS-safe end to end
--
-- The contact form is the only thing an anonymous visitor may write, and it
-- needs the new row id back. In PostgreSQL an `INSERT ... RETURNING` is also
-- evaluated against the SELECT policies, so a role that may insert but may not
-- select receives "new row violates row-level security policy".
--
-- Rather than hand the public role a blanket SELECT, each submission carries a
-- single-use token. The request publishes that token as `app.session_key`, and
-- the policies allow exactly one thing: insert a row that carries the current
-- token, and read back a row that carries it. Every other enquiry stays
-- invisible to the public role — the read returns rows, but only its own.
-- =============================================================================

ALTER TABLE pf_contact_messages
  ADD COLUMN IF NOT EXISTS submission_token text NOT NULL DEFAULT '';

DROP POLICY IF EXISTS pf_messages_insert ON pf_contact_messages;
DROP POLICY IF EXISTS pf_messages_public_read ON pf_contact_messages;

CREATE POLICY pf_messages_insert ON pf_contact_messages
  FOR INSERT TO pf_anon, pf_staff, pf_owner
  WITH CHECK (
    app.current_role_code() <> 'pf_anon'
    OR submission_token = nullif(current_setting('app.session_key', true), '')
  );

CREATE POLICY pf_messages_public_read ON pf_contact_messages
  FOR SELECT TO pf_anon
  USING (submission_token = nullif(current_setting('app.session_key', true), ''));
