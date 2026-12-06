# Module 16 — Analytics and consent

The default is no analytics. A shop that wants to know where its customers go can
ask, and the answer is respected on the server as well as in the browser.

## Scope

**In scope.** The privacy-respecting default, the consent banner, how consent is
recorded, what may be measured, and the withdrawal path.

**Out of scope.** A data platform, a tag manager, and attribution modelling. This
module is about the line between measuring a shop and profiling a person.

**The default.** Nothing is measured until the visitor agrees. Not a page view, not
an outbound click, not a scroll depth.

## Data model

Consent is a record, not a cookie:

| Field | Type | Notes |
|---|---|---|
| `id` | uuid | Primary key |
| `visitor_id` | uuid | A random identifier generated for this visitor. Not derived from anything personal |
| `consent_state` | text | `pending`, `accepted`, `rejected`, `withdrawn` |
| `categories` | jsonb | The granted categories: `analytics`, `marketing` |
| `source` | text | Where the banner appeared |
| `decided_at` | timestamptz | Nullable. Null while pending |
| `updated_at` | timestamptz | Not null, default now |

No table holds a raw address, a device fingerprint, a cross-site identifier, or a
behavioural profile. A `visitor_id` is a random value the shop generated; it is not
derived from an address, a user agent or a device fingerprint.

## Routes

| Route | Method | Purpose |
|---|---|---|
| `/api/consent` | GET | Reads the current consent state |
| `/api/consent` | POST | Records a decision |
| `/api/consent/withdraw` | POST | Withdraws consent |
| `/admin/settings/consent` | GET, PATCH | The banner copy and the categories, for staff |

**Consent is enforced server-side.** The measurement endpoint reads the consent
state before it records anything. A blocked client-side tracker is the easy case; a
server-side endpoint that records unconditionally is the one that matters.

## UI states

| State | Behaviour |
|---|---|
| Banner before a decision | A single clear banner with an accept button, a reject button and a link to the policy. It does not cover the page |
| Banner after acceptance | The banner disappears. The choice is remembered across visits |
| Banner after rejection | The banner disappears. Nothing is measured |
| Consent withdrawn | The choice is honoured from that moment. Existing records are handled by the retention rule |
| Policy opened | The full list of what is measured, with the categories the visitor can refuse |
| No consent storage available | The default applies: nothing is measured |

## What may be measured

| Category | Examples | Allowed without consent |
|---|---|---|
| Essential | The consent decision itself, the order funnel, the server logs needed to run the shop | Yes. It is necessary to operate the shop |
| Analytics | Page views, referrer, aggregate funnel steps | No |
| Marketing | Campaign parameters, retargeting identifiers | No |
| Never | Behavioural profiles, cross-site identifiers, device fingerprinting, keystroke or session replay, precise location, or anything that identifies a person without their knowledge | No, under any consent state |

**No personal data in an analytics payload.** No email address, no full address, no
order identifier that maps to a person, no raw query string that might contain one.
A product identifier and a funnel step are fine.

## Security requirements

- **Consent is enforced on the server.** The measurement endpoint checks the state
  before writing.
- **No fingerprinting.** No canvas hash, no audio fingerprint, no font enumeration,
  no combination of attributes that identifies a device.
- **No cross-site identifiers.** The store's identifier stays on the store's domain.
- **No session replay** on a checkout, and no replay on any page that contains a
  customer detail.
- **The banner is not a dark pattern.** Reject is as easy to find as accept, in the
  same place, with the same visual weight. There is no pre-ticked box.
- **Personal data is not in the analytics payload.** Not hashed into a name, not
  prefixed. Absent.
- **Retention is bounded.** Analytics records are deleted on a schedule that is
  written down, not on an assumption.
- **Consent records are auditable.** The record of what a visitor agreed to, and
  when, is kept for as long as the obligation requires.

## Acceptance tests

1. With no consent recorded, the measurement endpoint records nothing.
2. After accepting, a measurement endpoint records the event and the category.
3. After rejecting, the endpoint records nothing.
4. After withdrawing, the endpoint records nothing again.
5. The banner offers accept and reject with equal prominence, and no category is
   pre-ticked.
6. No analytics payload contains an email address, a name, an address, an order
   identifier or a payment reference.
7. No identifier is sent to a domain other than the store's own.
8. No fingerprinting script is loaded, and the banner makes no network request to a
   third party before a decision.
9. The retention period is documented and the deletion job exists.
10. The consent record shows when the decision was made and which categories it
    covered.

## Do not

- Do not measure anything before a decision.
- Do not check consent only in the browser.
- Do not pre-tick a marketing category.
- Do not load a third-party analytics script before the decision.
- Do not fingerprint.
- Do not record session replay on a checkout or an account page.
- Do not put personal data in an analytics event.
- Do not make rejecting harder than accepting.
- Do not keep records without a stated retention period.
