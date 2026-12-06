# Module 17 — Email and notifications

Transactional mail is the part of the store the customer reads once and relies on
completely. It is also the part that gets skipped, and then a failed order is
invisible.

## Scope

**In scope.** The transactional template set, the transactional and marketing
boundary, the domain authentication records, the send path, and the preferences a
customer can control.

**Out of scope.** The order record (module 06) and the announcement content
(module 11). This module defines what gets sent and how.

**The rule.** Transactional mail is sent because the shop owes the customer
something. Marketing mail is sent because the shop wants something. They use
different templates, different lists and different rules, and a customer who
unsubscribes from marketing still receives their order confirmations.

## Data model

### The template set

| Template | Trigger | Contains |
|---|---|---|
| Order confirmation | The order is placed | The order number, the line items, the totals, the delivery address, the expected dispatch window |
| Payment failed | The provider reports a failure | A plain reason and what to do next. No provider internals |
| Shipping dispatched | The order moves to `shipped` | The carrier, the tracking reference, the dispatch date |
| Delivery confirmation | The order moves to `delivered` | A thank you and where to find support |
| Refund issued | The refund is confirmed | The amount, the method, the days to expect it |
| Return received | The return is accepted | What happens next and how long it takes |
| Password reset | A recovery is requested | A single-use link and when it expires |
| Email verification | A registration completes | A single-use link |
| Newsletter confirmation | A double opt-in signup | A single-use confirmation link |

### `notifications`

The record of what was sent. It is a ledger, not a log file.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | Primary key |
| `user_id` | uuid | Nullable. Null for a guest order |
| `email` | text | Not null. The address it was sent to |
| `template` | text | Not null. The template key from the table above |
| `order_id` | uuid | Nullable |
| `status` | text | Not null. `queued`, `sent`, `failed`, `bounced` |
| `provider_message_id` | text | Nullable. The provider's identifier |
| `error` | text | Nullable. The failure reason, without the address |
| `created_at` | timestamptz | Not null, default now |
| `sent_at` | timestamptz | Nullable |

## Routes

| Route | Method | Purpose |
|---|---|---|
| `/api/notifications` | POST | Queues a transactional message |
| `/api/newsletter/unsubscribe` | POST | Unsubscribes from marketing |
| `/account/notifications` | GET | What the customer receives and how often |
| `/admin/notifications` | GET | The send ledger, filterable by status |

## Domain authentication

Three records decide whether a message is delivered or filed as spam.

| Record | Purpose | Example |
|---|---|---|
| SPF | Lists the servers permitted to send for the domain | `v=spf1 include:provider.example -all` |
| DKIM | Signs the message so the receiver can verify it | A 2048-bit key pair, published in DNS |
| DMARC | Says what to do when SPF or DKIM fails | `v=DMARC1; p=quarantine; rua=mailto:dmarc@example.com` |

The pattern for the domain is a subdomain, for example `orders.example.com`, with the
marketing list on a separate subdomain so the transactional reputation is not
affected by a campaign.

## UI states

| State | Behaviour |
|---|---|
| Queued | The order is placed and the message is waiting. The customer sees the confirmation regardless of the mail provider's timing |
| Sent | Recorded with the provider's identifier |
| Failed | Recorded with the reason. The order is unaffected. A failed order email does not un-place an order |
| Bounced | The address is marked as undeliverable. The order still stands |
| Resend | The customer can ask for one more. It creates a new row rather than overwriting the old one, and it is rate limited |
| Marketing unsubscribed | The customer still receives order mail. Only the campaign list is affected |
| The template has no address | The message is skipped and the reason is recorded. The order proceeds |

## Security requirements

- **No header injection.** A subject line built from a customer's name can carry a
  newline and add a header. The name is encoded, and the subject is built with a
  template that escapes it.
- **No secrets in a template.** A template is rendered in a system that has
  configuration in scope. A provider key must not be reachable from a template
  context.
- **No user content is rendered raw.** A product name with markup in an email body
  is still an injection. Everything is encoded.
- **Every link is built from a configured origin.** Not from the request's `Host`
  header. A password-reset link built from a forged host is an account takeover.
- **Reset and verification tokens are single-use and short-lived.** The same token
  rules as module 09.
- **Transactional mail is not optional.** A customer who unsubscribes from marketing
  still receives order confirmations. The two lists are separate.
- **Addresses are stored normalised**, and a bounced address is suppressed
  automatically.
- **Rate limits** on resends and on marketing sends. A flood of transactional mail
  to one address is a bug, not a feature.
- **No address, token or order content in an application log.** The log records the
  notification identifier and the status.

## Acceptance tests

1. An order confirmation is queued when the order is placed, with the order number
   and the server-computed totals.
2. A product name containing a newline does not add a header to the message.
3. A product name containing markup is encoded in the body.
4. A password-reset email link points at the configured origin even when the request
   carries a forged `Host` header.
5. A reset link used twice fails the second time.
6. A customer who unsubscribes from marketing still receives an order confirmation.
7. A failed send does not change the order's state.
8. A resend creates a new notification row and is rate limited.
9. The SPF, DKIM and DMARC records exist and are published, and the completion report
   says so — or says plainly that they are outstanding.
10. No email address, token or order content appears in an application log.

## Do not

- Do not build a subject line by concatenating a customer name.
- Do not render user content into an email body without encoding it.
- Do not build a link from the request's `Host` header.
- Do not treat marketing unsubscription as blocking transactional mail.
- Do not put a provider key in reach of a template.
- Do not log an address or a token.
- Do not claim a message was delivered without a provider confirmation.
- Do not let a failed email roll back an order.
