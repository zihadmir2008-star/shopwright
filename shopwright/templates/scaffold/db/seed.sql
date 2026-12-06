-- Demo data for local development only.
--
-- Everything in this file is example data for a developer machine. It is not
-- a seed for a production database: the catalogue rows stand in for the real
-- catalogue until the shop is stocked, and the roles exist so the back-office
-- has something to read.
--
-- Run it after the migrations:
--   psql "$DATABASE_URL" -f db/seed.sql

{{seedProductsSql}}

-- ---------------------------------------------------------------------
-- Demo staff roles and permissions
-- ---------------------------------------------------------------------

insert into public.roles (id, key, name, description) values
  ('55555555-5555-4555-8555-555555555551', 'owner', 'Owner', 'Runs the whole store.'),
  ('55555555-5555-4555-8555-555555555552', 'product_manager', 'Product manager', 'Publishes products and moderates reviews.'),
  ('55555555-5555-4555-8555-555555555553', 'order_manager', 'Order manager', 'Moves orders through fulfilment.'),
  ('55555555-5555-4555-8555-555555555554', 'support', 'Support', 'Answers questions about orders and customers.'),
  ('55555555-5555-4555-8555-555555555555', 'customer', 'Customer', 'A shopper. No back-office access.')
on conflict (key) do nothing;

insert into public.permissions (id, key, description) values
  ('66666666-6666-4666-8666-666666666660', 'admin.access', 'Enter the back-office at all. Every staff role holds it; a customer does not.'),
  ('66666666-6666-4666-8666-666666666661', 'products.read', 'Read the catalogue in the back-office.'),
  ('66666666-6666-4666-8666-666666666662', 'products.write', 'Create, edit and publish products.'),
  ('66666666-6666-4666-8666-666666666663', 'orders.read', 'Read orders.'),
  ('66666666-6666-4666-8666-666666666664', 'orders.write', 'Move orders through fulfilment.'),
  ('66666666-6666-4666-8666-666666666665', 'coupons.write', 'Create and retire coupons.'),
  ('66666666-6666-4666-8666-666666666666', 'reviews.moderate', 'Publish and hide reviews.'),
  ('66666666-6666-4666-8666-666666666667', 'customers.read', 'Read customer records.'),
  ('66666666-6666-4666-8666-666666666668', 'settings.write', 'Change the store settings.'),
  ('66666666-6666-4666-8666-666666666669', 'staff.manage', 'Give and remove staff roles.')
on conflict (key) do nothing;

-- The owner holds every permission there is.
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p on true
where r.key = 'owner'
on conflict do nothing;

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p on p.key in ('admin.access', 'products.read', 'products.write', 'reviews.moderate')
where r.key = 'product_manager'
on conflict do nothing;

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p on p.key in ('admin.access', 'orders.read', 'orders.write')
where r.key = 'order_manager'
on conflict do nothing;

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p on p.key in ('admin.access', 'orders.read', 'customers.read')
where r.key = 'support'
on conflict do nothing;

-- ---------------------------------------------------------------------
-- Demo accounts
-- ---------------------------------------------------------------------
--
-- No demo login is created here, and that is deliberate. A seeded account
-- that only the documentation says to remove is an account that eventually
-- stays. Demo accounts are switched off in code: the routine that creates
-- them does not run outside development, and the staff sign-in route refuses
-- any account that is flagged as a demo one.
