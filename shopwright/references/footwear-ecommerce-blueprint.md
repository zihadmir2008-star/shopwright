# Footwear Ecommerce Blueprint — Sizing, Variants, Fit, and Merchandising

This document **extends** `references/ecommerce-blueprint.md`. Read that first for the storefront shell, catalog mechanics, cart, checkout, and order flow; then apply the footwear-specific rules here. Admin work lives in `references/admin-dashboard-blueprint.md`.

Footwear is the case where variant design dominates the whole build: the customer must pick a **model** (product), a **colorway**, and a **size**, and every one of those changes what is photographed, priced, stocked, and shipped. If any of the three is treated as an afterthought, the store will sell the wrong shoe.

---

## 1. The Footwear Model — Product → Colorway → Size → Stock

```
product (model)          e.g. "Aero Runner 3"
  └── colorway           e.g. "Onyx / White"
        └── size         e.g. "EU 42"
              └── stock  per location
```

| Level | Owns | Notes |
|---|---|---|
| **Product** | Model name, category (shoe type), silhouette, gender collection, materials list, fit profile, brand story, care instructions | A model is a design, not a SKU |
| **Colorway** | Color name, color hex (for swatches), colorway slug, photography set, which sizes exist in this colorway | A colorway is a purchasable appearance |
| **Size** | The size value within a size run (EU/UK/US/cm), plus width and length variants | A size is a purchasable fit |
| **Stock** | `on_hand` / `reserved` for the (colorway × size × width) tuple at a location | Stock is per sellable unit |

### 1.1 Sellable unit definition

A **sellable unit** is the tuple `(colorway, size, width, length)`. The `variants` table from `references/ecommerce-blueprint.md` stores exactly this tuple in its `attributes` jsonb:

```json
{ "Color": "Onyx", "Size": "EU 42", "Width": "Standard", "Length": "Standard" }
```

Each sellable unit has one `variants` row, one `sku`, one `price_amount`, and N `inventory_levels` rows.

### 1.2 DDL — footwear tables

```sql
-- Size runs define which sizes exist and how they convert.
create table public.size_runs (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,               -- 'EU_MENS', 'EU_WOMENS', 'EU_KIDS'
  label text not null,
  gender text not null check (gender in ('men','women','kids','unisex')),
  min_eu numeric(4,1),
  max_eu numeric(4,1),
  is_active boolean not null default true
);

-- The conversion lookup table: one row per (run, EU size).
create table public.size_conversions (
  id uuid primary key default gen_random_uuid(),
  size_run_id uuid not null references public.size_runs (id) on delete cascade,
  eu numeric(4,1) not null,
  uk numeric(4,1) not null,
  us numeric(4,1) not null,
  fr numeric(4,1) not null,
  foot_length_cm numeric(4,1) not null,     -- foot length this size fits
  insole_length_cm numeric(4,1) not null,    -- internal insole length
  width_standard_cm numeric(4,1),            -- insole width at the widest point
  sort_order integer not null,
  unique (size_run_id, eu),
  unique (size_run_id, uk),
  unique (size_run_id, us)
);

-- Colorways belong to a product.
create table public.colorways (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  slug text not null,
  name text not null,                        -- 'Onyx / White'
  swatch_hex char(7) not null default '#222222',
  swatch_alt_hex char(7),                    -- second tone for split swatches
  position integer not null default 0,
  is_active boolean not null default true,
  unique (product_id, slug)
);

-- Every (colorway, size, width, length) combination that exists as a variant.
create table public.shoe_sizes (
  id uuid primary key default gen_random_uuid(),
  colorway_id uuid not null references public.colorways (id) on delete cascade,
  size_run_id uuid not null references public.size_runs (id) on delete restrict,
  eu numeric(4,1) not null,
  width text not null default 'Standard' check (width in ('Narrow','Standard','Wide')),
  length text not null default 'Standard' check (length in ('Standard','Long')),
  variant_id uuid not null unique references public.variants (id) on delete cascade,
  unique (colorway_id, eu, width, length)
);

create index shoe_sizes_colorway_idx on public.shoe_sizes (colorway_id);
create index shoe_sizes_eu_idx on public.shoe_sizes (eu);
```

The `variants` row still holds the authoritative `sku`, `price_amount`, and `attributes`. `shoe_sizes` is the footwear-specific join that lets you query stock by size without parsing jsonb.

```sql
-- Per-size stock view: the number the PDP size grid renders.
create or replace view public.shoe_size_stock as
select
  ss.id as shoe_size_id,
  ss.colorway_id,
  ss.product_id,
  ss.eu,
  ss.width,
  ss.length,
  ss.variant_id,
  v.sku,
  v.price_amount,
  v.compare_at_amount,
  coalesce(sum(i.on_hand - i.reserved), 0)::bigint as available,
  coalesce(sum(i.on_hand), 0)::bigint as on_hand,
  (coalesce(sum(i.on_hand - i.reserved), 0) > 0) as in_stock
from public.shoe_sizes ss
join public.variants v on v.id = ss.variant_id
left join public.inventory_levels i on i.variant_id = v.id
where v.is_active
group by ss.id, ss.colorway_id, ss.product_id, ss.eu, ss.width, ss.length,
         ss.variant_id, v.sku, v.price_amount, v.compare_at_amount;
```

### 1.3 Bootstrapping the size table

Generate the sellable units from the colorway × size list rather than hand-inserting rows:

```ts
// src/lib/footwear/variant-matrix.ts
export async function generateVariantMatrix(input: {
  productId: string;
  sizeRunId: string;
  colorwayIds: string[];
  sizes: { eu: number; width: string; length: string }[];
  basePrice: number;
  skuPrefix: string;
}): Promise<{ created: number; skipped: string[] }> {
  const supabase = await createServerClient();
  const skipped: string[] = [];
  let created = 0;

  for (const colorwayId of input.colorwayIds) {
    for (const size of input.sizes) {
      const attributes = {
        Color: await colorwayName(supabase, colorwayId),
        Size: `EU ${size.eu}`,
        Width: size.width,
        Length: size.length,
      };
      const sku = buildSku(input.skuPrefix, colorwayId, size);

      const { data: existing } = await supabase
        .from('variants')
        .select('id')
        .eq('sku', sku)
        .maybeSingle();
      if (existing) { skipped.push(sku); continue; }

      const { data: variant, error } = await supabase
        .from('variants')
        .insert({
          product_id: input.productId,
          sku,
          title: `${attributes.Color} / ${attributes.Size}`,
          price_amount: input.basePrice,
          currency: 'USD',
          attributes,
        })
        .select('id')
        .single();
      if (error || !variant) continue;

      await supabase.from('shoe_sizes').insert({
        colorway_id: colorwayId,
        size_run_id: input.sizeRunId,
        eu: size.eu,
        width: size.width,
        length: size.length,
        variant_id: variant.id,
      });
      created += 1;
    }
  }
  return { created, skipped };
}
```

SKU format: `{MODEL}-{COLORWAY}-{SIZE}-{WIDTH}` → `AER3-ONX-425-ST`. The size token uses the EU value without a decimal point (`42.5` → `425`) so SKUs stay short and sortable.

---

## 2. Size Runs and Conversion

### 2.1 Men's conversion table

| EU | UK | US (men) | FR | Foot length (cm) | Insole length (cm) |
|---|---|---|---|---|---|
| 39 | 6 | 7 | 39 | 24.6 | 25.2 |
| 40 | 6.5 | 7.5 | 40 | 25.2 | 25.8 |
| 41 | 7.5 | 8 | 41 | 25.9 | 26.5 |
| 42 | 8 | 8.5 | 42 | 26.5 | 27.1 |
| 43 | 9 | 9.5 | 43 | 27.2 | 27.8 |
| 44 | 9.5 | 10 | 44 | 27.7 | 28.3 |
| 45 | 10.5 | 11 | 45 | 28.4 | 29.0 |
| 46 | 11.5 | 12 | 46 | 29.0 | 29.6 |
| 47 | 12.5 | 13 | 47 | 29.7 | 30.3 |
| 48 | 13 | 14 | 48 | 30.4 | 31.0 |

### 2.2 Women's conversion table

| EU | UK | US (women) | FR | Foot length (cm) | Insole length (cm) |
|---|---|---|---|---|---|
| 35 | 2 | 4 | 35 | 21.8 | 22.4 |
| 36 | 3 | 5 | 36 | 22.5 | 23.1 |
| 37 | 4 | 6 | 37 | 23.1 | 23.7 |
| 38 | 5 | 7 | 38 | 23.8 | 24.4 |
| 39 | 6 | 8 | 39 | 24.4 | 25.0 |
| 40 | 6.5 | 9 | 40 | 25.1 | 25.7 |
| 41 | 7.5 | 10 | 41 | 25.7 | 26.3 |
| 42 | 8 | 11 | 42 | 26.4 | 27.0 |
| 43 | 9 | 12 | 43 | 27.0 | 27.6 |
| 44 | 9.5 | 13 | 44 | 27.7 | 28.3 |
| 45 | 10.5 | 14 | 45 | 28.3 | 28.9 |

### 2.3 Kids conversion table

| EU | UK | US (kids) | FR | Foot length (cm) | Insole length (cm) |
|---|---|---|---|---|---|
| 26 | 8.5C | 9C | 26 | 15.7 | 16.1 |
| 27 | 9C | 10C | 27 | 16.3 | 16.7 |
| 28 | 10C | 10.5C | 28 | 16.9 | 17.3 |
| 29 | 11C | 11.5C | 29 | 17.6 | 18.0 |
| 30 | 11.5C | 12C | 30 | 18.2 | 18.6 |
| 31 | 12.5C | 13C | 31 | 18.8 | 19.2 |
| 32 | 13C | 1Y | 32 | 19.5 | 19.9 |
| 33 | 1Y | 1.5Y | 33 | 20.1 | 20.5 |
| 34 | 2Y | 2Y | 34 | 20.7 | 21.1 |
| 35 | 2.5Y | 3Y | 35 | 21.3 | 21.7 |
| 36 | 3.5Y | 4Y | 36 | 22.0 | 22.4 |
| 37 | 4Y | 5Y | 37 | 22.6 | 23.0 |

### 2.4 Rules for these tables

- **Treat them as the brand's reference chart, not a universal standard.** Brands vary by up to half a size. Before publishing, verify every row against the physical sample or the manufacturer's chart, and record the verification date in the admin UI.
- **FR equals EU** for nearly all modern sizing; keep the column so international shoppers can search by it, but keep `size_conversions.fr` editable per brand rather than deriving it in code.
- **US differs by gender.** Men's US 9 and women's US 9 are not the same shoe. The size run determines which US value applies. Do not use a single global US column.
- **Half sizes** exist in the EU 40–46 range. Use `numeric(4,1)` everywhere; never integer.
- **Kids sizes** switch from `C` (child) to `Y` (youth) at the boundary. Store the label as text so `12.5C` and `2Y` both fit.
- The conversion table is **queryable data**, not a hardcoded constant in the frontend. The client fetches the conversion for the displayed EU size.

### 2.5 Width and length options

| Width | Insole width (approx.) | Sold for |
|---|---|---|
| `Narrow` | foot length × 0.36 | Narrow feet, women's fits |
| `Standard` | foot length × 0.375 | Default for most models |
| `Wide` | foot length × 0.39 | Wide feet, men's fits |

| Length | Insole length vs. foot length | Notes |
|---|---|---|
| `Standard` | +0.6 cm | Default |
| `Long` | +0.9 cm | Offered on select models |

Rules:

- Width and length multiply the variant matrix. Only offer them where the model is actually produced in them.
- `Width` and `Length` appear as **separate selectors** after the size grid, not merged into the size label. A grid cell labeled "42" is ambiguous if width varies.
- `Standard` width is preselected and visually marked as the default; `Narrow`/`Wide` show an added-price note when the width costs extra.
- The size guide page renders a width comparison table (foot width in mm at the widest point) per size.

---

## 3. Size-Specific Stock

### 3.1 Why size stock is different from generic stock

Generic inventory tracks "how many of this SKU". Footwear tracks "how many of this size". The consequences:

- A size run is **broken**: EU 41 is gone, everything else is fine. The model stays on sale.
- The grid must show **per-size** availability, not a model-level badge.
- "Low stock" is per size, and the threshold is per size (usually 2–3 pairs).
- Returns come back in a **different size** more often than in other categories, so size stock must accept returns into the size the customer actually received, not the size they ordered.

### 3.2 Rules

| Rule | Implementation |
|---|---|
| Availability source | `shoe_size_stock.available` = `Σ(on_hand − reserved)` |
| Out of stock size | Grid cell rendered disabled, struck through, with a strike-through swatch and an explicit "Sold out" label |
| Low stock | `available <= reorder_point` → "Only N left" label on the cell and a subtle accent border |
| Reservation | `reserved` increments when the order is created, decrements on payment failure/cancellation, converts to `on_hand − reserved` reduction on capture |
| Reservation expiry | Reservations older than the checkout session TTL are released by a scheduled job |
| Restock | `restock_notifications` rows are notified when `available` returns above 0 |
| Returns | Restock into the size on the order item; the order item records the size actually shipped |

### 3.3 Restock notification

```sql
create table public.restock_notifications (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.variants (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now(),
  notified_at timestamptz,
  unique (variant_id, email)
);

create index restock_pending_idx
  on public.restock_notifications (variant_id) where notified_at is null;
```

Flow: customer clicks "Notify me" on a sold-out size → a row is inserted → a scheduled job checks inventory for variants with pending notifications → when `available > 0`, email the customer and set `notified_at`. Notify once, then stop. Never reveal how many units remain to a subscriber.

---

## 4. Size Selection UI

### 4.1 The grid

```
┌──────────────────────────────────────────────────┐
│  Size                                            │
│  EU  ✓  US  ⇄   [Find my size]                   │
│                                                   │
│  [36][37][38][39][40][41][42][43][44][45]         │
│   ·    ·    ·    ·    ·    ✕    ·    ·    ·    ·   │
│                                                   │
│  ✕ = out of stock    ⦿ = only 1 left             │
│                                                   │
│  Width:  (●) Standard   ○ Narrow   ○ Wide       │
│  Length: (●) Standard   ○ Long                    │
│                                                   │
│  [ Add to cart — $189 ]                           │
└──────────────────────────────────────────────────┘
```

### 4.2 Interaction rules

| Rule | Behavior |
|---|---|
| Mandatory size | The Add-to-cart button is **disabled** until a size is selected. The helper text reads "Select a size" and the button label is "Select a size" rather than "Add to cart" |
| Disabled cells | A size with `available <= 0` is `disabled`, visually struck through, and **not** focusable via pointer. It remains reachable by keyboard so screen-reader users hear "Sold out" |
| Keyboard navigation | Arrow keys move within the grid (2-D: left/right within a row, up/down by column), Home/End jump to the first/last size, Enter/Space selects |
| Selection persistence | The selected size is written into the cart line item's variant (`shoe_sizes.variant_id`), never as a free-text attribute |
| Switching colorway | Changing the colorway **resets** the selected size and re-fetches availability for the new colorway. Never carry a size across colorways silently — a size may not exist in the new colorway |
| Switching width/length | Changing width or length re-fetches availability for the new tuple |
| Low stock | Show "Only N left" on the cell, not only on hover |
| Notify me | Sold-out cells expose a "Notify me" action in the cell's context menu (or on a nearby button when the cell is disabled) |
| Guide link | A "Find my size" / "Size guide" link sits directly above the grid |
| Unit toggle | A segmented control switches the displayed sizes between EU, UK, and US. The **selection** is stored in EU internally; only the display changes |
| Out-of-stock whole model | If every size in the current colorway is sold out, show a model-level "Sold out in this colorway" state and offer other colorways or the restock form |

### 4.3 Server-side revalidation

The grid is a hint. The server is the authority, and it re-checks at **three** moments.

```ts
'use server';

export async function addToCartWithSize(input: {
  variantId: string;
  quantity: number;
}): Promise<{ ok: boolean; error?: string; cart?: CartView }> {
  const parsed = z
    .object({ variantId: z.string().uuid(), quantity: z.number().int().min(1).max(10) })
    .safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Invalid request.' };

  const supabase = await createServerClientWithSession();

  // 1. The variant must be a real, active sellable unit of a published product.
  const { data: sizeRow } = await supabase
    .from('shoe_sizes')
    .select('id, eu, width, length, variant:variants ( id, is_active, price_amount, product:products ( id, status ) )')
    .eq('variant_id', parsed.data.variantId)
    .maybeSingle();

  if (!sizeRow || !sizeRow.variant!.is_active || sizeRow.variant!.product.status !== 'published') {
    return { ok: false, error: 'That size is no longer available.' };
  }

  // 2. Stock must still exist for this exact size.
  const { data: stock } = await supabase
    .from('shoe_size_stock')
    .select('available')
    .eq('variant_id', parsed.data.variantId)
    .maybeSingle();

  if (!stock || stock.available < parsed.data.quantity) {
    return { ok: false, error: `Size ${sizeRow.eu} just sold out. Choose another size or join the restock list.` };
  }

  // 3. Price is recomputed from the database, never taken from the client.
  const cart = await getOrCreateCart(supabase);
  await upsertCartItem(supabase, cart.id, parsed.data.variantId, parsed.data.quantity);
  return { ok: true, cart: await getCartView(supabase, cart.id) };
}
```

Checkout repeats the check inside `create_order_with_items` (see `references/ecommerce-blueprint.md`, Section 5.4): the transaction locks the inventory row and raises `insufficient_stock` if the size is gone. The error message names the size so the customer knows what to change.

**Stale variant price:** if the price changed after the customer loaded the PDP, the server uses the current `price_amount`. If the new price is higher, show "price changed" in the cart and require an explicit re-confirmation before checkout proceeds; if it is lower, apply it silently and show a note.

### 4.4 Accessibility of the size grid

```tsx
'use client';

export function SizeGrid({
  sizes,
  selected,
  onSelect,
}: {
  sizes: SizeCell[];
  selected: string | null;
  onSelect: (variantId: string) => void;
}) {
  return (
    <div role="radiogroup" aria-label="Size">
      {sizes.map((s) => (
        <button
          key={s.variantId}
          type="button"
          role="radio"
          aria-checked={selected === s.variantId}
          aria-label={`Size ${s.eu} EU${s.inStock ? '' : ' — out of stock'}`}
          aria-disabled={!s.inStock}
          data-state={s.inStock ? 'available' : 'sold-out'}
          onClick={() => s.inStock && onSelect(s.variantId)}
        >
          {s.display}
        </button>
      ))}
    </div>
  );
}
```

| Requirement | Implementation |
|---|---|
| Role | `radiogroup` + `radio` (a group of mutually exclusive choices), or a real `<fieldset>` with radio inputs if you prefer native semantics |
| Label text | `Size 42 EU — out of stock`, `Size 42 EU — only 1 left`, `Size 42 EU` |
| Sold-out state | `aria-disabled="true"` **plus** the text label. Do not rely on color or a strike-through alone |
| Keyboard | Roving tabindex: the group is one tab stop; arrows move and select |
| Focus | A visible focus ring at 3:1 contrast against both the selected and unselected cell backgrounds |
| Contrast | Sold-out cells keep text at ≥ 4.5:1 against their background — dim to 60% opacity at most |
| Announcements | On selection change, announce via an `aria-live="polite"` region: "Size 42 EU selected" / "Size 43 EU is out of stock" |
| Disabled cell | Remains in the accessibility tree so it is discoverable, but is not activatable |

### 4.5 Performance of the size grid

| Technique | Rule |
|---|---|
| Server-side availability | Fetch the size rows with the product query in one round trip (`shoe_size_stock` joined to `shoe_sizes`). No client-side cascade of per-size requests |
| Payload | Send a compact array: `{ eu, display, variantId, available, inStock }`. Do not ship the whole `variants` row for each size |
| Revalidation | Availability changes without a deploy → do not statically cache the PDP, or revalidate on a short interval with tag-based revalidation per product |
| Rendering | Render the full grid immediately; do not stagger-render size buttons (it delays interaction and confuses screen readers) |
| Colorway switch | Prefetch the next colorway's availability on hover/focus of the swatch to make the switch feel instant |
| Images | The colorway's images are the heaviest asset on the page — preload only the first gallery image, lazy-load the rest |

---

## 5. Fit Guidance

### 5.1 The size guide page

Route: `/size-guide` (linked from the PDP grid, the footer, and every category page).

| Section | Content |
|---|---|
| How to measure | Step-by-step with an illustration for: foot length, foot width at the widest point, instep height, ankle circumference (for boot models). Give both metric and imperial |
| Size conversion tables | Men's, women's, and kids tables (Sections 2.1–2.3) rendered from `size_conversions`, with a column-visibility toggle |
| Width chart | Insole width in mm per size, with the model's width profile if the guide is model-scoped |
| Between sizes? | Guidance: "if you are between sizes, size up for formal styles, size down for athletic styles" — stated as the brand's own policy |
| Model-specific notes | Fit notes per model (see 5.3), rendered on the model-scoped guide |
| Contact / exchange | Offer a free exchange if the fit is wrong, with the policy link |

Measurement instructions must be specific: "Stand on a sheet of paper against a wall, mark the heel and the longest toe, measure the distance in centimetres." Do not publish a guide without a measurement method.

### 5.2 Fit notes per model

```sql
alter table public.products
  add column fit_notes text,
  add column fit_profile text not null default 'true'
    check (fit_profile in ('true','slim','wide','narrow'));
```

`fit_profile` drives the size recommendation logic:

```ts
// src/lib/footwear/fit.ts
export function recommendSize(input: {
  footLengthCm: number;
  modelProfile: 'true' | 'slim' | 'wide' | 'narrow';
  conversions: { eu: number; foot_length_cm: number }[];
}): { recommendedEu: number; confidence: 'exact' | 'between_sizes'; note: string } {
  const sorted = [...input.conversions].sort((a, b) => a.eu - b.eu);
  const match = sorted.find((c) => input.footLengthCm <= c.foot_length_cm);
  if (!match) return { recommendedEu: sorted[0].eu, confidence: 'between_sizes', note: 'Outside the chart — contact us.' };

  const next = sorted.find((c) => c.eu > match.eu);
  const isBetween = !!next && input.footLengthCm > (match.foot_length_cm + next.foot_length_cm) / 2;

  if (!isBetween) return { recommendedEu: match.eu, confidence: 'exact', note: '' };

  const prefer = input.modelProfile === 'slim' ? match.eu : next.eu;
  return {
    recommendedEu: prefer,
    confidence: 'between_sizes',
    note: 'You are between sizes. This model fits true, so we recommend one of these; swap free if the fit is wrong.',
  };
}
```

### 5.3 Display on the PDP

- The size grid shows the selected run's sizes.
- A unit toggle switches EU / UK / US display; the tooltip and `aria-label` always include "EU" so the system is unambiguous: `Size 42 EU (8 UK / 8.5 US)`.
- A "Find my size" launcher opens a small tool: foot length + width inputs, then a recommended size that **highlights** the matching cell in the grid (it does not auto-select — the customer confirms).
- Fit notes render as a short line under the grid: "Fits true — take your usual size." plus a "Size guide" link.
- The buy panel shows the model number, the colorway name, the price, and the selected size as text, so the customer always sees exactly what they are buying.

---

## 6. Colorways, Materials, Collections, and Photography

### 6.1 Colorway rules

| Rule | Detail |
|---|---|
| Naming | Human-readable and stable: "Onyx / White". Keep the name in `colorways.name` so it can change without breaking SKUs |
| Swatch | `swatch_hex` for solid, `swatch_alt_hex` for a split swatch. Never rely on a generated color from the product image |
| Coverage | Not every colorway is stocked in every size. The grid must reflect the colorway's own size list |
| Switching | Changing colorway resets the size selection and updates the gallery, the URL (`?color=onyx`), and the price |
| URL | `?color=<colorway-slug>` and `?size=<eu>` persist so the PDP is shareable and back-button-safe |
| Stock | A colorway can be entirely sold out; show a "Sold out in this colorway" state with a link to other colorways |

### 6.2 Materials

```sql
create table public.materials (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  description text,
  care_instructions text,
  is_active boolean not null default true
);

create table public.product_materials (
  product_id uuid not null references public.products (id) on delete cascade,
  material_id uuid not null references public.materials (id) on delete cascade,
  position integer not null default 0,
  primary key (product_id, material_id)
);
```

Materials appear on the PDP as a short list with a one-line description each ("Full-grain leather — softens with wear, wipe clean"). The PDP shows an "Upper / Lining / Sole / Outsole" breakdown per model. Materials are also a facet on the shop page.

### 6.3 Gender collections and shoe types

```sql
alter table public.categories
  add column gender_scope text not null default 'unisex'
    check (gender_scope in ('men','women','kids','unisex'));

alter table public.products
  add column shoe_type text
    check (shoe_type in ('sports','sneakers','formal','casual','sandals','boots','heels','flats','loafers','slippers'));
```

| Axis | Values | Behavior |
|---|---|---|
| Gender collection | `men`, `women`, `kids`, `unisex` | A top-level navigation split; "Unisex" appears in both. Kids sizes use the kids run |
| Shoe type | sports, sneakers, formal, casual, sandals, boots, heels, flats, loafers, slippers | Category tree + shop filter + a "Shop by type" block on the homepage |

A model belongs to one shoe type and one gender collection, but many models are sold in both men's and women's runs — model that as **one product with two size runs**, not two products, so reviews and the brand story are shared.

### 6.4 Variant-specific photography

| Shot | Purpose |
|---|---|
| 3/4 hero on model | Primary gallery image for the colorway |
| Lateral side | The default product shot |
| Medial side | Shows the inner construction |
| Heel and outsole | Tread and heel detail |
| Detail macro | Material, stitching, logo |
| On-foot scale reference | Shoe next to a foot for scale |
| Packaging | What arrives in the box |

Rules:

- Every image is bound to a **colorway**, not to the model. `variant_images` points at the variant; when colorways change, the gallery changes.
- Each colorway needs at least 3 images, one of which is the gallery's first frame.
- Images are stored in Supabase Storage under `products/{product_id}/colorways/{colorway_id}/` and served through a CDN with responsive `sizes`.
- Alt text describes the product and the colorway: "Aero Runner 3 in Onyx / White — lateral side view on a light grey background". Never alt text of "image1.jpg".
- Images must be shot against a consistent background so the grid looks uniform.

### 6.5 Merchandising

| Collection type | Rule | Query |
|---|---|---|
| `new_arrivals` | Auto: models published in the last 60 days | `order by published_at desc` |
| `best_sellers` | Auto: top units over the last 30 days | sales materialization |
| `complete_the_look` | Manual pairing of a model with accessories or a second model | `collections` + `collection_items` |
| `editorial` | Manual: lookbooks, "the formal edit", seasonal stories | `collections` + `collection_items` |
| `featured` | Manual, homepage slot | `collections` + `collection_items` |

```sql
create table public.collections (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  type text not null check (type in ('manual','new_arrivals','best_sellers','featured','editorial','complete_the_look')),
  description text,
  hero_image_url text,
  is_active boolean not null default true,
  position integer not null default 0,
  published_at timestamptz
);

create table public.collection_items (
  collection_id uuid not null references public.collections (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  position integer not null default 0,
  primary key (collection_id, product_id)
);
```

Related models rule: same shoe type → same gender collection → same color family → same collection, excluding the current product. Compute on the server; render at most 8.

### 6.6 Brand stories and lookbooks

- `/stories/[slug]` — editorial pages tying a model to its material, its maker, or its origin. Rendered from the CMS (admin module 7.8) with an optional product rail.
- `/lookbooks/[slug]` — full editorial layouts with full-bleed imagery and shoppable product callouts. Shoppable callouts link to the PDP with the right colorway preselected (`?color=onyx`).
- Blog (`/blog`) covers care, styling, and fit content; it feeds the PDP's "Journal" section.
- All editorial pages are indexable and use `Article` structured data (`references/seo-and-content.md`).

---

## 7. Footwear-Specific Returns and Exchanges

Footwear returns are dominated by fit, so the policy must handle **size exchange** explicitly.

| Rule | Detail |
|---|---|
| Window | 30 days from delivery by default; configurable per collection or product |
| Condition | Unworn, with the original box and all accessories; the sole must show no wear |
| Hygiene | Items marked "final sale" or " Hygiene-sensitive" (liners, insoles) are non-returnable if the liner has been removed — state this on the PDP |
| Exchange | Free size exchange once per order: the customer receives a return label, and the replacement ships when the return is scanned |
| Refund timing | Refund is issued to the original payment method within the provider's settlement window after the return is received and inspected |
| Return shipping | Free for defects or fit exchanges; customer-paid for change-of-mind |
| Restocking fee | None by default |
| Sale items | Final sale on clearance items — mark the item and the PDP |
| Worn-outsole check | Operations must reject a return with visible tread wear; this is a policy decision, not a technical one |
| Return reason codes | Required at return initiation: `fit_too_small`, `fit_too_large`, `width`, `defect`, `damaged_in_transit`, `changed_mind`, `not_as_described` — these feed the fit analytics |

Implementation: the return request creates a `return_requests` row with a reason code and status; the admin module (7.4 Order management) drives it. The restocked unit returns to stock **in the size actually shipped**, per Section 3.2.

---

## 8. Footwear Testing Focus

### 8.1 Size and stock races

| Test | Setup | Assertion |
|---|---|---|
| Last pair race | Size EU 42 in Onyx has `available = 1`; two customers add to cart concurrently | Exactly one add-to-cart succeeds with the full quantity; the other receives "sold out" |
| Concurrent checkout race | Two checkout sessions hold the last pair | `create_order_with_items` raises `insufficient_stock` for one; no partial order rows remain; the failed customer's stock reservation is released |
| Reservation release | Order created, payment fails | `reserved` returns to 0 within the release window; the pair is purchasable again |
| Cart over-sell | Cart holds 2 of a size with `available = 1` | The cart shows an "availability changed" state; checkout blocks until the quantity is reduced |
| Cross-colorway leak | Client sends a variant id from another colorway of the same product | Rejected — the variant must match the colorway in the request context, and the server verifies the `shoe_sizes` row exists |

### 8.2 Add-to-cart without a size

| Test | Assertion |
|---|---|
| Button state | Add-to-cart is disabled and labeled "Select a size" when no size is chosen |
| Direct action call | Calling the add-to-cart action with a product that has sizes but no size in the payload is rejected server-side with a clear message |
| Direct action call with a non-footwear variant id | Rejected — the `shoe_sizes` row must exist for the submitted `variant_id` |
| Colorway switch resets selection | Selecting size 42 then switching colorway clears the selection and disables Add-to-cart again |
| Cart line stores the size | The cart line's variant resolves to a `shoe_sizes` row; the cart displays "Onyx / EU 42" |
| Checkout confirms the size | The order item records the size value and the SKU; the confirmation page and the packing slip show the size |

### 8.3 Stale variant price

| Test | Assertion |
|---|---|
| Price changed after page load | Add-to-cart uses the current database price; the response carries the authoritative price and the UI re-renders |
| Price increased | The cart shows "price changed" and checkout requires re-confirmation before placing the order |
| Price decreased | The lower price is applied and a note is shown |
| Compare-at price changed | The sale badge and the strikethrough price both update from the current row |
| Checkout total mismatch | A hand-crafted checkout payload with a lower `grand_total` is ignored; the order total equals the server computation |
| JSON-LD price | The structured data price matches the live price at request time |

### 8.4 Size conversion correctness

| Test | Assertion |
|---|---|
| Round trip | `eu → uk → eu` and `eu → us → eu` return the original EU value for every row in `size_conversions` |
| Men's vs women's US | The US column returned for EU 42 differs between the men's and women's runs |
| Half sizes | EU 42.5 exists in the run and renders as "42.5", not "42" or "425" |
| Kids label | `12.5C` and `2Y` render exactly as stored |
| Display toggle | Switching EU → US changes the visible labels but the selection still resolves to the same EU size and the same variant id |
| Recommendation | A foot length of 26.0 cm on a men's run recommends the size whose `foot_length_cm` covers 26.0; a between-sizes case recommends per the model's fit profile |

### 8.5 Accessibility of the size grid

| Test | Assertion |
|---|---|
| Axe scan | The grid has no violations (radiogroup/radio semantics, accessible names) |
| Screen-reader label | Each cell's accessible name is exactly "Size {n} EU" plus "— out of stock" or "— only {n} left" where applicable |
| Keyboard only | A user can reach the grid, move through all sizes with arrows, select a size, and activate Add to cart — with no pointer input |
| Sold-out discoverable | A sold-out size is announced when navigating through it with arrows |
| Disabled but announced | Sold-out cells are not activatable but remain in the accessibility tree |
| Announcements | Selecting a size updates an `aria-live="polite"` region |
| Contrast | Sold-out cell text meets 4.5:1 against its background |
| Zoom | At 200% zoom the grid reflows without horizontal scrolling and cells remain ≥ 44×44 px |

### 8.6 Merchandising and fit

| Test | Assertion |
|---|---|
| Collection rules | New arrivals contains only models published in the window; best sellers reflects the sales window; complete-the-look pairs are present in both directions |
| Related models | A model never appears in its own related list |
| Story page links | A shoppable callout in a lookbook lands on the PDP with the intended colorway preselected |
| Fit guide | The measurement instructions and at least one conversion table render; the tables match `size_conversions` |
| Recommendation | A between-sizes input produces a non-'exact' confidence and a note, and the recommended cell is highlighted but not auto-selected |

### 8.7 Returns

| Test | Assertion |
|---|---|
| Window | A return requested on day 31 is rejected; day 30 is accepted |
| Condition | A return flagged `worn_sole` is routed to a manual review, not an automatic refund |
| Exchange | A size exchange creates a new order line for the new size and marks the original line as exchanged |
| Restock destination | The returned unit is restocked into the size on the order item |
| Refund amount | The refund equals the amount actually paid, including the original discount split, and excludes the original shipping unless policy says otherwise |

---

## 9. Footwear Build Checklist

- [ ] Every sellable unit is a `variants` row with a `shoe_sizes` row, a unique SKU, and a price.
- [ ] The size grid renders from `shoe_size_stock` and shows real availability per size.
- [ ] Add-to-cart is impossible without a size, enforced in the UI **and** on the server.
- [ ] Changing colorway resets the size selection and re-fetches availability.
- [ ] The server revalidates size availability at add-to-cart **and** at order creation.
- [ ] Price is read from the database at every step; stale prices are detected and surfaced.
- [ ] The conversion table is data, not constants, and is split by men's / women's / kids runs.
- [ ] The size guide has real measurement instructions and renders from the same table as the PDP.
- [ ] Colorway photography exists for every colorway (minimum 3 images each).
- [ ] The size grid is keyboard navigable, announces sold-out states, and passes axe-core.
- [ ] The restock notification flow notifies once and never leaks stock counts.
- [ ] The returns policy states the window, condition rules, and free size exchange.
- [ ] Editorial (brand stories, lookbooks, journal) is indexable and uses `Article` structured data.
