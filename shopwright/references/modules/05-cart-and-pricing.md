# Module 05 — Cart and pricing

This is the module where a store either is correct or is a toy. Every number the
customer sees is computed on the server, from the database, in integer minor units.
The browser's job is to display the result, never to produce it.

## Scope

**In scope.** The cart, the price engine, coupons, discounts, shipping thresholds,
and the rules that make a total trustworthy.

**Out of scope.** Payment (module 07), the order record (module 06), and stock
mechanics (module 08) — although the cart must respect stock limits.

**The invariant.** The total the server computes and the total the customer pays are
the same number, because there is only one number. It is recomputed at every step:
when a line is added, when the cart is read, and again at the checkout.

## Data model

### `carts`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | Primary key |
| `user_id` | uuid | Nullable. Null for an anonymous cart |
| `session_token` | text | Nullable. Identifies an anonymous cart |
| `currency` | text | Not null. A cart holds one currency |
| `created_at` | timestamptz | Not null, default now |
| `updated_at` | timestamptz | Not null, default now |

A cart belongs to a user or to an anonymous session, never to both and never to
neither.

### `cart_items`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | Primary key |
| `cart_id` | uuid | References `carts`, cascade on delete |
| `variant_id` | uuid | References `product_variants` |
| `quantity` | integer | Not null. Check `quantity > 0` and `quantity <= 10` |
| `added_at` | timestamptz | Not null, default now |

The same variant appears at most once per cart: adding it again increments the
existing row's quantity rather than creating a second one.

### `coupons`

| Column | Type | Notes |
|---|---|---|
| `code` | text | Primary key. Stored uppercase, compared case-insensitively |
| `kind` | text | `percent`, `fixed`, or `free_shipping` |
| `value` | integer | Basis points for `percent`, minor units for `fixed` |
| `min_subtotal_minor` | integer | Nullable. The minimum qualifying subtotal |
| `max_redemptions` | integer | Nullable. The cap across all customers |
| `redeemed_count` | integer | Not null, default 0 |
| `starts_at` | timestamptz | Nullable |
| `expires_at` | timestamptz | Nullable |
| `active` | boolean | Not null, default true |

### `coupon_redemptions`

One row per redemption, with the cart and the customer, so a cap can be enforced
under concurrency and a single customer can be limited separately.

## Routes

| Route | Method | Effect |
|---|---|---|
| `/api/cart` | GET | Read the cart with a server-computed summary |
| `/api/cart/lines` | POST | Add a line. Validates the variant and the quantity |
| `/api/cart/lines/[id]` | PATCH | Set a quantity. Rejects a non-positive-integer quantity |
| `/api/cart/lines/[id]` | DELETE | Remove a line |
| `/api/cart/coupon` | POST | Apply a coupon. Returns the reason when it is refused |
| `/api/cart/coupon` | DELETE | Remove the coupon |

Every one of these is a server action or a route handler. The cart page itself
(`/cart`) is server-rendered and reads the same service function.

## UI states

| State | Behaviour |
|---|---|
| Empty cart | Explains what a cart is and links to the shop. Not "0 items" |
| Line added | The cart count updates and the new line is announced to assistive technology |
| Line unavailable | The line stays visible with "no longer available" and a remove action. It is never silently dropped |
| Quantity out of range | The field refuses the value and explains the maximum |
| Coupon applied | The discount appears as its own line in the summary, with the code shown |
| Coupon refused | The reason is specific: expired, below the minimum, already used, not active |
| Cart in a different currency | Refused with an explanation rather than converted at a stale rate |
| Free shipping reached | The shipping line reads "Free" and says what unlocked it |
| Totals loading | A skeleton matching the summary's shape |

## Security requirements

- **The browser never sends a total.** The request carries line identifiers and
  quantities. The server reads prices from `product_variants` and computes the
  total. A request that carries a total is ignored, not honoured.
- **Coupon stacking is refused by default.** A cart applies at most one coupon.
  Where a store allows a promotional code plus a loyalty discount, both rules are
  explicit, the ordering is fixed, and the second discount is computed on the amount
  that remains — never on the original subtotal.
- **Coupon replay is prevented.** Redemption is recorded against the cart and the
  customer. The unique constraint on the redemption key is what stops two concurrent
  redemptions from exceeding the cap.
- **Quantities are validated as positive integers.** A quantity of zero, a negative
  quantity, a fractional quantity and a quantity above the per-line maximum are all
  rejected. The check is in the service and in a database constraint, not only in the
  form.
- **Stock races are handled by the service, not the cart.** The cart may hold a line
  that becomes unavailable; the checkout is where the conditional decrement decides.
  The cart's job is to re-price, not to reserve.
- **The cart is scoped.** A cart belongs to a session. A customer cannot read or
  modify another customer's cart by guessing an identifier.
- **Price and discount inputs are integers.** A fractional value that arrives from a
  client is rejected, not rounded.

## Acceptance tests

1. The subtotal equals the sum of `unit_price_minor × quantity` over the lines, and
   the server never used a price the browser supplied.
2. A percentage discount rounds down and never produces a negative total.
3. A fixed discount larger than the subtotal is capped at the subtotal.
4. A coupon that is inactive, expired, over its redemption cap, or below its
   minimum subtotal yields a discount of zero and a stated reason.
5. Shipping is zero at and above the free-shipping threshold, and non-zero below it.
6. The tax line is zero in `none` mode, added on top in `exclusive` mode, and
   extracted from the amount in `inclusive` mode.
7. The total is never negative.
8. A quantity of zero, a negative quantity and a fractional quantity are all
   rejected.
9. Adding a variant that does not exist, or that belongs to an unpublished product,
   is rejected.
10. Two concurrent requests that both apply the last remaining redemption of a
    capped coupon produce exactly one redemption.
11. A crafted request that carries a total in its body has no effect on the computed
    total.

## Do not

- Do not accept a price, a discount or a total from the browser.
- Do not store a formatted price anywhere.
- Do not let a quantity be zero, negative or fractional.
- Do not allow a coupon to apply twice to the same cart.
- Do not apply two discounts to the same subtotal unless the stacking rule is
  explicit and tested.
- Do not reserve stock in the cart. Reserve or decrement at the checkout.
- Do not hide an unavailable line from the cart without telling the customer.
- Do not compute a total in a component.
