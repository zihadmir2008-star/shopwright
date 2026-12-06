# Module 09 — Customer accounts

An account is not a feature you switch on because the marketing copy asked for one.
It is a promise about a person's data, and it has to be kept.

## Scope

**In scope.** Registration, login, verification, recovery, sessions, password
storage, and the privacy tools that let a customer export or delete their own data.

**Out of scope.** Staff roles (module 10) and the order record (module 06). This
module covers the person, not what they bought.

**The invariant.** The session token never leaves the server in a readable form, and
a session can be revoked without waiting for it to expire.

## Data model

### `profiles`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | Primary key. Matches the identity provider's user identifier |
| `email` | text | Not null. Unique, stored normalised to lower case |
| `email_verified_at` | timestamptz | Nullable. Null until verified |
| `full_name` | text | Nullable |
| `phone` | text | Nullable. Stored in a normalised form |
| `marketing_opt_in` | boolean | Not null, default false |
| `created_at` | timestamptz | Not null, default now |
| `updated_at` | timestamptz | Not null, default now |

### `sessions`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | Primary key |
| `user_id` | uuid | Not null, references `profiles` |
| `token_hash` | text | **Unique.** The SHA-256 hash of the session token |
| `created_at` | timestamptz | Not null, default now |
| `expires_at` | timestamptz | Not null |
| `last_seen_at` | timestamptz | Not null, default now |
| `revoked_at` | timestamptz | Nullable. Null while the session is live |
| `user_agent` | text | Nullable. For the "your devices" list |
| `ip_hash` | text | Nullable. Hashed, never the raw address |

The cookie carries a random 32-byte token. The database stores only its hash. A
database dump therefore does not contain a usable session.

### `password_reset_tokens`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | Primary key |
| `user_id` | uuid | Not null, references `profiles` |
| `token_hash` | text | **Unique.** The hash of the reset token |
| `expires_at` | timestamptz | Not null. Short-lived — minutes, not hours |
| `used_at` | timestamptz | Nullable. Set on first use |
| `created_at` | timestamptz | Not null, default now |

A reset token is single-use: the redemption transaction marks it used, and the
unique index on the token hash makes a second use impossible.

### The session cookie

| Attribute | Value | Why |
|---|---|---|
| `HttpOnly` | set | Script cannot read it |
| `Secure` | set | It is sent over TLS only |
| `SameSite` | `Lax` | It is not sent on a cross-site POST |
| `Path` | `/` | Scoped to the application |
| `Max-Age` | the session lifetime | It expires on the server as well |

## Routes

| Route | Method | Notes |
|---|---|---|
| `/register` | GET, POST | Creates the profile and sends a verification message |
| `/login` | GET, POST | Verifies the password, rotates the session |
| `/logout` | POST | Revokes the session server-side, then clears the cookie |
| `/verify` | GET | Consumes the verification token |
| `/forgot-password` | GET, POST | Starts a recovery. Always the same response |
| `/reset-password` | GET, POST | Consumes the reset token, sets the new password |
| `/account` | GET | The overview |
| `/account/profile` | GET, PATCH | Edit the profile |
| `/account/security` | GET | Password change, session list, revoke |
| `/account/data/export` | POST | Starts a data export |
| `/account/data/delete` | POST | Starts an account deletion |
| `/api/sessions` | GET | The customer's live sessions |
| `/api/sessions/[id]` | DELETE | Revokes one session |

## UI states

| State | Behaviour |
|---|---|
| Unverified account | A banner explains what to do. The account can read but not place an order |
| Registration with an existing address | The same confirmation as a successful registration. No hint that the address exists |
| Login failed | One message for a wrong password, a wrong address and an unknown account |
| Too many attempts | The form says to wait, with the actual wait time. It does not say whether the account exists |
| Reset link expired | The page explains that the link has expired and offers to start again. It does not reveal whether the address is registered |
| Reset link already used | The same expiry-style message |
| Session expired mid-flow | The customer is returned to the step they were on, not to the start |
| Data export ready | A signed, expiring link to a machine-readable file |
| Deletion scheduled | What is deleted, what is retained and why, and when it happens |

## Security requirements

- **Passwords are hashed with Argon2id**, or with the identity provider's maintained
  storage when one is in use. The parameters — memory cost, iterations, parallelism
  — are recorded in the completion report. A plain hash, a fast hash or a bare
  digest is not acceptable.
- **Session rotation on login and on privilege change.** A new token is issued and
  the old one revoked whenever the authentication level changes.
- **No user enumeration.** Registration, login and recovery return the same response
  whether or not the account exists, and take roughly the same time. The difference
  is a single generic message.
- **Reset tokens are single-use and short-lived.** The redemption is one atomic
  transaction: mark the token used, revoke every live session, set the password.
- **Recovery links are Host-header safe.** The link is built from a configured
  public origin, never from the request's `Host` header. A forged host must not be
  able to redirect a password reset to an attacker's domain.
- **Email verification is required** before the account can be used for anything
  that matters. An unverified account is a distinct state with limited rights.
- **Multi-factor authentication for staff.** See module 10.
- **Breached-password checking.** A password that appears in a known breach list is
  refused at the point of setting it.
- **Rate limits** on login, registration, recovery and verification, per account and
  per address.
- **Session cookies are `HttpOnly`, `Secure` and `SameSite=Lax`.**
- **Data export and deletion are real.** Export produces a machine-readable file of
  the customer's own data. Deletion anonymises or removes it, and says what is kept
  and why (an order record has a retention obligation).
- **No personal data in logs.** Not an email address, not a phone number, not a
  reset token.

## Acceptance tests

1. The password is stored as an Argon2id hash with recorded parameters; the plain
   password appears nowhere in the database or in a log.
2. The session cookie is `HttpOnly`, `Secure` and `SameSite=Lax`.
3. The database stores only a hash of the session token, and the token is 32 random
   bytes.
4. Logging in issues a new session and revokes the previous one.
5. A reset token used twice fails the second time.
6. A reset token older than its expiry fails.
7. Registration, login and recovery return identical responses and comparable
   timing for a known and an unknown address.
8. A password-reset link built from a forged `Host` header still points at the
   configured origin.
9. Changing a password revokes every other session for that account.
10. A customer can export their own data and can request their own deletion, and
    neither action exposes another customer's records.
11. Revoking a session takes effect on the next request, not at token expiry.
12. Rate limits trigger after the documented number of attempts.

## Do not

- Do not store a plain or an unsalted password.
- Do not store a session token in readable form.
- Do not reveal whether an address is registered.
- Do not build a reset link from the request's `Host` header.
- Do not reuse a reset token.
- Do not let a session survive a password change.
- Do not put an email address, a phone number or a token in a log line.
- Do not offer a "remember me" that stores the password.
- Do not implement account deletion as a request that nobody acts on.
