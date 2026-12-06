# Premium Quality Bar

Premium is not a look. It is a set of properties that a reviewer can check, a script
can partly check, and a customer can feel. This document is that definition. Every
criterion below is written so that two people looking at the same build reach the same
verdict.

**Scope:** the storefront, the admin back-office and the marketing surfaces of a
project built with this skill. The criteria are objective: each one has an observable
pass condition. "Looks premium" is not a criterion and cannot be scored.

**Sibling documents:** the token names, thresholds and budgets quoted here are the ones
in `references/design-system-playbook.md`, `references/premium-ui-components.md`,
`references/motion-animation-engineering.md` and
`references/accessibility-and-performance.md`. Where this document quotes a number, it
quotes that document's number, so the three agree. Where a number here is stricter than
the accessibility floor, the stricter number is the premium bar and the floor is
noted as the floor.

---

## How to use this bar

1. Score each of the twelve sections after the build, not during it. Scoring during
   the build produces a description of intent.
2. Walk every criterion and write the evidence next to it — a file path, a measured
   number, a screenshot, a test name. A criterion with no evidence is **not met**.
3. Mark the mandatory criteria. A weighted average must never let a critical failure
   pass, so the mandatory criteria are pass/fail regardless of the total score.
4. Any criterion you could not evaluate is **not met** until you evaluate it. An
   unmeasured criterion is not a partial pass; it is an open one.
5. Put the score sheet in the completion report with the evidence, and state the
   sections you could not evaluate and why.

**Pass condition:** every mandatory criterion is met, and the weighted total is at
least 85 out of 100. A build with 92 points and one unmet mandatory criterion does
not pass.

---

## 1. Design consistency

- Every colour, size, radius, shadow and easing in the codebase comes from a token in
  `app/globals.css`; a grep for a literal hex value in a component returns nothing.
- The three colour roles from the playbook are respected: `--color-primary` for the
  primary action, `--color-primary-hover` for its hover state, `--color-surface` for
  page and card surfaces, `--color-ink` for text, `--color-border` for rules.
- Radii follow the scale without variation: `--radius-sm` (4 px) on inputs and table
  cells, `--radius-md` (8 px) on buttons and cards, `--radius-lg` (12 px) on feature
  cards and panels, `--radius-xl` (16 px) on media. One radius for interactive
  surfaces, one for media — no per-component variety.
- Vertical spacing is a multiple of 4 px, taken from the `space-1` … `space-16` scale
  or the semantic `gutter`, `section-y` and `stack-sm/md/lg` gaps. Layout uses `gap`
  and `space-y`, never ad-hoc margins.
- Type is drawn only from the scale: `--text-display`, `--text-h1`, `--text-h2`,
  `--text-h3`, `--text-h4`, `--text-body-lg`, `--text-body`, `--text-body-sm`,
  `--text-caption`. No custom font size appears in a component.
- Elevation is one of `--shadow-elev-1`, `--shadow-elev-2`, `--shadow-elev-3`,
  `--shadow-focus` — never a hand-written box-shadow.
- The accent colour occupies no more than 5% of the visible surface area on any
  screen, and no more than three accent-coloured elements are visible at once.
- The same signature device from the archetype's signature device table appears on
  every page of the public site.

## 2. State completeness

- Every data-bound region — product grid, cart, orders list, account page, admin
  table, dashboard chart — implements a loading state, an empty state, an error state
  and a success state.
- No spinner outlives its request: a loading indicator disappears when the data
  arrives, fails, or is empty, in every path including a slow network and a failed
  fetch.
- Loading states use a skeleton whose geometry matches the final layout, so the
  transition to loaded content produces no layout shift.
- Every empty state states what is missing and offers the next action — "no orders
  yet, browse the catalogue" — rather than showing a blank panel.
- Every error state names the failure in plain language, offers a retry, and keeps
  the user's entered data so they do not have to type it again.
- Forms show per-field validation messages tied to the field with
  `aria-describedby`, plus a summary of all errors at the top of the form when
  submission fails.
- The cart, the wishlist and the checkout each have a distinct empty state; they do
  not share one generic message.

## 3. Motion

- Only `transform` and `opacity` are animated. No animation touches `height`,
  `width`, `top`, `left`, `box-shadow` or `filter`.
- Every duration comes from the motion vocabulary: 150 ms micro for hover, focus and
  press; 250 ms standard for dropdowns, accordions, tabs and tooltips; 400 ms emphasis
  for hero entrances, modals and the cart drawer. Nothing exceeds 600 ms, and any
  duration outside the 150–300 ms interaction band is a deliberate entrance
  transition rather than feedback for a click.
- Every easing comes from a token: `--ease-standard`, `--ease-entrance`, `--ease-exit`,
  `--ease-emphasized`.
- `prefers-reduced-motion: reduce` removes every animation and transition in the
  product — the global rule sets duration to 0.01 ms and the motion library reads the
  media query — and no content is revealed only by animating into place.
- Nothing auto-plays with sound. Video is click-to-play with a poster image, and the
  audio is muted until the user starts it.
- Stagger steps between list items stay between 60 ms and 100 ms.
- Hover feedback is a colour or opacity shift at 150 ms with `--ease-standard`; a
  pressable item scales to `scale-[0.98]`; an interactive element never shifts layout
  on hover.

## 4. Layout and responsiveness

- The build was reviewed at 360 px, 390 px, 768 px, 1024 px, 1440 px and 1920 px, and
  the review artefacts exist for all six.
- No horizontal scrollbar appears at any of those six widths, including on the widest
  data table, which scrolls inside its own container.
- No content sits behind a fixed navbar or a sticky header. The offset is applied in
  the layout so the first element of the page is visible on load.
- Every interactive target is at least 44 × 44 CSS pixels, which is stricter than the
  24 × 24 px floor of WCAG 2.2 criterion 2.5.8; icon-only buttons use `size-9`
  (36 px) at the floor and grow to 44 px for the premium bar.
- Adjacent destructive controls are separated by at least 8 px so a mis-tap cannot hit
  the wrong one.
- The content container stops growing at `--container-content` (75 rem / 1200 px) or
  `--container-wide` (90 rem / 1440 px) depending on the page, and content is
  centred rather than stretched to 1920 px.
- The grid follows the playbook: 4 columns below `md`, 8 columns from `md` to `lg`,
  12 columns from `lg` up, with a gutter of 1.5 rem → 2 rem → 3 rem. Layout uses
  `grid-cols-12` and `col-span-*`, never absolute positioning.
- At 360 px and 390 px the navigation collapses into a menu button, and at 768 px the
  product grid moves from one column to two and the filter panel becomes a drawer.

## 5. Content integrity

- No filler copy remains: no padding paragraphs, no sample sentences standing in for
  real content, and no repeated stock sentence reused as a product description.
- No placeholder strings of any kind remain in the shipped bundle — no "your logo
  here", no "product 1", no bracketed slot markers, no unresolved template token.
- Every image carries an `alt` attribute. Informative images get descriptive alt
  text naming the subject; decorative images get `alt=""`.
- Every form control has an associated `<label>` with a matching `htmlFor`, and no
  control relies on a placeholder as its only label.
- Every product has a real name, a real description, a real price in integer minor
  units with a currency code, and a real category — or the product is not published.
- Every page title and meta description is unique and describes that page's actual
  content.
- No broken link, no dead internal anchor, and no image with a missing asset. The
  link and image crawls return zero failures.

## 6. Imagery and originality

- Every image is original artwork, generated artwork, or an asset with a recorded
  licence and source. No image is copied from another site, and no competitor's
  photography, logo, screenshot or marketing material appears anywhere in the
  project.
- No third-party brand logo, wordmark, favicon or trademarked product shot appears in
  the site, the admin app or the assets folder.
- Product imagery is consistent in background, lighting, angle and crop across the
  whole catalogue; a viewer can tell that the photography belongs to one shoot.
- The hero image is a real asset for this brand, not a generic gradient with stock
  text overlaid.
- Images are served in a modern format with fallbacks — AVIF with a WebP fallback and
  a raster fallback for older browsers — and every content image goes through the
  image component with a correct `sizes` value.
- The `priority` or `preload` flag is set on exactly one image per page, the LCP
  image.
- The art direction matches the brand register: a luxury build is quiet and
  high-contrast, a mass-market build is dense and bright. The imagery does not read as
  a different industry than the copy.

## 7. Copy voice

- The site speaks in one voice throughout, and that voice is written down in the
  project brief before the copy is written.
- The voice uses concrete verbs: "add to cart", "check out", "track order", "return
  an item" — not "experience", "unlock", "elevate" or "discover".
- No exclamation mark appears in a sentence that also contains a factual claim, and
  no sentence contains more than one.
- No unsupported superlative appears: "best", "leading", "world's", "number one",
  "unmatched" and "unbeatable" are absent unless a specific, verifiable claim
  substantiates them, and the substantiation is in the brief.
- No fabricated proof — no invented testimonials, ratings, customer counts, awards,
  certifications or press quotes. Where a statistic is used, its source is recorded.
- Product descriptions state facts a buyer can act on — material, fit, care, delivery
  — and do not repeat the product name in every sentence.
- Buttons name the action they perform, and the label matches what the button does.
- The same term is used for the same thing everywhere: "bag" or "cart", not both;
  "sign in" or "log in", not both.

## 8. Performance

- Core Web Vitals are measured at the 75th percentile and meet the budget: LCP
  ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1.
- The bundle budget holds: shared first-load JavaScript ≤ 120 KB gzip, any single
  route ≤ 170 KB gzip, and client JavaScript on a content page ≤ 40 KB gzip.
- Image budgets hold: hero image ≤ 250 KB before optimisation, product card image
  ≤ 80 KB.
- Font payload is ≤ 45 KB per weight per subset, self-hosted, with `font-display:
  swap` and adjusted fallback metrics so the swap causes no layout shift.
- Cumulative layout shift is zero on load for every page: images and embeds reserve
  their space with explicit dimensions, and skeletons match the final geometry.
- Only the LCP image is prioritised; every other content image is lazy-loaded.
- Fonts are preloaded only for the weights used above the fold.
- The performance budget is enforced by a script in CI, not checked by eye.

## 9. Accessibility

- The site meets WCAG 2.2 Level AA, verified by an automated axe scan on every route
  in the accessibility suite with zero violations.
- Body text meets a 4.5:1 contrast ratio, large text — 24 px regular or 18.66 px bold
  and above — meets 3:1, and UI component boundaries and icons meet 3:1.
- Every interactive element shows a visible focus ring: 2 px outline with a 2 px
  offset, at least 3:1 against adjacent colours, applied through
  `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring`
  from one shared class.
- Every flow is completable with the keyboard alone, including add to cart, variant
  selection, coupon entry, checkout, address entry and admin actions.
- Every interactive element has an accessible name that includes its visible label;
  `aria-label` adds information but never replaces a visible word a voice-control
  user speaks.
- Dialogs and drawers trap focus, close on `Escape`, and return focus to the element
  that opened them.
- There is exactly one `<main>` and one `<h1>` per page, and heading levels descend
  without skipping a level.
- The first focusable element on every page is a skip link that becomes visible on
  focus.
- No information is conveyed by colour alone; an error carries an icon and text
  alongside the colour.
- `prefers-reduced-motion: reduce` is honoured site-wide.

## 10. Commerce correctness

- Order totals are computed on the server from the database. A request that supplies a
  total has that value ignored, and the server's total is the one stored and charged.
- Money is stored and computed in integer minor units with an ISO currency code.
  There is no float in any price, discount, tax or shipping calculation.
- Order creation is idempotent: a repeated request with the same idempotency key
  returns the original order and creates no second one.
- Stock decrements conditionally inside the order transaction, so two buyers of the
  last unit produce one order and one refusal.
- Every quantity is a positive integer, bounded at the schema and at the boundary.
- Coupons cannot be stacked beyond the combination rules, cannot be redeemed twice by
  the same customer, and cannot discount more than the subtotal.
- Refunds cannot exceed the captured amount, require a named permission, and write
  an audit-log entry.
- Payment state advances only through a verified webhook. The browser's return URL
  never marks an order paid.
- Every price, stock badge and availability message on the storefront reflects the
  current database state rather than a value cached at build time.

## 11. Admin quality

- The admin modules are the modules this business needs — for a shop: products,
  variants, inventory, orders, shipments, refunds, customers, coupons, content and
  reports. A generic dashboard of generic metrics is not a substitute.
- Every destructive action — deleting a product, refunding an order, changing a
  role, bulk publishing — is confirmed in a dialog that names what will happen and
  how many records are affected.
- Every destructive action writes an audit-log row with the actor, the action, the
  target, the result and the timestamp.
- Every admin list supports filtering and sorting on real columns, and pagination on
  large tables.
- Empty states in the admin teach: "no orders in this date range, try widening the
  filters" rather than an empty table.
- The admin runs on its own surface with its own layout, its own origin and its own
  security checks, and it does not share the storefront's navigation or third-party
  scripts.
- Permission-gated controls are hidden from users who lack the permission **and** the
  action is refused server-side when called directly. The UI is convenience; the
  server is the boundary.
- Numbers in the admin are correct and useful: money is formatted in the store's
  currency with tabular numerals, dates use the store's timezone, and empty
  dashboard widgets show a real zero rather than a blank space.

## 12. Trust and legal

- The privacy policy page exists and describes the data actually collected, the
  purposes, the retention periods and the contact for a subject request.
- The terms of service page exists and states the order, fulfilment, cancellation and
  liability terms that apply.
- The shipping and delivery page states the delivery options, the costs, the
  delivery times and the destinations served.
- The returns and refunds page states the return window, the condition
  requirements, who pays return shipping and how refunds are issued.
- A contact page exists with a working route — a form that submits to the server, or
  a real address — and the same contact details appear in the footer.
- The payment provider is named honestly, and so is the security posture: the site
  states what it does protect, and it never claims certification it does not hold.
- Prices are shown with a currency and, where the law requires it, with the taxes and
  duties stated separately or included and labelled.
- Business identity details — the legal name, the registered address, the company
  number where one exists — appear where a customer can find them.
- No fabricated trust signals: no invented review counts, no fake "trusted by"
  logos, no stock badges from companies the business is not part of.

---

## Automated checks

These are the mechanical checks a script can perform. Run them in CI where possible.

**Cheap — no browser needed (text and static analysis):**

| Check | How | Fails when |
|---|---|---|
| Placeholder scan | Regex over the built output and the source tree for placeholder markers, filler copy and unresolved template tokens | Any marker found |
| Alt-text presence | Parse every `<img>` and `<Image>` in the source and assert an `alt` attribute exists | An image without `alt` |
| Label presence | Parse every `input`, `select`, `textarea` and assert a matching `label[for]` or `aria-label` | An unlabelled control |
| Token-only colours | Grep for hex literals and raw `rgb()` values in component files | A literal colour outside the token file |
| Literal-value scan | Grep components for literal pixel values that duplicate an existing token | A hardcoded spacing or size |
| Reduced-motion rule presence | Assert the `@media (prefers-reduced-motion: reduce)` block exists in the global stylesheet | The block is missing |
| Focus-ring presence | Assert every interactive component carries the shared focus-visible class | A control without a ring |
| Bundle size | Read the build output and compare First Load JS and each route against the budget | A budget is exceeded |
| Image weight | Stat every asset in the image directory against the per-type budget | An asset is over budget |
| Unused-token detection | Diff the tokens declared in `app/globals.css` against the tokens referenced in the source and report tokens used nowhere | Reported for cleanup; not a failure on its own |
| Secret scan | Scan the source tree and the git history for credential-shaped strings | A credential-shaped string |
| Link and image crawl | Follow every internal link and request every referenced image | A broken link or a missing asset |

**Needs a browser:**

| Check | How | Fails when |
|---|---|---|
| Contrast computation | Render the page, read the computed foreground and background colours, compute the WCAG contrast ratio | Body text below 4.5:1, large text or UI boundary below 3:1 |
| Automated accessibility scan | Run the axe engine on every route in the accessibility suite | Any violation |
| Focus visibility | Tab through the flow and assert a visible focus ring on every stop | A control with no visible ring |
| Keyboard path | Complete each flow with the keyboard alone | A flow that cannot be completed |
| Viewport review | Screenshot each page at 360, 390, 768, 1024, 1440 and 1920 px and assert no horizontal overflow | Overflow, clipped content or hidden content at any width |
| Layout shift | Measure CLS while loading each page | CLS above 0.1 |
| Interaction latency | Measure INP on the interactive surfaces | INP above 200 ms |
| LCP measurement | Measure the LCP element on each template page | LCP above 2.5 s |
| Reduced-motion behaviour | Load the site with the media query emulated and assert no transform or opacity transition occurs | An animation still runs |
| Touch target size | Measure the bounding box of every interactive element | A target below 44 × 44 px |
| Cart and checkout behaviour | Drive the cart and checkout with the browser and assert the server's totals are the ones shown | The displayed total differs from the server's |
| Empty and error states | Force each state with a test fixture — empty result, failed request — and screenshot it | A state is missing or blank |

---

## Manual review

These cannot be automated, because they are judgements about whether the result is
right for this business and this audience.

- **Register fit.** Does the design read as the intended price tier and industry? A
  luxury shoe shop that reads as a mass-market catalogue has failed on register even
  if every token is correct.
- **Originality of voice.** Do the headlines sound like a person with something to
  say, or like a template filling slots? Read the hero, three product descriptions and
  the footer copy aloud.
- **Art direction.** Do the images look like one shoot, and do they look chosen? A
  technically correct grid of mismatched stock reads as generic.
- **Proof and honesty.** Is every claim substantiated, and is the absence of invented
  proof felt as restraint rather than as thinness?
- **Copy specificity.** Would a buyer learn something useful from the product
  description, or only from the title?
- **Empty-state teaching.** Does the empty cart state explain what to do next in a
  way that a new customer would find useful?
- **Admin usefulness.** Would a person running this business daily find the admin
  screens organised around their actual work, or around a generic template's
  categories?
- **Trust surface.** Do the privacy, shipping, returns and contact pages read as
  written by a business that intends to be held to them?
- **Motion restraint.** Does the motion guide the eye, or announce itself? A site
  where everything animates is a site where nothing does.
- **Small-screen honesty.** Sit with the site at 390 px and try the primary task —
  browse, add to cart, check out — with a thumb. Does anything feel cramped,
  unreachable or hidden?

---

## Scoring sheet

Score each section from 0 to the weight. **Mandatory** criteria are pass/fail: a
section containing an unmet mandatory criterion scores zero for that criterion
regardless of the rest of the section's performance.

**Mandatory criteria — these must all be met for the build to pass:**

| # | Section | Mandatory criterion |
|---|---|---|
| 1 | Design consistency | Every colour, size, radius, shadow and easing comes from a token; no literal value in a component |
| 2 | State completeness | Every data-bound region has loading, empty, error and success states, and no spinner outlives its request |
| 3 | Motion | `prefers-reduced-motion: reduce` removes every animation, and nothing auto-plays with sound |
| 4 | Layout and responsiveness | Reviewed at all six widths with no horizontal scroll and no content hidden behind a fixed navbar |
| 5 | Content integrity | No placeholder or filler copy in the shipped build; every image has alt text; every form control has a label |
| 6 | Imagery and originality | No competitor's photography, logo, screenshot or marketing material appears anywhere in the project |
| 7 | Copy voice | No unsupported superlative and no fabricated testimonial, rating, award or certification |
| 8 | Performance | LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1, measured — not estimated |
| 9 | Accessibility | WCAG 2.2 AA: 4.5:1 body text contrast, visible focus ring on every interactive element, every flow completable by keyboard |
| 10 | Commerce correctness | Totals recomputed server-side, money in integer minor units, order creation idempotent, stock decrement conditional |
| 11 | Admin quality | Real domain modules; every destructive action confirmed and written to the audit log |
| 12 | Trust and legal | Privacy, terms, shipping, returns and contact pages all present and accurate; no fabricated trust signals |

**Section scores:**

| # | Section | Weight | Mandatory criteria met | Score (0–weight) | Evidence |
|---|---|---:|---|---:|---|
| 1 | Design consistency | 10 | | | |
| 2 | State completeness | 10 | | | |
| 3 | Motion | 5 | | | |
| 4 | Layout and responsiveness | 10 | | | |
| 5 | Content integrity | 8 | | | |
| 6 | Imagery and originality | 5 | | | |
| 7 | Copy voice | 5 | | | |
| 8 | Performance | 12 | | | |
| 9 | Accessibility | 15 | | | |
| 10 | Commerce correctness | 12 | | | |
| 11 | Admin quality | 5 | | | |
| 12 | Trust and legal | 3 | | | |
| | **Total** | **100** | | | |

**How to read the total:**

1. **Pass** — all twelve mandatory criteria met, total ≥ 85, and no section scored
   below 60% of its weight.
2. **Conditional** — all mandatory criteria met, total between 70 and 84. The build
   ships with the named shortfall recorded in the completion report as a known issue.
3. **Fail** — any mandatory criterion unmet, or total below 70, or any section below
   40% of its weight. Do not present the build as premium.

**Rules for the score sheet:**

1. A criterion with no evidence scores zero. Do not score a criterion on the belief
   that the code is probably right.
2. A criterion you could not evaluate scores zero and is listed in the report's
   unverified section. It is not a partial score.
3. Weights are fixed for a reason: accessibility and commerce correctness carry more
   weight than copy and motion because a failure in them costs the customer money or
   excludes them.
4. Never adjust a weight to change an outcome. If a section genuinely does not apply,
   say so in the report and state which criterion you substituted.
