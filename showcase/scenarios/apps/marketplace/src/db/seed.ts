import { hashPassword } from '@sc/app-core/session';
import { withAdmin } from '@sc/db-core/migrate';
import { ADMIN_CONNECTION_STRING } from './index';

/**
 * Synthetic seed data for the marketplace scenario.
 *
 * Three makers, one of them still pending verification and one suspended, so
 * the operator queue has something in it. Every maker, listing and order is
 * invented for the acceptance run.
 */

const MAKERS = [
  {
    slug: 'alder-and-co',
    shop_name: 'Alder & Co.',
    practice: 'Turned and painted wooden tableware, made in a two-person workshop.',
    location: 'Hebden Bridge',
    category: 'woodwork',
    accent: '#9a6b3f',
    commission_bps: 1200,
    status: 'verified',
    email: 'maker@aldercraft.test',
    member: 'Nell Alder',
  },
  {
    slug: 'bramble-studio',
    shop_name: 'Bramble Studio',
    practice: 'Hand-printed cotton cloth, dyed with hedgerow plants.',
    location: 'Hebden Bridge',
    category: 'printmaking',
    accent: '#5d7a52',
    commission_bps: 1200,
    status: 'verified',
    email: 'maker2@bramble.test',
    member: 'Jonah Bramble',
  },
  {
    slug: 'tallow-light',
    shop_name: 'Tallow Light',
    practice: 'Cast brass and blackened steel lighting, made to order.',
    location: 'Todmorden',
    category: 'metalwork',
    accent: '#a4552f',
    commission_bps: 1500,
    status: 'pending',
    email: 'maker3@tallow.test',
    member: 'Rae Tallow',
  },
  {
    slug: 'cold-harbour',
    shop_name: 'Cold Harbour',
    practice: 'Wool blankets woven on a restored floor loom.',
    location: 'Slaithwaite',
    category: 'textiles',
    accent: '#4a5b6b',
    commission_bps: 1200,
    status: 'suspended',
    email: 'maker4@coldharbour.test',
    member: 'Sam Cold',
  },
];

const LISTINGS = [
  {
    maker: 'alder-and-co',
    slug: 'walnut-salt-cellar',
    title: 'Walnut salt cellar',
    craft: 'woodwork',
    materials: 'English walnut, beeswax',
    price_cents: 6800,
    lead_time_days: 5,
    status: 'published',
    seed: 'walnut-salt-cellar',
    stock: 6,
  },
  {
    maker: 'alder-and-co',
    slug: 'ash-spoon-set',
    title: 'Ash spoon set, six',
    craft: 'woodwork',
    materials: 'Wild ash, linseed oil',
    price_cents: 5400,
    lead_time_days: 7,
    status: 'published',
    seed: 'ash-spoon-set',
    stock: 12,
  },
  {
    maker: 'alder-and-co',
    slug: 'turned-bowl-oak',
    title: 'Turned oak bowl',
    craft: 'woodwork',
    materials: 'English oak',
    price_cents: 12000,
    lead_time_days: 10,
    status: 'published',
    seed: 'turned-bowl-oak',
    stock: 3,
  },
  {
    maker: 'bramble-studio',
    slug: 'hedge-cloth-napkins',
    title: 'Hedge-printed napkins, set of four',
    craft: 'printmaking',
    materials: 'Cotton, hand-printed',
    price_cents: 4200,
    lead_time_days: 3,
    status: 'published',
    seed: 'hedge-cloth-napkins',
    stock: 20,
  },
  {
    maker: 'bramble-studio',
    slug: 'winter-madder-throw',
    title: 'Madder-dyed throw',
    craft: 'printmaking',
    materials: 'Lambswool, madder root',
    price_cents: 18500,
    lead_time_days: 14,
    status: 'published',
    seed: 'winter-madder-throw',
    stock: 4,
  },
  {
    maker: 'bramble-studio',
    slug: 'printed-table-cloth',
    title: 'Printed tablecloth',
    craft: 'printmaking',
    materials: 'Linen',
    price_cents: 9600,
    lead_time_days: 7,
    status: 'published',
    seed: 'printed-table-cloth',
    stock: 8,
  },
  {
    maker: 'alder-and-co',
    slug: 'spalted-board',
    title: 'Spalted serving board',
    craft: 'woodwork',
    materials: 'Spalted sycamore',
    price_cents: 7400,
    lead_time_days: 6,
    status: 'in_review',
    seed: 'spalted-board',
    stock: 2,
  },
  {
    maker: 'bramble-studio',
    slug: 'indigo-cushion',
    title: 'Indigo block-printed cushion',
    craft: 'printmaking',
    materials: 'Hemp, indigo',
    price_cents: 3800,
    lead_time_days: 4,
    status: 'published',
    seed: 'indigo-cushion',
    stock: 15,
  },
];

const SETTINGS: Record<string, string> = {
  marketplace_name: 'Commonwork',
  marketplace_tagline: 'A curated marketplace of independent makers.',
  commission_note: 'The platform takes 12% of each sale, shown on every line before you pay.',
};

export async function seed(): Promise<void> {
  await withAdmin(ADMIN_CONNECTION_STRING, async (client) => {
    await client.query(
      'TRUNCATE mk_payment_allocations, mk_payout_ledger, mk_disputes, mk_payments, mk_order_items, mk_orders, mk_cart_items, mk_carts, mk_inventory, mk_listing_images, mk_listings, mk_operator_sessions, mk_operator_members, mk_buyer_sessions, mk_buyers, mk_seller_sessions, mk_seller_members, mk_sellers, mk_site_settings RESTART IDENTITY CASCADE',
    );

    const passwordHash = await hashPassword('DevSeller!2026');
    const buyerHash = await hashPassword('DevBuyer!2026');
    const makerIds = new Map<string, string>();

    for (const maker of MAKERS) {
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO mk_sellers (slug, shop_name, practice, location, category, accent, commission_bps, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         RETURNING id`,
        [
          maker.slug,
          maker.shop_name,
          maker.practice,
          maker.location,
          maker.category,
          maker.accent,
          maker.commission_bps,
          maker.status,
        ],
      );
      makerIds.set(maker.slug, inserted.rows[0].id);

      await client.query(
        `INSERT INTO mk_seller_members (seller_id, email, display_name, role, password_hash)
         VALUES ($1,$2,$3,'owner',$4)`,
        [inserted.rows[0].id, maker.email, maker.member, passwordHash],
      );
    }

    const listingIds = new Map<string, string>();

    for (const listing of LISTINGS) {
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO mk_listings
           (seller_id, slug, title, description, craft, materials, price_cents, lead_time_days,
            status, seed)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         RETURNING id`,
        [
          makerIds.get(listing.maker),
          listing.slug,
          listing.title,
          `${listing.title}, made by hand in ${MAKERS.find((m) => m.slug === listing.maker)?.location}. ${listing.materials}.`,
          listing.craft,
          listing.materials,
          listing.price_cents,
          listing.lead_time_days,
          listing.status,
          listing.seed,
        ],
      );

      listingIds.set(listing.slug, inserted.rows[0].id);

      await client.query(
        `INSERT INTO mk_inventory (listing_id, on_hand, reserved) VALUES ($1, $2, 0)`,
        [inserted.rows[0].id, listing.stock],
      );

      for (const [index, label] of ['Exterior', 'Detail', 'In use'].entries()) {
        await client.query(
          `INSERT INTO mk_listing_images (listing_id, alt_text, seed, position)
           VALUES ($1,$2,$3,$4)`,
          [
            inserted.rows[0].id,
            `Generated abstract artwork â€” ${listing.title} ${label.toLowerCase()}`,
            `${listing.seed}-${index}`,
            index,
          ],
        );
      }
    }

    const buyer = await client.query<{ id: string }>(
      `INSERT INTO mk_buyers (email, display_name, password_hash)
       VALUES ('buyer@test.test','Robin Vale',$1) RETURNING id`,
      [buyerHash],
    );

    // The operator account for the third surface. It is a separate identity
    // with its own session table, because the operator console must not be the
    // seller's dashboard with a different label.
    const operatorHash = await hashPassword('DevOperator!2026');
    await client.query(
      `INSERT INTO mk_operator_members (email, display_name, role, password_hash)
       VALUES ('operator@commonwork.test','Robin Okafor','operator',$1)`,
      [operatorHash],
    );

    // One order that spans two makers, which is the whole point of the model.
    const alder = makerIds.get('alder-and-co');
    const bramble = makerIds.get('bramble-studio');
    const spoon = LISTINGS.find((listing) => listing.slug === 'ash-spoon-set')!;
    const napkin = LISTINGS.find((listing) => listing.slug === 'hedge-cloth-napkins')!;
    const alderCommission = Math.round((spoon.price_cents * 2 * 1200) / 10_000);
    const brambleCommission = Math.round((napkin.price_cents * 1 * 1200) / 10_000);

    const order = await client.query<{ id: string }>(
      `INSERT INTO mk_orders (reference, buyer_id, status, total_cents, shipping_cents)
       VALUES ('MK-SEED01', $1, 'paid', $2, 900) RETURNING id`,
      [buyer.rows[0].id, spoon.price_cents * 2 + napkin.price_cents + 900],
    );

    const alderItem = await client.query<{ id: string }>(
      `INSERT INTO mk_order_items
         (order_id, listing_id, seller_id, title_snapshot, unit_price_cents, quantity,
          commission_cents, shipping_cents)
       VALUES ($1,$2,$3,$4,$5,$6,$7,450) RETURNING id`,
      [order.rows[0].id, listingIds.get('ash-spoon-set') ?? null, alder, spoon.title, spoon.price_cents, 2, alderCommission],
    );

    const brambleItem = await client.query<{ id: string }>(
      `INSERT INTO mk_order_items
         (order_id, listing_id, seller_id, title_snapshot, unit_price_cents, quantity,
          commission_cents, shipping_cents)
       VALUES ($1,$2,$3,$4,$5,$6,$7,450) RETURNING id`,
      [order.rows[0].id, listingIds.get('hedge-cloth-napkins') ?? null, bramble, napkin.title, napkin.price_cents, 1, brambleCommission],
    );

    // Fix the listing references now that the listings exist.
    for (const [itemId, listingSlug] of [
      [alderItem.rows[0].id, 'ash-spoon-set'],
      [brambleItem.rows[0].id, 'hedge-cloth-napkins'],
    ] as const) {
      const listing = await client.query<{ id: string }>(
        'SELECT id FROM mk_listings WHERE slug = $1',
        [listingSlug],
      );
      await client.query('UPDATE mk_order_items SET listing_id = $2 WHERE id = $1', [
        itemId,
        listing.rows[0].id,
      ]);
    }

    const payment = await client.query<{ id: string }>(
      `INSERT INTO mk_payments (order_id, amount_cents, status, reference)
       VALUES ($1,$2,'test_succeeded','MK-SEED01-PAY') RETURNING id`,
      [order.rows[0].id, spoon.price_cents * 2 + napkin.price_cents + 900],
    );

    for (const itemId of [alderItem.rows[0].id, brambleItem.rows[0].id]) {
      await client.query(
        `INSERT INTO mk_payment_allocations (payment_id, order_item_id, amount_cents)
         SELECT $1, id, unit_price_cents * quantity + shipping_cents FROM mk_order_items WHERE id = $2`,
        [payment.rows[0].id, itemId],
      );
    }

    // The ledger: what each maker has earned, net of the platform's commission.
    await client.query(
      `INSERT INTO mk_payout_ledger (seller_id, order_item_id, kind, amount_cents, memo)
       SELECT seller_id, id, 'earned', unit_price_cents * quantity - commission_cents, 'Sale'
       FROM mk_order_items`,
    );

    await client.query(
      `INSERT INTO mk_disputes (order_id, order_item_id, status, reason)
       VALUES ($1,$2,'open','The napkins arrived creased and the colour is not what the listing showed.')`,
      [order.rows[0].id, brambleItem.rows[0].id],
    );

    for (const [key, value] of Object.entries(SETTINGS)) {
      await client.query(
        `INSERT INTO mk_site_settings (key, value) VALUES ($1,$2)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
        [key, value],
      );
    }

    process.stdout.write(`seeded marketplace scenario (${LISTINGS.length} listings)\n`);
  });
}

if (process.argv[1]?.endsWith('seed.ts')) {
  seed()
    .then(() => process.exit(0))
    .catch((error) => {
      process.stderr.write(`seed failed: ${error instanceof Error ? error.message : error}\n`);
      process.exit(1);
    });
}
