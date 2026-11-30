# Worked Example — "Build a marketplace for handmade sellers."

**This is the skill's own output for that request.**

> "Build a marketplace for handmade sellers."

This is the hardest classification in the set. The word "marketplace" implies a
**multi-party model**: buyers, sellers, platform operators, and money that flows
between them. It shares vocabulary with ecommerce (listings, orders, reviews) but
differs structurally in three places:

1. **The seller is a user**, not a product attribute.
2. **The platform takes a commission**, so there is a payout ledger, not just an
   order total.
3. **Trust and safety is a first-class subsystem**, because strangers transact.

Reusing the single-tenant shop blueprint here would produce a storefront that cannot
pay a seller, cannot verify them, and cannot handle a dispute.

---

## 1. Classification

| Field | Value | Reasoning |
|---|---|---|
| Industry | Multi-vendor commerce / handmade goods | "Marketplace" + "sellers" |
| Website category | Two-sided marketplace | Buyers and sellers, platform-mediated |
| Primary archetype | **Marketplaces** | Direct match |
| Secondary archetype | Ecommerce (the buyer's view of the catalog) | Buyers experience a storefront |
| Business objective | Connect buyers with independent makers; take a commission | Platform revenue is the commission |
| Primary conversion action | Browse → buy a listing (or **apply to sell**) | Two conversions; the seller one matters equally |
| Target audience | Buyers who value handmade provenance; makers who need a storefront | Two audiences, two designs |
| Price tier | Mid-to-premium | Handmade is typically priced above mass-market |
| Region | Not stated → single currency, one locale | Deferred |

---

## 2. Brand and design direction

**Brand:** *Commonwork* — a curated marketplace of independent makers.

**Personality:** editorial · fair · crafted · unhurried.

| Aspect | Decision | Why |
|---|---|---|
| Register | Editorial marketplace — **a shop with a magazine's sensibility** | A marketplace without editorial curation looks like a classifieds site |
| Palette | Warm off-white base, ink text, one saturated accent used **only for maker identity**, plus a per-maker colour derived from their category | Each maker gets a colour — the platform itself stays neutral. This is the marketplace-specific twist on the accent rule |
| Type | Serif display for listing titles, sans for UI, mono for order references | Listing titles are the content; UI chrome stays quiet |
| Imagery | **Consistent square crops with a single mandated lighting direction**, enforced in the media library | The main quality risk in a marketplace is inconsistent seller photography. The platform must normalise it |
| Signature device | **The maker card** — a maker's name, portrait, location, and a three-line practice statement, appearing on every listing, every review and every maker page | It is what distinguishes a marketplace from a shop |
| Motion | 250 ms, calm; the only richer motion is a horizontal maker strip | — |
| Layout | Editorial grid with an uneven rhythm — **not** a uniform 4-up product grid | A uniform grid is the single strongest visual signal of a generic marketplace |

**Anti-patterns to avoid:** the uniform 4-up grid with a discount badge; anonymous
seller names; stock photography of craftspeople; an amber "handmade" badge used
decoratively; a single flat "Trust & Safety" page.

---

## 3. Route map

### Buyer-facing
| Route | Purpose |
|---|---|
| `/` | Editorial home — featured makers, curated collections, the story |
| `/discover` | Browse all listings, filtered by craft, material, price, lead time, location |
| `/makers` | Maker directory, filtered by craft and location |
| `/makers/[slug]` | A maker's storefront — bio, story, policies, all their listings |
| `/listings/[slug]` | A listing — photos, description, materials, lead time, maker card, buy |
| `/collections/[slug]` | Curated collections ("Under £40", "Made to order", "New this month") |
| `/cart` | Multi-seller basket — grouped by maker |
| `/checkout` | Shipping per maker, payment, review |
| `/orders` / `/orders/[id]` | Buyer's orders, grouped by maker |
| `/journal` | Editorial content about making |
| `/pages/[slug]` | About, how it works, fees, shipping, returns, privacy, terms |

### Seller-facing (the seller dashboard — a separate application surface)
`/sell` (dashboard) · `/sell/listings` · `/sell/listings/new` ·
`/sell/listings/[id]` · `/sell/orders` · `/sell/orders/[id]` ·
`/sell/inventory` (stock per listing variant) · `/sell/orders` ·
`/sell/payouts` (balance, pending, history) · `/sell/shipping` ·
`/sell/messages` (buyer messages, order-scoped) · `/sell/settings` (shop profile,
policies, notification preferences)

### Operator admin (a third surface, distinct from the seller dashboard)
`/admin` (GMV, commission, top makers, disputes) · `/admin/makers` (applications,
verification, suspension) · `/admin/listings` (moderation queue, takedowns) ·
`/admin/orders` · `/admin/payouts` · `/admin/commissions` · `/admin/disputes` ·
`/admin/refunds` · `/admin/reviews` · `/admin/content` · `/admin/makers/reports` ·
`/admin/staff` · `/admin/settings` · `/admin/audit`

**Three distinct surfaces**: buyer site, seller dashboard, operator admin. They
share a design system but not a layout, and they have different permission models.
Conflating the seller dashboard with the operator admin is a common and costly
mistake.

---

## 4. Key data entities

| Entity | Why it exists |
|---|---|
| `profiles` | Every human — buyers and makers |
| `makers` | A seller profile: shop name, slug, practice statement, location, status, commission tier |
| `maker_applications` | The onboarding record: submitted details, documents, decision, reviewer |
| `maker_documents` | Verification evidence (ID, business registration) — **private bucket**, never public |
| `categories` | Craft taxonomy: ceramics, textiles, woodwork, printmaking |
| `listings` | A product **by a maker**: title, description, materials, craft, lead time, price range, status |
| `listing_variants` | A sellable option (size, finish) with its own price and stock |
| `listing_images` | Per listing, ordered, with alt text and a moderation flag |
| `inventory` | Stock per listing variant |
| `orders` | The buyer's purchase, **spanning multiple makers** |
| `order_items` | Per line: the listing, the maker, the price paid, the commission |
| `shipments` | **Per maker, not per order** — one order can ship in several parcels |
| `payments` | One payment for the order (the buyer pays once) |
| `payment_allocations` | How the single payment is split across makers |
| `commissions` | The platform's cut per order item |
| `payout_accounts` | A maker's payout destination (bank/PayPal), tokenised by the provider |
| `payouts` | A payout batch to a maker, with status |
| `payout_ledger` | Immutable balance movements: earned, held, released, refunded, adjusted |
| `reviews` | Buyer reviews of a listing **and** maker reviews |
| `disputes` | A buyer opens a dispute on an order or line; status and resolution |
| `messages` | Buyer↔maker messages, scoped to an order |
| `reports` | Trust & safety reports on listings or makers |
| `moderation_actions` | Every take-down, suspension and reinstatement, with the reviewer |
| `audit_logs` | Operator and admin actions |
| `notifications` | Per-user notifications |

**The commission and payout ledger is the heart of the model.** Without
`payout_ledger` and `payment_allocations`, a marketplace cannot answer "how much does
maker X have available right now?" — which is the question sellers ask every week.

---

## 5. Backend and security decisions

| Decision | Reason |
|---|---|
| **Every listing belongs to a maker**, and maker scoping is enforced in RLS | A seller must only ever see their own listings |
| Buyers can see listings from **all** makers; makers see only their own | The core asymmetry of a marketplace |
| Order creation is a **split order**: one order, many `order_items`, each carrying its maker and commission | A single-seller shop's order model does not generalise |
| Shipping is charged **per maker**, and the buyer sees it broken down | Sellers ship independently; a single shipping fee is impossible |
| The buyer pays once; the platform allocates to each seller via `payment_allocations` | Matches how buyers expect to pay |
| Payouts are held for a **clearance period** before release | Buyer protection requires the money to be holdable during the return window |
| The payout balance is **derived from the ledger**, never a mutable counter | Balances drift; ledgers do not |
| Payout account details are tokenised by the provider and never stored raw | The platform should not hold bank credentials |
| Commission is **snapshotted onto the order item** at purchase time | Changing the commission rate must not rewrite history |
| Listing submission is a **moderated workflow**, not an immediate publish | Unreviewed handmade listings are the main trust risk |
| Maker identity verification is required before the first listing goes live | Prevents impersonation and scam shops |
| Buyers and sellers cannot message outside an order context | Blocks off-platform payment solicitation |
| Refunds are **partial by line**: the platform refunds the buyer and claws back the seller's payout | A one-seller refund model does not handle a multi-seller order |
| Disputes suspend the payout for the affected lines only | Whole-order suspension would punish unrelated sellers |

### Trust and safety

This is a marketplace-specific subsystem that a shop build does not need:

| Concern | Mechanism |
|---|---|
| Impersonation | `maker_documents` verified by an operator before activation |
| Counterfeit / mass-produced items sold as handmade | Seller attestation + operator sampling + listing moderation queue |
| Off-platform payment solicitation | Messages are order-scoped; listing text is scanned for phone numbers, email addresses and external payment links |
| Review manipulation | Reviews only from completed orders; one per order item; flagged for duplicate-account review |
| Fake reviews | Duplicate-account and velocity heuristics flag reviews for moderation |
| Chargebacks | The payout hold period absorbs them; the maker ledger records the clawback |
| Listing takedowns | `moderation_actions` with reason, reviewer, and the effect on live listings |

---

## 6. Admin surface

| Module | Marketplace-specific content |
|---|---|
| Overview | GMV, commission revenue, net payout liability, active makers, dispute rate, top categories |
| Makers | Applications queue, verification decisions, suspension/reinstatement, commission tier |
| Listings | Moderation queue, takedowns, reports, listing quality score |
| Orders | All orders across makers; split-order detail |
| Payouts | Scheduled payout runs, failures, manual payouts, the payout liability balance |
| Commissions | Rates, tiers, effective dates, per-maker overrides |
| Disputes | Open disputes, evidence, resolution, refund split |
| Refunds | Cross-seller refunds and the clawback to each seller |
| Reviews | Moderation, including the velocity/duplicate flags |
| Content | Homepage, collections, journal, about pages |
| Reports | User-submitted reports on listings and makers |
| Staff | Operator roles, including a dedicated trust-and-safety role |
| Audit | Every operator action |

---

## 7. The five journeys to test

1. **Buyer:** discover → filter by craft and price → open a listing → add to cart →
   checkout with per-maker shipping → confirmation with two makers. The split order.
2. **Seller onboarding:** apply → upload verification documents → operator approves →
   seller creates a listing → it enters moderation → approved → it appears in
   Discover.
3. **Seller dashboard isolation.** Seller A cannot read, edit or reorder seller B's
   listings, orders, messages, balance or payout history — via the UI, via a Server
   Action, and via a user-scoped database client.
4. **Commission and payout correctness.** Buy from two makers, confirm the commission
   is snapshotted per line, the buyer's payment is allocated across both, and each
   maker's ledger shows the right earned, held and available balances.
5. **Dispute and refund.** Buyer opens a dispute on one line of a two-line order; the
   buyer is refunded for that line only, the seller's payout for that line is clawed
   back, and the other seller is unaffected.

---

## 8. Assumptions

| # | Assumption | Default | Reversible? |
|---|---|---|---|
| 1 | Sellers are individuals or small studios, not large brands | No seller branding as a marketplace tier | Yes |
| 2 | Buyers pay once; the platform settles each seller | Single payment, split allocation | Yes — but a large change |
| 3 | Commission is a flat percentage per maker tier | One rate, with a per-maker override column | Yes |
| 4 | Payouts are released after a clearance period | 7-day hold | Yes |
| 5 | Shipping is set by the seller per order | Seller-defined flat rate | Yes |
| 6 | Currency is single | One currency | Partly |
| 7 | No auction or bidding | Fixed price only | Yes — a new listing type |
| 8 | Messaging is order-scoped only | No pre-order chat | Yes |
| 9 | Tax is handled at the platform level for simplicity | Platform computes and remits | Jurisdiction-dependent — flag to the user |

---

## 9. Questions that would be asked

1. **Does the platform collect and remit sales tax/VAT, or does each seller?**
   *Why it matters:* tax liability is jurisdictional and changes the checkout, the
   ledger and the payout maths. **Default:** platform-level tax, documented as an
   assumption to confirm with an accountant.
2. **How long is the payout hold, and who absorbs chargebacks?**
   *Why it matters:* determines the balance a seller sees and the risk on the
   platform. **Default:** 7-day hold, the platform absorbs chargebacks and claws back
   the seller.
3. **Are listings moderated before going live, or published immediately?**
   *Why it matters:* moderation is the main trust mechanism, and it changes the
   seller workflow and the launch timeline. **Default:** moderated, with a
   review queue.

---

## 10. Acceptance criteria

**Marketplace core**
- [ ] A buyer can browse across makers, filter, and complete a checkout where one
      order contains items from two different makers, with shipping shown per maker.
- [ ] The buyer's payment is allocated across the order items, and each seller's
      ledger reflects the correct earned, held and available amounts.
- [ ] The commission is snapshotted onto each order item at purchase time and is not
      recalculated when the rate later changes.

**Seller dashboard**
- [ ] A seller can manage only their own listings, orders, messages, balance and
      payouts — verified in the UI, in a Server Action and with a user-scoped client.
- [ ] A seller's available balance is derived from the ledger and matches the sum of
      its entries.

**Trust and safety**
- [ ] A maker cannot publish a listing before verification is approved.
- [ ] A listing containing a phone number or an external payment link is flagged for
      moderation.
- [ ] A review can only be left for a completed order item, and one per item.
- [ ] A dispute on one line refunds that line only and claws back only that seller's
      payout.

**Quality**
- [ ] The authorization matrix passes for buyer, maker, trust-and-safety, operator and
      owner roles.
- [ ] All six viewports reviewed with no overflow and no console errors.
- [ ] axe-core reports no serious or critical violations.
- [ ] No fabricated maker testimonials, ratings or "as seen in" claims.

Related: `references/industry-archetypes.md` ·
`references/ecommerce-blueprint.md` (the single-seller subset) ·
`references/admin-dashboard-blueprint.md` ·
`references/authentication-and-rbac.md` (multi-tenant scoping) ·
`references/database-design.md` (ledger modelling)
