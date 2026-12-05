-- =============================================================================
-- 0002_grants.sql — privilege corrections found by the acceptance run
--
-- Two real defects were caught by the first execution of the portfolio test
-- suite:
--
--   1. `INSERT ... RETURNING id` needs SELECT privilege on the returned
--      columns, not just INSERT. The public role had INSERT only, so the
--      contact form failed with "permission denied for table".
--   2. The public role had no privilege at all on the session table, so the
--      sign-in path could not create or delete a session row.
--
-- Coarse table privileges plus row level security is the intended shape: the
-- privilege says "this role may ask", the policy says "which rows it may see".
-- Granting SELECT on pf_contact_messages does not expose any enquiry, because
-- no SELECT policy exists for the public role — the read returns zero rows.
-- =============================================================================

GRANT SELECT, INSERT ON pf_contact_messages TO pf_anon;
GRANT SELECT, INSERT, DELETE ON pf_sessions TO pf_anon;
GRANT SELECT, INSERT, DELETE ON pf_sessions TO pf_staff;
