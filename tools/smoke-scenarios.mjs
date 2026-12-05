import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Route-level smoke test for the five scenario applications.
 *
 * The per-app test suites exercise the service layer against a real
 * PostgreSQL database. This script exercises the part above it: the HTTP
 * routes, the session cookie, the request validation and the status codes a
 * visitor actually gets. Without it, a broken route handler would still pass
 * every database assertion.
 *
 *   node tools/smoke-scenarios.mjs
 */

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCENARIOS = path.join(ROOT, 'showcase', 'scenarios');
const require = createRequire(import.meta.url);
const { Client } = require(path.join(SCENARIOS, 'node_modules', 'pg'));

const DB = {
  portfolio: 'sc_portfolio',
  'ai-saas': 'sc_ai_saas',
  restaurant: 'sc_restaurant',
  'real-estate': 'sc_real_estate',
  marketplace: 'sc_marketplace',
};
const ADMIN_URL = 'postgresql://postgres:postgres@127.0.0.1:55440';

let passed = 0;
const failures = [];

function check(name, ok, detail = '') {
  if (ok) {
    passed += 1;
    process.stdout.write(`PASS  ${name}\n`);
  } else {
    failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
    process.stdout.write(`FAIL  ${name}${detail ? ` — ${detail}` : ''}\n`);
  }
}

async function get(base, route, cookie) {
  const response = await fetch(`${base}${route}`, {
    headers: cookie ? { cookie } : {},
    redirect: 'manual',
  });
  const body = await response.text();
  return { status: response.status, body, cookie: response.headers.get('set-cookie') };
}

async function post(base, route, payload, cookie) {
  const response = await fetch(`${base}${route}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(payload),
    redirect: 'manual',
  });
  const text = await response.text();
  let json = {};
  try {
    json = JSON.parse(text);
  } catch {
    json = {};
  }
  return { status: response.status, json, cookie: response.headers.get('set-cookie') };
}

async function signIn(base, route, email, password) {
  const result = await post(base, route, { email, password });
  const cookie = result.cookie ? result.cookie.split(';')[0] : null;
  return { ...result, cookie };
}

async function sql(database, statement) {
  const client = new Client({ connectionString: `${ADMIN_URL}/${database}` });
  await client.connect();
  try {
    const result = await client.query(statement);
    return result.rows;
  } finally {
    await client.end();
  }
}

/* ------------------------------------------------------------------ portfolio */
{
  const base = 'http://localhost:3101';
  const home = await get(base, '/');
  check('portfolio GET / — 200', home.status === 200, `got ${home.status}`);
  check('portfolio home shows the studio name', home.body.includes('Alden Rowe'));

  const work = await get(base, '/work');
  check('portfolio GET /work — 200', work.status === 200, `got ${work.status}`);

  const project = await get(base, '/work/harbour-lines');
  check('portfolio GET a published project — 200', project.status === 200, `got ${project.status}`);

  const draft = await get(base, '/work/unfinished-draft');
  check('portfolio GET a draft project — 404', draft.status === 404, `got ${draft.status}`);

  const contact = await get(base, '/contact');
  check('portfolio GET /contact — 200', contact.status === 200, `got ${contact.status}`);

  const sent = await post(base, '/api/contact', {
    name: 'Smoke Tester',
    email: 'smoke@example.test',
    message: 'A message long enough to satisfy the validation rule.',
    company: '',
  });
  check('portfolio POST /api/contact — accepted', sent.status === 200 && sent.json.ok === true, JSON.stringify(sent.json));

  const invalid = await post(base, '/api/contact', { name: 'x', email: 'nope', message: 'short' });
  check('portfolio POST /api/contact — rejects an invalid address', invalid.status === 422, `got ${invalid.status}`);

  const admin = await get(base, '/admin');
  check('portfolio GET /admin — the sign-in page', admin.status === 200 && admin.body.includes('Sign in'));

  const session = await signIn(base, '/api/auth/sign-in', 'owner@aldenrowe.test', 'DevOwner!2026');
  check('portfolio sign in — accepted', session.status === 200 && session.cookie !== null);
  const studio = await get(base, '/admin', session.cookie ?? undefined);
  check(
    'portfolio GET /admin signed in — the studio console',
    studio.status === 200 && studio.body.includes('Enquiries'),
    `got ${studio.status}`,
  );
}

/* ------------------------------------------------------------------- ai saas */
{
  const base = 'http://localhost:3102';
  const home = await get(base, '/');
  check('ai-saas GET / — 200', home.status === 200, `got ${home.status}`);
  check('ai-saas home shows the product name', home.body.includes('Cassini'));

  const pricing = await get(base, '/pricing');
  check('ai-saas GET /pricing — 200', pricing.status === 200, `got ${pricing.status}`);

  const wrong = await signIn(base, '/api/auth/sign-in', 'owner@northwind.test', 'wrong-password');
  check('ai-saas sign in with a wrong password — refused', wrong.status === 401, `got ${wrong.status}`);

  const session = await signIn(base, '/api/auth/sign-in', 'owner@northwind.test', 'DevOwner!2026');
  check('ai-saas sign in — accepted', session.status === 200 && session.cookie !== null);

  const console_ = await get(base, '/app', session.cookie ?? undefined);
  check('ai-saas GET /app signed in — the console', console_.status === 200 && console_.body.includes('Tokens used'));

  const run = await post(
    base,
    '/api/runs',
    { model: 'cassini-core', prompt: 'Summarise the regression risk in the current evaluation harness.' },
    session.cookie ?? undefined,
  );
  check('ai-saas POST /api/runs — accepted', run.status === 200 && run.json.ok === true, JSON.stringify(run.json));

  const runs = await get(base, '/app/runs', session.cookie ?? undefined);
  check('ai-saas GET /app/runs — 200', runs.status === 200, `got ${runs.status}`);

  const keys = await get(base, '/app/settings/api-keys', session.cookie ?? undefined);
  check('ai-saas GET the API key page — 200', keys.status === 200, `got ${keys.status}`);
}

/* ----------------------------------------------------------------- restaurant */
{
  const base = 'http://localhost:3103';
  const home = await get(base, '/');
  check('restaurant GET / — 200', home.status === 200, `got ${home.status}`);
  check('restaurant home shows the house name', home.body.includes('Ember'));

  const menu = await get(base, '/menu');
  check('restaurant GET /menu — 200', menu.status === 200, `got ${menu.status}`);

  const dish = await get(base, '/menu/ember-hare');
  check('restaurant GET a dish — 200', dish.status === 200, `got ${dish.status}`);

  const reservations = await get(base, '/reservations');
  check('restaurant GET /reservations — 200', reservations.status === 200, `got ${reservations.status}`);

  const slots = await sql(
    'sc_restaurant',
    `SELECT s.id, s.service_date::text AS service_date, s.capacity - s.booked AS remaining
     FROM rest_service_slots s
     WHERE s.status = 'open' AND s.service_date >= CURRENT_DATE
     ORDER BY s.service_date, s.starts_at LIMIT 1`,
  );
  const slot = slots[0];
  const booking = await post(base, '/api/reservations', {
    serviceDate: slot.service_date,
    slotId: slot.id,
    partySize: 2,
    name: 'Smoke Tester',
    email: 'smoke@example.test',
    phone: '+1 555 0100',
    notes: '',
    allergyNotes: '',
  });
  check(
    'restaurant POST /api/reservations — accepted',
    booking.status === 200 && booking.json.ok === true && String(booking.json.reference).startsWith('EA-'),
    JSON.stringify(booking.json),
  );

  const tooBig = await post(base, '/api/reservations', {
    serviceDate: slot.service_date,
    slotId: slot.id,
    partySize: 12,
    name: 'Smoke Tester',
    email: 'smoke2@example.test',
    phone: '+1 555 0101',
    notes: '',
    allergyNotes: '',
  });
  check(
    'restaurant POST /api/reservations — refuses a party that does not fit',
    tooBig.status === 409,
    `got ${tooBig.status}`,
  );

  const confirmed = await get(base, `/reservations/confirmed?reference=${encodeURIComponent(booking.json.reference ?? '')}`);
  check(
    'restaurant GET the confirmation — greets the guest by first name',
    confirmed.status === 200 && confirmed.body.includes('Smoke'),
    `got ${confirmed.status}`,
  );

  const owner = await signIn(base, '/api/auth/sign-in', 'owner@ember.test', 'DevOwner!2026');
  check('restaurant sign in — accepted', owner.status === 200 && owner.cookie !== null);

  const console_ = await get(base, '/admin', owner.cookie ?? undefined);
  check('restaurant GET /admin signed in — the book', console_.status === 200 && console_.body.includes('Book'));

  const host = await signIn(base, '/api/auth/sign-in', 'host@ember.test', 'DevHost!2026');
  const refused = await post(
    base,
    '/api/admin/availability',
    { itemId: slot.id, serviceDate: slot.service_date, status: 'sold_out' },
    host.cookie ?? undefined,
  );
  check(
    'restaurant a host is refused the kitchen board',
    refused.status === 403,
    `got ${refused.status}`,
  );
}

/* ---------------------------------------------------------------- real estate */
{
  const base = 'http://localhost:3105';
  const home = await get(base, '/');
  check('real-estate GET / — 200', home.status === 200, `got ${home.status}`);

  const results = await get(base, '/properties');
  check('real-estate GET /properties — 200', results.status === 200, `got ${results.status}`);

  const listing = await get(base, '/properties/the-lantern-house');
  check('real-estate GET a published listing — 200', listing.status === 200, `got ${listing.status}`);

  const expired = await get(base, '/properties/the-closed-listing');
  check('real-estate GET an expired listing — 404', expired.status === 404, `got ${expired.status}`);

  const propertyId = (
    await sql('sc_real_estate', `SELECT id FROM re_properties WHERE slug = 'the-lantern-house'`)
  )[0].id;

  const viewing = await post(base, '/api/viewings', {
    propertyId,
    name: 'Smoke Tester',
    email: 'smoke@example.test',
    phone: '+1 555 0102',
    requestedDate: '2026-12-24',
    message: 'Any afternoon works.',
  });
  check('real-estate POST /api/viewings — accepted', viewing.status === 200 && viewing.json.ok === true, JSON.stringify(viewing.json));

  const invalid = await post(base, '/api/viewings', { propertyId, name: 'x', email: 'nope', phone: '1', requestedDate: 'soon' });
  check('real-estate POST /api/viewings — rejects an invalid request', invalid.status === 422, `got ${invalid.status}`);

  const agent = await signIn(base, '/api/auth/sign-in', 'agent@northquay.test', 'DevAgent!2026');
  check('real-estate sign in — accepted', agent.status === 200 && agent.cookie !== null);

  const console_ = await get(base, '/admin', agent.cookie ?? undefined);
  check('real-estate GET /admin signed in — the pipeline', console_.status === 200 && console_.body.includes('Viewing requests'), `got ${console_.status}`);
}

/* ---------------------------------------------------------------- marketplace */
{
  const base = 'http://localhost:3104';
  const home = await get(base, '/');
  check('marketplace GET / — 200', home.status === 200, `got ${home.status}`);
  check('marketplace home shows the platform name', home.body.includes('Commonwork'));

  const discover = await get(base, '/discover');
  check('marketplace GET /discover — 200', discover.status === 200, `got ${discover.status}`);

  const listing = await get(base, '/listings/walnut-salt-cellar');
  check('marketplace GET a listing — 200', listing.status === 200, `got ${listing.status}`);

  const buyer = await signIn(base, '/api/auth/buyer-sign-in', 'buyer@test.test', 'DevBuyer!2026');
  check('marketplace buyer sign in — accepted', buyer.status === 200 && buyer.cookie !== null);

  const listingId = (
    await sql('sc_marketplace', `SELECT id FROM mk_listings WHERE slug = 'walnut-salt-cellar'`)
  )[0].id;

  const added = await post(base, '/api/cart', { listingId, quantity: 2 }, buyer.cookie ?? undefined);
  check('marketplace POST /api/cart — accepted', added.status === 200 && added.json.ok === true, JSON.stringify(added.json));

  const cart = await get(base, '/cart', buyer.cookie ?? undefined);
  check(
    'marketplace GET /cart — shows the listing',
    cart.status === 200 && cart.body.includes('Walnut salt cellar'),
    `got ${cart.status}`,
  );

  const checkout = await post(base, '/api/checkout', {}, buyer.cookie ?? undefined);
  check(
    'marketplace POST /api/checkout — places the order',
    checkout.status === 200 && checkout.json.ok === true && String(checkout.json.reference).startsWith('MK-'),
    JSON.stringify(checkout.json),
  );

  const orders = await get(base, '/orders', buyer.cookie ?? undefined);
  check(
    'marketplace GET /orders — shows the order',
    orders.status === 200 && orders.body.includes(checkout.json.reference ?? 'MK-'),
    `got ${orders.status}`,
  );

  const seller = await signIn(base, '/api/auth/seller-sign-in', 'maker@aldercraft.test', 'DevSeller!2026');
  check('marketplace seller sign in — accepted', seller.status === 200 && seller.cookie !== null);

  const sell = await get(base, '/sell', seller.cookie ?? undefined);
  check('marketplace GET /sell — the seller dashboard', sell.status === 200 && sell.body.includes('Available'), `got ${sell.status}`);

  const operator = await signIn(base, '/api/auth/operator-sign-in', 'operator@commonwork.test', 'DevOperator!2026');
  check('marketplace operator sign in — accepted', operator.status === 200 && operator.cookie !== null);

  const admin = await get(base, '/admin', operator.cookie ?? undefined);
  check('marketplace GET /admin — the operator console', admin.status === 200 && admin.body.includes('Commission revenue'), `got ${admin.status}`);
}

/* ------------------------------------------------------------------- summary */
process.stdout.write(`\n${passed} passed, ${failures.length} failed\n`);
if (failures.length) {
  for (const failure of failures) process.stdout.write(`  FAILED  ${failure}\n`);
  process.exit(1);
}
