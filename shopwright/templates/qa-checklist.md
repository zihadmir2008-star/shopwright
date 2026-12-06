# QA Checklist

**When to load this:** during Step 12 (verify) and again after every round of fixes.
This is the checklist that turns "it looks done" into "it is done".

**How to use it:** copy into the project as `docs/qa-checklist.md`, mark every line
Pass / Fail / **Blocked**, and keep the result table in the completion report.

> **Blocked** means *this check could not be performed in the current environment* —
> a missing credential, an unavailable tool, a service that needs live data. A
> Blocked check must be reported explicitly. It is never the same as Pass, and it is
> never silently skipped.

**Definition of done:** every applicable line is marked; every Fail has a fix or an
accepted-risk note; every Blocked has a reason and a follow-up action; the build
gates all pass.

---

## 1. Build gates

Run these first. Nothing else matters if the build is red.

| # | Check | Command | Pass criteria |
|---|---|---|---|
| 1.1 | Type check | `npx tsc --noEmit` | Zero errors |
| 1.2 | Lint | `npx eslint .` (`next lint` was removed in Next.js 16) | Zero errors, zero warnings |
| 1.3 | Unit tests | `npx vitest run` | All pass |
| 1.4 | Integration tests | `npx vitest run --config vitest.integration.config.ts` | All pass |
| 1.5 | End-to-end tests | `npx playwright test` | All pass |
| 1.6 | Production build | `npm run build` | Succeeds with no warnings |
| 1.7 | Type strictness | `tsconfig.json` | `"strict": true` |

A build that passes locally but fails in CI is a failed build.

---

## 2. Browser and console hygiene

| # | Check | How | Pass criteria |
|---|---|---|---|
| 2.1 | No console errors | Playwright listener fails the run on `console.error` | Zero |
| 2.2 | No unhandled promise rejections | Fail the run on `pageerror` | Zero |
| 2.3 | No failed network requests | Track `requestfailed` and 4xx/5xx responses | Zero unexpected |
| 2.4 | No hydration mismatch errors | Search the console output | Zero |
| 2.5 | No React key warnings | Search the console output | Zero |
| 2.6 | No "text content did not match" errors | Search the console output | Zero |
| 2.7 | Fonts and images load | Inspect the network log | No 404s |
| 2.8 | No layout shift on load | Observe the page while it settles | CLS ≈ 0 |

```ts
// tests/e2e/fixtures/console.ts — fail the run on console errors
import { test as base, expect } from '@playwright/test';

export const test = base.extend({
  page: async ({ page }, use) => {
    const errors: string[] = [];

    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));

    await use(page);

    expect(errors, `Console errors:\n${errors.join('\n')}`).toEqual([]);
  },
});
```

---

## 3. Responsive review matrix

Review **every** template page at each width. Screenshot each one and actually look at
it — a screenshot you did not open is not a review.

| Viewport | Typical device | What to inspect |
|---|---|---|
| 360 px | Small Android | Horizontal overflow, tap target size, nav collapse, stacked grids, truncated text |
| 390 px | Modern phone | Same, plus safe-area insets, sticky bar overlap with the browser chrome |
| 768 px | Tablet portrait | The 1→2 column boundary, the nav breakpoint, filter panel behaviour |
| 1024 px | Tablet landscape / small laptop | The nav-expand breakpoint, 2→3 column grids, sidebar behaviour |
| 1440 px | Laptop | The primary desktop layout, container max-width |
| 1920 px | Large monitor | The container does not stretch; content is not lost in whitespace |

| # | Check | Pass criteria |
|---|---|---|
| 3.1 | No horizontal scrollbar at any width | `document.documentElement.scrollWidth <= clientWidth` |
| 3.2 | No element extends past the viewport | Visual inspection + an automated overflow check |
| 3.3 | Text is not clipped | Titles wrap; long product names truncate deliberately |
| 3.4 | Tap targets ≥ 44 × 44 px on touch widths | Automated check of interactive elements |
| 3.5 | The sticky header does not cover focused content | `scroll-padding-top` is set on `html` |
| 3.6 | Modals and drawers fit the viewport | Height ≤ 100vh, content scrolls internally |
| 3.7 | Tables either scroll or collapse to cards | No crushed columns |
| 3.8 | Images keep their aspect ratio | No layout shift, no distortion |

---

## 4. Accessibility — WCAG 2.2 AA

| # | Check | How | Pass criteria |
|---|---|---|---|
| 4.1 | No serious or critical axe violations | `axe-core` in Playwright | Zero |
| 4.2 | Keyboard-only traversal | Walk the primary journey with Tab only | Every control reachable, no trap |
| 4.3 | Visible focus on every interactive element | Tab through | Ring visible on every one |
| 4.4 | Focus is not trapped outside a modal | Open and close a modal | Focus returns to the trigger |
| 4.5 | Menus open by keyboard | Tab to a menu trigger | Opens on focus and Enter |
| 4.6 | Every input has a programmatic label | axe + manual | Zero unnamed fields |
| 4.7 | Errors are associated with their field | `aria-describedby` + `aria-invalid` | Every error announced |
| 4.8 | Images have alt text (empty when decorative) | axe + manual | Zero missing alt |
| 4.9 | Heading order is sequential | Manual outline check | No skipped levels |
| 4.10 | Colour contrast ≥ 4.5:1 for body text, ≥ 3:1 for large text and UI | Automated contrast check | Zero failures |
| 4.11 | Dynamic updates are announced | `aria-live` regions | Cart count, toasts, search results |
| 4.12 | Reduced motion removes animation | Enable the OS setting and reload | No motion |
| 4.13 | Page has a language attribute | `html[lang]` | Present |
| 4.14 | Page has a title and a skip link | Manual | Present and working |

---

## 5. Performance

| # | Check | Budget | How |
|---|---|---|---|
| 5.1 | LCP (75th percentile) | ≤ 2.5 s | Lighthouse CI |
| 5.2 | INP | ≤ 200 ms | Lighthouse CI / field data |
| 5.3 | CLS | ≤ 0.1 | Lighthouse CI |
| 5.4 | Initial JS bundle | [your budget, e.g. ≤ 150 kB gzip] | Build output |
| 5.5 | Largest image | ≤ 200 kB | Asset audit |
| 5.6 | Fonts | ≤ 3 families, self-hosted, `display: swap` | Network panel |
| 5.7 | Below-the-fold images are lazy | `loading="lazy"` | Inspect the markup |
| 5.8 | The LCP image is preloaded | `priority` on the hero image | Inspect the markup |
| 5.9 | No layout shift on load | CLS ≈ 0 | Lighthouse |
| 5.10 | `next/image` uses correct `sizes` | No oversized downloads | Network panel |

```yaml
# lighthouse-ci.json
ci: { collect: { url: ['http://localhost:3000/'] } }
assert: {
  assertions: {
    'categories:performance': ['error', { minScore: 0.9 }],
    'categories:accessibility': ['error', { minScore: 0.95 }],
    'largest-contentful-paint': ['error', { maxNumericValue: 2500 }],
    'cumulative-layout-shift': ['error', { maxNumericValue: 0.1 }],
    'total-byte-weight': ['warn', { maxNumericValue: 1500000 }],
  }
}
```

---

## 6. Critical journey run sheets

Run each journey **manually at least once** in a browser, in addition to the automated
test. Record the outcome.

### 6.1 Customer journey (ecommerce)

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Land on the home page | Renders with no console errors | |
| 2 | Open the category menu | Lists the categories; keyboard works | |
| 3 | Filter by size and colour | Grid updates; the result count updates | |
| 4 | Open a product | Gallery, price, size grid, stock states correct | |
| 5 | Select an unavailable size | It is visibly disabled; it cannot be selected | |
| 6 | Add to cart without choosing a size | Blocked with a clear message | |
| 7 | Select a size and add to cart | Drawer opens; the header count and total update | |
| 8 | Change the quantity | The server recomputes the total | |
| 9 | Apply a coupon | The discount appears; the server revalidates it | |
| 10 | Check out | Address, delivery, payment, review steps work | |
| 11 | Confirm the order | The confirmation page shows the server-computed total | |
| 12 | Track the order in the account | The order appears with its status | |

### 6.2 Customer journey (SaaS)

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Sign up and verify the email | The account becomes active | |
| 2 | Complete onboarding | The workspace is created | |
| 3 | Use the core feature | It works and persists | |
| 4 | Read the usage and plan page | The numbers match the database | |
| 5 | Manage the API key | The key is shown once and can be revoked | |
| 6 | Sign out and back in | The session behaves correctly | |

### 6.3 Admin journey

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Sign in as an admin | The admin layout loads | |
| 2 | Open the overview | The KPIs match the database, not hardcoded numbers | |
| 3 | Create a product with a variant and stock | It appears in the storefront | |
| 4 | Edit the price | The storefront shows the new price | |
| 5 | Change an order status | The transition is legal; the customer is notified | |
| 6 | Issue a refund | It is recorded; the payment status updates | |
| 7 | View the audit log | The actions above are present with actor and timestamp | |
| 8 | Sign in as a support agent | Admin modules without permission are refused | |

### 6.4 Authorization journey

| # | Check | Expected | Result |
|---|---|---|---|
| 1 | Customer A requests customer B's order | `404` | |
| 2 | Customer A inserts an order directly via the client | Rejected by RLS | |
| 3 | Support agent opens a refund screen | `403` / refused | |
| 4 | Analyst attempts a write | `403` | |
| 5 | Anonymous request to an admin route | `401` or a redirect to sign-in | |
| 6 | Tampered checkout amount | The server's computed total is used | |

---

## 7. Content honesty

| # | Check | Pass criteria |
|---|---|---|
| 7.1 | No placeholder text in the shipped build | No filler text, no "TODO", no "Coming soon" on a live page |
| 7.2 | No fabricated testimonials or reviews | Every quote is attributable and real, or the section is absent |
| 7.3 | No fabricated ratings or structured data | `aggregateRating` only where real reviews exist |
| 7.4 | No fabricated certifications, awards or press | Absent unless real |
| 7.5 | Business details are real | Address, phone, email and legal pages match reality |
| 7.6 | Demo data is labelled and isolated | Only in development, clearly marked |

```bash
# Scan the source for placeholder markers
grep -rnE "lorem ipsum|TODO|FIXME|Coming soon|Your .* here" src/ app/ 2>/dev/null  <!-- skill-allow-placeholder -->
```

---

## 8. SEO

| # | Check | Pass criteria |
|---|---|---|
| 8.1 | Every public page has a unique title and description | Present, 50–160 characters |
| 8.2 | Canonical URL on every page | Absolute, self-referencing |
| 8.3 | `metadataBase` is configured | Open Graph images resolve to absolute URLs |
| 8.4 | `sitemap.xml` includes the public pages | Valid XML |
| 8.5 | `robots.txt` allows the public pages and blocks the admin | Correct |
| 8.6 | Structured data is valid | Passes the schema validator; contains only real values |
| 8.7 | Product pages have `Product` + `BreadcrumbList` JSON-LD | Present |
| 8.8 | Images have descriptive alt text | Present |
| 8.9 | Heading hierarchy is sequential | No skipped levels |
| 8.10 | URLs are readable | Lowercase, hyphenated, ASCII |

---

## 9. Deployment

| # | Check | Pass criteria |
|---|---|---|
| 9.1 | Migrations applied before the new version serves traffic | Order verified in CI logs |
| 9.2 | Environment variables set for the target environment | All present; the app boots |
| 9.3 | The deployed site responds on the production URL | `200` |
| 9.4 | A smoke path works in production | Sign in → browse → checkout (test mode) |
| 9.5 | Security headers present in production | Same assertions as local |
| 9.6 | `robots.txt` and `sitemap.xml` reachable | `200` |
| 9.7 | No secret in the deployed client bundle | Grep the built assets |
| 9.8 | Rollback path documented and understood | Written in the deployment docs |

---

## 10. Result table

| Section | Pass | Fail | Blocked | Notes |
|---|---:|---:|---:|---|
| 1. Build gates | | | | |
| 2. Console hygiene | | | | |
| 3. Responsive matrix | | | | |
| 4. Accessibility | | | | |
| 5. Performance | | | | |
| 6. Journeys | | | | |
| 7. Content honesty | | | | |
| 8. SEO | | | | |
| 9. Deployment | | | | |
| **Total** | | | | |

**Blocked items** — list each with the reason and the follow-up:

| Item | Why blocked | Follow-up | Owner |
|---|---|---|---|
| | | | |

---

## 11. The REFINE loop

When something fails:

1. Fix it.
2. Re-run the **specific** check that failed.
3. Re-run the full affected section — a layout fix often breaks a11y, and a fix that
   changes an image often reintroduces layout shift.
4. Update the result table.
5. Repeat until the acceptance criteria pass.

Do not mark a section Pass on the strength of a fix you have not re-verified.

Related: `references/testing-and-quality-assurance.md` (the test strategy),
`references/accessibility-and-performance.md` (budgets and standards),
`references/acceptance-criteria.md` (the definition of done),
`references/vercel-deployment.md` (deployment verification),
`templates/security-checklist.md` (the security checklist).
