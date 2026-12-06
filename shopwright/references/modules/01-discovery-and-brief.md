# Module 01 — Discovery and brief

The first module has no interface and no table. It produces one artefact: a written
brief that turns a sentence into a set of decisions somebody can disagree with. Every
later module reads this brief, so an omission here is an omission everywhere.

## Scope

**In scope.** Reading the request; separating what the user stated from what the
request implies; deciding the stack tier; writing `docs/project-brief.md`; deciding
which questions are worth asking.

**Out of scope.** Choosing a brand direction (module 02), choosing a schema
(module 04), and anything that requires credentials the user has not supplied. If the
brief needs a credential to be complete, the brief records the credential as
outstanding — it does not block on it.

**The one-sentence contract.** The user is not expected to specify pages, colours,
tables, sections or admin features. Infer them, apply professional defaults, and write
the inference down. The user asked for a store, not for a questionnaire.

## Data model

The brief is a Markdown document at `docs/project-brief.md`. It has no database
representation — it is a build artefact that ships with the project and is versioned
alongside it.

```markdown
# Project brief — <store name>

## 1. Classification
| Field | Decision |

## 2. Assumptions made without asking
1. …

## 3. Shipping zones
| Zone | Countries | Flat rate (minor units) |

## 4. Payments
## 5. Optional surfaces
| Feature | Enabled |

## 6. Open questions
## 7. Definition of done
```

**The classification table.** The request yields at least these determinations, and
each one gets a row:

| Field | Example | Why it matters |
|---|---|---|
| Business | Aurelia Leatherworks | Appears in metadata, receipts and the header |
| What it sells | hand-made leather bags | Decides whether a cart and a SKU exist at all |
| Site type | Storefront plus admin back-office | Decides the route map |
| Stack tier | Tier 1 | Decides how much is specified and what the report may claim |
| Currency | USD | Decides the minor-unit exponent and the formatting |
| Locale | en | Decides formatting, dates and the hreflang set |
| Tax mode | exclusive | Decides whether tax is added at checkout or baked into the price |

**The assumptions list.** Each assumption is one numbered line: the inference, and
the reason it was safe to make. "The store sells physical goods, so the checkout
collects a delivery address rather than a billing-only one" is an assumption. "The
shop is a dropshipper with no stock" is a fact you would have to ask about, because
getting it wrong changes module 08 entirely.

## Routes

None. This module produces no page and no endpoint. It produces a document.

The only routes it touches are the ones it *specifies for later modules*: the brief
records the intended public, account and admin surfaces so that module 03 can build
the route map without re-deriving them.

## UI states

None. But the brief records the states that later modules must implement, so a
decision made here does not get silently dropped:

| Decision | Recorded as |
|---|---|
| Does the catalogue need faceted filtering? | Yes — facets on category, price band, availability |
| Is guest checkout allowed? | Yes — account offered after the order is placed |
| Does the store need a wishlist? | Yes — a `wishlists` table, one per account |
| Are reviews moderated? | No — published on submission, editable by the author |

## Security requirements

- **The brief never carries a secret.** No API key, no password, no connection
  string with a password in it, no service-role key. If a decision depends on a
  secret, the brief names the variable and records it as outstanding.
- **The brief is not personal data.** It records decisions about the business, not
  about individuals. If a user asks for a site for a named person, record the public
  brand name only.
- **The brief travels with the repository.** Treat it as a public document. Do not
  paste an internal URL, an internal hostname, a customer name or a revenue figure
  into it.
- **Assumptions are auditable.** A reader must be able to tell the difference between
  what the user said and what you inferred. Never present an inference as a
  requirement.

## Acceptance tests

1. `docs/project-brief.md` exists and every field in the classification table has a
   decision — no blank cells, no "TBD".
2. Every inference appears in the assumptions list with a reason.
3. The number of questions asked of the user is zero or fewer than three, and each
   one changed the build materially.
4. Every open question names who must answer it and what it blocks.
5. The definition-of-done section has at least ten checkboxes and each one is
   verifiable by running something.
6. A reader who did not see the original sentence can rebuild the scope of the
   project from the brief alone.
7. No credential-shaped string appears in the brief.

## Do not

- Do not ask for pages, colours, sections, tables or admin features that the request
  implies.
- Do not treat the brief as a contract with the user. It is a record of assumptions.
- Do not start building before the brief exists. Ten minutes here prevents a rewrite.
- Do not put a secret, a customer name or an internal hostname in it.
- Do not write a paragraph where a table row would do.
- Do not leave a decision blank because it was awkward. Write the assumption you
  made and move on.
