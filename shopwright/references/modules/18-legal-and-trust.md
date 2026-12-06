# Module 18 — Legal and trust

The legal pages are where a shop states what it promises. Getting them wrong is
costly; getting them absent is worse. The skill supplies structure and a checklist —
never the words, and never a substitute for a lawyer.

## Scope

**In scope.** The set of legal and trust pages, what each must contain, how the
content is managed, and the review process.

**Out of scope.** Legal advice. Every template in this module is marked **"review
with a lawyer"**, and the completion report must say that these pages were
generated from a template and have not been reviewed.

**The rule.** The shop states only what it can honour. A return window that the
order record does not enforce is a promise the code breaks.

## The page set

| Page | Slug | Must state | Review |
|---|---|---|---|
| Privacy policy | `/pages/privacy` | What is collected, why, the lawful basis, how long it is kept, who it is shared with, the customer's rights, how to exercise them, and the contact for a data request | Required |
| Terms of service | `/pages/terms` | Who may use the site, the contract of sale, prices and payment, delivery, returns, liability, governing law and jurisdiction | Required |
| Shipping policy | `/pages/shipping` | Dispatch times, delivery estimates, carriers, zones, and the cost | Required |
| Returns and refunds | `/pages/returns` | The window, the condition, who pays the return shipping, how long a refund takes, the exceptions | Required |
| Contact | `/pages/contact` | The contact addresses, the hours, the response expectation, the company details | Required |
| Cookie policy | `/pages/cookies` | What is stored, what is essential, what needs consent, how to withdraw | Required when analytics are used |
| Accessibility statement | `/pages/accessibility` | The conformance level claimed, the known limitations, the contact and the process | Recommended |
| Security posture | `/pages/security` | How payments are handled, how data is protected, how to report a vulnerability | Recommended |

## Data model

The content lives in `cms_pages` with `page_type = 'legal'`. It is not a table per
policy, and it is not hard-coded into a component.

| Column | Notes |
|---|---|
| `slug` | Unique. The route segment |
| `title`, `body` | The content. Stored as the structured content the editor produces |
| `page_type` | `legal`, `editorial`, `help`, `landing` |
| `status` | `draft` or `published`. A legal page is drafted, reviewed and then published |
| `reviewed_by` | Nullable. Who reviewed it, and when |
| `reviewed_at` | timestamptz, nullable |
| `version` | integer. Which revision is live |

The `reviewed_by` and `reviewed_at` columns are the point. A page that has never
been reviewed says so on the page itself.

## Routes

| Route | Purpose |
|---|---|
| `/pages/[slug]` | A published policy page |
| `/pages/contact` | The contact page, with the contact form |
| `/api/contact` | The contact form submission |
| `/admin/content?type=legal` | The legal pages in the back-office |

## UI states

| State | Behaviour |
|---|---|
| Page not published | A 404 to the public. The route exists but refuses |
| Page published but never reviewed | The page carries a visible notice that it is a template awaiting review. Until it is reviewed, it should not be published at all |
| Returns window differs from the order record | The page and the code must agree. A test asserts that the number in the policy is the number the code enforces |
| Contact form submitted | A confirmation, and the submission recorded |
| Contact form failed | A message, and no lost input |
| Contact form rate limited | The limit is stated with the wait time |
| Security page without a reporting address | The page says where to report, or it does not claim to be a security page |

## Security requirements

- **The contact form is rate limited** per address and per origin, and its content
  is sanitised on write.
- **The contact form does not send email.** It records a submission. The store
  replies from a real address through the notification system.
- **No personal data is collected by a legal page.** A privacy policy that reads the
  visitor's address, or any page that tracks, is a disclosure.
- **The policy pages are published content**, editable by staff with
  `content.write`, and every change is audited.
- **The page that states the return window must be the page the code reads.** A
  single number, defined once, used by both.
- **The security page states the truth.** If card data does not reach the
  application, it says so. If the store does not have a security contact, it does
  not claim one.
- **No claim the shop cannot support.** "Guaranteed next-day delivery" on a store
  that ships in three days is a breach of contract, not a marketing flourish.

## Acceptance tests

1. Every required page exists, is published, and has a non-empty body.
2. Every legal page carries the "review with a lawyer" notice until a reviewer is
   recorded against it.
3. The return window in the policy is the same number the order code enforces, and a
   test asserts it.
4. The shipping policy's zones match the shipping zones in configuration.
5. The contact form is rate limited, and the limit is documented.
6. The contact form records a submission and sends no email directly.
7. A submission containing markup is stored sanitised.
8. Every legal page is editable by staff with `content.write` and every change is
   audited.
9. The privacy policy names every category of data the store actually collects, and
   the list matches the tables in the schema.
10. No legal page claims a certification, a guarantee or a processing time the
    store has not confirmed.

## Do not

- Do not publish generated legal text as final.
- Do not present a template as a reviewed document.
- Do not state a return window the code does not enforce.
- Do not claim a certification, a rating, a guarantee or a delivery time that the
  business has not confirmed.
- Do not collect personal data on a policy page.
- Do not let the contact form send email directly.
- Do not let a policy page be edited without an audit record.
- Do not leave a required page as a placeholder.
