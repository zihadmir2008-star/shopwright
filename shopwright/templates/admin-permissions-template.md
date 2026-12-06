# Admin Permissions Template

**When to load this:** during Step 6, when defining the admin surface, and again in
Step 9 before writing any admin action. The filled artifact becomes
`docs/admin-permissions.md` in the project.

**How to fill it:** define roles as named bundles of `resource.action` permissions.
Check permissions **by key**, never by role name, so adding a role later does not
require touching code. Every admin route in the app must appear in §3 with the
permission it requires.

**Definition of done:** the matrix is complete, the seed SQL is idempotent, every
admin route is listed with its permission, and the onboarding/offboarding checklist is
filled in.

The enforcement pattern is in
[references/authentication-and-rbac.md](../references/authentication-and-rbac.md).

---

## 1. Blank form

```markdown
# Admin Permissions — [Brand name]

## 1. Roles

| Role key | Name | Scope | Who holds it |
|---|---|---|---|
| `owner` | Owner | Everything, including ownership transfer. Exactly one. | |
| | | | |

**Customers have no role row.** They are authenticated users with no staff permissions.

## 2. Permission matrix

Legend: ✓ full · R read only · — none

| Permission | owner | admin | | | |
|---|---|---|---|---|---|
| products.read | ✓ | | | | |
| products.write | | | | | |
| products.delete | | | | | |
| categories.read | | | | | |
| categories.write | | | | | |
| orders.read | | | | | |
| orders.write | | | | | |
| orders.refund | | | | | |
| orders.cancel | | | | | |
| customers.read | | | | | |
| customers.write | | | | | |
| inventory.read | | | | | |
| inventory.write | | | | | |
| inventory.adjust | | | | | |
| coupons.read | | | | | |
| coupons.write | | | | | |
| reviews.read | | | | | |
| reviews.moderate | | | | | |
| cms.read | | | | | |
| cms.write | | | | | |
| media.read | | | | | |
| media.write | | | | | |
| staff.read | | | | | |
| staff.write | | | | | |
| staff.roles | | | | | |
| reports.read | | | | | |
| settings.read | | | | | |
| settings.write | | | | | |
| audit.read | | | | | |

**Scope permissions** (row-level, beyond the action):
- `customers.read.all` — see every customer, not just assigned ones
- `orders.read.all` — see every order

## 3. Admin route → required permission

| Route | Page | Read permission | Write permission |
|---|---|---|---|
| `/admin` | Overview | `reports.read` | — |
| | | | |

## 4. Staff onboarding and offboarding

**Onboarding**
- [ ] Invitation sent with the role pre-selected
- [ ] Invitation expires after [7] days
- [ ] First sign-in creates the `user_roles` row
- [ ] The new staff member is added to the audit log

**Offboarding**
- [ ] Profile deactivated (`is_active = false`), not deleted
- [ ] `user_roles` rows removed
- [ ] Active sessions revoked
- [ ] The deactivation is written to the audit log with the actor and the reason

**Protection rules**
- [ ] The last `owner` cannot be removed or demoted
- [ ] A user cannot grant a role they do not hold
- [ ] Changing a role rotates the session so the change takes effect immediately

## 5. MFA policy

| Role | MFA required | Re-auth for high-impact actions |
|---|---|---|
| `owner` | Yes | Refunds, role changes, payout settings |
| | | |

## 6. Audit log event taxonomy

| Event | Actor | Recorded when |
|---|---|---|
| `auth.signin` | User | Successful sign-in |
| `auth.signin_failed` | — | Failed sign-in (no PII beyond the attempt) |
| `product.create` / `.update` / `.delete` | Staff | Product changed |
| `order.status_update` | Staff | Order status changed |
| `order.refund` | Staff | Refund issued |
| `inventory.adjust` | Staff | Stock adjusted |
| `staff.invite` / `.role_change` / `.deactivate` | Staff | Access changed |
| `settings.update` | Staff | Settings changed |

**Never recorded:** passwords, tokens, session ids, payment credentials, full card
data, or unnecessary personal data.
```

---

## 2. Worked example — a 4-role shop

```markdown
# Admin Permissions — Ateliers Nordschuh

## 1. Roles

| Role key | Name | Scope | Who holds it |
|---|---|---|---|
| `owner` | Owner | Everything, including role management and billing. Exactly one. | Founder |
| `admin` | Admin | All operational modules; no role management | Operations lead |
| `product_manager` | Product Manager | Products, categories, media, product SEO | Merchandiser |
| `order_manager` | Order Manager | Orders, shipments, refunds, inventory | Fulfilment lead |
| `content_editor` | Content Editor | CMS, banners, navigation, blog | Brand editor |
| `customer_support` | Customer Support | Read customer data, update order status, support notes | Support agent |
| `analyst` | Analyst | Read-only dashboards and reports | Analyst |

**Customers have no role row.** They are authenticated users with no staff permissions.

## 2. Permission matrix

Legend: ✓ full · R read only · — none

| Permission | owner | admin | product_mgr | order_mgr | content_editor | support | analyst |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| products.read | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| products.write | ✓ | ✓ | ✓ | | | | |
| products.delete | ✓ | ✓ | ✓ | | | | |
| categories.read | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| categories.write | ✓ | ✓ | ✓ | | | | |
| orders.read | ✓ | ✓ | | ✓ | | R | R |
| orders.write | ✓ | ✓ | | ✓ | | R | |
| orders.refund | ✓ | ✓ | | ✓ | | | |
| orders.cancel | ✓ | ✓ | | ✓ | | R | |
| customers.read | ✓ | ✓ | | | | R | R |
| customers.write | ✓ | ✓ | | | | | |
| inventory.read | ✓ | ✓ | ✓ | ✓ | | R | R |
| inventory.write | ✓ | ✓ | | ✓ | | | |
| inventory.adjust | ✓ | ✓ | | ✓ | | | |
| coupons.read | ✓ | ✓ | | | | | R |
| coupons.write | ✓ | ✓ | | | | | |
| reviews.read | ✓ | ✓ | ✓ | | | R | R |
| reviews.moderate | ✓ | ✓ | | | | R | |
| cms.read | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| cms.write | ✓ | ✓ | | | ✓ | | |
| media.read | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| media.write | ✓ | ✓ | ✓ | ✓ | | | |
| staff.read | ✓ | ✓ | | | | | |
| staff.write | ✓ | ✓ | | | | | |
| staff.roles | ✓ | | | | | | |
| reports.read | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| settings.read | ✓ | ✓ | | | | | ✓ |
| settings.write | ✓ | ✓ | | | | | |
| audit.read | ✓ | ✓ | | | | | R |

**Scope permissions:**
- `customers.read.all` — owner and admin only. Support agents see only customers with
  an open order assigned to them.
- `orders.read.all` — owner, admin and order_manager. Support agents see only assigned
  orders.

## 3. Admin route → required permission

| Route | Page | Read permission | Write permission |
|---|---|---|---|
| `/admin` | Overview | `reports.read` | — |
| `/admin/products` | Product list | `products.read` | `products.write` |
| `/admin/products/new` | Create product | `products.read` | `products.write` |
| `/admin/products/[id]` | Edit product | `products.read` | `products.write` |
| `/admin/categories` | Category tree | `categories.read` | `categories.write` |
| `/admin/orders` | Order queue | `orders.read` | `orders.write` |
| `/admin/orders/[id]` | Order detail | `orders.read` | `orders.write` |
| `/admin/orders/[id]/refund` | Issue refund | `orders.read` | `orders.refund` |
| `/admin/customers` | Customer list | `customers.read` | `customers.write` |
| `/admin/customers/[id]` | Customer profile | `customers.read` | `customers.write` |
| `/admin/inventory` | Stock levels | `inventory.read` | `inventory.write` |
| `/admin/inventory/adjust` | Adjust stock | `inventory.read` | `inventory.adjust` |
| `/admin/coupons` | Discounts | `coupons.read` | `coupons.write` |
| `/admin/reviews` | Review moderation | `reviews.read` | `reviews.moderate` |
| `/admin/content` | Pages and banners | `cms.read` | `cms.write` |
| `/admin/media` | Media library | `media.read` | `media.write` |
| `/admin/staff` | Staff list | `staff.read` | `staff.write` |
| `/admin/staff/roles` | Roles and permissions | `staff.read` | `staff.roles` |
| `/admin/settings` | Store settings | `settings.read` | `settings.write` |
| `/admin/audit` | Audit log | `audit.read` | — |

## 4. Staff onboarding and offboarding

**Onboarding**
- [x] Invitation sent with the role pre-selected
- [x] Invitation expires after 7 days
- [x] First sign-in creates the `user_roles` row
- [x] The new staff member is added to the audit log

**Offboarding**
- [x] Profile deactivated (`is_active = false`), not deleted
- [x] `user_roles` rows removed
- [x] Active sessions revoked
- [x] The deactivation is written to the audit log with the actor and the reason

**Protection rules**
- [x] The last `owner` cannot be removed or demoted
- [x] A user cannot grant a role they do not hold (`staff.roles` is separate from
      `staff.write`)
- [x] Changing a role rotates the session so the change takes effect immediately

## 5. MFA policy

| Role | MFA required | Re-auth for high-impact actions |
|---|---|---|
| `owner` | Yes | Refunds, role changes, payout settings |
| `admin` | Yes | Refunds, role changes |
| `order_manager` | Yes | Refunds |
| `product_manager` | No | — |
| `content_editor` | No | — |
| `customer_support` | No | — |
| `analyst` | No | — |

## 6. Audit log event taxonomy

| Event | Actor | Recorded when |
|---|---|---|
| `auth.signin` | User | Successful sign-in |
| `auth.signin_failed` | — | Failed sign-in (attempt count and IP only) |
| `auth.mfa_enabled` / `auth.mfa_disabled` | Staff | MFA enrolment or removal |
| `product.create` / `.update` / `.delete` | Staff | Product changed (before/after values) |
| `variant.stock_update` | Staff | Stock changed outside an order |
| `category.create` / `.update` / `.delete` | Staff | Category changed |
| `order.status_update` | Staff | Order status changed (from → to) |
| `order.refund` | Staff | Refund issued (amount, provider, reason) |
| `inventory.adjust` | Staff | Stock adjusted (delta, reason) |
| `coupon.create` / `.update` / `.delete` | Staff | Discount changed |
| `review.approve` / `.reject` | Staff | Review moderated |
| `cms.publish` | Staff | Content published |
| `staff.invite` / `staff.role_change` / `staff.deactivate` | Staff | Access changed |
| `settings.update` | Staff | Settings changed (key, old value, new value) |
| `payment.webhook_rejected` | System | Webhook failed signature verification |

**Never recorded:** passwords, tokens, session ids, payment credentials, full card
data, or unnecessary personal data.
```

---

## 3. Seed SQL

Idempotent. Uses fixed UUIDs so `supabase db reset` produces the same state every
time.

```sql
-- supabase/seed.sql

insert into roles (id, key, name, description) values
  ('11111111-1111-1111-1111-111111111111', 'owner',            'Owner',            'Full access including ownership'),
  ('22222222-2222-2222-2222-222222222222', 'admin',            'Admin',            'All operational modules'),
  ('33333333-3333-3333-3333-333333333333', 'product_manager',  'Product Manager',  'Products, categories, media'),
  ('44444444-4444-4444-4444-444444444444', 'order_manager',    'Order Manager',    'Orders, refunds, inventory'),
  ('55555555-5555-5555-5555-555555555555', 'content_editor',   'Content Editor',   'CMS, banners, blog'),
  ('66666666-6666-6666-6666-666666666666', 'customer_support','Customer Support', 'Customer data, order status'),
  ('77777777-7777-7777-7777-777777777777', 'analyst',          'Analyst',          'Read-only reporting')
on conflict (id) do nothing;

insert into permissions (id, key, resource, action) values
  ('a0000000-0000-0000-0000-000000000001', 'products.read',    'products',    'read'),
  ('a0000000-0000-0000-0000-000000000002', 'products.write',   'products',    'write'),
  ('a0000000-0000-0000-0000-000000000003', 'products.delete',  'products',    'delete'),
  ('a0000000-0000-0000-0000-000000000004', 'categories.read',  'categories',  'read'),
  ('a0000000-0000-0000-0000-000000000005', 'categories.write', 'categories',  'write'),
  ('a0000000-0000-0000-0000-000000000006', 'orders.read',      'orders',      'read'),
  ('a0000000-0000-0000-0000-000000000007', 'orders.write',     'orders',      'write'),
  ('a0000000-0000-0000-0000-000000000008', 'orders.refund',    'orders',      'refund'),
  ('a0000000-0000-0000-0000-000000000009', 'orders.cancel',    'orders',      'cancel'),
  ('a0000000-0000-0000-0000-00000000000a', 'customers.read',   'customers',   'read'),
  ('a0000000-0000-0000-0000-00000000000b', 'customers.write',  'customers',   'write'),
  ('a0000000-0000-0000-0000-00000000000c', 'inventory.read',   'inventory',   'read'),
  ('a0000000-0000-0000-0000-00000000000d', 'inventory.write',  'inventory',   'write'),
  ('a0000000-0000-0000-0000-00000000000e', 'inventory.adjust', 'inventory',   'adjust'),
  ('a0000000-0000-0000-0000-00000000000f', 'coupons.read',     'coupons',     'read'),
  ('a0000000-0000-0000-0000-000000000010', 'coupons.write',    'coupons',     'write'),
  ('a0000000-0000-0000-0000-000000000011', 'reviews.read',     'reviews',     'read'),
  ('a0000000-0000-0000-0000-000000000012', 'reviews.moderate', 'reviews',     'moderate'),
  ('a0000000-0000-0000-0000-000000000013', 'cms.read',         'cms',         'read'),
  ('a0000000-0000-0000-0000-000000000014', 'cms.write',        'cms',         'write'),
  ('a0000000-0000-0000-0000-00000000000f', 'media.read',       'media',       'read'),
  ('a0000000-0000-0000-0000-000000000010', 'media.write',      'media',       'write'),
  ('a0000000-0000-0000-0000-000000000011', 'staff.read',       'staff',       'read'),
  ('a0000000-0000-0000-0000-000000000012', 'staff.write',      'staff',       'write'),
  ('a0000000-0000-0000-0000-000000000013', 'staff.roles',      'staff',       'roles'),
  ('a0000000-0000-0000-0000-000000000014', 'reports.read',     'reports',     'read'),
  ('a0000000-0000-0000-0000-000000000015', 'settings.read',    'settings',    'read'),
  ('a0000000-0000-0000-0000-000000000016', 'settings.write',   'settings',    'write'),
  ('a0000000-0000-0000-0000-000000000017', 'audit.read',       'audit',       'read')
on conflict (id) do nothing;

-- Role → permission mapping
insert into role_permissions (role_id, permission_id)
select r.id, p.id
from roles r
join permissions p on true
where r.key = 'owner'
on conflict do nothing;

-- Admin: everything except staff.roles
insert into role_permissions (role_id, permission_id)
select '22222222-2222-2222-2222-222222222222'::uuid, p.id
from permissions p
where p.key not in ('staff.roles')
on conflict do nothing;

-- Focused roles
insert into role_permissions (role_id, permission_id)
select '33333333-3333-3333-3333-333333333333'::uuid, p.id
from permissions p
where p.key in ('products.read','products.write','products.delete',
                 'categories.read','categories.write',
                 'media.read','media.write',
                 'reviews.read','reports.read','cms.read','inventory.read')
on conflict do nothing;

insert into role_permissions (role_id, permission_id)
select '44444444-4444-4444-4444-444444444444'::uuid, p.id
from permissions p
where p.key in ('orders.read','orders.write','orders.refund','orders.cancel',
                 'inventory.read','inventory.write','inventory.adjust',
                 'products.read','categories.read','reports.read')
on conflict do nothing;
```

---

## 4. Permission check function

```sql
-- Used by RLS policies and by the application layer.
create or replace function public.has_permission(p_key text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.role_permissions rp on rp.role_id = ur.role_id
    join public.permissions p        on p.id = rp.permission_id
    where ur.user_id = auth.uid()
      and p.key = p_key
  );
$$;
```

`security definer` with a pinned `search_path` — this function reads tables the
caller's own role cannot, and the pinning prevents an attacker from shadowing it
with a malicious function in another schema.

---

## 5. Notes

- Store permissions in the database and check them by key. Hardcoding role names in
  TypeScript means every new role is a code change.
- Keep `staff.write` (invite people) separate from `staff.roles` (change what they
  can do). An admin who can hire support staff should not also be able to promote
  someone to owner.
- When you add a permission, add it to this matrix, to the seed SQL, and to the
  authorization test matrix in the same change.
