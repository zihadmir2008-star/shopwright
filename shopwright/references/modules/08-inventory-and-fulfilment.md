# Module 08 — Inventory and fulfilment

Stock is a counter and a ledger. The counter answers "how many are left"; the ledger
answers "why is it 3". A store that keeps only the counter cannot explain an
oversell, cannot audit a loss, and cannot tell a customer the truth.

## Scope

**In scope.** Stock levels, conditional decrement, reservations, the movement ledger,
reorder points, shipments, returns and refunds.

**Out of scope.** The price of the goods (module 05) and the capture of the money
(module 07). This module decides whether a thing can be sold and what happens when
it comes back.

**The invariant.** Stock never goes negative, and every change to stock leaves a row
in the ledger.

## Data model

### `inventory` — one row per variant

| Column | Type | Notes |
|---|---|---|
| `variant_id` | uuid | Primary key, references `product_variants` |
| `on_hand` | integer | Not null. Check `on_hand >= 0` |
| `reserved` | integer | Not null, default 0. Check `reserved >= 0` |
| `reorder_point` | integer | Not null. The level at which staff are warned |
| `updated_at` | timestamptz | Not null, default now |

A single stock location is the default, because that is what most small workshops
actually have. If the store needs several locations, add a `locations` table, change
the primary key to `(variant_id, location_id)`, and change nothing else — every
other document reads stock through this table.

### `inventory_movements` — the append-only ledger

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | Primary key |
| `variant_id` | uuid | Not null, references `product_variants` |
| `delta` | integer | Not null. Positive for a receipt, negative for a removal |
| `reason` | text | Not null. An enum in practice: `purchase`, `sale`, `return`, `damage`, `correction`, `reservation`, `release` |
| `reference` | text | Nullable. The order identifier or the purchase order |
| `actor_id` | uuid | Nullable. Null for a system movement |
| `created_at` | timestamptz | Not null, default now |

The ledger is append-only. A trigger refuses an update or a delete on this table.

### The conditional decrement

This is the pattern that makes an oversell impossible. It runs inside the order
transaction:

```sql
update public.inventory
   set on_hand = on_hand - $2
 where variant_id = $1
   and on_hand - reserved >= $2
returning on_hand;
```

If it returns no row, the line is unavailable and the whole transaction rolls back.
No read-then-write, no application-level lock, no race.

A reservation is the same statement with `reserved` instead of `on_hand`:

```sql
update public.inventory
   set reserved = reserved + $2
 where variant_id = $1
   and on_hand - reserved >= $2
returning reserved;
```

Releasing a reservation reverses it and writes a `release` movement.

## Routes

| Route | Method | Permission | Effect |
|---|---|---|---|
| `/admin/inventory` | GET | `inventory.read` | Levels, movements, low-stock list |
| `/admin/inventory/[variantId]` | GET | `inventory.read` | One variant's level and its ledger |
| `/admin/inventory/[variantId]` | POST | `inventory.write` | Adjust. Writes a movement row with a reason |
| `/admin/orders/[id]/ship` | POST | `orders.write` | Creates a shipment and moves the order to `shipped` |
| `/admin/orders/[id]/return` | POST | `orders.write` | Accepts a return, restocks, records a movement |
| `/admin/orders/[id]/refund` | POST | `orders.write` | Issues a refund through the payment adapter |

## UI states

| State | Behaviour |
|---|---|
| In stock | The quantity is available to buy |
| Low stock | The level is at or below the reorder point. Staff see a warning; customers see an honest availability note |
| Out of stock | Add to cart is disabled with the reason beside it |
| Reserved | The quantity is held for an in-flight checkout and is not sellable to anyone else |
| Back-ordered | The variant can be ordered but ships later. The order records the expected date |
| Adjustment in progress | The form states the current level, and the change is a movement with a reason, never a silent overwrite |
| Return received | The return is inspected, then restocked or written off — each with its own movement reason |

## Security requirements

- **Stock is not public.** The row-level-security policy exposes `inventory` to staff
  only. The public catalogue reads availability from a boolean derived at the edge,
  not from the level itself.
- **Adjustments require a permission and a reason.** Every write goes through the
  staff permission check and produces a ledger row with an actor.
- **A customer cannot change stock.** There is no public route that writes
  `inventory` or `inventory_movements`.
- **The decrement is conditional and atomic.** Never read the level, then write the
  decremented value.
- **Refunds go through the payment adapter.** An admin action on the order row
  without a provider refund creates an order that says refunded and a provider that
  says captured. Refund and order transition happen together or not at all.
- **Returns are bounded.** A return is accepted only for an order that is in a
  returnable state and within the return window recorded in the store's policy.
  The window is one number in one place, not a value typed into each order.
- **Movement rows are immutable.** No update, no delete. A correction is a new
  movement with a `correction` reason that names the movement it corrects.

## Acceptance tests

1. Two concurrent checkouts for the last unit produce exactly one order; the other is
   refused with the line flagged.
2. `on_hand` never becomes negative, and the check constraint rejects the write even
   if the service logic is bypassed.
3. Every stock change leaves a row in `inventory_movements` with a reason and an
   actor.
4. An update or a delete on `inventory_movements` raises an error.
5. A staff member without `inventory.write` cannot adjust stock, and the attempt is
   refused server-side.
6. A customer cannot read the stock level.
7. A refund moves the order to `refunded` only when the provider confirms it.
8. A return beyond the return window is refused and says why.
9. A reservation reduces the sellable quantity without reducing `on_hand`, and a
   release restores it.
10. The current level equals the sum of the ledger movements, and a test asserts it.

## Do not

- Do not read the level and then write the decremented value. Use the conditional
  update.
- Do not keep a counter without a ledger.
- Do not allow stock to go negative, even for a back-order.
- Do not adjust stock without recording a reason.
- Do not edit or delete a movement row.
- Do not let a customer see or change a stock level.
- Do not mark an order refunded without a confirmed provider refund.
- Do not restock a returned item without inspecting it, and do not restock a
  damaged item as if it were sellable.
