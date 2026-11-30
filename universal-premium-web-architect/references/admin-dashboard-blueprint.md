# Admin Dashboard Blueprint — Operations, Roles, and Audit

You are building the **operator surface**: the application your staff uses to run the business. This document specifies its information architecture, its modules, its state machines, its audit trail, its reusable UI patterns, and its role model.

Read `references/industry-archetypes.md` for classification, `references/ecommerce-blueprint.md` for the storefront this admin governs, and `references/authentication-and-rbac.md` for the session and role primitives. Database and RLS rules live in `references/database-design.md`; payments in `references/payment-integration.md`; tokens in `references/design-system-playbook.md`.

---

## 1. The Admin Is a Separate Application Surface

This is the single most important architectural rule in this document.

| Dimension | Storefront | Admin |
|---|---|---|
| Route group | `app/(storefront)` | `app/(admin)` — a **different route group with its own root layout** |
| Layout | Marketing chrome, full-width media, generous whitespace | App chrome: fixed sidebar, topbar, dense content column |
| Auth | Public browsing + optional customer session | **Staff session only**; customers are rejected at the server boundary, not just hidden in the UI |
| Authorization | `customer` scope | `staff` scope with a named role; every route and every action checks the role |
| Indexing | Indexed | `robots: noindex, nofollow`; not linked from the storefront sitemap |
| Design density | Airy, image-led, one primary CTA per view | Compact, table-led, keyboard-first, dense information hierarchy |
| Data access | Session-scoped customer data via RLS | Staff-scoped access; a service-role client is used **only** where the staff's own role would otherwise be blocked, and each such use is audited |
| Design tokens | Same token set | Same token set, different density scale (smaller type, tighter rows) |

Implementation rules:

- `app/(admin)/admin/layout.tsx` calls `requireStaffSession()` **before** rendering anything. It redirects unauthenticated users to `/login?next=/admin/...` and non-staff users to `/` with a "not authorized" notice.
- Do **not** reuse storefront components inside the admin. Storefront components assume editorial typography, marketing spacing, and customer-session context. Build admin primitives separately (Section 5).
- Do **not** put admin links in the storefront navigation, the footer sitemap, or the customer account area.
- The admin shares the **database**, the **auth system**, and the **design tokens** — nothing else.

---

## 2. Information Architecture and Navigation

### 2.1 Navigation tree

```
Admin
├── Overview                    (7.1)
├── Commerce
│   ├── Products                (7.2)
│   ├── Categories              (7.3)
│   ├── Orders                  (7.4)
│   ├── Inventory               (7.6)
│   ├── Customers               (7.5)
│   └── Coupons & Campaigns     (7.7)
├── Content
│   ├── Pages & Blog            (7.8)
│   └── Reviews                 (7.9)
├── Customers
│   └── (7.5 Customer management — segments, notes, support)
├── Insights
│   └── Reports & Analytics     (7.1 dashboard exports)
├── Administration
│   ├── Staff & Roles           (7.10)
│   ├── Settings                (7.11)
│   └── Audit Log               (7.12)
└── My account
    ├── Profile
    ├── Password & sessions
    └── Notification preferences
```

### 2.2 Route table

| Section | Route | Module |
|---|---|---|
| Overview | `/admin` | 7.1 |
| Overview | `/admin/analytics` | 7.1 (deep-dive analytics) |
| Products | `/admin/products` | 7.2 list |
| Products | `/admin/products/new` | 7.2 create |
| Products | `/admin/products/[id]` | 7.2 detail (tabs: general, variants, media, pricing, inventory, seo) |
| Products | `/admin/products/[id]/variants` | 7.2 variant matrix editor |
| Categories | `/admin/categories` | 7.3 tree |
| Orders | `/admin/orders` | 7.4 list |
| Orders | `/admin/orders/[orderNumber]` | 7.4 detail |
| Orders | `/admin/returns` | 7.4 returns queue |
| Customers | `/admin/customers` | 7.5 list |
| Customers | `/admin/customers/[id]` | 7.5 detail (profile, orders, addresses, notes, support tickets) |
| Inventory | `/admin/inventory` | 7.6 stock levels |
| Inventory | `/admin/inventory/adjustments` | 7.6 stock movement log |
| Inventory | `/admin/inventory/low-stock` | 7.6 low-stock queue |
| Marketing | `/admin/coupons` | 7.7 coupons |
| Marketing | `/admin/campaigns` | 7.7 campaigns |
| Marketing | `/admin/collections` | 7.7 curated collections |
| CMS | `/admin/pages` | 7.8 pages and policies |
| CMS | `/admin/blog` | 7.8 blog posts |
| CMS | `/admin/media` | 7.8 media library |
| Reviews | `/admin/reviews` | 7.9 moderation queue |
| Staff | `/admin/staff` | 7.10 staff list |
| Staff | `/admin/staff/[id]` | 7.10 staff detail + role assignment |
| Staff | `/admin/roles` | 7.10 role matrix editor |
| Settings | `/admin/settings/[...section]` | 7.11 store settings |
| Audit | `/admin/audit-log` | 7.12 |

### 2.3 Layout

```
┌──────────────┬────────────────────────────────────────────────┐
│  SIDEBAR     │  TOPBAR                                        │
│  ─────────   │  [☰] Page title        [🔍 Search] [🔔] [👤]   │
│  Logo        ├────────────────────────────────────────────────┤
│  Overview    │  BREADCRUMB / TAB BAR                          │
│  Commerce ▸  ├────────────────────────────────────────────────┤
│   Products   │                                                │
│   Categories │  CONTENT                                       │
│   Orders     │  ┌──────────────────────────────────────────┐  │
│   Inventory  │  │  filters / tabs / bulk actions            │  │
│   Customers  │  ├──────────────────────────────────────────┤  │
│   Coupons    │  │  table                                   │  │
│  Content ▸   │  │                                          │  │
│  Insights    │  └──────────────────────────────────────────┘  │
│  Admin ▸     │  pagination                                   │
│  ─────────   │                                                │
│  Collapse    │                                                │
└──────────────┴────────────────────────────────────────────────┘
```

**Sidebar**

| Element | Rule |
|---|---|
| Width | 240 px expanded, 64 px collapsed, icon-only when collapsed |
| Groups | Visual grouping with section labels; collapsible groups remember their state per staff member |
| Active item | Left accent bar + tinted background + `aria-current="page"` |
| Collapse | Toggle persisted in `localStorage` and in `staff.preferences` |
| Overflow | Scrolls independently when the nav is longer than the viewport |
| Badge counts | Optional counts (e.g. pending reviews, low-stock items) — computed server-side, refreshed on navigation, never polled on a timer |

**Topbar**

| Element | Rule |
|---|---|
| Menu button | Toggles the sidebar on desktop, opens it as a drawer on mobile |
| Page title | Reflects the current module and entity |
| Global search | Searches products, orders (by number), and customers from one input. Results are permission-filtered. Keyboard shortcut `⌘K` / `Ctrl+K` |
| Notifications | Badge with unread count; panel lists order events, low-stock alerts, review-pending counts, and support mentions. Reads are marked read server-side |
| User menu | Name, role badge, "My account", "Switch role" (if the staff member holds several), "Sign out" |

**Content column**

- Max width 1440 px, padding 24 px, 12-column grid for dashboards, full width for tables.
- Each page has a page header with the entity name, a primary action, and contextual actions.
- Tables are the default container; cards are reserved for dashboards and entity summaries.

### 2.4 Responsive behavior

| Breakpoint | Behavior |
|---|---|
| ≥ 1280 px | Sidebar expanded, topbar full, tables show all columns, KPI cards 4-up |
| 1024–1279 px | Sidebar collapsible, KPI cards 2-up, secondary table columns move into an expandable row |
| 768–1023 px | Sidebar becomes an overlay drawer, topbar collapses search into an icon that opens a command palette, tables switch to the card layout |
| < 768 px | Single column, tables become stacked cards with a label/value layout, bulk actions move into a bottom bar, forms become full-width single-column |

Rules:

- The admin is **desktop-first**; mobile is a functional fallback, not the primary target. Do not cripple it, but do not build a bespoke mobile admin either.
- Tables on small screens use a card layout with the same data and the same row actions — never a horizontally scrolling wall of columns without labels.
- Every destructive or bulk action requires a confirmation that names the number of affected rows.

---

## 3. Order Status Lifecycle — State Machine

### 3.1 State list

The order record carries three independent but linked status columns.

**`payment_status`**

| Value | Meaning |
|---|---|
| `pending` | Order created; no payment attempt confirmed |
| `authorized` | Payment authorized, not captured |
| `paid` | Funds captured |
| `partially_refunded` | Captured and partially refunded |
| `refunded` | Fully refunded |
| `failed` | Payment attempt failed |
| `voided` | Authorization released before capture |

**`fulfillment_status`**

| Value | Meaning |
|---|---|
| `unfulfilled` | Nothing picked yet |
| `processing` | Being prepared |
| `packed` | Packed and labeled |
| `shipped` | Handed to the carrier |
| `in_transit` | Carrier has the parcel |
| `delivered` | Carrier reports delivery |
| `returned` | Return received |
| `cancelled` | Order cancelled before shipment |

**`order_status`** (the operator-facing composite, derived but persisted for filtering)

| Value | Meaning |
|---|---|
| `pending_payment` | Awaiting payment |
| `payment_failed` | Payment attempt failed |
| `paid` | Paid, awaiting fulfillment |
| `on_hold` | Held by staff (fraud review, customer request, stock issue) |
| `processing` | In fulfillment |
| `packed` | Packed |
| `shipped` | Shipped |
| `in_transit` | With the carrier |
| `delivered` | Delivered |
| `completed` | Delivered and closed |
| `cancelled` | Cancelled |
| `partially_refunded` | Partially refunded |
| `refunded` | Fully refunded |
| `returned` | Return received and inspected |

### 3.2 Transition table

| From | To | Triggered by | Side effects |
|---|---|---|---|
| `pending_payment` | `paid` | Payment webhook (`payment_succeeded`) | Set `payment_status = 'paid'`; release the stock reservation to a permanent decrement; record the coupon redemption if not already recorded; send the order confirmation email; notify staff |
| `pending_payment` | `payment_failed` | Payment webhook (`payment_failed`) | Set `payment_status = 'failed'`; release the reservation; email the customer with a retry link |
| `pending_payment` | `cancelled` | Customer (before capture) or `admin` | Release the reservation; record the cancellation; email the customer |
| `payment_failed` | `paid` | Customer retries, or a payment webhook arrives late | Same as `pending_payment → paid` |
| `payment_failed` | `cancelled` | `admin` | Release the reservation |
| `paid` | `on_hold` | `order_manager`, `admin`, `owner` | No stock change; add a hold reason; notify the customer if a hold affects the ship date |
| `on_hold` | `paid` | `order_manager`, `admin`, `owner` | Clear the hold reason; resume fulfillment |
| `on_hold` | `cancelled` | `admin`, `owner` | If not yet fulfilled: release the reservation and restock; refund if captured |
| `paid` | `processing` | `order_manager`, `admin`, `owner` | Set `fulfillment_status = 'processing'`; assign a pick location |
| `processing` | `packed` | `order_manager`, `admin`, `owner` | Record the packing details and the packed-by staff id |
| `packed` | `shipped` | `order_manager`, `admin`, `owner` | Set `fulfillment_status = 'shipped'`; store the carrier and tracking number; send the shipping notification |
| `shipped` | `in_transit` | Carrier webhook | Update the tracking status |
| `in_transit` | `delivered` | Carrier webhook | Set `fulfillment_status = 'delivered'`; email the customer; open the review request |
| `delivered` | `completed` | Scheduled job (N days after delivery) or `admin` | Close the order; make it eligible for a return only until the policy window ends |
| `delivered` | `returned` | `admin` (after the return is received) | Set `fulfillment_status = 'returned'`; restock the units into the size actually shipped; trigger the refund flow |
| `shipped` | `returned` | `admin` (return in transit or lost) | Restock on receipt; trigger the refund flow |
| `paid` / `processing` / `packed` | `partially_refunded` | `admin`, `owner` | Call the provider's partial refund; adjust the refund ledger; never recompute order totals |
| `paid` / `processing` / `packed` / `shipped` / `delivered` | `refunded` | `admin`, `owner` | Call the provider's full refund; restock if not shipped; set `payment_status = 'refunded'` |
| any non-terminal | `cancelled` | `admin`, `owner` | Release the reservation; restock if not shipped; refund if captured; send a cancellation email |

### 3.3 TypeScript type and guard

```ts
// src/lib/admin/order-status.ts
export const ORDER_STATUSES = [
  'pending_payment',
  'payment_failed',
  'paid',
  'on_hold',
  'processing',
  'packed',
  'shipped',
  'in_transit',
  'delivered',
  'completed',
  'cancelled',
  'partially_refunded',
  'refunded',
  'returned',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export type StaffRole =
  | 'owner'
  | 'super_admin'
  | 'admin'
  | 'product_manager'
  | 'order_manager'
  | 'content_editor'
  | 'customer_support'
  | 'analyst';

/** `system` is the pseudo-actor for webhooks and scheduled jobs. */
export type TransitionActor = StaffRole | 'system';

export type TransitionRule = {
  to: OrderStatus;
  roles: TransitionActor[];
  /** Which side effects the transition must perform, in order. */
  effects: Array<
    | 'release_reservation'
    | 'commit_stock_decrement'
    | 'record_coupon_redemption'
    | 'send_confirmation_email'
    | 'send_cancellation_email'
    | 'send_shipping_email'
    | 'restock_items'
    | 'initiate_full_refund'
    | 'initiate_partial_refund'
    | 'notify_staff'
    | 'open_review_request'
  >;
};

export const ORDER_TRANSITIONS: Record<OrderStatus, TransitionRule[]> = {
  pending_payment: [
    {
      to: 'paid',
      roles: ['system'],
      effects: [
        'commit_stock_decrement',
        'record_coupon_redemption',
        'send_confirmation_email',
        'notify_staff',
      ],
    },
    {
      to: 'payment_failed',
      roles: ['system'],
      effects: ['release_reservation', 'send_cancellation_email'],
    },
    {
      to: 'cancelled',
      roles: ['admin', 'super_admin', 'owner'],
      effects: ['release_reservation', 'send_cancellation_email'],
    },
  ],
  payment_failed: [
    { to: 'paid', roles: ['system'], effects: ['commit_stock_decrement', 'send_confirmation_email'] },
    { to: 'cancelled', roles: ['admin', 'super_admin', 'owner'], effects: ['release_reservation'] },
  ],
  paid: [
    { to: 'on_hold', roles: ['admin', 'super_admin', 'owner', 'order_manager'], effects: [] },
    { to: 'processing', roles: ['admin', 'super_admin', 'owner', 'order_manager'], effects: [] },
    { to: 'partially_refunded', roles: ['admin', 'super_admin', 'owner'], effects: ['initiate_partial_refund'] },
    { to: 'refunded', roles: ['admin', 'super_admin', 'owner'], effects: ['restock_items', 'initiate_full_refund'] },
    { to: 'cancelled', roles: ['admin', 'super_admin', 'owner'], effects: ['restock_items', 'initiate_full_refund'] },
  ],
  on_hold: [
    { to: 'paid', roles: ['admin', 'super_admin', 'owner', 'order_manager'], effects: [] },
    { to: 'cancelled', roles: ['admin', 'super_admin', 'owner'], effects: ['restock_items', 'initiate_full_refund'] },
  ],
  processing: [
    { to: 'packed', roles: ['admin', 'super_admin', 'owner', 'order_manager'], effects: [] },
    { to: 'partially_refunded', roles: ['admin', 'super_admin', 'owner'], effects: ['initiate_partial_refund'] },
    { to: 'refunded', roles: ['admin', 'super_admin', 'owner'], effects: ['restock_items', 'initiate_full_refund'] },
  ],
  packed: [
    { to: 'shipped', roles: ['admin', 'super_admin', 'owner', 'order_manager'], effects: ['send_shipping_email'] },
    { to: 'partially_refunded', roles: ['admin', 'super_admin', 'owner'], effects: ['initiate_partial_refund'] },
    { to: 'refunded', roles: ['admin', 'super_admin', 'owner'], effects: ['restock_items', 'initiate_full_refund'] },
  ],
  shipped: [
    { to: 'in_transit', roles: ['system'], effects: [] },
    { to: 'returned', roles: ['admin', 'super_admin', 'owner'], effects: ['restock_items', 'initiate_full_refund'] },
    { to: 'partially_refunded', roles: ['admin', 'super_admin', 'owner'], effects: ['initiate_partial_refund'] },
  ],
  in_transit: [
    { to: 'delivered', roles: ['system'], effects: ['send_shipping_email', 'open_review_request'] },
    { to: 'returned', roles: ['admin', 'super_admin', 'owner'], effects: ['restock_items', 'initiate_full_refund'] },
  ],
  delivered: [
    { to: 'completed', roles: ['admin', 'super_admin', 'owner', 'order_manager'], effects: [] },
    { to: 'returned', roles: ['admin', 'super_admin', 'owner'], effects: ['restock_items', 'initiate_full_refund'] },
    { to: 'partially_refunded', roles: ['admin', 'super_admin', 'owner'], effects: ['initiate_partial_refund'] },
    { to: 'refunded', roles: ['admin', 'super_admin', 'owner'], effects: ['initiate_full_refund'] },
  ],
  completed: [
    { to: 'returned', roles: ['admin', 'super_admin', 'owner'], effects: ['restock_items', 'initiate_full_refund'] },
  ],
  cancelled: [],
  partially_refunded: [
    { to: 'refunded', roles: ['admin', 'super_admin', 'owner'], effects: ['initiate_full_refund'] },
  ],
  refunded: [],
  returned: [],
};

export function canTransition(
  from: OrderStatus,
  to: OrderStatus,
  role: StaffRole,
): boolean {
  const rule = ORDER_TRANSITIONS[from]?.find((r) => r.to === to);
  if (!rule) return false;
  return (rule.roles as string[]).includes(role) || (rule.roles as string[]).includes('system');
}

export function assertTransition(
  from: OrderStatus,
  to: OrderStatus,
  role: StaffRole,
): TransitionRule {
  const rule = ORDER_TRANSITIONS[from]?.find((r) => r.to === to);
  if (!rule) throw new Error(`Illegal transition: ${from} → ${to}`);
  if (!(rule.roles as string[]).includes(role)) {
    throw new Error(`Role ${role} may not move an order from ${from} to ${to}`);
  }
  return rule;
}
```

The transition function executes inside a server action that: (1) asserts the transition, (2) opens a transaction, (3) applies the effects in the declared order, (4) writes an `order_events` row, (5) writes an `audit_logs` row, (6) sends the notification. If any effect fails, the whole transaction rolls back — an order is never left half-transitioned.

---

## 4. Audit Logging

### 4.1 Schema

```sql
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users (id) on delete set null,
  actor_email text,
  actor_role text,
  action text not null,                  -- 'order.status_changed', 'product.price_updated'
  entity_type text not null,             -- 'order' | 'product' | 'variant' | 'customer' | ...
  entity_id text not null,
  before jsonb,
  after jsonb,
  metadata jsonb not null default '{}'::jsonb,
  result text not null default 'success' check (result in ('success','failure','denied')),
  ip_address inet,
  user_agent text,
  request_id text,
  created_at timestamptz not null default now()
);

create index audit_logs_created_at_idx on public.audit_logs (created_at desc);
create index audit_logs_actor_idx on public.audit_logs (actor_id, created_at desc);
create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id, created_at desc);
create index audit_logs_action_idx on public.audit_logs (action, created_at desc);

alter table public.audit_logs enable row level security;

-- Staff read access is granted through the staff role check; writes go through
-- a security-definer function so that only the server can append.
create policy "staff can read audit log"
  on public.audit_logs for select
  using (public.current_staff_role() in ('owner','super_admin','admin'));

revoke insert, update, delete on public.audit_logs from anon, authenticated;
```

### 4.2 Required fields and semantics

| Field | Semantics |
|---|---|
| `actor_id` | The staff member. `null` only for system actions (webhooks, scheduled jobs) — in that case set `actor_role = 'system'` |
| `actor_email` | Denormalized so the log survives account deletion |
| `actor_role` | The role **at the time of the action**, not the current role |
| `action` | `entity.verb` in snake_case: `order.status_changed`, `variant.price_updated`, `coupon.created`, `staff.role_changed`, `settings.updated` |
| `entity_type` / `entity_id` | What was acted on. `entity_id` is text so it can hold a uuid, an order number, or a slug |
| `before` / `after` | A minimal snapshot of the changed fields only — not the whole row |
| `metadata` | Context: the reason, the source IP's request id, the batch id, the previous and next status |
| `result` | `success`, `failure`, or `denied` — a denied action is logged too |
| `ip_address`, `user_agent`, `request_id` | Request provenance; `request_id` correlates a batch of log rows |

### 4.3 Redaction rules — what must never be logged

| Never log | Why |
|---|---|
| Passwords (including hashes) | Credential material |
| Auth tokens, session tokens, refresh tokens, reset links | Session hijack risk |
| API keys, provider keys, signing secrets | Credential material |
| Full card numbers, CVC, magnetic-stripe data | Never store; also a legal prohibition |
| Payment provider client secrets | Credential material |
| Government ID numbers, full card details of stored payment methods | Regulatory exposure |
| Full addresses of customers when the action does not require them | Data minimization |
| Review bodies copied into a log for a moderation action | Personal content; log the decision and a hash, not the text |
| Anything the actor typed into a free-text field verbatim, unless it is a required business reason | Unbounded personal data |

```ts
// src/lib/admin/audit.ts
const DENIED_KEYS = new Set([
  'password',
  'password_hash',
  'token',
  'access_token',
  'refresh_token',
  'id_token',
  'api_key',
  'secret',
  'client_secret',
  'signing_secret',
  'card_number',
  'cvc',
  'cvv',
  'number',
  'iban',
  'authorization',
  'cookie',
  'set-cookie',
  'ssn',
  'national_id',
]);

const MASK = '[redacted]';

export function redact(input: unknown): unknown {
  if (Array.isArray(input)) return input.map(redact);
  if (input && typeof input === 'object') {
    return Object.fromEntries(
      Object.entries(input as Record<string, unknown>).map(([k, v]) => [
        k,
        DENIED_KEYS.has(k.toLowerCase()) ? MASK : redact(v),
      ]),
    );
  }
  return input;
}

export async function writeAudit(entry: {
  actorId: string | null;
  actorEmail: string | null;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
  metadata?: Record<string, unknown>;
  result?: 'success' | 'failure' | 'denied';
  requestId?: string;
}) {
  const supabase = await createAdminClient();
  await supabase.from('audit_logs').insert({
    actor_id: entry.actorId,
    actor_email: entry.actorEmail,
    actor_role: entry.actorRole,
    action: entry.action,
    entity_type: entry.entityType,
    entity_id: entry.entityId,
    before: redact(entry.before) ?? null,
    after: redact(entry.after) ?? null,
    metadata: redact(entry.metadata ?? {}) as object,
    result: entry.result ?? 'success',
    request_id: entry.requestId ?? null,
  });
}
```

### 4.4 What must be audited

| Action | Module |
|---|---|
| Any order status transition | 7.4 |
| Any refund or void | 7.4 |
| Product create, archive, delete | 7.2 |
| Variant price, SKU, or availability change | 7.2, 7.6 |
| Stock adjustment (every row, including bulk) | 7.6 |
| Category tree change | 7.3 |
| Coupon create, edit, deactivate | 7.7 |
| Page publish/unpublish, blog publish | 7.8 |
| Review approve/reject/delete | 7.9 |
| Role assignment, staff invitation, staff deactivation | 7.10 |
| Settings change | 7.11 |
| Denied access attempts | All |
| Customer data export or deletion request | 7.5 |

---

## 5. Reusable Admin UI Patterns

### 5.1 Data table

The single most reused component. Build it once.

```tsx
type Column<T> = {
  key: string;
  header: string;
  /** Cell renderer. Keep it pure; actions dispatch server actions. */
  cell: (row: T) => React.ReactNode;
  sortable?: boolean;
  /** Hidden on small screens; shown in the expanded row instead. */
  secondary?: boolean;
  align?: 'left' | 'right' | 'center';
  width?: string;
};

type DataTableProps<T> = {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  /** Server-side handlers — the table does not fetch. */
  sort?: { key: string; direction: 'asc' | 'desc' };
  onSortChange?: (key: string) => void;
  page?: number;
  pageCount?: number;
  onPageChange?: (page: number) => void;
  selectable?: boolean;
  selected?: Set<string>;
  onSelectionChange?: (next: Set<string>) => void;
  bulkActions?: (selected: T[]) => void;
  emptyState?: { title: string; description?: string; action?: React.ReactNode };
  isLoading?: boolean;
  error?: string | null;
};
```

| Aspect | Rule |
|---|---|
| Sorting | Click a column header to sort; the active column shows an arrow and `aria-sort`. Sorting is **server-side**; the sort key is a whitelisted column, never a raw query parameter |
| Pagination | Server-side. Show "1–25 of 1,482" plus a page-size selector (25/50/100). The page size and sort persist in the URL |
| Filters | A filter bar above the table with: a search input (debounced), dropdown filters, and a date-range filter. Active filters appear as removable chips. Filters are encoded in the URL query string |
| Bulk actions | A checkbox column with a header "select all". Selected count appears in a sticky action bar with the available bulk actions. Destructive actions require a confirmation naming the row count and the consequence |
| Column visibility | A "Columns" dropdown with checkboxes; the choice persists in `localStorage` per user |
| Row click | The whole row is not a link by default (it breaks selection and accidental activation). Put the primary identifier in the first column as a real link |
| Empty state | Explain **why** it is empty and offer the next action: "No orders in this range. Clear the filters" / "No products yet — create your first product" |
| Loading state | Skeleton rows that match the column count and row height, not a spinner over the table |
| Error state | An inline error panel with a Retry button. Never replace the whole page with an error screen when only the table failed |
| Density | Compact rows by default (40 px); a comfortable-density toggle for staff who need more rows |
| Keyboard | Arrow keys move between rows; `Space` toggles selection; `Enter` opens the row's detail page |
| Accessibility | `<table>` with a `<caption class="sr-only">`, `scope="col"` on headers, `aria-sort` on the sorted column, and an `aria-live` region announcing "25 orders loaded" |

### 5.2 KPI cards

| Aspect | Rule |
|---|---|
| Contents | A label, one primary number, a delta vs. the comparison period, and a short context line ("vs. previous 30 days") |
| Delta semantics | Green up / red down **only** when up is good. For metrics where up is bad (refunds, cancellations, churn), invert the colors. Never rely on color alone — include a ▲/▼ glyph and the signed percentage |
| Number format | Compact for large values (`$128.4k`), exact values on hover and on click-through. Currency uses `Intl.NumberFormat` with the store's currency |
| Timeframe | Always state the range in the card header, and support a date-range filter that applies to every card on the dashboard |
| Loading | Skeleton cards, preserving the same height as the loaded card so the grid does not shift |
| Zero state | Show `—` for "no data yet" and distinguish it from a genuine `0` |
| Drill-down | Every card links to the list view pre-filtered to the same period, so the number is always explainable |

### 5.3 Charts — which chart answers which question

| Question | Chart | Notes |
|---|---|---|
| How did revenue change over time? | Line chart (or area for volume emphasis) | One series per currency; show the axis and the comparison period |
| How do sales split by category? | Donut chart, only if ≤ 5 slices | Beyond 5 slices use a horizontal bar chart; the donut center can show the total |
| Which products are best/worst? | Horizontal bar chart | Sorted descending, labeled with the value at the end of each bar |
| How do orders split by status? | Stacked bar by day, or a status badge row | Do not use a pie for 8 statuses |
| Where do visitors drop off? | Funnel (horizontal stages with counts) | Ordered stages with conversion percentages between them |
| How do sessions by channel compare? | Bar chart | Avoid pie charts with many slices |
| What is the traffic pattern by hour/day? | Heatmap (day × hour grid) | Color scale must be perceptually uniform and labeled with values |
| How does one metric relate to another? | Scatter plot | Only when both axes are quantitative and there are enough points |
| Are there anomalies? | Line chart with an anomaly band | Band derived from a rolling average, labeled as such |

Rules for every chart:

- Label the axes, units, and currency. A chart without a y-axis unit is not finished.
- Provide a data table alternative (a "View data" toggle) for screen-reader users and for copying values.
- Do not use 3D, gauges, or animated transitions on data. They distort perception.
- Charts read the same token set; never a chart-specific palette outside `references/design-system-playbook.md`.

### 5.4 Demo data

> **Use clearly labelled demo data only in isolated development environments. Never present fabricated numbers as real business analytics.**

| Rule | Implementation |
|---|---|
| Isolation | Demo/seed data is loaded **only** when `process.env.NODE_ENV !== 'production'` **and** `process.env.ALLOW_DEMO_DATA === 'true'` |
| Never in production | The seeder refuses to run when `NODE_ENV === 'production'`, and a startup guard refuses to boot with demo data enabled |
| Labels | Demo datasets render a persistent, non-dismissible banner: "Demo data — these numbers are generated, not real." |
| Named records | Demo customers, orders, and products are named so they are obvious: `Demo Customer 04`, `ORD-DEMO-0007` |
| Never mixed | A production database must never contain a mix of demo and real records. If demo data was loaded, the environment is reset before going live |
| Charts | Every chart sourced from demo data carries the same banner; never silently render fake analytics |

### 5.5 Forms with validation

| Aspect | Rule |
|---|---|
| Validation | `zod` schemas shared between the client form and the server action — the same schema, one definition |
| Server authority | The server re-validates with the same schema and returns field-level errors keyed by field name |
| Error display | Inline errors under each field; a summary at the top listing errors as links to the fields. `aria-invalid` and `aria-describedby` on failing inputs; focus moves to the summary on submit failure |
| Submit state | The button shows a pending state and is disabled during submission. Disable the form, not just the button |
| Destructive confirmations | Use a confirmation dialog naming the entity and the consequence, requiring an explicit confirm action. For irreversible actions, require typing the entity name |
| Unsaved changes | Warn on navigation away when the form is dirty |
| Server action result | Return `{ ok, data } | { ok: false, errors }` — never throw raw errors to the client; map unknown errors to a generic message and log the detail |
| Server actions must be permission-checked | Every action re-checks the staff member's role before mutating, regardless of what the UI shows |

### 5.6 Bulk edit

- Select rows → choose a bulk action → a dialog explains exactly what will change.
- Apply the change to each row individually in a transaction; one failure rolls back the batch and reports which row failed.
- Write one audit row per affected entity (or one batch row with the full list in `metadata` — pick one convention and keep it).
- For price and stock changes, show a preview of the resulting values before applying.
- Cap the batch size (for example 500 rows) and process larger sets with a background job.

### 5.7 Import and export

| Aspect | Rule |
|---|---|
| Import flow | Upload → parse → validate → **preview a diff** (new / updated / invalid with reasons) → confirm → apply in a transaction |
| Import validation | Per-row errors are reported with the row number and the field; the user can download the rejected rows as a CSV with the error messages appended |
| Idempotency | Imports are keyed by a natural key (SKU for products, email for customers). Re-importing the same file updates rather than duplicates |
| Export | Server-generated CSV (or JSON) streamed for large sets; the export is logged and, for customer data, is subject to a permission check and a retention window |
| Templates | Provide a downloadable template with the exact expected headers and a sample row |
| Validation on export | Exports exclude columns the actor's role may not see (for example, `analyst` cannot export customer emails) |
| Size limits | Cap the upload size and the row count; reject anything above with a clear message |

---

## 6. The 12 Ecommerce Admin Modules

Each module lists: **purpose**, **key screens**, **key tables**, **key actions**, **required permissions**.

---

### 7.1 Dashboard overview

- **Purpose:** Give an operator an at-a-glance read on revenue, orders, customers, stock risk, and what needs attention today.
- **Key screens:** Overview dashboard; revenue and orders chart; top products; recent orders; low-stock panel; pending tasks; a sales-by-channel breakdown; a date-range control applied to every widget.
- **Key tables:** `orders` (revenue, counts by status), `order_items` (top products), `products`, `inventory` (low stock), `customers` (new customers), `reviews` (pending count), `order_events` (recent activity feed).
- **Key actions:** Change date range; compare to a previous period; switch between revenue and order count; drill into any card's pre-filtered list; export the current view as CSV.
- **Required permissions:** `analyst` (read), `admin`/`super_admin`/`owner` (read + export). A restricted role sees only the widgets its scope allows.

Widgets and their rules:

| Widget | Content |
|---|---|
| Total sales | Revenue over the selected range, with the delta vs. the previous equal-length period |
| Net revenue | Revenue minus refunds and discounts, labeled clearly so it is not confused with gross sales |
| Order count | Total, split into pending / completed / cancelled, each with the count and a link |
| Average order value | Revenue ÷ order count, with the delta |
| New customers | Count over the range, with the delta |
| Low-stock alerts | List of variants at or below their reorder point, with the quantity and a restock link |
| Recent activity | Last 10 meaningful events from `order_events` and `audit_logs`, with actor and timestamp |
| Sales chart | Revenue over time with a comparison line |
| Performance summaries | Conversion rate (sessions → orders) and revenue per visitor, each with the definition shown |
| Pending tasks | Orders to fulfill, refunds to process, reviews to moderate, low-stock items, failed webhooks |

---

### 7.2 Product management

- **Purpose:** Create, edit, publish, and retire products, their variants, their options, their media, and their pricing.
- **Key screens:** Product list (table with status, category, stock, price, sales); product editor with tabs (General, Variants, Media, Pricing, Inventory, SEO, Reviews); variant matrix editor; bulk editor; product import/export.
- **Key tables:** `products`, `product_options`, `product_option_values`, `variants`, `variant_images`, `inventory`, `collections`, `collection_products`.
- **Key actions:** Create, duplicate, edit, publish/unpublish, archive; add/edit variants; generate a variant matrix (for example color × size); edit prices (single or bulk); set reorder points; upload and reorder media; set the SEO fields; assign collections; import/export.
- **Required permissions:** `product_manager` (create/edit), `content_editor` (media, SEO, collections), `admin`/`super_admin`/`owner` (delete, publish). Price changes over a configured threshold require `admin` or above and are audited.

---

### 7.3 Category management

- **Purpose:** Maintain the category and subcategory tree, its order, its display, and its SEO.
- **Key screens:** Tree editor (drag to nest and reorder); category edit (name, slug, description, image, SEO title/description, parent, position, active flag); redirect manager for renamed slugs.
- **Key tables:** `categories`, plus the `products.category_id` reference.
- **Key actions:** Create, rename, re-parent, reorder, activate/deactivate, delete (only when empty), set the featured image and the SEO fields, create a redirect on slug change.
- **Required permissions:** `product_manager` (edit, reorder), `admin`/`super_admin`/`owner` (delete, re-parent a category that has products).

---

### 7.4 Order management

- **Purpose:** Find, inspect, fulfill, and refund orders; handle returns and failed payments.
- **Key screens:** Order list (table with number, customer, date, total, payment status, fulfillment status, channel); order detail (items, customer, addresses, payment, timeline, notes, related orders); returns queue; failed-payment queue; refund queue.
- **Key tables:** `orders`, `order_items`, `order_events`, `payments`, `refunds`, `return_requests`, `addresses` (via the order's address snapshot), `inventory` (for restock).
- **Key actions:** Search and filter; view detail; transition status (per Section 3); add an internal note; mark as fulfilled with a carrier and tracking number; print a packing slip; issue a full or partial refund; resend an email; cancel; export a CSV.
- **Required permissions:** `order_manager` (view, fulfill, transition, notes), `customer_support` (view, note, resend email — **no** refunds), `admin`/`super_admin`/`owner` (refund, cancel, void).
- Every transition writes an `order_events` row and an `audit_logs` row.

---

### 7.5 Customer management

- **Purpose:** Understand and serve customers: view their history, resolve issues, and handle data requests.
- **Key screens:** Customer list (name, email, orders count, total spent, last order, segment, created date); customer detail (profile, order timeline, addresses, reviews, wishlist, notes, support conversations, lifetime value chart); segments builder; data-request queue.
- **Key tables:** `profiles`, `orders`, `addresses`, `reviews`, `wishlist_items`, `coupon_redemptions`, `customer_notes`, `data_requests`.
- **Key actions:** Search and filter; view detail; add an internal note; add to a segment; issue a credit or a goodwill coupon; export a customer record; respond to a data export request; process an account deletion request; resend an order email.
- **Required permissions:** `customer_support` (view, note, resend email, view orders), `analyst` (aggregated read-only view **without** email addresses or notes), `admin`/`super_admin`/`owner` (segmenting, export, data requests, credits).
- An `analyst` sees counts and aggregates. Individual customer PII requires a role that explicitly grants it.

---

### 7.6 Inventory management

- **Purpose:** Track and adjust stock across locations, catch low-stock conditions early, and keep the ledger honest.
- **Key screens:** Stock levels table (variant, location, on hand, reserved, available, reorder point); low-stock queue; stock movement log; adjustment dialog; per-variant stock history; purchase-order (draft) list if used.
- **Key tables:** `inventory`, `product_variants`, `inventory_movements`, `restock_notifications`.
- **Key actions:** Adjust on-hand quantity (with a required reason); set reorder points; bulk adjust; transfer stock between locations; view the movement history; export the stock report; export a reorder list.
- **Required permissions:** `product_manager` (adjust, set reorder points, transfer), `order_manager` (view, adjust for returns), `admin`/`super_admin`/`owner` (bulk transfer, delete a location).

```sql
-- Canonical stock ledger (see references/database-design.md §1.0).
create table public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.product_variants (id) on delete cascade,
  delta integer not null,                   -- negative = out, positive = in
  reason inventory_reason not null check (reason in (
    'restock','sale','return','adjustment','damage','reservation'
  )),
  reference_type text,
  reference_id text,
  actor_id uuid references public.profiles (id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);

create index inventory_movements_variant_idx
  on public.inventory_movements (variant_id, created_at desc);
```

`inventory` is the current state; `inventory_movements` is the immutable ledger. Every adjustment writes a movement row and an audit row.

---

### 7.7 Marketing management

- **Purpose:** Create promotions and merchandising placements that drive revenue.
- **Key screens:** Coupon list and editor; campaign list and editor (banner, placement, dates, audience); curated collection editor; email/announcement bar scheduler; feature-flag panel for storefront experiments.
- **Key tables:** `coupons`, `cart_coupons`, `coupon_redemptions`, `collections`, `collection_items`, `campaigns`, `banners`.
- **Key actions:** Create/edit/deactivate a coupon; set percentage, fixed amount, or free shipping; set the minimum subtotal, the date window, and the usage limits; preview the discount on a sample cart; schedule a campaign; curate a collection; reorder homepage rails; feature-flag a storefront block.
- **Required permissions:** `marketing_manager` or `admin` (create/edit campaigns and coupons), `product_manager` (curated collections), `admin`/`super_admin`/`owner` (feature flags, publishing).
- Coupon edits never apply retroactively to existing orders. A discount is resolved at checkout and stored on the order.

---

### 7.8 CMS management

- **Purpose:** Own every piece of content on the storefront: static pages, policies, blog posts, homepage blocks, and media.
- **Key screens:** Page list and editor (About, FAQ, policies, contact); blog list and editor (draft, scheduled, published); homepage block editor (hero, rails, banners); media library (upload, organize, usage); navigation editor (menu items and ordering).
- **Key tables:** `pages`, `page_blocks`, `blog_posts`, `blog_categories`, `media`, `navigation_items`, `faqs`.
- **Key actions:** Create and edit a page; publish/unpublish/schedule; edit the SEO title and description; upload and crop media; reorder homepage blocks; manage the navigation; preview a page; restore a previous revision.
- **Required permissions:** `content_editor` (create/edit/schedule), `admin`/`super_admin`/`owner` (publish, delete, navigation). A `content_editor` can save a draft; publishing requires `admin` or above for legal pages.

---

### 7.9 Review management

- **Purpose:** Moderate customer reviews so the storefront shows only genuine, policy-compliant content.
- **Key screens:** Moderation queue (pending, with the review, the product, the customer, and the verified-purchase state); published list; flagged list; policy settings; bulk-approve view.
- **Key tables:** `reviews`, `review_images`, `review_flags`, `review_audit`.
- **Key actions:** Approve, reject (with a reason), hide, feature (pin to the top of a product), reply as the brand, delete, bulk approve; configure auto-approve rules (for example, only for verified purchases of delivered orders).
- **Required permissions:** `content_editor` (approve/reject/flag), `admin`/`super_admin`/`owner` (feature, delete, change policy).
- Rejections are recorded with a reason so the customer can be told why. Removing a published review is a deletion request and is logged.

---

### 7.10 Staff & permissions

- **Purpose:** Manage who can access the admin and what they may do.
- **Key screens:** Staff list (name, email, role, status, last active); staff detail (profile, role, assigned modules, recent activity); invite flow; role matrix editor; access log.
- **Key tables:** `staff`, `staff_roles`, `roles`, `permissions`, `role_permissions`, `invitations`.
- **Key actions:** Invite a staff member; assign or change a role; deactivate a staff member (which revokes their sessions); reset the role matrix; view a staff member's recent actions; force sign-out.
- **Required permissions:** `owner` (everything), `super_admin` (manage staff and roles, but not the owner role), `admin` (no role changes).
- Only the `owner` can change the `owner` role or the owner account. Every role change is audited.

---

### 7.11 Settings

- **Purpose:** Configure the store's behavior: identity, localization, commerce rules, integrations, and legal defaults.
- **Key screens:** General (store name, logo, favicon, contact details, social links); Commerce (default currency, tax settings, shipping zones and methods, rounding rules); Localization (locale, default locale, timezone, date/number formats); Payments (provider configuration, live/test mode, webhook endpoint); Notifications (email templates and sender identity); Integrations (analytics, search, storage); Legal (policy defaults, cookie banner text); Maintenance mode.
- **Key tables:** `settings` (key/value with typed values), `shipping_zones`, `shipping_methods`, `tax_rates`, `notification_templates`, `integrations`.
- **Key actions:** Read and edit each section; save with a confirmation; test an integration; upload a logo; toggle maintenance mode; export the settings; view the settings history.
- **Required permissions:** `admin` (most sections), `owner` (payment credentials, integrations, maintenance mode, destructive resets), `super_admin` (all but owner-only).

| Setting | Type | Notes |
|---|---|---|
| `store.name` | string | |
| `store.currency` | `char(3)` | Changing it does not convert existing order totals |
| `store.timezone` | IANA name | Used for all report boundaries and scheduled jobs |
| `store.locale` | string | |
| `commerce.tax_inclusive` | boolean | Affects how prices are displayed and computed |
| `commerce.free_shipping_threshold` | integer (minor units) | |
| `orders.auto_complete_days` | integer | Days after delivery before an order completes |
| `returns.window_days` | integer | Default return window |
| `security.session_ttl_minutes` | integer | |
| `security.password_min_length` | integer | |
| `notifications.from_email` | string | Must match a verified sender domain |

---

### 7.12 Audit logs

- **Purpose:** Answer "who changed what, when, and what happened as a result".
- **Key screens:** Audit log table (timestamp, actor, action, entity, result, IP); entity history timeline (every change to one order/product/customer); actor activity view; export.
- **Key tables:** `audit_logs`, `order_events`, `inventory_movements`.
- **Key actions:** Filter by actor, action, entity type, entity id, result, and date range; view the full before/after diff for one row; view one entity's timeline; export a filtered CSV; pin a row to a case.
- **Required permissions:** `owner`, `super_admin`, `admin` (read and export). No role may edit or delete an audit row — the table is append-only, and `revoke insert, update, delete` is enforced at the database level.

---

## 7. Role and Permission Matrix

### 7.1 Scopes

| Scope | Meaning |
|---|---|
| **Read** | View the module and its records |
| **Write** | Create and edit records |
| **Admin** | Configure the module, manage access, and perform destructive actions |

### 7.2 Matrix

Legend: ● full · ◐ limited (listed) · ○ none

| Module | owner | super_admin | admin | product_manager | order_manager | content_editor | customer_support | analyst | customer |
|---|---|---|---|---|---|---|---|---|---|
| 7.1 Dashboard overview | ● | ● | ● | ○ | ◐ (ops widgets) | ○ | ◐ (support widgets) | ● (read + export) | ○ |
| 7.2 Product management | ● | ● | ● | ● | ○ | ◐ (media, SEO) | ○ | ◐ (read) | ○ |
| 7.3 Category management | ● | ● | ● | ● | ○ | ○ | ○ | ○ | ○ |
| 7.4 Order management | ● | ● | ● | ○ | ● | ○ | ◐ (view, note) | ○ | ○ |
| 7.5 Customer management | ● | ● | ● | ○ | ◐ (view) | ○ | ◐ (view, note) | ◐ (aggregate, no PII) | ○ |
| 7.6 Inventory management | ● | ● | ● | ● | ◐ (view, adjust) | ○ | ○ | ◐ (read) | ○ |
| 7.7 Marketing management | ● | ● | ● | ◐ (collections) | ○ | ○ | ○ | ○ | ○ |
| 7.8 CMS management | ● | ● | ● | ○ | ○ | ● | ○ | ○ | ○ |
| 7.9 Review management | ● | ● | ● | ○ | ○ | ● | ◐ (flag) | ○ | ○ |
| 7.10 Staff & permissions | ● | ● | ○ | ○ | ○ | ○ | ○ | ○ | ○ |
| 7.11 Settings | ● | ● | ◐ (no credentials) | ○ | ○ | ○ | ○ | ○ | ○ |
| 7.12 Audit logs | ● | ● | ● | ○ | ○ | ○ | ○ | ○ | ○ |
| Storefront orders (own) | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ● (own only) |
| Storefront profile (own) | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ● (own only) |

### 7.3 Role definitions

| Role | Purpose | Notes |
|---|---|---|
| `owner` | The business owner. Full control, including billing, roles, and destructive actions | Exactly one account. Cannot be deleted |
| `super_admin` | Everything except owner-only settings and the owner role | Use sparingly |
| `admin` | Day-to-day administration across all modules | Cannot change roles or access credentials |
| `product_manager` | Catalog, variants, pricing, stock, categories | Cannot see customer PII or refunds |
| `order_manager` | Fulfillment, order transitions, returns, stock on returns | Cannot change prices or publish content |
| `content_editor` | CMS, blog, reviews, media | Cannot see orders or customer financial data |
| `customer_support` | Orders (read), customers (read + notes), reviews (flag), email resend | Cannot refund or export customer data |
| `analyst` | Read-only reporting and aggregates; no PII | Cannot export individual customer records |
| `customer` | The storefront customer | Sees only their own data; enforced by RLS, not by the admin UI |

### 7.4 Enforcement

| Layer | Rule |
|---|---|
| Route | `app/(admin)/admin/layout.tsx` requires a staff session; individual routes require a module permission |
| Server action | Every action re-checks the role before mutating — the UI is never the enforcement point |
| Database | RLS on staff-owned tables; `staff_roles` and `role_permissions` are read through a `current_staff_role()` function so policies stay consistent |
| Service role | Used only where a staff role would otherwise be blocked, and every such call is audited with the actor |
| Impersonation | If support impersonation is implemented, it is read-only, time-boxed, visibly bannered, and fully audited |
| Session | Changing a role invalidates that staff member's existing sessions |

---

## 8. Admin Modules for Other Industries

> **Do not force the ecommerce admin onto an unrelated industry.** A restaurant is not a shoe store with a `menu_items` table renamed; a SaaS platform has no SKUs. Enable the modules the industry actually needs and leave the rest out.

| Industry | Ecommerce modules that carry over | Modules to replace or add | Modules to omit |
|---|---|---|---|
| Restaurant & hospitality | 7.4 Order management → kitchen tickets; 7.5 Customer → guest; 7.11 Settings → hours, tax, service charge | **Menu & modifiers** (sections, items, allergens, availability), **Tables & floor plan** (areas, tables, blocks), **Reservations** (calendar, slot capacity, waitlist, no-shows), **Events & tasting menus** (inquiries, packages), **Shifts & staff scheduling** | 7.2 Product management, 7.6 Inventory (except an ingredient stock module), 7.9 Reviews (use a guest-feedback module) |
| SaaS platforms | 7.4 → subscription events; 7.5 → accounts; 7.11 Settings; 7.12 Audit logs | **Tenants & organizations**, **Plans & subscriptions**, **Usage & metering**, **API keys**, **Models registry**, **Feature flags**, **Dunning** | 7.2 Product management, 7.3 Category management, 7.6 Inventory, 7.7 Coupons (use plan credits), 7.9 Reviews |
| AI web applications | 7.4 → run logs; 7.5 → users; 7.12 Audit logs | **Run explorer & error console**, **Token and cost dashboard**, **Quota & rate limits**, **Safety review queue**, **Abuse reports**, **Prompt/version registry** | 7.2 Product management, 7.3 Category management, 7.6 Inventory, 7.7 Coupons |
| Marketplaces | All 12 apply, plus the split-payout modules | **Seller onboarding & verification**, **Listing moderation**, **Disputes & SLA tracking**, **Payouts & commissions**, **Fraud signals** | 7.9 Review moderation becomes seller/rating moderation with moderation queues |
| Fashion & apparel | All 12 apply | 7.2 gains a **size matrix editor** and a **colorway editor**; 7.6 gains **size-level stock** | — |
| Shoes & footwear | All 12 apply | 7.2 gains the **size matrix**, **colorway**, and **stock-per-size** editors from `references/footwear-ecommerce-blueprint.md`; 7.6 gains the **size stock grid** and **restock notification queue** | — |
| Food & beverage | All 12 apply | 7.2 gains **lot/expiry** and **allergen** fields; 7.6 gains **lot traceability**; 7.7 gains **subscription management** | 7.9 Reviews (use allergen-aware product reviews instead) |
| Education & LMS | 7.4 → enrollments as orders; 7.5 → students; 7.7 → course pricing | **Course & curriculum builder**, **Cohorts & scheduling**, **Progress & completion**, **Grading & submissions**, **Certificates** | 7.2 Product management, 7.3 Category management, 7.6 Inventory, 7.9 Reviews |
| Online booking | 7.4 → bookings; 7.5 → guests; 7.11 → policies | **Availability rules**, **Blackout dates**, **Resource & staff calendars**, **Deposit & cancellation policy**, **Reminder schedule** | 7.2 Product management, 7.3 Category management, 7.6 Inventory, 7.9 Reviews |
| Real estate | 7.4 → applications; 7.5 → leads; 7.8 → listings CMS | **Listing management**, **Enquiry pipeline**, **Viewing scheduler**, **Saved-search alerts**, **Feed export** | 7.2 Product management (use Listing management), 7.6 Inventory, 7.9 Reviews |
| Healthcare & wellness | 7.4 → appointments; 7.5 → patients; 7.11 → privacy defaults | **Practitioner schedules**, **Intake-form builder**, **Records access queue (PHI)**, **Consent management**, **Classes & memberships** | 7.2 Product management, 7.6 Inventory, 7.7 Coupons, 7.9 Reviews |
| Financial dashboards | 7.1 (dashboard), 7.4 → reports, 7.5 → accounts, 7.11, 7.12 | **Portfolio & position management**, **Derived-metric definitions**, **Alert rules**, **Report builder**, **Data-source health**, **Export log** | 7.2 Product management, 7.3 Category management, 7.6 Inventory, 7.7 Coupons, 7.9 Reviews |
| Communities | 7.5 → members; 7.9 → **content moderation**; 7.12 | **Spaces & permissions**, **Moderation queue & actions**, **Reports & blocks**, **Reputation rules**, **Email digests** | 7.2 Product management, 7.3 Category management, 7.4 Order management, 7.6 Inventory, 7.7 Coupons |
| Blogs & media | 7.8 CMS (expands); 7.11; 7.12 | **Editorial pipeline**, **Scheduled publishing**, **Media library**, **Newsletter campaigns**, **SEO & redirects** | 7.2 Product management, 7.3 Category management, 7.4 Order management, 7.5 Customer management, 7.6 Inventory, 7.7 Coupons, 7.9 Reviews |
| Events | 7.4 → ticket orders; 7.5 → attendees; 7.7 → promo codes | **Event & session scheduler**, **Ticket types & capacity**, **Check-in console**, **Sponsor management**, **CFP management** | 7.2 Product management, 7.6 Inventory |
| Corporate / portfolio / agency | 7.8 CMS; 7.11; 7.12 | **Page & navigation management**, **Job postings**, **Enquiry pipeline**, **Newsletter list** | 7.2 Product management, 7.3 Category management, 7.4 Order management, 7.6 Inventory, 7.7 Coupons, 7.9 Reviews |
| Service businesses | 7.4 → jobs and invoices; 7.5 → customers; 7.8 → service pages | **Quote pipeline**, **Invoicing**, **Dispatch calendar**, **Crew & roster**, **Service areas** | 7.2 Product management, 7.3 Category management, 7.6 Inventory, 7.7 Coupons, 7.9 Reviews |

### 8.1 Rules for adapting the admin

| Rule | Detail |
|---|---|
| Keep the shell | The sidebar, topbar, table, form, and audit patterns stay identical across industries. Only the modules change |
| Rename, don't redesign | A restaurant's "Products" module is "Menu" — it reuses the table, the drawer editor, the import/export, and the audit hooks |
| Preserve the invariants | Every module still needs a role check, an audit trail, a permission gate, an empty state, and a loading state |
| Do not fake modules | A SaaS admin with an "Inventory" module and a "Category" module is a failed adaptation. Remove them |
| The overview adapts | Dashboard widgets are industry-specific: revenue widgets for commerce, MRR/usage for SaaS, covers/reservations for restaurants |

---

## 9. Admin Testing Focus

| Area | Test | Assertion |
|---|---|---|
| Auth boundary | Anonymous request to `/admin` | Redirects to login; no admin HTML in the response |
| Auth boundary | A signed-in **customer** requests `/admin` | Denied; no data leaks; the attempt is audited as `denied` |
| Auth boundary | A staff member without the module permission opens `/admin/settings` | 403 or a permission screen; no settings data in the payload |
| Action-level | A `customer_support` calls the refund action directly | The server action rejects it; nothing changes; the attempt is audited |
| Action-level | A `product_manager` tries to change an order status | Rejected |
| State machine | Illegal transition (e.g. `cancelled → shipped`) | Rejected with a clear error; the order is unchanged |
| State machine | A legal transition | Status changes, the effects run in order, an `order_events` row and an `audit_logs` row exist |
| State machine | A transition effect fails mid-way | The transaction rolls back; the order is not half-transitioned |
| Stock | A refund on an unshipped order | The units are restocked and an `inventory_movements` row is written |
| Stock | A bulk stock adjustment | Every row is adjusted, one movement row per row, one audit entry per the chosen convention |
| Audit | A price change | The audit row contains `before` and `after` for the changed fields only |
| Audit | A login with a password | No audit row and no log line contains the password; the `redact` helper strips denied keys from every payload |
| Audit | The audit table | `insert`/`update`/`delete` are revoked for `authenticated`; rows are append-only |
| Data table | Sorting, filtering, pagination | The URL reflects the state; the server re-sorts; results match the requested page |
| Data table | A user posts an unknown sort key | The request is rejected or falls back to the default; no SQL error |
| Data table | A bulk action on 0 selected rows | The action is disabled and the server rejects it |
| Forms | A schema mismatch | The server returns field errors; the client maps them to the fields |
| Forms | A failed submit | Focus moves to the error summary; the failing fields are marked `aria-invalid` |
| Demo data | A production build | The seeder refuses to run; the demo banner never renders; the startup guard fails the boot when `ALLOW_DEMO_DATA` is set in production |
| Charts | A chart with a zero-value range | The axis does not collapse; a `—` is shown instead of a misleading `0` |
| Accessibility | Every admin page scanned with axe-core | No violations; the sidebar is keyboard navigable; dialogs trap focus and restore it on close |
| Responsive | 390 px viewport | The sidebar becomes a drawer; tables become labeled cards; bulk actions remain reachable |

---

## 10. Admin Build Checklist

- [ ] `app/(admin)/admin/layout.tsx` requires a staff session before rendering.
- [ ] The admin uses its own components — no storefront components are reused.
- [ ] All 12 modules exist, each with a purpose, screens, tables, actions, and a permission gate.
- [ ] The order state machine is implemented as data (`ORDER_TRANSITIONS`), not as scattered conditionals.
- [ ] Every transition writes both an `order_events` row and an `audit_logs` row.
- [ ] `audit_logs` is append-only at the database level, with a `redact` helper applied to every payload.
- [ ] The role matrix in Section 7 is enforced in the route, in the server action, and in RLS — not in the UI alone.
- [ ] The data table supports server-side sorting, filtering, pagination, bulk actions, column visibility, and all four states (loading, empty, error, populated).
- [ ] Demo data is impossible in production and is labeled wherever it appears.
- [ ] The industry mapping in Section 8 has been applied — irrelevant modules are absent, not merely empty.
