# Worked Example — "Build a premium creative portfolio website."

**This is the skill's own output for that request.**

> "Build a premium creative portfolio website."

The trap here is the shop button. A portfolio is a portfolio site, so the instinct is
to add "services", "pricing" and a "Buy" button next to the case studies. The
archetype is explicit: **no cart, no checkout, no pricing, no SKU**. A portfolio's
conversion action is a conversation — an enquiry form and a resume — and everything
else on the site exists to make that conversation credible.

The second trap is the template. A portfolio that looks like every other portfolio is
worse than no portfolio, because the work is supposed to be the thing that is
distinctive. The register has to be legible as *this* person's work.

---

## 1. Classification

| Field | Value | Reasoning |
|---|---|---|
| Industry | Creative / design | "Creative portfolio" |
| Website category | **Brochure site** | Not commerce, not an application |
| Primary archetype | **Portfolios** | Direct match |
| Secondary archetype | None | — |
| Business objective | Win enquiries from people commissioning work | The measurable action is a form submission |
| Primary conversion action | **Send an enquiry** | Not "add to cart" |
| Target audience | Creative directors and clients, time-poor, sceptical | They judge in fifteen seconds |
| Price tier | Premium | The modifier, and the rate the work commands |
| Region | Not stated → one locale | Deferred |

---

## 2. Brand and design direction

**Brand:** *Alden Rowe* — an independent design practice.

**Personality:** deliberate · typographic · unhurried.

**How this differs from the other worked examples — deliberately:**

| Aspect | Footwear | AI SaaS | Restaurant | Portfolio |
|---|---|---|---|---|
| Register | Luxury, editorial, material | Clinical, technical | Warm, atmospheric | Expressive, personal |
| Palette | Cognac + warm paper | Slate + one electric accent | Charcoal + candlelight | Paper + a single vermilion |
| Type | Cormorant display + Inter | Space Grotesk + Inter + Mono | Cormorant Garamond + Barlow | High-contrast didone + geometric sans |
| Imagery | Product on stone | Screenshots and data | Food and interior photography | The work itself, and nothing else |
| Signature device | The material spec strip | The run inspector | The printed-menu column | The index row with its dotted leader |
| Motion | Slow, 250 ms | Fast, 140 ms | Warm, 400 ms | Expressive, 500 ms, clip-path reveals |
| Layout | Product grid | Dense data surfaces | Asymmetric editorial | Deliberate grid breaks |

**Anti-patterns to avoid:** a uniform three-card grid, stock photography, a
services-with-prices table, a "Shop" link, oversized centred hero copy above the
fold, and animation that delays reading.

---

## 3. Route map

### Public
| Route | Purpose |
|---|---|
| `/` | The intro and the selected work |
| `/work` | The index, filterable by discipline |
| `/work/[slug]` | A case study: the images, the story, the client, the year |
| `/about` | The studio, the practice, the services offered |
| `/contact` | The enquiry form |
| `/admin` | Studio login, the project list, the enquiry inbox |

**No cart, no checkout, no pricing, no SKU, no reviews with star ratings.** The only
form a visitor can submit is an enquiry.

---

## 4. Key data entities

| Entity | Why it exists |
|---|---|
| `projects` | A case study: title, discipline, client, year, summary, body, status |
| `project_images` | The gallery, with alt text and an order |
| `services` | What the studio offers — described, never priced |
| `contact_messages` | The enquiry, with the name, the contact details and the budget band |
| `site_settings` | The studio's details, its tagline, its availability |
| `owners` | The single person who can edit the content |

**Explicitly not modelled:** products, variants, carts, orders, payments, coupons,
inventory, order items, discounts.

---

## 5. Backend and security decisions

| Decision | Reason |
|---|---|
| A draft project is invisible to the public | Publication is a row policy, so an unpublished case study cannot be reached by guessing a slug |
| The enquiry form is the only public write | One form, one table, one rate limit, one validation schema |
| A honeypot field, silently dropped | Telling a bot it was detected only teaches it to retry differently |
| The enquiry inbox is readable by the studio only | The public role cannot read a single message |
| No images in the repository | The gallery is data with an alt text, not binary blobs in git |
| The resume is a link, not a paywalled download | — |

---

## 6. Admin surface

| Module | Portfolio-specific content |
|---|---|
| Projects | Create, edit, reorder, publish, unpublish |
| Enquiries | The inbox, with a read/unread state |
| Services | Edit what the studio offers |
| Settings | Name, tagline, contact details, availability |

**Deliberately absent:** products, orders, inventory, refunds, coupons, staff roles
beyond a single owner. Archetype 9 says the permissions are `owner` only.

---

## 7. The five journeys to test

1. **Land → read the work → open a case study.** The images have alt text, the
   narrative is readable, and the page states plainly which parts are the work and
   which are process.
2. **Filter the work by discipline.** The filter is a URL, so a filtered index can be
   shared.
3. **Send an enquiry.** It validates on the server, it is rate limited, and a
   duplicate submission from the same address is refused.
4. **A draft project is unreachable.** It resolves to a 404 for the public and is
   still in the studio's project list.
5. **Keyboard and reduced motion.** Every control is reachable by keyboard, and
   `prefers-reduced-motion` removes the scroll reveals entirely — the content is
   visible by default and the animation only enhances it.

---

## 8. Assumptions

| # | Assumption | Default | Reversible? |
|---|---|---|---|
| 1 | One person edits the content | A single owner role | Yes |
| 2 | The work is in the database, not in git | Yes | Yes |
| 3 | No newsletter | A single enquiry form | Yes |
| 4 | The enquiry captures a budget band | Free text, optional | Yes |
| 5 | One locale | English | Yes |

---

## 9. Questions that would be asked

1. **Who else needs to edit the work?**
   *Why it matters:* decides whether the permission model stays `owner`-only.
   **Default:** one owner.
2. **Are the case studies written or embedded?**
   *Why it matters:* changes the editor, the sanitisation rules and the SEO surface.
   **Default:** plain text with a safe subset of Markdown.
3. **Is there a newsletter?**
   *Why it matters:* adds a signup and a consent record.
   **Default:** no newsletter.

---

## 10. Acceptance criteria

**Public**
- [ ] The index is filterable by discipline and the filter is a URL.
- [ ] A case study shows the work, the client, the year and the discipline.
- [ ] The enquiry form validates on the server and is rate limited.
- [ ] There is no cart, no checkout, no price and no SKU anywhere in the codebase.

**Quality**
- [ ] Every image has alt text and explicit dimensions; the site works with images off.
- [ ] `prefers-reduced-motion` removes the scroll reveals.
- [ ] Every navigation control is reachable by keyboard with a visible focus ring.
- [ ] SEO metadata, canonical URL and structured data are accurate.
- [ ] No fabricated client names, awards, testimonials or "featured in" claims.

Related: `references/industry-archetypes.md` (archetype 9) ·
`references/premium-ui-components.md` · `references/motion-animation-engineering.md` ·
`references/accessibility-and-performance.md` · `references/seo-and-content.md`
