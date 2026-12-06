-- Demo data for local development only.
--
-- Everything in this file is example data for a developer machine. It is not
-- a seed for a production database: the catalogue rows stand in for the real
-- catalogue until the shop is stocked, and the roles exist so the back-office
-- has something to read.
--
-- Run it after the migrations:
--   psql "$DATABASE_URL" -f db/seed.sql

-- Demo catalogue for local development only.
-- These rows are examples. Replace them with the real catalogue.

insert into public.categories (id, name, slug) values
  ('11111111-1111-4111-8111-111111111111', 'Everything', 'everything');

insert into public.products (id, name, slug, tagline, description, price_minor, currency, category_id, published)
values ('22222222-2222-4222-8222-222222222220', Classic Weekender, classic-weekender, A full-size hand-made leather bag that carries a two-week trip., Cut from a single hide, with a rolled edge and a solid brass zip that opens in one motion. The body is stitched with a saddle stitch, so a broken thread cannot unravel the seam., 28900, USD, '11111111-1111-4111-8111-111111111111', true);
insert into public.product_variants (id, product_id, sku, color_name, color_hex, price_minor, currency, active)
values ('33333333-3333-4333-8333-333333333330', '22222222-2222-4222-8222-222222222220', CW-1, Chestnut, #7C4A2B, 28900, USD, true);
insert into public.inventory (variant_id, on_hand, reserved, reorder_point)
values ('33333333-3333-4333-8333-333333333330', 24, 0, 4);

insert into public.products (id, name, slug, tagline, description, price_minor, currency, category_id, published)
values ('22222222-2222-4222-8222-222222222221', Everyday Tote, everyday-tote, Flat, wide and light enough to carry without thinking about it., One piece of leather, folded and stitched. No hardware, no lining, nothing to come loose. The handles are riveted rather than glued, so they stay attached for the life of the bag., 16400, USD, '11111111-1111-4111-8111-111111111111', true);
insert into public.product_variants (id, product_id, sku, color_name, color_hex, price_minor, currency, active)
values ('33333333-3333-4333-8333-333333333330', '22222222-2222-4222-8222-222222222221', ET-1, Ink, #1C1917, 16400, USD, true);
insert into public.inventory (variant_id, on_hand, reserved, reorder_point)
values ('33333333-3333-4333-8333-333333333330', 24, 0, 4);
insert into public.product_variants (id, product_id, sku, color_name, color_hex, price_minor, currency, active)
values ('33333333-3333-4333-8333-333333333331', '22222222-2222-4222-8222-222222222221', ET-2, Sand, #D6C3A5, 16400, USD, true);
insert into public.inventory (variant_id, on_hand, reserved, reorder_point)
values ('33333333-3333-4333-8333-333333333331', 24, 0, 4);

insert into public.products (id, name, slug, tagline, description, price_minor, currency, category_id, published)
values ('22222222-2222-4222-8222-222222222222', Field Satchel, field-satchel, A flat satchel that keeps its shape when it is full., Three compartments, a padded strap and a flap that closes on two brass turn-locks. The panel is reinforced where the strap pulls, which is where a cheap satchel fails first., 21200, USD, '11111111-1111-4111-8111-111111111111', true);
insert into public.product_variants (id, product_id, sku, color_name, color_hex, price_minor, currency, active)
values ('33333333-3333-4333-8333-333333333330', '22222222-2222-4222-8222-222222222222', FS-1, Olive, #4B5320, 21200, USD, true);
insert into public.inventory (variant_id, on_hand, reserved, reorder_point)
values ('33333333-3333-4333-8333-333333333330', 24, 0, 4);
insert into public.product_variants (id, product_id, sku, color_name, color_hex, price_minor, currency, active)
values ('33333333-3333-4333-8333-333333333331', '22222222-2222-4222-8222-222222222222', FS-2, Black, #0C0A09, 21200, USD, true);
insert into public.inventory (variant_id, on_hand, reserved, reorder_point)
values ('33333333-3333-4333-8333-333333333331', 24, 0, 4);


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
