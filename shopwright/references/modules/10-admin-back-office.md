# Module 10 — Admin back-office

The back-office is a separate application that happens to share a repository. It has
its own layout, its own session handling, its own navigation and its own permission
matrix, and it is the surface where the store's data actually changes.

## Scope

**In scope.** The staff application: its route map, its modules, the role and
permission matrix, the staff lifecycle, the audit log, the operational views, and the
separation from the storefront.

**Out of scope.** The catalogue model (module 04) and the order model (module 06).
This module defines who may do what, and where that decision is enforced.

**The rule.** Every write in the back-office is authorised server-side, audited, and
attributed to a person.

## Data model

### `roles`, `permissions`, `role_permissions`, `user_roles`

| Table | Columns | Notes |
|---|---|---|
| `roles` | `key` (text, primary key), `name`, `description` | Readable by anyone, writable by nobody but an owner |
| `permissions` | `key` (text, primary key), `description` | A dotted key such as `products.write` |
| `role_permissions` | `role_key`, `permission_key` | The join. Both reference the tables above |
| `user_roles` | `user_id`, `role_key`, `granted_at`, `granted_by` | A staff member may hold more than one role |

### The permission matrix

This table is the authorisation model. The server reads it; the interface uses it to
decide what to draw. Neither replaces the other.

| Permission | Owner | Product manager | Order manager | Support | Customer |
|---|---|---|---|---|---|
| `admin.access` | ✓ | ✓ | ✓ | ✓ | |
| `products.read` | ✓ | ✓ | ✓ | ✓ | |
| `products.write` | ✓ | ✓ | | | |
| `inventory.read` | ✓ | ✓ | ✓ | | |
| `inventory.write` | ✓ | ✓ | | | |
| `orders.read` | ✓ | | ✓ | ✓ | |
| `orders.write` | ✓ | | ✓ | | |
| `customers.read` | ✓ | | ✓ | ✓ | |
| `customers.write` | ✓ | | | ✓ | |
| `coupons.read` | ✓ | ✓ | | | |
| `coupons.write` | ✓ | ✓ | | | |
| `content.read` | ✓ | ✓ | | ✓ | |
| `content.write` | ✓ | ✓ | | | |
| `reviews.read` | ✓ | ✓ | | ✓ | |
| `reviews.write` | ✓ | ✓ | | | |
| `staff.read` | ✓ | | | | |
| `staff.write` | ✓ | | | | |
| `settings.write` | ✓ | | | | |
| `audit.read` | ✓ | | | | |

The shape of this table is the point: a product manager cannot read an order, and an
order manager cannot change a product. A store where one role can do everything has
no matrix at all.

### `audit_logs`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | Primary key |
| `actor_id` | uuid | Nullable. Null for a system action |
| `actor_label` | text | Nullable. What to show when the user has been deleted |
| `action` | text | Not null. A dotted key such as `product.update` |
| `entity_type` | text | Not null. `product`, `order`, `customer`, and so on |
| `entity_id` | uuid | Nullable |
| `before` | jsonb | Nullable. The prior state, with personal data redacted |
| `after` | jsonb | Nullable. The new state, with personal data redacted |
| `request_id` | text | Nullable. Correlates with the application logs |
| `created_at` | timestamptz | Not null, default now |

Append-only. An update or a delete on this table raises an error.

## Routes

| Route | Module | Permission |
|---|---|---|
| `/admin` | Dashboard | `admin.access` |
| `/admin/products` | Catalogue list | `products.read` |
| `/admin/products/[id]` | Catalogue editor | `products.read` |
| `/admin/products/[id]/edit` | Save | `products.write` |
| `/admin/inventory` | Stock levels and ledger | `inventory.read` |
| `/admin/inventory/[variantId]` | Adjust stock | `inventory.write` |
| `/admin/orders` | Order list | `orders.read` |
| `/admin/orders/[id]` | One order | `orders.read` |
| `/admin/orders/[id]/ship` | Ship | `orders.write` |
| `/admin/refunds` | Refunds | `orders.write` |
| `/admin/customers` | Customer list | `customers.read` |
| `/admin/customers/[id]` | One customer | `customers.read` |
| `/admin/coupons` | Discounts | `coupons.read` |
| `/admin/coupons/[id]/edit` | Save | `coupons.write` |
| `/admin/content` | Pages and banners | `content.read` |
| `/admin/content/[id]` | Edit | `content.write` |
| `/admin/reviews` | Review queue | `reviews.read` |
| `/admin/reviews/[id]` | Moderate | `reviews.write` |
| `/admin/newsletter` | Subscribers | `content.read` |
| `/admin/staff` | Staff and roles | `staff.read` |
| `/admin/staff/[id]` | Change a role | `staff.write` |
| `/admin/audit` | Audit log | `audit.read` |
| `/admin/settings` | Store settings | `settings.write` |

## UI states

| State | Behaviour |
|---|---|
| Module with no rows | Teaches. "No orders yet — when a customer checks out, it appears here." One action |
| Denied action | A plain refusal that names the missing permission. No stack trace, no partial data |
| Destructive action | A confirmation that names the entity and the effect. "Delete the coupon **SUMMER**? It cannot be undone" |
| Long-running job | A queued state with a reference, not an indefinite spinner |
| Concurrent edit | The other person's change is detected and the editor is told, rather than silently overwriting |
| Offline | The write fails with a clear message. It does not appear to succeed |
| Bulk action | The count is stated before and after. A partial failure is reported per row |

## Security requirements

- **Deny by default.** Every route and every action declares a permission. A route
  with no declaration is private.
- **The check is server-side, on every action.** The interface uses the matrix to
  decide what to render; it never decides what is allowed.
- **Mass assignment is impossible.** An update writes an allowlist of fields. A
  field not on the list is ignored, and the list is in the code, not in the request.
- **Function-level authorisation** applies to the action, not the route. A product
  manager who can open the orders page still cannot act on an order.
- **Every write is audited** with the actor, the action and the before and after
  state.
- **Personal data is redacted from the audit log.** An address, an email address or a
  token is not copied into the before or after payload.
- **Staff sessions are separate** from customer sessions, with multi-factor
  authentication, and re-authentication before a destructive action.
- **The back-office is a separate origin** where the deployment allows it. A
  separate origin means a customer-side cross-site scripting bug cannot reach the
  staff session cookie.
- **No default credentials exist in production.** The code refuses to start with a
  seeded account unless an explicit development flag is set.
- **The staff list is itself a permission.** An owner can add and remove staff.

## Acceptance tests

1. For each role and each permission, a test asserts the action is allowed or
   refused. The matrix is the specification.
2. A request that sends a field outside the allowlist does not change that field.
3. A product manager is refused on every order route and on the customer list.
4. An order manager is refused on every product write.
5. A staff member with no `admin.access` is refused from the back-office entirely.
6. Every write produces an audit row with the actor and the action.
7. The audit log cannot be updated or deleted through any route.
8. An audit row does not contain an email address, a phone number or a token.
9. A destructive action requires a re-authentication step.
10. The back-office layout shares no component with the storefront layout, and no
    customer session grants access to it.
11. With no `admin.access` permission, the back-office returns a refusal rather than
    a redirect loop.

## Do not

- Do not ship a generic dashboard template. The modules must be this store's.
- Do not check a permission in the interface and treat that as enforcement.
- Do not write a field that the request supplied because the column exists.
- Do not let a role gain access by accident through a broad `read` permission that
  implies `write`.
- Do not skip the audit log for convenience.
- Do not put personal data in the audit payload.
- Do not seed a default owner account into production.
- Do not let the back-office and the storefront share a session cookie.
