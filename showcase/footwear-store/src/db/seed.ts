/**
 * Seed data for CAIRN & CO.
 *
 * Everything here is synthetic demo data for an isolated local database.
 * The development admin account is explicitly labelled and refuses to exist
 * when NODE_ENV === 'production'.
 *
 * Run with: npm run db:seed
 */
import { Client } from 'pg';
import { hashPassword } from '../lib/password';
import { randomUUID } from 'node:crypto';

const ADMIN_URL =
  process.env.MIGRATION_DATABASE_URL ??
  'postgresql://postgres:postgres@127.0.0.1:55432/footwear';

/* ------------------------------------------------------------------ */
/* Roles & permissions                                                 */
/* ------------------------------------------------------------------ */

const PERMISSIONS: [string, string][] = [
  ['products.read', 'View the product catalogue'],
  ['products.write', 'Create and edit products, variants and images'],
  ['catalog.write', 'Manage categories and collections'],
  ['inventory.read', 'View stock levels and movements'],
  ['inventory.write', 'Adjust stock and create inventory movements'],
  ['orders.read', 'View orders and order events'],
  ['orders.write', 'Update order status, fulfilment and refunds'],
  ['customers.read', 'View customer records'],
  ['content.write', 'Edit CMS pages, FAQs and homepage content'],
  ['reviews.moderate', 'Publish, reject and reply to reviews'],
  ['marketing.write', 'Manage coupons, promotions and newsletter subscribers'],
  ['staff.manage', 'Manage staff accounts, roles and permissions'],
  ['audit.read', 'Read the audit log'],
];

const ALL = PERMISSIONS.map(([code]) => code);

const ROLES: {
  code: string;
  name: string;
  isStaff: boolean;
  description: string;
  permissions: string[];
}[] = [
  {
    code: 'customer',
    name: 'Customer',
    isStaff: false,
    description: 'A registered shopper.',
    permissions: [],
  },
  {
    code: 'owner',
    name: 'Owner',
    isStaff: true,
    description: 'Full control, including staff and role management.',
    permissions: ALL,
  },
  {
    code: 'super_admin',
    name: 'Super Admin',
    isStaff: true,
    description: 'Everything except staff and role management.',
    permissions: ALL.filter((p) => p !== 'staff.manage'),
  },
  {
    code: 'admin',
    name: 'Admin',
    isStaff: true,
    description: 'Day-to-day operations across catalogue, orders and content.',
    permissions: [
      'products.read',
      'products.write',
      'catalog.write',
      'inventory.read',
      'inventory.write',
      'orders.read',
      'orders.write',
      'customers.read',
      'content.write',
      'reviews.moderate',
      'marketing.write',
      'audit.read',
    ],
  },
  {
    code: 'product_manager',
    name: 'Product Manager',
    isStaff: true,
    description: 'Owns the catalogue and stock levels.',
    permissions: [
      'products.read',
      'products.write',
      'catalog.write',
      'inventory.read',
      'inventory.write',
    ],
  },
  {
    code: 'order_manager',
    name: 'Order Manager',
    isStaff: true,
    description: 'Owns fulfilment, refunds and order status.',
    permissions: ['orders.read', 'orders.write', 'products.read', 'inventory.read', 'customers.read'],
  },
  {
    code: 'content_editor',
    name: 'Content Editor',
    isStaff: true,
    description: 'Owns the site copy, FAQs, categories and reviews.',
    permissions: ['content.write', 'catalog.write', 'reviews.moderate', 'products.read', 'marketing.write'],
  },
  {
    code: 'support_staff',
    name: 'Support Staff',
    isStaff: true,
    description: 'Reads orders and customer records to answer questions.',
    permissions: ['orders.read', 'customers.read', 'products.read'],
  },
];

/* ------------------------------------------------------------------ */
/* Catalogue                                                          */
/* ------------------------------------------------------------------ */

const CATEGORIES = [
  { slug: 'sneakers', name: 'Sneakers', description: 'Everyday low and high-top silhouettes built on cushioned cup soles.' },
  { slug: 'running', name: 'Running Shoes', description: 'Lightweight trainers tuned for tempo work and long miles.' },
  { slug: 'casual', name: 'Casual Shoes', description: 'Loafers, slip-ons and soft-soled leather for the long way round.' },
  { slug: 'formal', name: 'Formal Shoes', description: 'Goodyear-welted Oxford and Derby patterns cut for evening and office.' },
  { slug: 'sports', name: 'Sports Shoes', description: 'Trail and court footwear with reinforced toe boxes and grippy outsoles.' },
  { slug: 'boots', name: 'Boots', description: 'Weather-sealed ankle boots with resoleable construction.' },
];

type Colourway = { name: string; hex: string; slug: string };
type ProductSeed = {
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  category: string;
  price: number;
  compareAt?: number;
  featured?: boolean;
  isNew?: boolean;
  sizes: string[];
  colourways: Colourway[];
  materials: string;
  fitNotes: string;
  care: string;
  rating: number;
  ratingCount: number;
};

const BONE: Colourway = { name: 'Bone', hex: '#E7E1D8', slug: 'bone' };
const ONYX: Colourway = { name: 'Onyx', hex: '#2B2926', slug: 'onyx' };
const SLATE: Colourway = { name: 'Slate', hex: '#5C646B', slug: 'slate' };
const CLAY: Colourway = { name: 'Clay', hex: '#B0714A', slug: 'clay' };
const MOSS: Colourway = { name: 'Moss', hex: '#5C6A4E', slug: 'moss' };
const SAND: Colourway = { name: 'Sand', hex: '#D8C3A5', slug: 'sand' };
const INK: Colourway = { name: 'Ink', hex: '#1F2A44', slug: 'ink' };
const EMBER: Colourway = { name: 'Ember', hex: '#A8482C', slug: 'ember' };

const MEN_SIZES = ['7', '8', '9', '10', '11', '12', '13'];
const WOMEN_SIZES = ['5', '6', '7', '8', '9', '10', '11'];
const UNISEX_SIZES = ['6', '7', '8', '9', '10', '11', '12'];
const KIDS_SIZES = ['2', '3', '4', '5', '6'];

const PRODUCTS: ProductSeed[] = [
  {
    slug: 'cairn-ridge-low',
    name: 'Cairn Ridge Low',
    subtitle: 'Vegetable-tanned court sneaker',
    description:
      'The Ridge Low is our most worn pair. A single panel of full-grain vegetable-tanned leather wraps the foot, set on a cup sole moulded from natural rubber and packed with a cork-blend footbed. It takes a crease the way good leather should, and it can be resoled rather than replaced.',
    category: 'sneakers',
    price: 18900,
    compareAt: 22500,
    featured: true,
    isNew: false,
    sizes: UNISEX_SIZES,
    colourways: [BONE, ONYX, SLATE],
    materials: 'Full-grain vegetable-tanned leather upper, natural rubber cup sole, cork-blend footbed.',
    fitNotes: 'True to size. If you are between sizes, take the larger — the toe box is low volume.',
    care: 'Brush off dust, condition with a neutral cream every three months, air dry away from heat.',
    rating: 4.6,
    ratingCount: 128,
  },
  {
    slug: 'cairn-ridge-high',
    name: 'Cairn Ridge High',
    subtitle: 'High-top with padded collar',
    description:
      'The Ridge High adds a padded collar and a full-height tongue to the Ridge Low construction. Ankle support comes from a reinforced heel counter rather than a stiff shank, so it stays comfortable through a full day.',
    category: 'sneakers',
    price: 20500,
    sizes: MEN_SIZES,
    colourways: [ONYX, BONE],
    materials: 'Full-grain leather upper, padded cotton collar, natural rubber cup sole.',
    fitNotes: 'True to size; the collar adds about half a size of bulk over the low.',
    care: 'Same as the Ridge Low. Keep the tongue laces dry to avoid staining the vamp.',
    rating: 4.4,
    ratingCount: 64,
  },
  {
    slug: 'meridian-runner-2',
    name: 'Meridian Runner 2',
    subtitle: 'Daily trainer with rockered geometry',
    description:
      'A daily trainer built around a rockered midsole that rolls from heel to toe. The engineered knit upper is zoned for breathability through the midfoot and locked down over the forefoot, and the outsole is split into three rubber pods that lift away from the strike zone.',
    category: 'running',
    price: 16400,
    compareAt: 18500,
    featured: true,
    isNew: false,
    sizes: MEN_SIZES,
    colourways: [SLATE, EMBER, BONE],
    materials: 'Engineered knit upper, EVA midsole, carbon rubber outsole pods.',
    fitNotes: 'Runs half a size small — take the next size up if you have a high instep.',
    care: 'Hand wash with cool water. Air dry. Do not tumble dry.',
    rating: 4.7,
    ratingCount: 213,
  },
  {
    slug: 'meridian-runner-3',
    name: 'Meridian Runner 3',
    subtitle: 'Speed-oriented tempo shoe',
    description:
      'The third-generation Runner drops 18 grams against its predecessor by moving to a single-piece compression-moulded midsole with a nitrogen-infused core. It is built for pace work, but the plated forefoot still holds up over long distance.',
    category: 'running',
    price: 17800,
    isNew: true,
    sizes: MEN_SIZES,
    colourways: [INK, ONYX],
    materials: 'Recycled engineered knit, compression-moulded nitrogen EVA, full rubber outsole.',
    fitNotes: 'True to size. Narrow through the midfoot by design.',
    care: 'Hand wash, air dry away from direct sunlight.',
    rating: 4.5,
    ratingCount: 42,
  },
  {
    slug: 'vale-court-low',
    name: 'Vale Court Low',
    subtitle: 'Soft-soled court shoe',
    description:
      'The Vale Court is the pair we make when nothing needs to be said. A single piece of soft, tumbled leather wraps the upper, with a stitched-and-cemented construction that can be resoled twice before it is retired.',
    category: 'casual',
    price: 14200,
    sizes: UNISEX_SIZES,
    colourways: [SAND, ONYX, CLAY],
    materials: 'Tumbled full-grain leather, leather lining, stitched rubber sole.',
    fitNotes: 'Runs a quarter size large. Wide through the forefoot.',
    care: 'Wipe with a damp cloth. Polish lightly for a deeper sheen.',
    rating: 4.3,
    ratingCount: 91,
  },
  {
    slug: 'vale-court-slip',
    name: 'Vale Court Slip',
    subtitle: 'Elastic-gusset slip-on',
    description:
      'The same Vale Court last with elastic gussets across the instep, so it goes on without laces and comes off without fuss. The heel is stiffened with a shape-memory counter that returns to form.',
    category: 'casual',
    price: 12800,
    compareAt: 14200,
    isNew: true,
    sizes: WOMEN_SIZES,
    colourways: [SAND, BONE, MOSS],
    materials: 'Tumbled leather upper, elastic gusset, rubber sole.',
    fitNotes: 'True to size. The gusset stretches about half a size.',
    care: 'Wipe clean. Air dry away from direct heat.',
    rating: 4.2,
    ratingCount: 57,
  },
  {
    slug: 'halland-oxford',
    name: 'Halland Oxford',
    subtitle: 'Goodyear-welted cap toe',
    description:
      'A closed-laced Oxford built on a lasted form with a storm welt, so water sits on the leather rather than finding a seam. The sole is a leather stack with a rubber insert at the heel, and the whole shoe can be resoled.',
    category: 'formal',
    price: 24800,
    featured: true,
    sizes: MEN_SIZES,
    colourways: [ONYX, CLAY],
    materials: 'Box calf leather upper, leather lining, Goodyear-welted leather sole with rubber heel.',
    fitNotes: 'Sized to UK sizing. Half sizes are not made; take the next full size up.',
    care: 'Polish with a wax cream. Use shoe trees between wears.',
    rating: 4.8,
    ratingCount: 76,
  },
  {
    slug: 'halland-derby',
    name: 'Halland Derby',
    subtitle: 'Open-laced blucher',
    description:
      'An open-laced Derby on the Halland last. The quarters sit on top of the vamp, which makes it easier to walk in and to resole than a closed Oxford. Finished with a hand-painted edge.',
    category: 'formal',
    price: 26800,
    sizes: MEN_SIZES,
    colourways: [ONYX],
    materials: 'Box calf leather, leather lining, Goodyear-welted leather sole.',
    fitNotes: 'Sized to UK sizing, roomy through the instep.',
    care: 'Polish with a wax cream. Use shoe trees between wears.',
    rating: 4.7,
    ratingCount: 38,
  },
  {
    slug: 'terraflex-trail',
    name: 'Terraflex Trail',
    subtitle: 'Waterproof trail runner',
    description:
      'A trail shoe with a sealed waterproof membrane and a 4 mm lug outsole. The toe box is reinforced against rock strike and the sidewall is wrapped in a protective film that sheds mud.',
    category: 'sports',
    price: 21900,
    sizes: MEN_SIZES,
    colourways: [MOSS, ONYX, EMBER],
    materials: 'Ripstop upper, waterproof membrane, Vibram-style lug rubber outsole.',
    fitNotes: 'True to size with a roomy toe box for splayed toes.',
    care: 'Rinse mud off after every walk. Do not wash the membrane in a machine.',
    rating: 4.6,
    ratingCount: 112,
  },
  {
    slug: 'terraflex-all-terrain',
    name: 'Terraflex All-Terrain',
    subtitle: 'Hybrid trail-to-street',
    description:
      'A quieter, lower-profile take on the Terraflex. The lug depth drops to 3 mm and the midsole is firmer, so it works on pavement without feeling out of place in a city.',
    category: 'sports',
    price: 23500,
    isNew: true,
    sizes: UNISEX_SIZES,
    colourways: [SLATE, MOSS, SAND],
    materials: 'Suede and ripstop upper, waterproof membrane, lug rubber outsole.',
    fitNotes: 'True to size.',
    care: 'Brush suede dry first, then condition. Keep the membrane out of the washing machine.',
    rating: 4.4,
    ratingCount: 31,
  },
  {
    slug: 'northhaven-boot',
    name: 'Northhaven Boot',
    subtitle: 'Resoleable ankle boot',
    description:
      'A six-eyelet ankle boot on a Goodyear-welted leather sole with a commando heel. The leather is heavy enough to mould to the foot over a fortnight and stiff enough to keep its shape for years.',
    category: 'boots',
    price: 28900,
    featured: true,
    sizes: MEN_SIZES,
    colourways: [CLAY, ONYX],
    materials: 'Oiled full-grain leather, leather lining, Goodyear-welted leather sole.',
    fitNotes: 'Sized to UK sizing. The ankle is snug at first and relaxes with wear.',
    care: 'Use a leather dubbin twice a year. Dry away from radiators.',
    rating: 4.9,
    ratingCount: 149,
  },
  {
    slug: 'atlas-hi-top',
    name: 'Atlas Hi-Top',
    subtitle: 'Canvas and leather high-top',
    description:
      'A high-top that borrows its panel layout from workwear rather than basketball. Organic cotton canvas is reinforced at the toe and heel with leather, and the foxing tape is stitched, not glued.',
    category: 'sneakers',
    price: 19800,
    compareAt: 24000,
    sizes: UNISEX_SIZES,
    colourways: [BONE, INK, MOSS],
    materials: 'Organic cotton canvas and leather upper, stitched rubber foxing, vulcanised sole.',
    fitNotes: 'True to size.',
    care: 'Spot clean the canvas. Do not machine wash the leather.',
    rating: 4.5,
    ratingCount: 88,
  },
  {
    slug: 'lumen-slip-on',
    name: 'Lumen Slip-On',
    subtitle: 'Minimal leather slip-on',
    description:
      'The lightest shoe we make. A one-piece upper folded over a soft sole, with a leather heel patch that lets you fold the shoe completely flat.',
    category: 'casual',
    price: 11800,
    sizes: WOMEN_SIZES,
    colourways: [BONE, CLAY, INK],
    materials: 'Single-piece nappa leather, leather heel patch, soft rubber sole.',
    fitNotes: 'Runs small — take a half size up.',
    care: 'Wipe with a damp cloth only.',
    rating: 4.1,
    ratingCount: 44,
  },
  {
    slug: 'summit-down-boot',
    name: 'Summit Down Boot',
    subtitle: 'Winter ankle boot',
    description:
      'An insulated ankle boot for genuinely cold weather, with a 400 g recycled fill and a sealed gusset. The outsole is siped for ice, and the whole upper is treated with a water-repellent finish.',
    category: 'boots',
    price: 31500,
    isNew: true,
    sizes: UNISEX_SIZES,
    colourways: [ONYX, EMBER],
    materials: 'Water-repellent leather and suede upper, recycled insulation, siped rubber outsole.',
    fitNotes: 'Take your normal size — the insulation is compressible.',
    care: 'Brush suede dry. Reapply the water-repellent spray each winter.',
    rating: 4.7,
    ratingCount: 26,
  },
];

const COLLECTIONS = [
  { slug: 'new-arrivals', name: 'New Arrivals', description: 'The newest pairs on the shelf.', sort: 1 },
  { slug: 'best-sellers', name: 'Best Sellers', description: 'What people keep coming back for.', sort: 2 },
  { slug: 'featured', name: 'Featured', description: 'The pairs we are proudest of.', sort: 3 },
  { slug: 'men', name: 'Men', description: 'Built on the wider Halland and Ridge lasts.', sort: 4 },
  { slug: 'women', name: 'Women', description: 'Built on the Vale and Lumen lasts.', sort: 5 },
  { slug: 'kids', name: 'Kids', description: 'Durable pairs for small feet.', sort: 6 },
];

const COUPONS = [
  {
    code: 'WELCOME10',
    description: '10% off your first order over $75',
    type: 'percentage' as const,
    value: 10,
    minSubtotal: 7500,
  },
  {
    code: 'FREESHIP',
    description: 'Free standard shipping on any order',
    type: 'free_shipping' as const,
    value: 100,
    minSubtotal: 0,
  },
  {
    code: 'CAIRN25',
    description: '$25 off orders over $250',
    type: 'fixed_amount' as const,
    value: 2500,
    minSubtotal: 25000,
  },
];

/* ------------------------------------------------------------------ */
/* Content                                                            */
/* ------------------------------------------------------------------ */

const CMS_PAGES: { slug: string; title: string; summary: string; body: string }[] = [
  {
    slug: 'about',
    title: 'About CAIRN & CO.',
    summary: 'A small workshop making resolable footwear, one pair at a time.',
    body: `CAIRN & CO. began in a converted grain store with one bench, one lasts cabinet and a stubborn conviction: most shoes should be made so they can be repaired rather than replaced.

We are a workshop, not a factory. Every pair is cut, lasted and finished by hand, which is why a colourway can take six weeks to sell out and why we publish our stock honestly rather than pretending otherwise.

## How we make things

We work with three constructions, and we do not pretend they are interchangeable. A cup sole is glued and pressed — light, forgiving, comfortable, and eventually disposable. A Goodyear welt is stitched — harder, heavier, and resoleable two or three times over. A vulcanised sole is heat-cured and stitched, the way workwear has been made for a century.

If a shoe will not be resolable, we tell you on the product page. We would rather lose a sale than sell you something disposable and call it well made.

## What we do not do

We do not run seasonal discounts designed to clear stock, because we do not build to a seasonal calendar. We do not use synthetic leather and call it leather. We do not list a "sustainability" page we cannot evidence.

## Where we are

Our workshop and stockroom are in the north of the city. You are welcome to visit, and our stockists are listed on the Stockists page. If you would rather see a pair before you commit, every shop will let you try the size you want.`,
  },
  {
    slug: 'contact',
    title: 'Contact us',
    summary: 'Talk to the workshop — real people, real replies.',
    body: `We are a small team. That means we read everything that arrives, and it also means we are sometimes slow. We aim to answer within two working days.

## Get in touch

- **General enquiries** — use the form on this page.
- **Sizing and fit** — the fit notes on each product page are written by the maker who built the last. If they are not enough, write and tell us your usual size in another brand.
- **Orders and returns** — include your order number. You will find it in the order confirmation and in your account.
- **Trade and team orders** — see Corporate & Team Orders for terms.

## Where the workshop is

Unit 4, The Old Grain Store
Cairn Yard, Foundry Road
Opening hours by appointment — write first.

## Press and wholesale

Press enquiries and wholesale accounts are handled by the same inbox. Please tell us which you need so we can reply properly.`,
  },
  {
    slug: 'faq',
    title: 'Frequently asked questions',
    summary: 'Sizing, shipping, returns and care — answered.',
    body: `The short answers are on this page. The long answers live on the pages they belong to, and we have linked them inline.

## Sizing

**How do your sizes run?**
Each product page carries a fit note written by the person who built the last. Most of our leather lasts run true to size; the running lasts run half a size small. If you are between sizes, read the note on that specific product rather than a general rule.

**What if my size sells out?**
Restocks happen roughly every six weeks. The size grid shows exactly what is available and what is not, and a sold-out size cannot be added to a bag.

**Do you ship half sizes?**
No. Our lasts are built on whole sizes and half sizes are not made.

## Shipping

**How much is shipping?**
Standard shipping is free on orders over $150, and $12 below that. Express shipping is $12, or free over $250.

**How fast is it?**
Standard delivery takes three to five working days. Express takes two. Orders placed before 14:00 on a working day ship the same day.

## Returns

**What is the return window?**
Thirty days from delivery, for any reason, on unworn pairs in their original box. If a pair is not right, that is not your fault and you should not have to argue for it.

**Can I exchange for a different size?**
Yes. If your size is in stock we will exchange it and cover the return shipping. If it is not, we will refund you.

**Are shoes worn outdoors returnable?**
Yes, if they were tried on indoors. We cannot take back shoes that have been worn outside, for hygiene reasons — we would not want them back either.

## Care

**How do I care for leather shoes?**
Condition with a neutral cream every three months, keep them away from heat, and use shoe trees between wears. Our resole service is $65 a pair.

**Can I machine wash anything?**
No. Machine washing destroys the glue line, the membrane and the shape. Hand wash with cool water and air dry.

## Payment and security

**Do you store card details?**
No. Payments run through a hosted payment page, and we keep only the provider's reference and the last four digits of the card on the receipt.

**Is my card safe on this site?**
The whole site is served over HTTPS, and we never ask for card details by email.`,
  },
  {
    slug: 'shipping-policy',
    title: 'Shipping policy',
    summary: 'Free standard shipping over $150, dispatched within one working day.',
    body: `## Dispatch

Orders placed before 14:00 on a working day are dispatched the same day. Orders placed later, or at a weekend, dispatch on the next working day.

We dispatch from our own stockroom. If an item shows as in stock, it is physically on the shelf in the size you selected — we do not back-order to make a product look available.

## Rates

| Service | Cost | Delivery window | Free over |
|---|---|---|---|
| Standard | $12 | 3–5 working days | $150 |
| Express | $12 | 2–3 working days | $250 |
| International | $35 | 7–14 working days | — |

Delivery estimates are working days from dispatch, not from order. Customs duties outside your country are not included and are paid by the recipient.

## Tracking

Every dispatched order gets a tracking reference by email, usually within two hours of dispatch. If it has not arrived within two working days of dispatch, write to us and we will chase it.

## Failed deliveries

If a parcel cannot be delivered, the courier attempts twice more and then returns it to us. We will contact you to arrange redelivery. A returned parcel is refunded in full, less the original shipping charge.

## Address changes

We can change a shipping address up to the moment of dispatch. After that the parcel is with the courier and the address can only be changed by the courier, at their discretion.`,
  },
  {
    slug: 'returns-policy',
    title: 'Returns and refunds policy',
    summary: 'Thirty days, unworn, no argument.',
    body: `## The window

Thirty days from the day your order is delivered. You do not need to give a reason, and you do not need to write a letter explaining why the fit was wrong.

## What we need back

The pair unworn and in its original box, with all laces, dust bags and spare laces. We will not accept a pair that has been worn outside, because we would not want it back either.

## Who pays the postage

We pay the return postage when the issue is ours: a manufacturing fault, a damaged delivery, or a wrong item. We ask you to cover it when the pair simply did not suit you. If you are unsure which applies, write and ask — we will sort it out and you will not be billed either way.

## How refunds work

We refund to the original payment method within five working days of the return arriving at the workshop. Your bank may take a further three to five days to show it. We will email you when the refund is issued.

## Exchanges

If the size you want is in stock, say so when you return the pair and we will ship the replacement as soon as the original is scanned in. Exchanges are free of charge.

## Faults

If a pair fails in normal use, that is our problem and not yours. Repairs are quoted free for the first twelve months. After that, we will repair any CAIRN & CO. shoe at cost for as long as we make the model.

## Made-to-order pairs

Pairs made to order cannot be returned unless they are faulty. We will confirm this before you order.`,
  },
  {
    slug: 'privacy-policy',
    title: 'Privacy policy',
    summary: 'What we collect, why, and how to get rid of it.',
    body: `## What we collect

**When you order** we collect your name, email address, delivery address, phone number and what you bought. We also keep the session cookie that keeps you signed in.

**When you browse** we collect aggregate, non-identifying usage statistics so we know which pages are broken and which are ignored.

**We do not collect** card numbers. Payments are handled by our payment provider's hosted page, and we receive only a reference, the amount, and the last four digits.

## Why we collect it

To take your order, to deliver it, to answer you when you write, and to meet our tax and accounting obligations. Nothing else.

## Cookies

We set one cookie: a session identifier that keeps you signed in. It is strictly necessary, so we do not ask for consent for it. We do not run advertising trackers, and we do not embed third-party analytics scripts that follow you around the site.

## Who we share it with

Only the companies that have to do their job: our payment provider, our shipping carrier, and our email provider. Each of them sees only what they need. We do not sell personal data, and we would not share it if asked to.

## How long we keep it

Order records, because the tax authority requires it. Account records, until you close your account. Sessions, for two weeks after you sign out.

## Your rights

Write to us and we will tell you what we hold about you, correct it, or delete it — except the parts the law says we must keep. If you are unhappy with how we have handled your data, you can complain to your data protection authority.

## Children

This site is not intended for anyone under 16, and we do not knowingly collect their data.`,
  },
  {
    slug: 'terms-conditions',
    title: 'Terms and conditions',
    summary: 'The agreement between you and CAIRN & CO.',
    body: `## 1. These terms

By using this site or placing an order you agree to these terms. If you do not agree, please do not use the site. These terms are between you and CAIRN & CO.

## 2. Orders

An order is an offer to buy. It becomes a contract when we send the dispatch confirmation. We may decline an order — for example if the price was listed wrongly, if an item turns out to be unavailable, or if we cannot ship to your address. If we decline, we refund you in full.

## 3. Prices

Prices are in US dollars and include tax where applicable. If a price is listed in error, we will contact you before dispatch and you can confirm at the correct price or cancel.

## 4. Your account

Keep your password to yourself. You are responsible for what happens under your account. Tell us immediately if you think someone else has used it.

## 5. Intellectual property

The design, text, photography and code of this site belong to CAIRN & CO. You may not copy them for commercial use. You may quote short extracts with a link.

## 6. Liability

Nothing in these terms limits our liability for death, personal injury or fraud. Otherwise our liability for any order is limited to the amount you paid for it.

## 7. Governing law

These terms are governed by the laws of the jurisdiction in which our workshop is registered. If you are a consumer elsewhere, you keep the protection of the mandatory consumer law of your country.

## 8. Changes

We may update these terms. The version in force at the time you place an order is the version that applies to that order.`,
  },
  {
    slug: 'size-guide',
    title: 'Size guide',
    summary: 'How our lasts fit, and how to measure your foot.',
    body: `## Measure your foot

Stand on a piece of paper against a wall, heel against the wall, and mark where your longest toe reaches. Measure the distance from the wall to the mark in millimetres. That is your foot length. Measure both feet and use the larger one.

For a shoe size, add about 5 mm to your foot length for a close fit, or 8 mm for a roomier fit.

## Our size runs

| Model | Last | Runs |
|---|---|---|
| Cairn Ridge | Ridge | True to size |
| Vale Court | Vale | A quarter size large, wide forefoot |
| Lumen Slip-On | Lumen | A half size small |
| Halland Oxford & Derby | Halland | UK sizing, generous instep |
| Meridian Runner | Meridian | Half a size small, narrow midfoot |
| Terraflex | Terraflex | True to size, roomy toe box |
| Northhaven & Summit | Cairn | UK sizing, snug at first |

## Half sizes

We do not make half sizes. The closest thing to a half size is the next full size up.

## Between two sizes

Read the fit note on the product page — it is written by the maker who built that last, and it overrides this general guide. If you are still unsure, order both and return the one that does not fit. That is free.`,
  },
  {
    slug: 'corporate',
    title: 'Corporate and team orders',
    summary: 'Volume pricing for teams, studios and uniform programmes.',
    body: `## How it works

We run a proper made-to-order programme for organisations. You tell us how many people, what sizes and by when, and we come back with a quote and a production slot.

## Minimums

- **10 to 49 pairs** — 10% off list, standard lead time.
- **50 to 199 pairs** — 15% off list, plus a free size survey and a sample pair sent for approval.
- **200 pairs and above** — quoted individually, including bespoke colourways and a named account contact.

## Uniform programmes

For repeat programmes we hold a size profile for your organisation and can reorder against it. We do not charge a set-up fee for the second and subsequent orders in a programme.

## Lead times

Standard lead time is six to eight weeks from confirmed order. We will always tell you the date before you commit, and we will tell you early if it is going to change.

## Who to talk to

Write to us with your requirement and your delivery window. We will reply with a quote and a proposed schedule within two working days.`,
  },
  {
    slug: 'careers',
    title: 'Careers at the workshop',
    summary: 'A small team that makes things with its hands.',
    body: `## Who works here

Twenty-two people: six makers, two pattern cutters, a sole room of three, four in the office and the rest on the bench. We are not scaling fast and we would rather stay this size for a while.

## Open roles

We do not have any open roles at the moment. When we do, they are posted here first, and we read every application ourselves.

## Speculative applications

We do read speculative applications, and we keep them for a year. If you are a last-maker, a sole stitcher or a pattern cutter, write and tell us what you make and what you would want to make here.

## How we work

We keep hours that leave room for a life. The workshop shuts for two weeks in December and we do not take orders that need to be delivered in that fortnight.`,
  },
  {
    slug: 'stockists',
    title: 'Stockists',
    summary: 'Where to try a pair before you buy.',
    body: `Buying shoes online is a compromise. If you would rather try a pair, these shops carry the model and will let you take the size home for a week before deciding.

## Northside

**Cairn & Co. Stockroom** — Unit 4, The Old Grain Store, Foundry Road. Every model, every size, every day by appointment. We will measure your foot and tell you honestly what we would wear.

## Riverside

**Foundry & Field** — 18 Mill Lane. Carries the Ridge, Vale and Halland ranges. Size 13 and above in stock.

## Eastgate

**Northgate Shoes** — 44 Carter Street. Carries the Meridian and Terraflex ranges.

## Wholesale

If you run a shop and would like to carry the range, write to us for the wholesale terms.`,
  },
  {
    slug: 'journal',
    title: 'The Journal',
    summary: 'Notes from the workshop — materials, repairs and how things are made.',
    body: `We write about the work rather than the marketing. If it is useful, good.

## Recent notes

**Why we still make half a resoleable shoe.** The economics of disposability are not a surprise to anyone, and yet a shoe with a cement line still costs a tenth of a welted one. This note is about what you give up when you take the cheaper route, in numbers.

**The anatomy of a good welt.** Why a stitch through the upper and the sole matters more than the sole itself, and how to spot a welt that was only halfway done.

**Cork, EVA and what your foot actually notices.** A comparison of three midsole materials, tested over 200 km, with numbers.

**Repairing a resoled shoe.** What we can and cannot do, and what it costs. The honest answer includes the cases we send away.

**A note on leather colour.** Vegetable-tanned leather darkens with light. We photograph our pairs the day they leave the bench, not after a season in a shop window.`,
  },
];

const FAQS: { category: string; question: string; answer: string }[] = [
  {
    category: 'Sizing',
    question: 'How do CAIRN & CO. sizes run?',
    answer:
      'It depends on the last. Leather styles generally run true to size, the running lasts run half a size small, and the slip-ons run small. Every product page carries a fit note from the maker who built that last — read it before ordering.',
  },
  {
    category: 'Sizing',
    question: 'Do you make half sizes?',
    answer:
      'No. Our lasts are built on whole sizes only. If you normally wear a half size, take the next full size up and let the leather settle.',
  },
  {
    category: 'Sizing',
    question: 'A size is sold out. When does it return?',
    answer:
      'Restocks arrive roughly every six weeks for core models. The size grid on the product page shows live availability, and a sold-out size cannot be added to your bag.',
  },
  {
    category: 'Shipping',
    question: 'How much is shipping?',
    answer:
      'Standard shipping is free on orders over $150 and $12 below that. Express shipping is $12, or free over $250. International delivery is $35.',
  },
  {
    category: 'Shipping',
    question: 'When will my order ship?',
    answer:
      'Orders placed before 14:00 on a working day ship the same day; everything else ships the next working day. You get a tracking reference by email, usually within two hours.',
  },
  {
    category: 'Shipping',
    question: 'Do you ship internationally?',
    answer:
      'Yes, to most countries, in seven to fourteen working days. Customs duties are payable by the recipient and are not included in the price.',
  },
  {
    category: 'Returns',
    question: 'What is the returns window?',
    answer:
      'Thirty days from delivery. The pair must be unworn and in its original box. You do not need to give a reason.',
  },
  {
    category: 'Returns',
    question: 'Can I exchange for a different size?',
    answer:
      'Yes. If the size is in stock we exchange it and cover the return postage. If it is not, we refund you.',
  },
  {
    category: 'Returns',
    question: 'Who pays return postage?',
    answer:
      'We do when the fault is ours — a manufacturing fault, a damaged delivery or a wrong item. You do when the pair simply did not suit you. Ask us and we will sort it out.',
  },
  {
    category: 'Care',
    question: 'Can I machine wash shoes?',
    answer:
      'No. Machine washing destroys the glue line, waterproof membranes and the shape of the last. Hand wash with cool water and air dry away from heat.',
  },
  {
    category: 'Care',
    question: 'Do you repair shoes?',
    answer:
      'Yes. Repairs are free for twelve months from purchase, and after that we repair any CAIRN & CO. shoe at cost. Resoles are $65 a pair.',
  },
  {
    category: 'Payment',
    question: 'Do you store my card details?',
    answer:
      'No. Payment runs through a hosted payment page provided by our payment processor. We keep only the provider reference and the last four digits for the receipt.',
  },
  {
    category: 'Orders',
    question: 'Can I change my address after ordering?',
    answer:
      'Yes, up to the moment of dispatch. After that the courier controls the parcel and can only change the address at their discretion.',
  },
  {
    category: 'Orders',
    question: 'Do you offer made-to-order pairs?',
    answer:
      'Yes, for the Halland and Northhaven ranges, with a six to eight week lead time. Bespoke colourways are available for orders of 20 pairs and above.',
  },
];

const REVIEWS: { product: string; author: string; rating: number; title: string; body: string }[] = [
  {
    product: 'cairn-ridge-low',
    author: 'Helena M.',
    rating: 5,
    title: 'They just get better',
    body: 'I bought these two years ago and they have been resoled once already. The leather has creased the way it should and the sole was replaced rather than the pair being thrown out.',
  },
  {
    product: 'cairn-ridge-low',
    author: 'Owen R.',
    rating: 4,
    title: 'Great, size up if you are between',
    body: 'The fit note said true to size and that was right for me. My first pair was slightly tight across the forefoot and the second was perfect. The bone colour is a warm off-white, not white.',
  },
  {
    product: 'meridian-runner-2',
    author: 'Priya S.',
    rating: 5,
    title: 'Half size up was the right call',
    body: 'I have a high instep and these are the first running shoes that have not fought me. Comfortable from the first kilometre, and the upper drains well on long runs.',
  },
  {
    product: 'meridian-runner-2',
    author: 'Daniel K.',
    rating: 4,
    title: 'Great daily trainer',
    body: 'I have put about 400 km on them and the midsole has not gone flat. They are not racing shoes but they are quick enough for intervals and far more comfortable for the long run.',
  },
  {
    product: 'halland-oxford',
    author: 'Marcus T.',
    rating: 5,
    title: 'Worth the money',
    body: 'Properly welted, and you can tell when you pick them up. Goodyear welt means water sits on the leather instead of finding a seam, so they survived a genuinely wet commute.',
  },
  {
    product: 'northhaven-boot',
    author: 'Elena V.',
    rating: 5,
    title: 'Stiff for a week, then perfect',
    body: 'The ankle was snug at first exactly as the fit note said. After a fortnight they moulded to my foot and have not let go since. The commando heel grips well on wet stone.',
  },
  {
    product: 'vale-court-low',
    author: 'Tomas L.',
    rating: 4,
    title: 'Quiet and soft',
    body: 'The softest outsole I have owned. They are not hard-wearing in the way a work shoe is, but for walking all day around the city they are excellent.',
  },
  {
    product: 'atlas-hi-top',
    author: 'Nina B.',
    rating: 5,
    title: 'Better than a canvas shoe',
    body: 'The leather reinforcement at the toe actually does something, and the stitched foxing has not started to separate, which is where cheaper canvas hif tops always fail for me.',
  },
  {
    product: 'terraflex-trail',
    author: 'Anders H.',
    rating: 5,
    title: 'Grip is exceptional',
    body: 'Took them on a wet granite route in the hills and they were sure-footed on anything. The membrane kept the socks dry through two hours of rain.',
  },
  {
    product: 'summit-down-boot',
    author: 'Clara J.',
    rating: 4,
    title: 'Very warm, slightly stiff',
    body: 'Genuinely warm at minus ten. They take a couple of wears to soften, and I would not wear them sitting still all day, but as a winter boot they are excellent.',
  },
];

/* ------------------------------------------------------------------ */
/* Runner                                                             */
/* ------------------------------------------------------------------ */

async function main() {
  if (process.env.NODE_ENV === 'production' && !process.env.ALLOW_PRODUCTION_SEED) {
    throw new Error('Refusing to seed a production database.');
  }

  const client = new Client({ connectionString: ADMIN_URL });
  await client.connect();

  try {
    /* ---- permissions & roles ---- */
    for (const [code, description] of PERMISSIONS) {
      await client.query(
        `INSERT INTO permissions (code, description) VALUES ($1,$2)
         ON CONFLICT (code) DO UPDATE SET description = EXCLUDED.description`,
        [code, description],
      );
    }

    for (const role of ROLES) {
      await client.query(
        `INSERT INTO roles (code, name, is_staff, description) VALUES ($1,$2,$3,$4)
         ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, is_staff = EXCLUDED.is_staff,
                                        description = EXCLUDED.description`,
        [role.code, role.name, role.isStaff, role.description],
      );
      const { rows } = await client.query('SELECT id FROM roles WHERE code = $1', [role.code]);
      const roleId = rows[0].id;
      await client.query('DELETE FROM role_permissions WHERE role_id = $1', [roleId]);
      for (const perm of role.permissions) {
        await client.query(
          'INSERT INTO role_permissions (role_id, permission_code) VALUES ($1,$2) ON CONFLICT DO NOTHING',
          [roleId, perm],
        );
      }
    }

    /* ---- development accounts ---- */
    const devAccounts = [
      {
        email: 'owner@cairn.test',
        password: 'DevOwner!2026',
        first: 'Dev',
        last: 'Owner',
        role: 'owner',
      },
      {
        email: 'manager@cairn.test',
        password: 'DevManager!2026',
        first: 'Dev',
        last: 'Manager',
        role: 'product_manager',
      },
      {
        email: 'shopper@cairn.test',
        password: 'DevShopper!2026',
        first: 'Dev',
        last: 'Shopper',
        role: 'customer',
      },
    ];

    const accountIds: Record<string, string> = {};
    for (const acct of devAccounts) {
      const existing = await client.query('SELECT id FROM profiles WHERE email = $1', [acct.email]);
      let userId: string;
      if (existing.rowCount) {
        userId = existing.rows[0].id;
      } else {
        userId = randomUUID();
        await client.query(
          `INSERT INTO profiles (id, email, password_hash, first_name, last_name, is_active, email_verified_at)
           VALUES ($1,$2,$3,$4,$5,true, now())`,
          [userId, acct.email, await hashPassword(acct.password), acct.first, acct.last],
        );
      }
      accountIds[acct.role] = userId;

      const roleRes = await client.query('SELECT id FROM roles WHERE code = $1', [acct.role]);
      await client.query(
        'INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',
        [userId, roleRes.rows[0].id],
      );
    }

    /* ---- categories ---- */
    const categoryIds: Record<string, string> = {};
    for (const [index, cat] of CATEGORIES.entries()) {
      const res = await client.query(
        `INSERT INTO categories (slug, name, description, sort_order)
         VALUES ($1,$2,$3,$4)
         ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description,
                                         sort_order = EXCLUDED.sort_order
         RETURNING id`,
        [cat.slug, cat.name, cat.description, index],
      );
      categoryIds[cat.slug] = res.rows[0].id;
    }

    /* ---- collections ---- */
    const collectionIds: Record<string, string> = {};
    for (const col of COLLECTIONS) {
      const res = await client.query(
        `INSERT INTO collections (slug, name, description, sort_order)
         VALUES ($1,$2,$3,$4)
         ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description,
                                         sort_order = EXCLUDED.sort_order
         RETURNING id`,
        [col.slug, col.name, col.description, col.sort],
      );
      collectionIds[col.slug] = res.rows[0].id;
    }

    /* ---- products, variants, images, inventory ---- */
    const productIds: Record<string, string> = {};

    for (const product of PRODUCTS) {
      const res = await client.query(
        `INSERT INTO products (slug, name, subtitle, description, category_id, base_price, compare_at,
                               status, is_featured, is_new_arrival, rating_avg, rating_count,
                               fit_notes, materials, care_instructions, currency)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'active',$8,$9,$10,$11,$12,$13,$14,'USD')
         ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, subtitle = EXCLUDED.subtitle,
             description = EXCLUDED.description, category_id = EXCLUDED.category_id,
             base_price = EXCLUDED.base_price, compare_at = EXCLUDED.compare_at,
             status = 'active', is_featured = EXCLUDED.is_featured,
             is_new_arrival = EXCLUDED.is_new_arrival, rating_avg = EXCLUDED.rating_avg,
             rating_count = EXCLUDED.rating_count, fit_notes = EXCLUDED.fit_notes,
             materials = EXCLUDED.materials, care_instructions = EXCLUDED.care_instructions
         RETURNING id`,
        [
          product.slug,
          product.name,
          product.subtitle,
          product.description,
          categoryIds[product.category],
          product.price,
          product.compareAt ?? null,
          product.featured ?? false,
          product.isNew ?? false,
          product.rating,
          product.ratingCount,
          product.fitNotes,
          product.materials,
          product.care,
        ],
      );
      const productId = res.rows[0].id;
      productIds[product.slug] = productId;

      for (const colour of product.colourways) {
        for (const [sizeIndex, size] of product.sizes.entries()) {
          const sku = `CR-${product.slug
            .split('-')
            .map((p) => p.slice(0, 3).toUpperCase())
            .join('')}-${colour.slug.slice(0, 2).toUpperCase()}-${size}`;
          const variantRes = await client.query(
            `INSERT INTO product_variants (product_id, sku, color_name, color_hex, size_label, size_sort, price, compare_at, is_active)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,true)
             ON CONFLICT (sku) DO UPDATE SET price = EXCLUDED.price, compare_at = EXCLUDED.compare_at,
                 color_name = EXCLUDED.color_name, color_hex = EXCLUDED.color_hex, size_sort = EXCLUDED.size_sort
             RETURNING id`,
            [
              productId,
              sku,
              colour.name,
              colour.hex,
              size,
              sizeIndex,
              product.price,
              product.compareAt ?? null,
            ],
          );
          const variantId = variantRes.rows[0].id;

          // Deterministic stock pattern; a few sizes are deliberately sold out.
          const soldOut = (sizeIndex + colour.slug.length * 3) % 9 === 0;
          const onHand = soldOut ? 0 : 4 + ((sizeIndex * 7 + colour.slug.length) % 22);
          await client.query(
            `INSERT INTO inventory (variant_id, on_hand, reserved, reorder_point)
             VALUES ($1,$2,0,3)
             ON CONFLICT (variant_id) DO UPDATE SET on_hand = EXCLUDED.on_hand, reserved = 0`,
            [variantId, onHand],
          );

          const imageUrl = `/products/${product.slug}-${colour.slug}.svg`;
          await client.query(
            `INSERT INTO product_images (product_id, variant_id, url, alt_text, width, height, sort_order)
             VALUES ($1,$2,$3,$4,1200,1200,0)
             ON CONFLICT DO NOTHING`,
            [
              productId,
              variantId,
              imageUrl,
              `${product.name} in ${colour.name} — side profile`,
            ],
          );
        }
      }
    }

    /* ---- collection membership ---- */
    await client.query('DELETE FROM collection_products');
    for (const product of PRODUCTS) {
      const pid = productIds[product.slug];
      const targets: string[] = [];
      if (product.isNew) targets.push('new-arrivals');
      if (product.featured) targets.push('featured');
      if (product.ratingCount >= 80) targets.push('best-sellers');
      if (product.slug.includes('oxford') || product.slug.includes('derby') || product.slug.includes('boot')) {
        targets.push('men');
      }
      if (product.slug.includes('slip') || product.slug.includes('vale')) targets.push('women');
      for (const target of targets) {
        await client.query(
          `INSERT INTO collection_products (collection_id, product_id, sort_order)
           VALUES ($1,$2,0) ON CONFLICT DO NOTHING`,
          [collectionIds[target], pid],
        );
      }
    }

    /* ---- coupons ---- */
    for (const coupon of COUPONS) {
      await client.query(
        `INSERT INTO coupons (code, description, discount_type, discount_value, min_subtotal, status)
         VALUES ($1,$2,$3,$4,$5,'active')
         ON CONFLICT (code) DO UPDATE SET description = EXCLUDED.description,
             discount_type = EXCLUDED.discount_type, discount_value = EXCLUDED.discount_value,
             min_subtotal = EXCLUDED.min_subtotal, status = 'active'`,
        [coupon.code, coupon.description, coupon.type, coupon.value, coupon.minSubtotal],
      );
    }

    /* ---- content ---- */
    for (const page of CMS_PAGES) {
      await client.query(
        `INSERT INTO cms_pages (slug, title, summary, body, status)
         VALUES ($1,$2,$3,$4,'published')
         ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, summary = EXCLUDED.summary,
             body = EXCLUDED.body, status = 'published'`,
        [page.slug, page.title, page.summary, page.body],
      );
    }

    await client.query('DELETE FROM faqs');
    for (const [index, faq] of FAQS.entries()) {
      await client.query(
        'INSERT INTO faqs (category, question, answer, sort_order) VALUES ($1,$2,$3,$4)',
        [faq.category, faq.question, faq.answer, index],
      );
    }

    /* ---- reviews ---- */
    await client.query('DELETE FROM reviews');
    for (const review of REVIEWS) {
      const pid = productIds[review.product];
      if (!pid) continue;
      await client.query(
        `INSERT INTO reviews (product_id, user_id, author_name, rating, title, body, is_verified, status)
         VALUES ($1,$2,$3,$4,$5,$6,true,'published')`,
        [pid, accountIds.customer, review.author, review.rating, review.title, review.body],
      );
    }

    /* ---- newsletter sample ---- */
    await client.query(
      `INSERT INTO newsletter_subscribers (email) VALUES ('reader@example.test')
       ON CONFLICT (email) DO NOTHING`,
    );

    /* ---- orders, payments and stock movements ---- */
    const shopper = await client.query('SELECT id FROM profiles WHERE email = $1', [
      'shopper@cairn.test',
    ]);
    const shopperId = shopper.rows[0]?.id as string | undefined;

    const orderSeeds: {
      userId: string | null;
      email: string;
      status: 'paid' | 'processing' | 'shipped' | 'delivered' | 'pending';
      daysAgo: number;
      lines: { slug: string; colour: string; size: string; quantity: number }[];
    }[] = [
      {
        userId: shopperId ?? null,
        email: 'shopper@cairn.test',
        status: 'delivered',
        daysAgo: 41,
        lines: [
          { slug: 'cairn-ridge-low', colour: 'Bone', size: '9', quantity: 1 },
          { slug: 'vale-court-low', colour: 'Sand', size: '8', quantity: 1 },
        ],
      },
      {
        userId: shopperId ?? null,
        email: 'shopper@cairn.test',
        status: 'shipped',
        daysAgo: 12,
        lines: [{ slug: 'meridian-runner-2', colour: 'Slate', size: '10', quantity: 1 }],
      },
      {
        userId: shopperId ?? null,
        email: 'shopper@cairn.test',
        status: 'pending',
        daysAgo: 2,
        lines: [{ slug: 'halland-oxford', colour: 'Onyx', size: '9', quantity: 1 }],
      },
      {
        userId: null,
        email: 'guest.reader@example.test',
        status: 'processing',
        daysAgo: 5,
        lines: [{ slug: 'terraflex-trail', colour: 'Moss', size: '11', quantity: 1 }],
      },
      {
        userId: null,
        email: 'second.customer@example.test',
        status: 'paid',
        daysAgo: 20,
        lines: [{ slug: 'lumen-slip-on', colour: 'Bone', size: '7', quantity: 2 }],
      },
    ];

    for (const seed of orderSeeds) {
      const orderId = randomUUID();
      const orderNumber = `CRN-${orderId.slice(0, 6).toUpperCase()}`;

      const variants = await client.query(
        `SELECT v.id, v.sku, v.price, v.compare_at, v.color_name, v.size_label,
                v.product_id, p.name AS product_name, p.slug AS product_slug
           FROM product_variants v JOIN products p ON p.id = v.product_id
          WHERE (v.color_name, v.size_label, p.slug) IN (
            SELECT * FROM unnest($1::text[], $2::text[], $3::text[]))`,
        [
          seed.lines.map((l) => l.colour),
          seed.lines.map((l) => l.size),
          seed.lines.map((l) => l.slug),
        ],
      );

      let subtotal = 0;
      const items: {
        variantId: string;
        productId: string;
        sku: string;
        name: string;
        colorName: string;
        sizeLabel: string;
        price: number;
        quantity: number;
        imageUrl: string | null;
      }[] = [];

      for (const line of seed.lines) {
        const variant = variants.rows.find(
          (v) =>
            v.sku &&
            v.color_name === line.colour &&
            v.size_label === line.size &&
            v.product_slug === line.slug,
        );
        if (!variant) continue;
        const image = await client.query(
          'SELECT url FROM product_images WHERE product_id = $1 ORDER BY sort_order LIMIT 1',
          [variant.product_id],
        );
        subtotal += variant.price * line.quantity;
        items.push({
          variantId: variant.id,
          productId: variant.product_id,
          sku: variant.sku,
          name: variant.product_name,
          colorName: variant.color_name,
          sizeLabel: variant.size_label,
          price: variant.price,
          quantity: line.quantity,
          imageUrl: image.rows[0]?.url ?? null,
        });
      }

      if (items.length === 0) continue;

      const shipping = subtotal >= 15000 ? 0 : 1200;
      const tax = Math.round(subtotal * 0.08);
      const grandTotal = subtotal + shipping + tax;

      await client.query(
        `INSERT INTO orders (id, order_number, user_id, email, status, payment_status,
                             payment_method, subtotal, discount_total, shipping_total, tax_total,
                             grand_total, currency, shipping_name, shipping_phone,
                             shipping_address, created_at)
         VALUES ($1,$2,$3,$4,$5::order_status,$6::payment_status,'test',$7,0,$8,$9,$10,'USD',
                 'Dev Shopper','+15550142222',
                 '{"line1":"14 Foundry Road","city":"Riverton","postalCode":"10001","country":"US"}'::jsonb,
                 now() - ($11 || ' days')::interval)`,
        [
          orderId,
          orderNumber,
          seed.userId,
          seed.email,
          seed.status,
          seed.status === 'pending' ? 'pending' : 'paid',
          subtotal,
          shipping,
          tax,
          grandTotal,
          String(seed.daysAgo),
        ],
      );

      for (const item of items) {
        await client.query(
          `INSERT INTO order_items (order_id, product_id, variant_id, sku, name, color_name,
                                    size_label, unit_price, quantity, line_total, image_url)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
          [
            orderId,
            item.productId,
            item.variantId,
            item.sku,
            item.name,
            item.colorName,
            item.sizeLabel,
            item.price,
            item.quantity,
            item.price * item.quantity,
            item.imageUrl,
          ],
        );
      }

      const eventStatus = seed.status === 'pending' ? 'pending' : 'paid';
      await client.query(
        `INSERT INTO order_events (order_id, status, note) VALUES ($1,$2::order_status,$3)`,
        [orderId, eventStatus, 'Payment captured (test provider).'],
      );

      const paymentId = randomUUID();
      await client.query(
        `INSERT INTO payments (id, order_id, provider, provider_ref, amount, currency, status,
                               method, idempotency_key)
         VALUES ($1,$2,'test',$3,$4,'USD',$5::payment_status,'test',$6)`,
        [
          paymentId,
          orderId,
          `test_${orderId.slice(0, 8)}`,
          grandTotal,
          seed.status === 'pending' ? 'pending' : 'paid',
          `pay_${orderId}`,
        ],
      );
      await client.query(
        `INSERT INTO payment_events (payment_id, event_type, payload)
         VALUES ($1,'payment.succeeded',$2::jsonb)`,
        [paymentId, JSON.stringify({ amount: grandTotal, provider: 'test' })],
      );
    }

    process.stdout.write(
      `seeded: ${PRODUCTS.length} products, ${CATEGORIES.length} categories, ` +
        `${COLLECTIONS.length} collections, ${ROLES.length} roles, ${CMS_PAGES.length} pages, ` +
        `${FAQS.length} FAQs, ${REVIEWS.length} reviews\n`,
    );
    process.stdout.write(
      `dev accounts (LOCAL ONLY): owner@cairn.test / DevOwner!2026, ` +
        `manager@cairn.test / DevManager!2026, shopper@cairn.test / DevShopper!2026\n`,
    );
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  process.stderr.write(`seed failed: ${error instanceof Error ? error.stack : error}\n`);
  process.exit(1);
});
