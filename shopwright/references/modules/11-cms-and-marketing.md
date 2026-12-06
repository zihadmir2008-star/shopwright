# Module 11 — CMS-lite content and marketing

A small shop does not need a content management system. It needs a way to change a
sentence on a page, a banner that says something this week, and a mailing list — and
it needs the ability to do that without a deploy.

## Scope

**In scope.** Content pages, banners, the announcement bar, the newsletter, and the
promotional surfaces a shop actually uses.

**Out of scope.** The catalogue (module 04), the order record (module 06) and the
transactional email (module 17). This module is about the shop talking to its
customers.

**The rule.** One table for all editorial content. A campaign does not get a table.

## Data model

### `cms_pages`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | Primary key |
| `slug` | text | Unique. The route segment |
| `title` | text | Not null |
| `body` | text | Not null. The stored content, sanitised on write |
| `page_type` | text | Not null. `legal`, `editorial`, `help`, `landing` |
| `status` | text | Not null. `draft`, `published` |
| `seo_title` | text | Nullable. Falls back to `title` |
| `seo_description` | text | Nullable |
| `published_at` | timestamptz | Nullable |
| `updated_by` | uuid | Nullable. The staff member who last changed it |
| `created_at` | timestamptz | Not null, default now |

A page type drives the template, not a separate table per type. A "hero banner" is a
row in `cms_pages` with `page_type = 'landing'`.

### `faqs`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | Primary key |
| `question` | text | Not null |
| `answer` | text | Not null |
| `category` | text | Nullable. A grouping key, not a table |
| `position` | integer | Not null. The display order |
| `published` | boolean | Not null, default false |

### `newsletter_subscribers`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | Primary key |
| `email` | text | Not null, unique, lower case |
| `status` | text | Not null. `pending`, `subscribed`, `unsubscribed` |
| `source` | text | Nullable. Where the signup came from |
| `subscribed_at` | timestamptz | Nullable |
| `unsubscribed_at` | timestamptz | Nullable |
| `created_at` | timestamptz | Not null, default now |

A double opt-in means the row is created as `pending` and becomes `subscribed` when
the confirmation link is followed.

### Banners

A banner is a `cms_pages` row with `page_type = 'landing'` plus a schedule. Rather
than a new table, the schedule lives in two nullable columns on `cms_pages`:

| Column | Type | Notes |
|---|---|---|
| `starts_at` | timestamptz | Nullable. Null means "no start" |
| `ends_at` | timestamptz | Nullable. Null means "no end" |

## Routes

| Route | Method | Audience | Effect |
|---|---|---|---|
| `/pages/[slug]` | GET | Public | Renders a published page |
| `/api/announcement` | GET | Public | The current announcement bar |
| `/api/newsletter` | POST | Public | Subscribes an address |
| `/api/newsletter/confirm` | GET | Public | Confirms a double opt-in |
| `/api/newsletter/unsubscribe` | POST | Public | Unsubscribes |
| `/admin/content` | GET | Admin | The page list |
| `/admin/content/[id]` | GET, PATCH | Admin | Edit a page |
| `/admin/newsletter` | GET | Admin | The subscriber list |

## UI states

| State | Behaviour |
|---|---|
| Page not published | A 404 to the public. The route exists but refuses |
| Page with an empty body | The admin editor says the page is empty. The public page explains that the content is being written |
| No announcement in the current window | The bar is not rendered at all. It leaves no space behind |
| Announcement outside its window | The same. A scheduled banner that has not started must not appear |
| Newsletter already subscribed | A neutral confirmation, identical to a new subscription. It does not confirm that an address is on the list |
| Newsletter failed to send | The subscription is still recorded as pending, with the reason in the log |
| Unsubscribe for an unknown address | A neutral confirmation. It does not confirm whether the address existed |
| Admin content list with many drafts | Paginated and filterable by status and page type |

## Security requirements

- **Content is sanitised on write and encoded on render.** A page body, a banner and
  a frequently asked question are all untrusted input. Nothing is rendered as raw
  markup.
- **The announcement bar has no user-supplied content.** It comes from a published
  page row that staff control. It cannot carry a script, an unescaped quote or a
  third-party embed.
- **The newsletter endpoint is write-only.** It never returns whether an address is
  subscribed. It is rate limited per address and per origin.
- **Double opt-in** for a marketing list, with a single-use confirmation token.
- **The unsubscribe link always works** and never requires a sign-in. Marketing
  consent has to be withdrawable without friction.
- **Editing content requires `content.write`.** Reading the page list requires
  `content.read`.
- **Every content change is audited** with the actor and the before and after state.
- **A public page is only public once published.** The row-level-security policy
  exposes only `status = 'published'` rows to a customer.

## Acceptance tests

1. A page body containing markup is stored sanitised and rendered encoded.
2. An unpublished page returns a 404 to the public route and is absent from the
   public page list.
3. The announcement endpoint returns nothing outside the banner's window, and the
   bar leaves no gap in the layout when it is absent.
4. The newsletter endpoint returns the same response for a new address and an
   existing one.
5. The newsletter endpoint is rate limited, and the limit is documented.
6. A staff member without `content.write` cannot edit a page, and the attempt is
   refused server-side and audited.
7. Every content change produces an audit row.
8. A published page can be edited by an authorised staff member and the change is
   visible on the public route without a deploy.
9. The unsubscribe link works without a sign-in and takes effect immediately.

## Do not

- Do not create a table per banner, per campaign or per carousel position.
- Do not render content as raw markup.
- Do not let the announcement bar carry user-supplied content.
- Do not reveal whether an address is on the list.
- Do not require a sign-in to unsubscribe.
- Do not publish a page without a title and a body.
- Do not let a customer write content.
