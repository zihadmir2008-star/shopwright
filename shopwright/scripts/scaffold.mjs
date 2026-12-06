#!/usr/bin/env node
/**
 * scaffold.mjs — turns a small JSON brief into a project skeleton.
 *
 * Usage:
 *   node scripts/scaffold.mjs --brief templates/brief.example.json --out ./my-store
 *   node scripts/scaffold.mjs --brief templates/brief.example.json --out ./my-store --dry-run
 *   node scripts/scaffold.mjs --brief templates/brief.example.json --out ./my-store --list
 *
 * What it produces:
 *   - the folder layout for a Next.js App Router storefront plus admin back-office
 *   - a sanitised .env.example with every variable the project reads
 *   - SQL migrations: core schema, indexes and triggers, row-level-security policies
 *   - design tokens as CSS custom properties mapped into Tailwind's @theme
 *   - test stubs that assert the money and pricing rules
 *   - a written project brief recording every inferred decision
 *
 * What it deliberately does NOT produce: brand copy, a real catalogue, product
 * photography, or any secret. Those are filled in by the agent afterwards.
 *
 * No dependencies. Requires Node.js 18+.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PACKAGE_ROOT = path.resolve(__dirname, '..');
const TEMPLATE_ROOT = path.join(PACKAGE_ROOT, 'templates', 'scaffold');

/* ------------------------------------------------------------------ */
/* Arguments                                                            */
/* ------------------------------------------------------------------ */

function parseArgs(argv) {
  const out = { brief: null, out: null, dryRun: false, list: false, force: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--brief' || a === '-b') out.brief = argv[++i];
    else if (a === '--out' || a === '-o') out.out = argv[++i];
    else if (a === '--dry-run') out.dryRun = true;
    else if (a === '--list') out.list = true;
    else if (a === '--force') out.force = true;
    else if (a === '--help' || a === '-h') out.help = true;
    else if (!out.brief && !a.startsWith('-')) out.brief = a;
    else throw new Error(`Unknown argument: ${a}`);
  }
  return out;
}

const USAGE = `scaffold.mjs — generate a storefront skeleton from a JSON brief

  node scripts/scaffold.mjs --brief <brief.json> --out <directory> [options]

Options:
  -b, --brief <path>   Brief JSON. Defaults to templates/brief.example.json.
  -o, --out <path>     Output directory. Created if missing.
      --dry-run        Print the plan and the file list; write nothing.
      --list           List the files that would be written, then exit.
      --force          Overwrite existing files in the output directory.
  -h, --help           This message.

The brief is validated against templates/brief.schema.json. No network access,
no dependencies.`;

/* ------------------------------------------------------------------ */
/* Brief validation — mirrors templates/brief.schema.json               */
/* ------------------------------------------------------------------ */

const ENUMS = {
  taxMode: ['exclusive', 'inclusive', 'none'],
  'brand.style': ['minimal', 'editorial', 'luxury', 'bold', 'warm'],
  'features.admin': [true, false],
  'features.wishlist': [true, false],
  'features.search': [true, false],
  'features.reviews': [true, false],
  'features.newsletter': [true, false],
  'features.quickView': [true, false],
  stackTier: [1, 2, 3],
};

const PAYMENT_PROVIDERS = [
  'stripe', 'adyen', 'paypal', 'razorpay', 'sslcommerz', 'bkash', 'nagad', 'cod',
];

const FEATURE_KEYS = [
  'admin', 'wishlist', 'search', 'reviews', 'newsletter', 'quickView',
];

const DEFAULTS = {
  currency: 'USD',
  locale: 'en',
  taxMode: 'exclusive',
  taxRateBps: 0,
  paymentProviders: ['stripe'],
  shippingZones: [{ name: 'Domestic', countries: [], flatRateMinor: 900 }],
  freeShippingThresholdMinor: 0,
  stackTier: 1,
  stack: 'nextjs',
  brand: {
    style: 'minimal',
    primary: '#1C1917',
    accent: '#CA8A04',
    ink: '#0C0A09',
    surface: '#FAFAF9',
    headingFont: 'Inter',
    bodyFont: 'Inter',
  },
  features: {},
};

/** Validate and normalise a brief. Returns { brief, errors }. */
function validateBrief(raw) {
  const errors = [];

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { brief: null, errors: ['The brief must be a JSON object.'] };
  }

  const b = { ...raw };

  if (typeof b.storeName !== 'string' || b.storeName.trim().length < 2) {
    errors.push('"storeName" is required and must be at least 2 characters.');
  }
  if (typeof b.niche !== 'string' || b.niche.trim().length < 2) {
    errors.push('"niche" is required and must be at least 2 characters.');
  }

  if (b.storeSlug === undefined) {
    b.storeSlug = slugify(b.storeName ?? 'store');
  } else if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(b.storeSlug))) {
    errors.push('"storeSlug" must be lowercase letters, digits and single hyphens.');
  }

  for (const [key, allowed] of Object.entries(ENUMS)) {
    if (b[key] === undefined) continue;
    const value = key.startsWith('features.') ? b.features?.[key.split('.')[1]] : b[key];
    if (value === undefined) continue;
    if (!allowed.includes(value)) {
      errors.push(`"${key}" must be one of: ${allowed.map((v) => JSON.stringify(v)).join(', ')}.`);
    }
  }

  if (b.currency !== undefined && !/^[A-Z]{3}$/.test(String(b.currency))) {
    errors.push('"currency" must be a three-letter ISO 4217 code.');
  }
  if (b.locale !== undefined && !/^[a-z]{2}(?:-[A-Z]{2})?$/.test(String(b.locale))) {
    errors.push('"locale" must look like "en" or "en-GB".');
  }
  if (b.locales !== undefined) {
    if (!Array.isArray(b.locales) || b.locales.length === 0) {
      errors.push('"locales" must be a non-empty array of locale tags.');
    } else {
      for (const l of b.locales) {
        if (!/^[a-z]{2}(?:-[A-Z]{2})?$/.test(String(l))) {
          errors.push(`"locales" contains an invalid locale tag: ${JSON.stringify(l)}.`);
        }
      }
    }
  }
  if (b.taxRateBps !== undefined) {
    if (!Number.isInteger(b.taxRateBps) || b.taxRateBps < 0 || b.taxRateBps > 10000) {
      errors.push('"taxRateBps" must be an integer between 0 and 10000.');
    }
  }
  if (b.freeShippingThresholdMinor !== undefined) {
    if (!Number.isInteger(b.freeShippingThresholdMinor) || b.freeShippingThresholdMinor < 0) {
      errors.push('"freeShippingThresholdMinor" must be a non-negative integer.');
    }
  }
  if (b.paymentProviders !== undefined) {
    if (!Array.isArray(b.paymentProviders) || b.paymentProviders.length === 0) {
      errors.push('"paymentProviders" must be a non-empty array.');
    } else {
      for (const p of b.paymentProviders) {
        if (!PAYMENT_PROVIDERS.includes(p)) {
          errors.push(
            `"paymentProviders" contains an unsupported provider: ${JSON.stringify(p)}. ` +
              `Supported: ${PAYMENT_PROVIDERS.join(', ')}.`,
          );
        }
      }
    }
  }
  if (b.shippingZones !== undefined) {
    if (!Array.isArray(b.shippingZones)) {
      errors.push('"shippingZones" must be an array.');
    } else {
      for (const z of b.shippingZones) {
        if (!z || typeof z.name !== 'string' || z.name.length < 2) {
          errors.push('Every shipping zone needs a "name" of at least 2 characters.');
          continue;
        }
        if (z.flatRateMinor !== undefined && !Number.isInteger(z.flatRateMinor)) {
          errors.push(`Shipping zone "${z.name}" needs an integer "flatRateMinor".`);
        }
        if (z.countries !== undefined && !Array.isArray(z.countries)) {
          errors.push(`Shipping zone "${z.name}" needs "countries" to be an array.`);
        }
      }
    }
  }
  if (b.features !== undefined) {
    if (typeof b.features !== 'object' || b.features === null || Array.isArray(b.features)) {
      errors.push('"features" must be an object of booleans.');
    } else {
      for (const key of Object.keys(b.features)) {
        if (!FEATURE_KEYS.includes(key)) {
          errors.push(`"features.${key}" is not a known feature. Known: ${FEATURE_KEYS.join(', ')}.`);
        }
      }
    }
  }
  if (b.brand !== undefined) {
    if (typeof b.brand !== 'object' || b.brand === null || Array.isArray(b.brand)) {
      errors.push('"brand" must be an object.');
    } else {
      for (const [k, v] of Object.entries(b.brand)) {
        if (k === 'style') continue;
        if (k.endsWith('Font')) {
          if (typeof v !== 'string' || v.length > 60) {
            errors.push(`"brand.${k}" must be a font family name of at most 60 characters.`);
          }
          continue;
        }
        if (!/^#[0-9A-Fa-f]{6}$/.test(String(v))) {
          errors.push(`"brand.${k}" must be a six-digit hex colour such as #1C1917.`);
        }
      }
    }
  }

  return { brief: b, errors };
}

/** Apply defaults after validation. */
function applyDefaults(b) {
  const out = { ...b };
  out.currency = out.currency ?? DEFAULTS.currency;
  out.locale = out.locale ?? DEFAULTS.locale;
  out.locales = out.locales ?? [out.locale];
  out.taxMode = out.taxMode ?? DEFAULTS.taxMode;
  out.taxRateBps = out.taxRateBps ?? DEFAULTS.taxRateBps;
  out.paymentProviders = out.paymentProviders ?? [...DEFAULTS.paymentProviders];
  out.shippingZones = out.shippingZones ?? structuredClone(DEFAULTS.shippingZones);
  out.freeShippingThresholdMinor =
    out.freeShippingThresholdMinor ?? DEFAULTS.freeShippingThresholdMinor;
  out.stackTier = out.stackTier ?? DEFAULTS.stackTier;
  out.stack = out.stack ?? DEFAULTS.stack;
  out.tagline = out.tagline ?? `Made for people who use their ${out.niche} every day.`;
  out.brand = { ...DEFAULTS.brand, ...(out.brand ?? {}) };
  out.features = { ...DEFAULTS.features, ...(out.features ?? {}) };
  for (const key of FEATURE_KEYS) out.features[key] = out.features[key] === true;
  return out;
}

/* ------------------------------------------------------------------ */
/* Derived values                                                       */
/* ------------------------------------------------------------------ */

function slugify(text) {
  return String(text)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'store';
}

/** Currencies whose minor unit is not one hundredth. */
const MINOR_UNIT_EXPONENT = {
  JPY: 0, KRW: 0, VND: 0, CLP: 0, ISK: 0, PYG: 0, RWF: 0, UGX: 0,
  BHD: 3, IQD: 3, JOD: 3, KWD: 3, LYD: 3, OMR: 3, TND: 3,
};

const CURRENCY_SYMBOLS = {
  USD: '$', EUR: '€', GBP: '£', JPY: '¥', BDT: '৳', INR: '₹', CAD: 'C$',
  AUD: 'A$', CHF: 'CHF', SEK: 'kr', NOK: 'kr', DKK: 'kr', PLN: 'zł',
  AED: 'AED', SAR: 'SAR', ZAR: 'R', BRL: 'R$', MXN: 'MX$', SGD: 'S$',
  NZD: 'NZ$', TRY: '₺', KES: 'KSh', NGN: '₦', PKR: '₨', LKR: 'Rs',
};

function minorUnitExponent(currency) {
  return MINOR_UNIT_EXPONENT[currency] ?? 2;
}

function currencySymbol(currency) {
  return CURRENCY_SYMBOLS[currency] ?? currency;
}

/** Escape a value for safe embedding in a single-quoted SQL string. */
function sqlText(value) {
  return String(value).replace(/'/g, "''");
}

/** Escape a value for safe embedding in JSON. */
function jsonText(value) {
  return JSON.stringify(String(value));
}

/* ------------------------------------------------------------------ */
/* The demo catalogue written into src/lib/catalogue.ts                */
/* ------------------------------------------------------------------ */

function buildCatalogueSeed(brief) {
  const minor = minorUnitExponent(brief.currency);
  const unit = 10 ** minor;
  const price = (major) => major * unit;
  const niche = brief.niche;

  const products = [
    {
      slug: 'classic-weekender',
      name: 'Classic Weekender',
      tagline: `A full-size ${niche.replace(/s$/, '')} that carries a two-week trip.`,
      description:
        'Cut from a single hide, with a rolled edge and a solid brass zip that opens in one motion. '
        + 'The body is stitched with a saddle stitch, so a broken thread cannot unravel the seam.',
      priceMinor: price(289),
      currency: brief.currency,
      options: [{ label: 'Chestnut', hex: '#7C4A2B' }],
      skuPrefix: 'CW',
    },
    {
      slug: 'everyday-tote',
      name: 'Everyday Tote',
      tagline: 'Flat, wide and light enough to carry without thinking about it.',
      description:
        'One piece of leather, folded and stitched. No hardware, no lining, nothing to come loose. '
        + 'The handles are riveted rather than glued, so they stay attached for the life of the bag.',
      priceMinor: price(164),
      currency: brief.currency,
      options: [
        { label: 'Ink', hex: '#1C1917' },
        { label: 'Sand', hex: '#D6C3A5' },
      ],
      skuPrefix: 'ET',
    },
    {
      slug: 'field-satchel',
      name: 'Field Satchel',
      tagline: 'A flat satchel that keeps its shape when it is full.',
      description:
        'Three compartments, a padded strap and a flap that closes on two brass turn-locks. '
        + 'The panel is reinforced where the strap pulls, which is where a cheap satchel fails first.',
      priceMinor: price(212),
      currency: brief.currency,
      options: [
        { label: 'Olive', hex: '#4B5320' },
        { label: 'Black', hex: '#0C0A09' },
      ],
      skuPrefix: 'FS',
    },
  ];

  return { products, minorUnitExponent: minor };
}

/* ------------------------------------------------------------------ */
/* Row-level-security policy block                                      */
/* ------------------------------------------------------------------ */

/**
 * The scope of one cart.
 *
 * A cart belongs either to a signed-in shopper or to one anonymous browser
 * session. The anonymous case is bound to the session key the runtime
 * publishes on the connection — `app.cart_session_key`. The rule must not be
 * "the user id is null": that would let any caller read and write every
 * anonymous cart in the table, which is every other shopper's basket.
 */
const CART_SCOPE =
  'user_id = auth.uid() or (user_id is null and session_key = current_setting(\'app.cart_session_key\', true))';

/** The scope of one cart line: it follows the cart it belongs to. */
const CART_ITEM_SCOPE =
  'exists (select 1 from public.carts c where c.id = cart_id and (c.user_id = auth.uid() or (c.user_id is null and c.session_key = current_setting(\'app.cart_session_key\', true))))';

const RLS_TABLES = [
  {
    table: 'profiles',
    comment: 'A shopper can read and update their own profile row. Nothing else.',
    customer: 'select using (id = auth.uid())',
    customerWrite: 'update using (id = auth.uid()) with check (id = auth.uid())',
    staff: 'all using (true)',
  },
  {
    table: 'addresses',
    comment: 'Address book. Owned by the customer, never readable by another customer.',
    customer:
      'select, insert, update, delete using (user_id = auth.uid()) with check (user_id = auth.uid())',
    customerWrite:
      'for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())',
    staff: 'all using (true)',
  },
  {
    table: 'orders',
    comment: 'A customer reads their own orders. Staff read orders inside their permission scope.',
    customer: 'select using (customer_id = auth.uid())',
    customerWrite: 'select using (customer_id = auth.uid())',
    staff: 'all using (true)',
  },
  {
    table: 'order_items',
    comment: 'Order lines are readable only through an order the caller may read.',
    customer:
      'select using (exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid()))',
    customerWrite: 'select using (exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid()))',
    staff: 'all using (true)',
  },
  {
    table: 'order_events',
    comment: 'The order timeline. Customers read it, nobody but staff writes it.',
    customer:
      'select using (exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid()))',
    customerWrite: 'select using (exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid()))',
    staff: 'all using (true)',
  },
  {
    table: 'payments',
    comment: 'Payment records hold a provider reference only. No card data is ever stored here.',
    customer:
      'select using (exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid()))',
    customerWrite: 'select using (exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid()))',
    staff: 'all using (true)',
  },
  {
    table: 'payment_events',
    comment: 'Append-only webhook record, written by the service role.',
    customer: 'none',
    customerWrite: 'none',
    staff: 'all using (true)',
  },
  {
    table: 'carts',
    comment: 'A cart belongs to one shopper or one anonymous session.',
    customer: `select using (${CART_SCOPE})`,
    customerWrite: `all using (${CART_SCOPE}) with check (${CART_SCOPE})`,
    staff: 'all using (true)',
  },
  {
    table: 'cart_items',
    comment: 'Cart lines follow their cart.',
    customer: `select using (${CART_ITEM_SCOPE})`,
    customerWrite: `all using (${CART_ITEM_SCOPE}) with check (${CART_ITEM_SCOPE})`,
    staff: 'all using (true)',
  },
  {
    table: 'wishlists',
    comment: 'Wishlists are private to their owner.',
    customer: 'select using (user_id = auth.uid())',
    customerWrite: 'all using (user_id = auth.uid()) with check (user_id = auth.uid())',
    staff: 'all using (true)',
  },
  {
    table: 'wishlist_items',
    comment: 'Wishlist lines follow their wishlist.',
    customer:
      'select using (exists (select 1 from public.wishlists w where w.id = wishlist_id and w.user_id = auth.uid()))',
    customerWrite:
      'all using (exists (select 1 from public.wishlists w where w.id = wishlist_id and w.user_id = auth.uid())) with check (exists (select 1 from public.wishlists w where w.id = wishlist_id and w.user_id = auth.uid()))',
    staff: 'all using (true)',
  },
  {
    table: 'products',
    comment: 'The catalogue is public to read. Staff publish.',
    customer: 'select using (published = true)',
    customerWrite: 'select using (published = true)',
    staff: 'all using (true)',
  },
  {
    table: 'product_variants',
    comment: 'Variants follow their product.',
    customer:
      'select using (exists (select 1 from public.products p where p.id = product_id and p.published = true))',
    customerWrite:
      'select using (exists (select 1 from public.products p where p.id = product_id and p.published = true))',
    staff: 'all using (true)',
  },
  {
    table: 'product_images',
    comment: 'Media follows its product or variant.',
    customer:
      'select using (exists (select 1 from public.products p where p.id = product_id and p.published = true))',
    customerWrite:
      'select using (exists (select 1 from public.products p where p.id = product_id and p.published = true))',
    staff: 'all using (true)',
  },
  {
    table: 'categories',
    comment: 'Taxonomy is public to read.',
    customer: 'select using (true)',
    customerWrite: 'select using (true)',
    staff: 'all using (true)',
  },
  {
    table: 'collections',
    comment: 'Taxonomy is public to read.',
    customer: 'select using (true)',
    customerWrite: 'select using (true)',
    staff: 'all using (true)',
  },
  {
    table: 'collection_products',
    comment: 'Join rows follow their collection.',
    customer: 'select using (true)',
    customerWrite: 'select using (true)',
    staff: 'all using (true)',
  },
  {
    table: 'inventory',
    comment: 'Stock levels are not public. Staff only.',
    customer: 'none',
    customerWrite: 'none',
    staff: 'all using (true)',
  },
  {
    table: 'inventory_movements',
    comment: 'The stock ledger is immutable and staff-only.',
    customer: 'none',
    customerWrite: 'none',
    staff: 'all using (true)',
  },
  {
    table: 'coupons',
    comment: 'Valid coupons are readable so the cart can apply them. Only staff write.',
    customer: 'select using (active = true)',
    customerWrite: 'none',
    staff: 'all using (true)',
  },
  {
    table: 'coupon_redemptions',
    comment: 'Redemption counts must not be readable by a shopper.',
    customer: 'none',
    customerWrite: 'none',
    staff: 'all using (true)',
  },
  {
    table: 'reviews',
    comment: 'Published reviews are public. Only the author may edit their own.',
    customer:
      'select using (status = \'published\')',
    customerWrite:
      'insert with check (author_id = auth.uid())',
    staff: 'all using (true)',
  },
  {
    table: 'cms_pages',
    comment: 'Published content pages are public.',
    customer: 'select using (status = \'published\')',
    customerWrite: 'none',
    staff: 'all using (true)',
  },
  {
    table: 'faqs',
    comment: 'Published questions are public.',
    customer: 'select using (published = true)',
    customerWrite: 'none',
    staff: 'all using (true)',
  },
  {
    table: 'newsletter_subscribers',
    comment: 'The list is write-only for the public.',
    customer: 'none',
    customerWrite: 'insert with check (true)',
    staff: 'all using (true)',
  },
  {
    table: 'contact_submissions',
    comment: 'Contact form submissions are staff-only.',
    customer: 'none',
    customerWrite: 'none',
    staff: 'all using (true)',
  },
  {
    table: 'notifications',
    comment: 'Notifications are private to their recipient.',
    customer: 'select using (user_id = auth.uid())',
    customerWrite: 'select using (user_id = auth.uid())',
    staff: 'all using (true)',
  },
  {
    table: 'user_roles',
    comment: 'Role assignment is never self-service.',
    customer: 'none',
    customerWrite: 'none',
    staff: 'all using (true)',
  },
  {
    table: 'roles',
    comment: 'Role definitions are readable so the UI can label them, but not writable.',
    customer: 'select using (true)',
    customerWrite: 'none',
    staff: 'all using (true)',
  },
  {
    table: 'permissions',
    comment: 'Permission definitions are readable, never writable.',
    customer: 'select using (true)',
    customerWrite: 'none',
    staff: 'all using (true)',
  },
  {
    table: 'role_permissions',
    comment: 'The permission matrix is staff-managed.',
    customer: 'none',
    customerWrite: 'none',
    staff: 'all using (true)',
  },
  {
    table: 'audit_logs',
    comment: 'The admin ledger. Append-only, staff-only.',
    customer: 'none',
    customerWrite: 'none',
    staff: 'all using (true)',
  },
  {
    table: 'sessions',
    comment: 'A session row belongs to one user.',
    customer: 'select using (user_id = auth.uid())',
    customerWrite: 'update using (user_id = auth.uid()) with check (user_id = auth.uid())',
    staff: 'all using (true)',
  },
  {
    table: 'password_reset_tokens',
    comment: 'Reset tokens are single-use and short-lived. Never readable by a customer.',
    customer: 'none',
    customerWrite: 'none',
    staff: 'none',
  },
];

/**
 * Pull the text inside the parentheses that follow a clause keyword.
 * The expressions nest parentheses, so this counts depth instead of using a
 * regular expression that would stop at the first closing bracket.
 */
function extractClause(text, keyword) {
  const idx = text.indexOf(keyword);
  if (idx === -1) return null;
  const open = text.indexOf('(', idx + keyword.length);
  if (open === -1) return null;
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === '(') depth++;
    else if (text[i] === ')') {
      depth--;
      if (depth === 0) return text.slice(open + 1, i);
    }
  }
  return null;
}

/**
 * The command a clause applies to.
 *
 * A clause may name the role before the expressions — "for all to
 * authenticated using (...)" — so the leading "for" is dropped before the
 * command is read. Returns null for a clause that only describes a read,
 * because the read policy already covers it.
 */
function policyCommand(raw) {
  const body = raw.replace(/^for\s+/, '').trim();
  if (/^select\s*,\s*insert/.test(body)) return 'all';
  if (/^all\b/.test(body)) return 'all';
  if (/^update\b/.test(body)) return 'update';
  if (/^insert\b/.test(body)) return 'insert';
  if (/^delete\b/.test(body)) return 'delete';
  return null;
}

/**
 * Turn a compact write clause into the parts a policy statement needs.
 * Returns null when the clause only describes a read, which the read policy
 * already covers.
 */
function writePolicyClause(raw) {
  const command = policyCommand(raw);
  if (!command) return null;
  const using = extractClause(raw, 'using');
  const check = extractClause(raw, 'with check');
  return { command, using, check };
}

/**
 * Build the expression list for a write policy.
 *
 * A policy that permits a write must state both sides. The USING clause
 * decides which rows the caller can see; the WITH CHECK clause decides which
 * resulting rows the caller may write. PostgreSQL refuses an INSERT policy
 * with no WITH CHECK, and a write policy that states only USING leaves the
 * write side unstated — the row a caller writes is never checked against the
 * rule that hides the rows it may read. So when a clause permits a write and
 * names no check, the check mirrors the using expression.
 */
function writePolicyExpressions(command, using, check) {
  if (command === 'insert') {
    // PostgreSQL does not allow a USING clause on an INSERT policy.
    if (!check) {
      throw new Error('An INSERT policy needs a "with check" expression.');
    }
    return `with check (${check})`;
  }
  if (!using) {
    throw new Error(`A ${command} policy needs a "using" expression.`);
  }
  const effectiveCheck = check ?? using;
  return `using (${using}) with check (${effectiveCheck})`;
}

function buildRlsPolicyBlock() {
  const lines = [];
  lines.push('-- Row-level security for every table in the commerce schema.');
  lines.push('--');
  lines.push('-- The model: the application connects as a NOINHERIT, NOBYPASSRLS runtime');
  lines.push('-- role that holds no privileges of its own. Each request assumes a scoped');
  lines.push('-- role inside a transaction, so the database refuses anything the caller');
  lines.push('-- is not entitled to. Enabling row-level security without policies locks');
  lines.push('-- everyone out, and a policy without a with-check clause lets a caller write');
  lines.push('-- rows it should not, so every table below states both sides.');
  lines.push('');
  lines.push('-- Test this with real roles before calling it done:');
  lines.push('--   set role authenticated;  -- then read back what the caller may see');
  lines.push('-- A table with row-level security on and no policy denies everyone.');
  lines.push('');

  for (const entry of RLS_TABLES) {
    lines.push(`-- ${entry.comment}`);
    lines.push(`alter table public.${entry.table} enable row level security;`);
    lines.push(`alter table public.${entry.table} force row level security;`);
    lines.push('');

    if (entry.customer !== 'none') {
      const expr = extractClause(entry.customer, 'using');
      lines.push(`create policy ${entry.table}_customer_read on public.${entry.table}`);
      lines.push(`  for select to authenticated using (${expr});`);
      lines.push('');
    }

    // A customer clause that only describes a read produces no write policy:
    // `writePolicyClause` returns null for it, and the read policy above
    // already covers the rows.
    if (entry.customerWrite !== undefined && entry.customerWrite !== 'none') {
      const clause = writePolicyClause(entry.customerWrite);
      if (clause) {
        const expressions = writePolicyExpressions(clause.command, clause.using, clause.check);
        lines.push(`create policy ${entry.table}_customer_write on public.${entry.table}`);
        lines.push(`  for ${clause.command} to authenticated ${expressions};`);
        lines.push('');
      }
    }

    if (entry.staff !== 'none') {
      const clause = writePolicyClause(entry.staff);
      if (clause) {
        const expressions = writePolicyExpressions(clause.command, clause.using, clause.check);
        lines.push(`create policy ${entry.table}_staff_all on public.${entry.table}`);
        lines.push(`  for ${clause.command} to staff ${expressions};`);
        lines.push('');
      }
    }
    lines.push('');
  }

  return lines.join('\n');
}

/** SQL INSERT statements for the demo catalogue, used by db/seed.sql. */
function buildSeedProductsSql(brief) {
  const seed = buildCatalogueSeed(brief);
  const lines = [];
  lines.push('-- Demo catalogue for local development only.');
  lines.push('-- These rows are examples. Replace them with the real catalogue.');
  lines.push('');
  lines.push('insert into public.categories (id, name, slug) values');
  lines.push("  ('11111111-1111-4111-8111-111111111111', 'Everything', 'everything');");
  lines.push('');

  seed.products.forEach((product, index) => {
    const productId = `22222222-2222-4222-8222-22222222222${index}`;
    lines.push(
      'insert into public.products (id, name, slug, tagline, description, price_minor, currency, category_id, published)',
    );
    lines.push(
      `values ('${productId}', ${sqlText(product.name)}, ${sqlText(product.slug)}, ${sqlText(product.tagline)}, ${sqlText(product.description)}, ${product.priceMinor}, ${sqlText(brief.currency)}, '11111111-1111-4111-8111-111111111111', true);`,
    );
    product.options.forEach((option, optionIndex) => {
      const variantId = `33333333-3333-4333-8333-33333333333${optionIndex}`;
      lines.push(
        'insert into public.product_variants (id, product_id, sku, color_name, color_hex, price_minor, currency, active)',
      );
      lines.push(
        `values ('${variantId}', '${productId}', ${sqlText(`${product.skuPrefix}-${optionIndex + 1}`)}, ${sqlText(option.label)}, ${sqlText(option.hex)}, ${product.priceMinor}, ${sqlText(brief.currency)}, true);`,
      );
      lines.push('insert into public.inventory (variant_id, on_hand, reserved, reorder_point)');
      lines.push(`values ('${variantId}', 24, 0, 4);`);
    });
    lines.push('');
  });

  return lines.join('\n');
}

/* ------------------------------------------------------------------ */
/* Environment template                                                 */
/* ------------------------------------------------------------------ */

function buildEnvTemplate(brief) {
  const providers = brief.paymentProviders;
  const lines = [
    '# Environment template. Copy to .env.local and fill in real values.',
    '# Every value below is a placeholder. No real credential belongs in this file,',
    '# and .env files are git-ignored.',
    '',
    '# --- Site -----------------------------------------------------------------',
    `NEXT_PUBLIC_SITE_URL=http://localhost:3000`,
    `NEXT_PUBLIC_STORE_NAME=${brief.storeName}`,
    `NEXT_PUBLIC_STORE_CURRENCY=${brief.currency}`,
    `NEXT_PUBLIC_STORE_LOCALE=${brief.locale}`,
    '',
    '# --- Database --------------------------------------------------------------',
    '# A local PostgreSQL 15 or newer, or a hosted Supabase project.',
    'DATABASE_URL=postgresql://postgres:postgres@localhost:5432/postgres',
    '# The key that bypasses row-level security. Server-side only. Never prefix it',
    '# with NEXT_PUBLIC_ and never send it to the browser.',
    'SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here',
    'SUPABASE_ANON_KEY=your_anon_key_here',
    '',
    '# --- Auth ------------------------------------------------------------------',
    '# Session secret used to sign session cookies. Generate with:',
    '#   node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"',
    'SESSION_SECRET=your_session_secret_here',
    '',
  ];

  for (const provider of providers) {
    if (provider === 'cod') {
      lines.push('# --- Payments: cash on delivery -------------------------------------------');
      lines.push('# Cash on delivery needs no provider credential. It needs a confirmation');
      lines.push('# step and a rule that blocks it above a maximum order value.');
      lines.push('COD_MAX_ORDER_MINOR=500000');
      lines.push('');
      continue;
    }
    lines.push(`# --- Payments: ${provider} ${'-'.repeat(Math.max(0, 54 - provider.length))}`);
    lines.push(`# Card data is collected by the provider's hosted fields. It never reaches`);
    lines.push('# this application and must never be logged.');
    lines.push(`${provider.toUpperCase()}_SECRET_KEY=your_${provider}_secret_key_here`);
    lines.push(`${provider.toUpperCase()}_PUBLISHABLE_KEY=your_${provider}_publishable_key_here`);
    lines.push(`${provider.toUpperCase()}_WEBHOOK_SECRET=your_${provider}_webhook_secret_here`);
    lines.push('');
  }

  lines.push('# --- Email ----------------------------------------------------------------');
  lines.push('# Transactional email. Use a provider that signs with SPF, DKIM and DMARC.');
  lines.push('EMAIL_FROM=orders@example.com');
  lines.push('EMAIL_API_KEY=your_email_api_key_here');
  lines.push('');

  return lines.join('\n');
}

/* ------------------------------------------------------------------ */
/* Package.json                                                         */
/* ------------------------------------------------------------------ */

function buildPackageJson(brief) {
  return {
    name: brief.storeSlug,
    version: '0.1.0',
    private: true,
    type: 'module',
    scripts: {
      dev: 'next dev',
      build: 'next build',
      start: 'next start',
      typecheck: 'tsc --noEmit',
      lint: 'eslint .',
      test: 'vitest run',
      'test:watch': 'vitest',
      validate: 'node ../../shopwright/scripts/validate-skill.mjs',
    },
    dependencies: {
      next: '^16.5.0',
      react: '^19.3.1',
      'react-dom': '^19.3.1',
      zod: '^4.6.7',
    },
    devDependencies: {
      '@tailwindcss/postcss': '^4.3.5',
      '@types/node': '^26.6.11',
      '@types/react': '^19.3.3',
      '@types/react-dom': '^19.3.0',
      eslint: '^9.39.5',
      'eslint-config-next': '^16.5.0',
      tailwindcss: '^4.3.5',
      typescript: '^5.9.3',
      vitest: '^5.1.2',
    },
    engines: {
      node: '>=20.9.0',
    },
  };
}

/* ------------------------------------------------------------------ */
/* Project brief document                                               */
/* ------------------------------------------------------------------ */

function buildProjectBrief(brief) {
  const zones = brief.shippingZones
    .map(
      (z) =>
        `| ${z.name} | ${(z.countries ?? []).join(', ') || 'not yet mapped'} | ${z.flatRateMinor ?? 0} |`,
    )
    .join('\n');

  return `# Project brief — ${brief.storeName}

Generated by \`scaffold.mjs\` from \`brief.example.json\`. Edit this file as the
project takes shape; it is the record of what was inferred and why.

## 1. Classification

| Field | Decision |
|---|---|
| Business | ${brief.storeName} |
| What it sells | ${brief.niche} |
| Site type | E-commerce storefront with an admin back-office |
| Stack tier | Tier ${brief.stackTier}${brief.stackTier === 1 ? ' — Next.js, TypeScript, PostgreSQL' : ` — ${brief.stack}`} |
| Currency | ${brief.currency} (integer minor units) |
| Locale | ${brief.locales.join(', ')} |
| Tax mode | ${brief.taxMode}${brief.taxRateBps ? ` at ${brief.taxRateBps / 100} percent` : ''} |

## 2. Assumptions made without asking

These were inferred from the brief. Correct them here if any is wrong.

1. The store sells physical goods that need a shipping address, so the checkout
   collects a delivery address rather than a billing-only one.
2. The catalogue is small enough to load per request. Above a few thousand
   products, move listing to cursor pagination and a search index.
3. The shopper may buy without an account. Guest checkout is offered; creating
   an account is offered after the order is placed.
4. Prices are tax-exclusive unless the tax mode above says otherwise.
5. Inventory is tracked per variant in a single location.

## 3. Shipping zones

| Zone | Countries | Flat rate (minor units) |
|---|---|---|
${zones}

Free shipping applies above ${brief.freeShippingThresholdMinor} minor units
(${brief.freeShippingThresholdMinor === 0 ? 'disabled' : 'enabled'}).

## 4. Payments

Enabled adapters: ${brief.paymentProviders.join(', ')}.

Card data is collected by the provider's hosted fields. It never reaches this
application and is never logged. A successful browser redirect is not proof of
payment; the order is paid when a signature-verified webhook says so.

## 5. Optional surfaces

| Feature | Enabled |
|---|---|
${FEATURE_KEYS.map((k) => `| ${k} | ${brief.features[k] ? 'yes' : 'no'} |`).join('\n')}

## 6. Open questions

- Which payment provider account will this store use in production?
- Which email provider will send the order confirmations?
- What is the real return window and who pays the return shipping?

## 7. Definition of done

- [ ] Brief corrected
- [ ] Brand and design tokens replaced with the real direction
- [ ] Catalogue populated with real products, variants and imagery
- [ ] Migrations applied and row-level security tested with real roles
- [ ] Checkout recomputes every total on the server
- [ ] Payment webhooks verified, signed and idempotent
- [ ] Admin back-office functional for this catalogue
- [ ] Typecheck, lint, unit tests and build all pass
- [ ] Completion report written, with unverified items stated plainly
`;
}

/* ------------------------------------------------------------------ */
/* Token substitution                                                   */
/* ------------------------------------------------------------------ */

function buildTokens(brief) {
  const seed = buildCatalogueSeed(brief);
  return {
    storeName: brief.storeName,
    storeSlug: brief.storeSlug,
    niche: brief.niche,
    tagline: brief.tagline,
    currency: brief.currency,
    currencySymbol: currencySymbol(brief.currency),
    locale: brief.locale,
    locales: brief.locales.join(', '),
    taxMode: brief.taxMode,
    taxRateBps: String(brief.taxRateBps),
    primaryPaymentProvider: brief.paymentProviders[0],
    paymentProviders: brief.paymentProviders.join(', '),
    freeShippingThresholdMinor: String(brief.freeShippingThresholdMinor),
    minorUnitExponent: String(minorUnitExponent(brief.currency)),
    rlsPolicyBlock: buildRlsPolicyBlock(),
    seedProductsSql: buildSeedProductsSql(brief),
    catalogSeedJson: JSON.stringify(seed.products),
    brandPrimary: brief.brand.primary,
    brandAccent: brief.brand.accent,
    brandInk: brief.brand.ink,
    brandSurface: brief.brand.surface,
    headingFont: brief.brand.headingFont,
    bodyFont: brief.brand.bodyFont,
    brandStyle: brief.brand.style,
    envTemplate: buildEnvTemplate(brief),
    projectBrief: buildProjectBrief(brief),
    year: String(new Date().getFullYear()),
  };
}

const TOKEN_RE = /\{\{([A-Za-z][A-Za-z0-9]*)\}\}/g;

function substitute(content, tokens, filePath) {
  const missing = new Set();
  const out = content.replace(TOKEN_RE, (match, name) => {
    if (Object.hasOwn(tokens, name)) return tokens[name];
    missing.add(name);
    return match;
  });
  if (missing.size) {
    throw new Error(
      `Template "${filePath}" references unknown token(s): ${[...missing].map((m) => `{{${m}}}`).join(', ')}.`,
    );
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Optional surfaces                                                    */
/* ------------------------------------------------------------------ */

/**
 * Template files that are only emitted when the matching feature is enabled.
 * Keyed by the feature name; the value is the list of template paths.
 */
const FEATURE_FILES = {
  admin: [
    'src/app/admin/layout.tsx',
    'src/app/admin/page.tsx',
    'src/app/admin/actions.ts',
    'src/app/admin/api/session/route.ts',
    'src/lib/admin/permissions.ts',
    'src/lib/admin/guard.ts',
    'src/lib/admin/session-token.ts',
    'src/lib/admin/session.ts',
    'src/lib/admin/registry.ts',
    'tests/admin-guard.test.ts',
  ],
  wishlist: ['src/app/wishlist/page.tsx'],
  search: ['src/app/search/page.tsx'],
  reviews: ['src/components/reviews.tsx'],
  newsletter: ['src/components/newsletter-form.tsx'],
  quickView: ['src/components/quick-view.tsx'],
};

/* ------------------------------------------------------------------ */
/* Template tree                                                        */
/* ------------------------------------------------------------------ */

function walkTemplates(dir, base = dir, out = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkTemplates(full, base, out);
    else if (entry.isFile()) {
      out.push(path.relative(base, full).split(path.sep).join('/'));
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Main                                                                 */
/* ------------------------------------------------------------------ */

function main() {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`error: ${error.message}`);
    console.error(USAGE);
    process.exit(2);
  }

  if (args.help) {
    console.log(USAGE);
    return;
  }

  const briefPath = args.brief
    ? path.resolve(process.cwd(), args.brief)
    : path.join(PACKAGE_ROOT, 'templates', 'brief.example.json');
  const outDir = args.out ? path.resolve(process.cwd(), args.out) : null;

  if (!outDir) {
    console.error('error: --out is required.');
    console.error(USAGE);
    process.exit(2);
  }

  let raw;
  try {
    // A brief written or saved by a Windows editor can carry a UTF-8 byte
    // order mark. JSON.parse rejects it with a message that means nothing to
    // the person who wrote the brief, so the mark is stripped here.
    const text = fs.readFileSync(briefPath, 'utf8').replace(/^\uFEFF/, '');
    raw = JSON.parse(text);
  } catch (error) {
    console.error(`error: cannot read the brief at ${briefPath}: ${error.message}`);
    process.exit(2);
  }

  const { brief: validated, errors } = validateBrief(raw);
  if (errors.length) {
    console.error(`error: the brief at ${briefPath} is not valid:`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(2);
  }
  const brief = applyDefaults(validated);

  if (!fs.existsSync(TEMPLATE_ROOT)) {
    console.error(`error: the template tree is missing at ${TEMPLATE_ROOT}.`);
    process.exit(2);
  }

  const templateFiles = walkTemplates(TEMPLATE_ROOT).sort();
  const tokens = buildTokens(brief);

  // Decide which template files are emitted.
  const enabledByFeature = new Map();
  for (const [feature, files] of Object.entries(FEATURE_FILES)) {
    for (const file of files) enabledByFeature.set(file, feature);
  }

  const plan = [];
  for (const rel of templateFiles) {
    const feature = enabledByFeature.get(rel);
    if (feature && !brief.features[feature]) continue;
    plan.push({ rel, feature: feature ?? null });
  }

  if (args.list) {
    for (const item of plan) {
      const marker = item.feature ? `  [feature: ${item.feature}]` : '';
      console.log(`${item.rel}${marker}`);
    }
    console.log(`\n${plan.length} file(s) would be written.`);
    return;
  }

  if (fs.existsSync(outDir)) {
    const existing = fs.readdirSync(outDir);
    if (existing.length && !args.force) {
      console.error(
        `error: ${outDir} already exists and is not empty. Use --force to write into it.`,
      );
      process.exit(2);
    }
  }

  if (args.dryRun) {
    console.log(`Brief:  ${briefPath}`);
    console.log(`Output: ${outDir}`);
    console.log(`Store:  ${brief.storeName} (${brief.storeSlug})`);
    console.log('');
    for (const item of plan) console.log(`  write  ${item.rel}`);
    console.log('  write  package.json');
    console.log('  write  .env.example');
    console.log('  write  .gitignore');
    console.log('  write  docs/project-brief.md');
    console.log('  write  README.md');
    console.log(`\n${plan.length + 5} file(s) would be written. Nothing was written (dry run).`);
    return;
  }

  let written = 0;
  for (const item of plan) {
    const source = path.join(TEMPLATE_ROOT, item.rel);
    const target = path.join(outDir, item.rel);
    const content = substitute(fs.readFileSync(source, 'utf8'), tokens, item.rel);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content, 'utf8');
    written++;
  }

  const generated = [
    ['package.json', `${JSON.stringify(buildPackageJson(brief), null, 2)}\n`],
    ['.env.example', tokens.envTemplate],
    [
      '.gitignore',
      [
        'node_modules/',
        '.next/',
        'out/',
        'dist/',
        '*.tsbuildinfo',
        'next-env.d.ts',
        '',
        '# Environment files. Never commit these.',
        '.env',
        '.env.*',
        '!.env.example',
        '',
        '# Logs',
        '*.log',
        '',
        '# Editors and operating systems',
        '.DS_Store',
        'Thumbs.db',
        '.idea/',
        '.vscode/',
        '',
      ].join('\n'),
    ],
    ['docs/project-brief.md', tokens.projectBrief],
    [
      'README.md',
      [
        `# ${brief.storeName}`,
        '',
        `> ${brief.tagline}`,
        '',
        'A storefront skeleton generated by the Shopwright skill.',
        '',
        '## Run it locally',
        '',
        '```bash',
        'npm install',
        'cp .env.example .env.local',
        'npm run dev',
        '```',
        '',
        'Then open http://localhost:3000.',
        '',
        '## The gates',
        '',
        '```bash',
        'npm run typecheck',
        'npm run lint',
        'npm test',
        'npm run build',
        '```',
        '',
        '## What is still to be done',
        '',
        'This is a skeleton. The catalogue, the brand, the copy and the real',
        'payment credentials are filled in afterwards. See `docs/project-brief.md`.',
        '',
      ].join('\n'),
    ],
  ];

  for (const [rel, content] of generated) {
    const target = path.join(outDir, rel);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content, 'utf8');
    written++;
  }

  console.log(`Scaffolded ${brief.storeName} into ${outDir}`);
  console.log(`  ${written} file(s) written`);
  console.log(`  currency ${brief.currency}, tax ${brief.taxMode}, tier ${brief.stackTier}`);
  console.log(`  features: ${FEATURE_KEYS.filter((k) => brief.features[k]).join(', ') || 'none'}`);
  console.log('');
  console.log('Next: fill in the catalogue and the brand, then run the gates.');
}

main();
