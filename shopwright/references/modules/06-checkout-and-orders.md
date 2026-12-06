# Module 06 — Checkout and orders

The checkout is where the store takes money and creates a promise. It has to survive
a double click, a lost connection, and a shopper who changes their mind between the
cart and the payment page.

## Scope

**In scope.** Guest and account checkout, the address book, shipping methods and
zones, the tax modes, order creation, the order state machine, invoices, the order
timeline, and the confirmation page.

**Out of scope.** Capturing the payment (module 07), stock mechanics (module 08),
and the transactional email itself (module 17).

**The invariant.** An order is created once. Creating it twice with the same request
must not produce two orders, two charges or two shipments.

## Data model

### `orders`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | Primary key |
| `customer_id` | uuid | Nullable. Null for a guest order |
| `email` | text | Not null. The contact address for a guest order |
| `status` | `order_status` | Not null. See the state machine |
| `subtotal_minor` | bigint | Not null. Check not negative |
| `discount_minor` | bigint | Not null, default 0. Check not negative |
| `shipping_minor` | bigint | Not null, default 0. Check not negative |
| `tax_minor` | bigint | Not null, default 0. Check not negative |
| `total_minor` | bigint | Not null. Check not negative and equal to the sum |
| `currency` | text | Not null |
| `idempotency_key` | text | **Unique.** The guarantee against a duplicate order |
| `shipping_zone_id` | uuid | References `shipping_zones` |
| `shipping_address` | jsonb | A snapshot. Never a live reference to a mutable address row |
| `billing_address` | jsonb | Nullable. A snapshot |
| `placed_at` | timestamptz | Nullable. Null until the order is placed |
| `created_at` | timestamptz | Not null, default now |

The address columns are **snapshots**, not foreign keys. An order must remain true
after the customer edits their address book.

### `order_items`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | Primary key |
| `order_id` | uuid | References `orders`, cascade on delete |
| `variant_id` | uuid | Nullable. Null once a variant is deleted |
| `sku` | text | Not null. A snapshot of the SKU at purchase time |
| `product_name` | text | Not null. A snapshot of the name at purchase time |
| `quantity` | integer | Not null. Check `quantity > 0` |
| `unit_price_minor` | bigint | Not null. The price charged |
| `line_total_minor` | bigint | Not null. Check not negative |

Every commercial fact on the line is snapshotted. The order is a historical record,
not a live view of the catalogue.

### `order_events`

The order timeline. One row per transition, never updated, never deleted.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | Primary key |
| `order_id` | uuid | References `orders`, cascade on delete |
| `status` | `order_status` | The state entered |
| `note` | text | Nullable. A short reason |
| `actor_id` | uuid | Nullable. Null for system transitions |
| `created_at` | timestamptz | Not null, default now |

## Routes

| Route | Method | Audience | Notes |
|---|---|---|---|
| `/checkout` | GET | Public | The form, with the server-computed summary |
| `/checkout` | POST | Public | Validates, recomputes, creates the order, starts the payment |
| `/order/[id]/confirmation` | GET | Public | Scoped to the session or a single-use token |
| `/api/orders` | GET | Account | The customer's own orders |
| `/api/orders/[id]` | GET | Account | One order, owned by the caller |
| `/account/orders` | GET | Account | Order history |
| `/account/addresses` | GET, POST | Account | The address book |
| `/api/addresses/[id]` | PATCH, DELETE | Account | Scoped to the owner |
| `/admin/orders` | GET | Admin | Requires `orders.read` |
| `/admin/orders/[id]` | GET, PATCH | Admin | Requires `orders.read` / `orders.write` |

### The order state machine

| From | Event | To | Who |
|---|---|---|---|
| — | place | `pending_payment` | Customer |
| `pending_payment` | payment confirmed | `paid` | Webhook |
| `pending_payment` | payment failed | `payment_failed` | Webhook |
| `pending_payment` | abandoned | `cancelled` | System |
| `paid` | stock allocated | `picking` | Staff |
| `picking` | handed over | `shipped` | Staff |
| `shipped` | delivered | `delivered` | Staff |
| `paid` | refund issued | `refunded` | Staff |
| `delivered` | return accepted | `returned` | Staff |
| `cancelled` | — | — | Terminal |

Transitions that are not in this table are refused. An order never goes from
`pending_payment` straight to `shipped`, and `cancelled` is terminal.

### Tax modes

| Mode | Meaning | Effect on the shelf price |
|---|---|---|
| `exclusive` | Tax is added at checkout | The displayed price excludes tax |
| `inclusive` | Tax is inside the displayed price | The tax line is extracted from the total |
| `none` | No tax | The tax line is zero |

## UI states

| State | Behaviour |
|---|---|
| Field validation failure | The message sits beside the field. The field carries `aria-invalid` and the summary is announced |
| Guest checkout | The form asks for an email and offers to create an account after the order |
| Shipping method unavailable for the address | The method is shown as unavailable, with the reason, and the form does not submit with it selected |
| Tax cannot be calculated | The checkout refuses to proceed. It does not quietly charge zero tax |
| Out of stock discovered at checkout | The affected line is flagged, the order is not created, and the customer is returned to the cart with the line explained |
| Payment pending | The order is `pending_payment` and the page says so plainly |
| Payment failed | The reason is stated, the order stays retryable, and the cart is intact |
| Order already placed | A repeat of the same request returns the existing order, not a new one |

## Security requirements

- **Idempotent order creation.** The client supplies an idempotency key; the server
  stores it with a unique constraint. A repeat returns the original order. This is
  what stops a double click from creating two orders and two charges.
- **The totals are recomputed before the order is written.** The order row stores
  what the server computed in this request, not what the browser asked for.
- **The address is the customer's.** An address identifier that belongs to another
  customer is rejected at the row level.
- **The order confirmation is scoped.** Either the caller owns the order or the
  caller holds the single-use confirmation token. The route never enumerates.
- **A stock race cannot produce a negative inventory.** The conditional decrement
  runs inside the order transaction, and the transaction rolls back if it affects no
  rows.
- **No card data passes through the order.** The order stores the provider
  reference, never a card.
- **Order data is personal data.** It is not logged, not put in analytics, and not
  included in an error report.

## Acceptance tests

1. The same idempotency key submitted twice creates exactly one order.
2. The stored `total_minor` equals `subtotal_minor − discount_minor + shipping_minor
   + tax_minor`.
3. A crafted request with a modified total is ignored; the stored total is the
   server-computed one.
4. The stored line price equals the price in `product_variants` at the moment of
   creation, and the line keeps that price after the catalogue price changes.
5. An illegal state transition is refused and the order status does not change.
6. A customer cannot read another customer's order, order list or address.
7. When a line becomes unavailable during checkout, no order is created.
8. Two simultaneous checkouts for the last unit produce exactly one order.
9. The tax line is correct in all three tax modes.
10. The order timeline records every transition with its actor and timestamp, and
    rows are never edited.

## Do not

- Do not create an order before the totals are recomputed.
- Do not create an order without an idempotency key.
- Do not allow a transition that is not in the state machine.
- Do not reference a mutable address row from an order. Snapshot it.
- Do not store live catalogue values on an order line. Snapshot them.
- Do not charge zero tax because the tax calculation failed.
- Do not delete an order. Cancel it.
- Do not put a customer's order data into a log line or an analytics event.
