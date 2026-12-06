# Security Checklist

**When to load this:** during Step 11 (security pass) and again immediately before
deploying. Work it item by item. Each entry states the control, **how to verify it**,
and what a failure costs.

**How to use it:** copy into the project as `docs/security-checklist.md` and mark each
line. Every line that cannot be verified in the current environment must be reported
as **Blocked** in the completion report — never silently skipped.

**Definition of done:** every applicable line is marked Pass, Fail or Blocked; every
Fail has a fix or an explicit accepted-risk note with a reason; no line is left blank.

**Baseline:** OWASP ASVS 5.0.0. Chapter numbers (V1–V17) refer to the ASVS
verification chapters; the requirement ID format is `v5.0.0-<chapter>.<section>.<requirement>`.
Verify against <https://owasp.org/www-project-application-security-verification-standard/>.

---

## 1. Authentication — ASVS V6

| # | Control | How to verify | Fails when |
|---|---|---|---|
| 1.1 | Passwords are hashed by the auth provider, never by application code | grep the codebase for `bcrypt\|scrypt\|argon2\|md5\|sha1`; no custom hash | Passwords stored reversibly or with a weak hash |
| 1.2 | Minimum password length is ≥ 12 characters | Read the registration validation; test with an 11-character password | Short passwords accepted |
| 1.3 | Registration, login and reset return the same message whether or not the email exists | Call the endpoints with a known and an unknown address; compare the responses | Account enumeration |
| 1.4 | Login is rate limited by IP and by email | Trigger the limit; expect `429` | Brute force possible |
| 1.5 | Failed logins add progressive delay | Time 5 consecutive failures | No friction |
| 1.6 | Password reset is rate limited (≤ 3/hour per address) | Trigger the limit | Reset-email flood |
| 1.7 | MFA is enforced for privileged roles | Sign in as an admin without a second factor; expect a challenge | Privileged accounts are single-factor |
| 1.8 | Email verification is required before account-level actions | Place an order with an unverified account; expect a block | Unverified accounts transact |
| 1.9 | Password reset invalidates other sessions | Reset a password; check the previous session | Stolen sessions survive a reset |
| 1.10 | Session cookies are `HttpOnly`, `Secure`, `SameSite` | Inspect the `Set-Cookie` header | Tokens readable by JavaScript |

## 2. Sessions — ASVS V7

| # | Control | How to verify | Fails when |
|---|---|---|---|
| 2.1 | Server-side identity uses a **verifying** call, not a locally decoded token | grep for `getSession()` in server code; any use in an authorization decision is a failure | Forged claims are trusted |
| 2.2 | Idle timeout is enforced | Leave a session idle; re-check | Sessions live forever |
| 2.3 | Absolute timeout is enforced | Re-check after the absolute window | — |
| 2.4 | Sessions rotate on privilege change (sign-in, role change, MFA enrolment) | Sign in, then check the cookie value changed | Old session remains valid |
| 2.5 | Logout invalidates the session server-side | Sign out, then replay the old cookie | Logout is cosmetic |
| 2.6 | Concurrent-session policy is defined and enforced | Sign in from two devices | Uncontrolled session accumulation |

## 3. Authorization — ASVS V8

| # | Control | How to verify | Fails when |
|---|---|---|---|
| 3.1 | Every sensitive Server Action and Route Handler checks a permission | grep for actions without a `requirePermission` call | Unprotected operations |
| 3.2 | Hiding a UI control is never the only protection | Call the action directly as a browser with the control hidden | UI-only authorization |
| 3.3 | Object-level authorization on every user-owned resource | Attempt to read another user's order, address and wishlist | IDOR |
| 3.4 | Permission checks exist on background jobs and webhooks | Inspect the job and webhook code | Scheduled or callback paths bypass checks |
| 3.5 | The authorization matrix test passes for every role | Run the matrix suite | Cross-role access |
| 3.6 | Another user's resource returns `404`, not `403` | Request a foreign resource | Existence leak |
| 3.7 | Service-role code paths perform their own authorization | Inspect every service-role call site | RLS bypass without a check |
| 3.8 | The last owner cannot be removed or demoted | Attempt it | Owner lockout |
| 3.9 | A user cannot grant a role they do not hold | Attempt it | Privilege escalation |

## 4. Row Level Security — Supabase

| # | Control | How to verify | Fails when |
|---|---|---|---|
| 4.1 | RLS is enabled on **every** table in the public schema | `select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace` — all rows must be `true` | Tables reachable without policy |
| 4.2 | Every RLS-enabled table has at least one policy | Query `pg_policies` and compare the table list | Denies everyone (breaks the app) or allows everyone |
| 4.3 | Every write policy has a `with check` | Inspect the policy definitions | Users can write rows they should not |
| 4.4 | No blanket `using (true)` on insert/update/delete for `anon` | grep the policies | Public write API |
| 4.5 | The staff helper function is `security definer` with a pinned `search_path` | Inspect `pg_proc` | Function shadowing risk |
| 4.6 | The service-role key is server-only and never `NEXT_PUBLIC_` | grep the source and the built client bundle | Full database exposure |
| 4.7 | The RLS test suite passes with user-scoped clients | Run the suite in CI | Policies are wrong |
| 4.8 | `supabase db lint` reports no errors | Run it in CI | Schema-level issues |
| 4.9 | The `profiles` table exists and `auth.users` is not queried directly by policies | Inspect policies | Provider-schema coupling |

## 5. Input validation — ASVS V2

| # | Control | How to verify | Fails when |
|---|---|---|---|
| 5.1 | Every action and route parses its input with a schema | grep for `req.json()` outside a validated handler | Unvalidated input |
| 5.2 | Schemas reject unknown fields | Submit an extra field; expect rejection | Mass assignment |
| 5.3 | Sort, filter and column parameters are allowlisted | Try to inject a column name | Injection via ordering |
| 5.4 | Numeric and length limits are enforced | Submit oversized values | Resource exhaustion |
| 5.5 | Pagination size is capped | Request `limit=100000` | Full-table dump |
| 5.6 | Business rules are enforced server-side, not in the client | Tamper with the client payload | Rules bypassed |

## 6. Injection — ASVS V1

| # | Control | How to verify | Fails when |
|---|---|---|---|
| 6.1 | No string-built SQL | grep for template literals inside query strings | SQL injection |
| 6.2 | All query values are parameterized | Inspect every query | SQL injection |
| 6.3 | No `dangerouslySetInnerHTML` on unsanitized content | grep and inspect every occurrence | Stored XSS |
| 6.4 | Rich text is sanitized on write | Store a `<script>` payload, then render | Stored XSS |
| 6.5 | No user input reaches a shell command | grep for `exec(` / `spawn(` | Command injection |
| 6.6 | Output is encoded for its context | Inspect any place raw HTML is emitted | Contextual XSS |

## 7. CSRF, SSRF and headers — ASVS V3, V4

| # | Control | How to verify | Fails when |
|---|---|---|---|
| 7.1 | `Content-Security-Policy` is set and has no `unsafe-eval` in production | Inspect the response header | XSS has no backstop |
| 7.2 | `X-Content-Type-Options: nosniff` | Inspect the header | MIME sniffing |
| 7.3 | `frame-ancestors` is set (clickjacking) | Inspect the CSP | Framing attacks |
| 7.4 | `Referrer-Policy` is set | Inspect the header | Referrer leakage |
| 7.5 | `Strict-Transport-Security` is set in production | Inspect the header | Downgrade attacks |
| 7.6 | `Permissions-Policy` restricts unused capabilities | Inspect the header | Unneeded APIs reachable |
| 7.7 | Cookies are `SameSite` | Inspect `Set-Cookie` | CSRF exposure |
| 7.8 | Cross-site POST requests are rejected | Attempt one | CSRF |
| 7.9 | Any server-side fetch of a user-supplied URL validates the host against an allowlist and blocks private ranges | Attempt a request to `169.254.169.254` | SSRF to cloud metadata |

## 8. File handling — ASVS V5

| # | Control | How to verify | Fails when |
|---|---|---|---|
| 8.1 | The size limit is enforced server-side, not only in the browser | Upload an oversized file | DoS |
| 8.2 | The real MIME type is sniffed from the content | Upload a `.png` containing HTML | Upload bypass |
| 8.3 | The extension comes from the sniffed type | Check the stored filename | Extension bypass |
| 8.4 | The storage path is built server-side from a UUID | Upload a file named `../../../x.html` | Path traversal |
| 8.5 | Sensitive files are in a private bucket with short-lived signed URLs | Check the bucket policy | Public sensitive data |
| 8.6 | Uploaded files are not served from the app origin | Fetch an uploaded file | Stored XSS via upload |

## 9. Secrets — ASVS V13, V15

| # | Control | How to verify | Fails when |
|---|---|---|---|
| 9.1 | No `.env` file with values is committed | `git ls-files \| grep '^\.env'` | Credential leak |
| 9.2 | `.env.example` exists and contains only placeholders | Read it | Accidental real key |
| 9.3 | No secret appears in the client bundle | grep the built `.next/static` output | Secret shipped to browsers |
| 9.4 | The service-role key is not used outside `src/server/` | grep the source | RLS bypass in a request path |
| 9.5 | Environment variables are validated at boot and the app fails fast | Unset a required variable and start | Silent misconfiguration |
| 9.6 | The git history is scanned for secrets | Run the host's secret scanner | Leaked historical key |
| 9.7 | Any key that was ever exposed is rotated | Confirm the rotation in the provider dashboard | A known-leaked key is live |

## 10. Payments

| # | Control | How to verify | Fails when |
|---|---|---|---|
| 10.1 | The amount is computed server-side and the client value is ignored | Tamper with the amount | Underpayment |
| 10.2 | Webhook signatures are verified against the raw body | Send a payload with a bad signature | Forged payments |
| 10.3 | Webhook handlers are idempotent (duplicate event id → no-op) | Deliver the same event twice | Double credit |
| 10.4 | The browser's success redirect is not trusted | Skip the webhook and hit the return URL | Order marked paid without payment |
| 10.5 | Order creation uses an idempotency key | Double-click checkout | Duplicate orders |
| 10.6 | Payment provider reference and amount are recorded | Inspect `payments` | No audit trail |
| 10.7 | Refunds cannot exceed the captured amount | Attempt an over-refund | Financial loss |
| 10.8 | No card number, CVV or track data is stored, logged or sent to analytics | grep the schema, the logs and the analytics calls | PCI scope breach |
| 10.9 | Refunds are behind a permission and write an audit log | Attempt a refund as a support agent | Unauthorized refunds |

## 11. Data protection — ASVS V14

| # | Control | How to verify | Fails when |
|---|---|---|---|
| 11.1 | Only necessary personal data is collected | Review every form field | Over-collection |
| 11.2 | Sensitive fields are masked in admin lists and logs | Inspect the UI and the log output | PII exposure |
| 11.3 | A data export request works end to end | Run the export | Regulatory exposure |
| 11.4 | An erasure request works end to end | Run the erasure | Regulatory exposure |
| 11.5 | Retention schedules are implemented | Run the purge job | Indefinite retention |
| 11.6 | Backups are enabled and a restore has been tested | Restore to a scratch environment | Unrecoverable data loss |

## 12. Logging — ASVS V16

| # | Control | How to verify | Fails when |
|---|---|---|---|
| 12.1 | Authentication, authorization and administrative actions are logged | Perform each action and check the log | No forensic trail |
| 12.2 | Logs contain no passwords, tokens, cookies or card data | grep the log output | Credential leak via logs |
| 12.3 | Error responses contain no stack traces, SQL or internal identifiers | Trigger an error | Information disclosure |
| 12.4 | Errors carry a correlation id | Trigger an error and look for the id | Untraceable failures |
| 12.5 | Administrative actions record actor, action, target, result and timestamp | Inspect `audit_logs` | Unattributable changes |

## 13. Dependencies and supply chain — ASVS V15

| # | Control | How to verify | Fails when |
|---|---|---|---|
| 13.1 | The lockfile is committed | `git ls-files \| grep lock` | Non-reproducible builds |
| 13.2 | The dependency audit runs in CI with no unaddressed high/critical advisories | Run the audit | Known vulnerabilities |
| 13.3 | The dependency count is minimal | Review `package.json` | Excess attack surface |
| 13.4 | No dependency is installed from an unverified source | Inspect `package.json` sources | Supply-chain risk |
| 13.5 | Install scripts are not needed, or are reviewed | Inspect `npm install --ignore-scripts` output | Arbitrary code at install time |

## 14. Testing

| # | Control | How to verify | Fails when |
|---|---|---|---|
| 14.1 | The authorization matrix test passes | Run the suite | Cross-role access |
| 14.2 | The RLS test suite passes with user-scoped clients | Run the suite | Data leaks |
| 14.3 | Injection payloads are rejected without state change | Submit payloads | Injection |
| 14.4 | Upload rejection tests pass | Run the suite | Upload bypass |
| 14.5 | Webhook signature and replay tests pass | Run the suite | Forged or double-processed payments |
| 14.6 | Security headers are asserted in a test | Run the suite | Headers removed in a refactor |
| 14.7 | Rate limiting is asserted in a test | Run the suite | Limits silently broken |

## 15. Reporting

| # | Rule |
|---|---|
| 15.1 | Report **implemented**, **tested**, **unverified** and **known gaps** separately. |
| 15.2 | Never claim the application is "fully secure", "certified" or "ASVS compliant". Compliance is an assessment performed by a qualified reviewer against the standard. |
| 15.3 | A control that was not tested is reported as untested, even if the code looks correct. |
| 15.4 | A control that could not be verified in this environment is reported as **Blocked**, with the reason. |

---

## Result table

Copy this into the completion report.

| Section | Passed | Failed | Blocked | Notes |
|---|---:|---:|---:|---|
| 1. Authentication | | | | |
| 2. Sessions | | | | |
| 3. Authorization | | | | |
| 4. Row Level Security | | | | |
| 5. Input validation | | | | |
| 6. Injection | | | | |
| 7. Headers and transport | | | | |
| 8. File handling | | | | |
| 9. Secrets | | | | |
| 10. Payments | | | | |
| 11. Data protection | | | | |
| 12. Logging | | | | |
| 13. Dependencies | | | | |
| 14. Testing | | | | |
| **Total** | | | | |

Related: `references/application-security.md` (the control set),
`references/authentication-and-rbac.md` (the authorization matrix),
`references/supabase-security-and-architecture.md` (RLS specifics),
`references/payment-integration.md` (payment controls),
`templates/qa-checklist.md` (the functional QA checklist).
