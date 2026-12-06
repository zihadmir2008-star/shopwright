-- Indexes and triggers.
--
-- The indexes below are the ones the real query shapes need. The triggers
-- keep the invariants that the application layer relies on.

-- ---------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------

-- A shopper looks up their own orders, newest first.
create index if not exists orders_customer_created_idx
  on public.orders (customer_id, created_at desc);

create index if not exists orders_status_idx
  on public.orders (status);

create index if not exists orders_created_idx
  on public.orders (created_at desc);

create index if not exists order_items_order_idx
  on public.order_items (order_id);

create index if not exists order_events_order_idx
  on public.order_events (order_id, created_at);

-- A product is looked up by slug. `products.slug` is declared unique in
-- 0001, so the index that serves this lookup already exists; a second index
-- on the same column would only cost write time.
--
-- The case-insensitive name search needs its own index.
create index if not exists products_lower_name_idx
  on public.products (lower(name));

create index if not exists products_published_idx
  on public.products (published)
  where published;

create index if not exists product_variants_product_idx
  on public.product_variants (product_id);

create index if not exists product_images_product_idx
  on public.product_images (product_id, position);

create index if not exists collection_products_collection_idx
  on public.collection_products (collection_id, position);

-- Stock is always read for one variant.
create index if not exists inventory_movements_variant_idx
  on public.inventory_movements (variant_id, created_at desc);

-- A coupon is looked up by its code.
create index if not exists coupons_code_idx
  on public.coupons (code)
  where active;

create index if not exists coupon_redemptions_coupon_idx
  on public.coupon_redemptions (coupon_id);

create index if not exists cart_items_cart_idx
  on public.cart_items (cart_id);

create index if not exists wishlist_items_wishlist_idx
  on public.wishlist_items (wishlist_id);

create index if not exists reviews_product_idx
  on public.reviews (product_id);

create index if not exists sessions_user_idx
  on public.sessions (user_id);

-- ---------------------------------------------------------------------
-- updated_at
-- ---------------------------------------------------------------------

-- The order totals are deliberately not maintained by a trigger. They are
-- computed in the service layer, in integer minor units, from the same code
-- that prices the cart. A trigger would be a second, divergent copy of that
-- arithmetic.
create or replace function public.touch_updated_at() returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger products_touch_updated_at
before update on public.products
for each row execute function public.touch_updated_at();

create trigger product_variants_touch_updated_at
before update on public.product_variants
for each row execute function public.touch_updated_at();

create trigger orders_touch_updated_at
before update on public.orders
for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- The stock ledger is append-only
-- ---------------------------------------------------------------------

create or replace function public.reject_inventory_movement_mutation() returns trigger
language plpgsql
as $$
begin
  raise exception 'inventory_movements is append-only; % is not allowed', tg_op;
end;
$$;

create trigger inventory_movements_append_only
before update or delete on public.inventory_movements
for each row execute function public.reject_inventory_movement_mutation();

-- ---------------------------------------------------------------------
-- Stock decrement at order creation
-- ---------------------------------------------------------------------

-- The conditional update is the concurrency-safe pattern: the row is only
-- decremented when there is enough stock on hand, and the whole thing is one
-- statement, so two orders for the last piece cannot both succeed.
create or replace function public.decrement_stock_for_order_item() returns trigger
language plpgsql
as $$
begin
  update public.inventory
     set on_hand = on_hand - new.quantity,
         updated_at = now()
   where variant_id = new.variant_id
     and on_hand >= new.quantity;

  if not found then
    raise exception 'not enough stock for variant %', new.variant_id;
  end if;

  insert into public.inventory_movements (variant_id, delta, reason, reference)
  values (new.variant_id, -new.quantity, 'order', new.order_id::text);

  return new;
end;
$$;

create trigger order_items_decrement_stock
after insert on public.order_items
for each row execute function public.decrement_stock_for_order_item();
