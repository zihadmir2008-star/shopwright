import { hashPassword } from '@sc/app-core/session';
import { withAdmin } from '@sc/db-core/migrate';
import { ADMIN_CONNECTION_STRING } from './index';

/**
 * Synthetic seed data for the real estate scenario.
 *
 * Northquay is a fictional agency. The agents, the properties, the prices and
 * the addresses are invented for the acceptance run.
 */

const AGENTS = [
  {
    slug: 'mira-okonkwo',
    display_name: 'Mira Okonkwo',
    title: 'Partner, Northquay',
    email: 'agent@northquay.test',
    role: 'owner',
    seed: 'mira-okonkwo',
  },
  {
    slug: 'devon-hart',
    display_name: 'Devon Hart',
    title: 'Senior Agent',
    email: 'devon@northquay.test',
    role: 'agent',
    seed: 'devon-hart',
  },
  {
    slug: 'ines-ferreira',
    display_name: 'Inês Ferreira',
    title: 'Associate Agent',
    email: 'ines@northquay.test',
    role: 'agent',
    seed: 'ines-ferreira',
  },
];

const PROPERTIES = [
  {
    slug: 'the-lantern-house',
    title: 'The Lantern House',
    address_line: '4 Harbour Steps',
    neighbourhood: 'Quayside',
    price_cents: 245000000,
    bedrooms: 4,
    bathrooms: 3,
    area_sqft: 3120,
    property_type: 'house',
    description:
      'A converted signal house at the end of the harbour steps, with the original lantern room restored as a top-floor studio. North-facing windows across the water, a slate roof rebuilt in 2019, and a kitchen that opens straight onto the walled garden.',
    features: ['Walled garden', 'Harbour view', 'Original lantern room', 'Off-street parking', 'Underfloor heating'],
    status: 'published',
    agent: 0,
    latitude: 54.4931,
    longitude: -2.9812,
    seed: 'lantern-house',
    listed_at: '2026-11-18',
    expires_at: null,
  },
  {
    slug: 'flat-9-anchor-yard',
    title: 'Flat 9, Anchor Yard',
    address_line: 'Anchor Yard, Bridge Street',
    neighbourhood: 'Old Town',
    price_cents: 78000000,
    bedrooms: 2,
    bathrooms: 2,
    area_sqft: 1140,
    property_type: 'apartment',
    description:
      'The top floor of a former rope works, with the original beams left exposed and a north window over the lock gate. Two bedrooms, a proper study, and a service charge that has not risen since 2023.',
    features: ['Exposed beams', 'Study', 'No onward chain', 'Lift', 'Service charge fixed to 2027'],
    status: 'published',
    agent: 1,
    latitude: 54.4876,
    longitude: -2.9887,
    seed: 'anchor-yard-flat-9',
    listed_at: '2026-11-26',
    expires_at: null,
  },
  {
    slug: 'nine-pillars-cottage',
    title: 'Nine Pillars Cottage',
    address_line: 'Barrow Lane',
    neighbourhood: 'Barrowfield',
    price_cents: 112000000,
    bedrooms: 3,
    bathrooms: 2,
    area_sqft: 1890,
    property_type: 'cottage',
    description:
      'A stone cottage built around a nine-pillared hearth, at the end of a lane with no through traffic. Two barns, a fruit orchard, and a stream at the bottom of the garden.',
    features: ['Nine-pillared hearth', 'Two barns', 'Orchard', 'Stream boundary', 'Oil heating'],
    status: 'published',
    agent: 2,
    latitude: 54.5102,
    longitude: -2.9401,
    seed: 'nine-pillars',
    listed_at: '2026-12-01',
    expires_at: null,
  },
  {
    slug: 'the-long-room',
    title: 'The Long Room',
    address_line: '12 Millwrights Row',
    neighbourhood: 'Millwrights',
    price_cents: 96000000,
    bedrooms: 3,
    bathrooms: 1,
    area_sqft: 1520,
    property_type: 'townhouse',
    description:
      'A narrow three-storey townhouse with a single long room running the depth of the ground floor. Stripped pine floors, a wood stove, and a rear yard that backs onto the mill race.',
    features: ['Wood stove', 'Mill race at the rear', 'Original pine floors', 'Cellar'],
    status: 'published',
    agent: 0,
    latitude: 54.4998,
    longitude: -3.0102,
    seed: 'long-room',
    listed_at: '2026-11-30',
    expires_at: null,
  },
  {
    slug: 'studio-nine',
    title: 'Studio Nine',
    address_line: '9 Cooper Street',
    neighbourhood: 'Old Town',
    price_cents: 31500000,
    bedrooms: 1,
    bathrooms: 1,
    area_sqft: 520,
    property_type: 'apartment',
    description:
      'A first-floor studio in a cooperage, with a double-height window and a working balcony over the street. Currently let on a monthly tenancy to a bookbinder.',
    features: ['Double-height window', 'Working balcony', 'Monthly tenancy', 'Secure store'],
    status: 'published',
    agent: 1,
    latitude: 54.4869,
    longitude: -2.9855,
    seed: 'studio-nine',
    listed_at: '2026-12-03',
    expires_at: null,
  },
  {
    slug: 'ash-hill-house',
    title: 'Ash Hill House',
    address_line: 'Ash Hill',
    neighbourhood: 'Barrowfield',
    price_cents: 310000000,
    bedrooms: 5,
    bathrooms: 4,
    area_sqft: 4180,
    property_type: 'house',
    description:
      'A stone house on the ridge, with ash trees to the south and the whole estuary laid out below. Five bedrooms, a boot room, a double garage, and a kitchen garden behind a walled enclosure.',
    features: ['Estuary view', 'Walled kitchen garden', 'Double garage', 'Boot room', 'Open fireplaces'],
    status: 'under_offer',
    agent: 0,
    latitude: 54.5244,
    longitude: -2.9588,
    seed: 'ash-hill-house',
    listed_at: '2026-10-14',
    expires_at: null,
  },
  {
    slug: 'two-fields',
    title: 'Two Fields',
    address_line: 'Field Lane',
    neighbourhood: 'Barrowfield',
    price_cents: 42000000,
    bedrooms: 0,
    bathrooms: 0,
    area_sqft: 17400,
    property_type: 'land',
    description:
      'Two adjoining fields with planning permission for a single house, with a stream boundary on the north side and a track wide enough for a lorry.',
    features: ['Planning permission', 'Stream boundary', 'Lorry track', 'South aspect'],
    status: 'published',
    agent: 2,
    latitude: 54.5155,
    longitude: -2.9331,
    seed: 'two-fields',
    listed_at: '2026-11-12',
    expires_at: null,
  },
  {
    slug: 'the-glasshouse',
    title: 'The Glasshouse',
    address_line: '3 Signal Path',
    neighbourhood: 'Quayside',
    price_cents: 135000000,
    bedrooms: 2,
    bathrooms: 2,
    area_sqft: 1360,
    property_type: 'house',
    description:
      'A modern glasshouse extension to a granite cottage, with the original cottage kept intact behind it. Two bedrooms, a double-height living space facing the water, and underfloor heating throughout.',
    features: ['Double-height living space', 'Water frontage', 'Underfloor heating', 'Granite store'],
    status: 'published',
    agent: 1,
    latitude: 54.4902,
    longitude: -2.9763,
    seed: 'glasshouse',
    listed_at: '2026-12-04',
    expires_at: null,
  },
  {
    slug: 'old-c customs-house',
    title: 'The Old Customs House',
    address_line: '1 Bond Street',
    neighbourhood: 'Quayside',
    price_cents: 68000000,
    bedrooms: 2,
    bathrooms: 1,
    area_sqft: 980,
    property_type: 'apartment',
    description:
      'A second-floor flat in the old customs house, with the original bonded warehouse doors kept in the hall and a wide window over the river mouth.',
    features: ['Original warehouse doors', 'River mouth view', 'Period fireplaces', 'No service charge'],
    status: 'published',
    agent: 2,
    latitude: 54.4912,
    longitude: -2.9795,
    seed: 'old-customs-house',
    listed_at: '2026-11-22',
    expires_at: null,
  },
  {
    slug: 'mill-race-cottage',
    title: 'Mill Race Cottage',
    address_line: 'Race Row',
    neighbourhood: 'Millwrights',
    price_cents: 54000000,
    bedrooms: 2,
    bathrooms: 1,
    area_sqft: 810,
    property_type: 'cottage',
    description:
      'A worker cottage with the mill race running past the back door. Two bedrooms, a low ceiling, and the kind of warmth that only comes from a fire in the grate.',
    features: ['Mill race', 'Open fire', 'End terrace', 'Shed'],
    status: 'published',
    agent: 0,
    latitude: 54.5011,
    longitude: -3.0077,
    seed: 'mill-race-cottage',
    listed_at: '2026-12-02',
    expires_at: null,
  },
  {
    slug: 'the-joinery',
    title: 'The Joinery',
    address_line: '22 Millwrights Row',
    neighbourhood: 'Millwrights',
    price_cents: 88000000,
    bedrooms: 3,
    bathrooms: 2,
    area_sqft: 1310,
    property_type: 'townhouse',
    description:
      'A former joinery converted into three homes, each with the original window frames and a shared yard. The end unit has a double-height studio over the garage.',
    features: ['Double-height studio', 'Shared yard', 'Original frames', 'Garage'],
    status: 'published',
    agent: 1,
    latitude: 54.4991,
    longitude: -3.0111,
    seed: 'the-joinery',
    listed_at: '2026-11-29',
    expires_at: null,
  },
  {
    slug: 'harbour-steps-cottage',
    title: 'Harbour Steps Cottage',
    address_line: '2 Harbour Steps',
    neighbourhood: 'Quayside',
    price_cents: 47000000,
    bedrooms: 1,
    bathrooms: 1,
    area_sqft: 620,
    property_type: 'cottage',
    description:
      'The smallest cottage on the steps, with a private door onto the water and a single room that looks straight down the harbour.',
    features: ['Private water access', 'Single aspect room', 'Wood burner'],
    status: 'published',
    agent: 2,
    latitude: 54.4935,
    longitude: -2.9815,
    seed: 'harbour-steps-cottage',
    listed_at: '2026-12-05',
    expires_at: null,
  },
  {
    slug: 'the-closed-listing',
    title: 'The Closed Listing',
    address_line: '99 Dock Road',
    neighbourhood: 'Dock Road',
    price_cents: 51000000,
    bedrooms: 2,
    bathrooms: 1,
    area_sqft: 840,
    property_type: 'apartment',
    description:
      'A withdrawn listing. It must be invisible to the public and still visible on the staff pipeline, which is exactly what the acceptance test checks.',
    features: ['Withdrawn'],
    status: 'expired',
    agent: 0,
    latitude: 54.4830,
    longitude: -2.9950,
    seed: 'closed-listing',
    listed_at: '2026-09-01',
    expires_at: '2026-10-01',
  },
  {
    slug: 'the-unpublished-listing',
    title: 'The Unpublished Listing',
    address_line: '4 Dock Road',
    neighbourhood: 'Dock Road',
    price_cents: 44000000,
    bedrooms: 1,
    bathrooms: 1,
    area_sqft: 540,
    property_type: 'apartment',
    description:
      'A draft listing. It must never be reachable from the public site.',
    features: ['Draft'],
    status: 'draft',
    agent: 1,
    latitude: 54.4832,
    longitude: -2.9952,
    seed: 'unpublished-listing',
    listed_at: null,
    expires_at: null,
  },
];

const SETTINGS: Record<string, string> = {
  agency_name: 'Northquay',
  agency_tagline: 'Property along the northern waterfront.',
  agency_email: 'hello@northquay.test',
  agency_phone: '+1 555 0198',
  agency_address: '2 Harbour Steps, Northquay',
};

export async function seed(): Promise<void> {
  await withAdmin(ADMIN_CONNECTION_STRING, async (client) => {
    await client.query(
      'TRUNCATE re_property_media, re_viewings, re_saved_searches, re_agent_sessions, re_properties, re_agents, re_site_settings RESTART IDENTITY CASCADE',
    );

    const passwordHash = await hashPassword('DevAgent!2026');
    const agentIds: string[] = [];

    for (const agent of AGENTS) {
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO re_agents (slug, display_name, title, email, phone, password_hash, role, seed)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         RETURNING id`,
        [
          agent.slug,
          agent.display_name,
          agent.title,
          agent.email,
          '+1 555 0198',
          passwordHash,
          agent.role,
          agent.seed,
        ],
      );
      agentIds.push(inserted.rows[0].id);
    }

    const propertyIds: string[] = [];

    for (const property of PROPERTIES) {
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO re_properties
           (slug, title, address_line, neighbourhood, city, price_cents, bedrooms, bathrooms,
            area_sqft, property_type, description, features, status, agent_id, latitude,
            longitude, seed, listed_at, expires_at)
         VALUES ($1,$2,$3,$4,'Northquay',$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17::date,$18::date)
         RETURNING id`,
        [
          property.slug,
          property.title,
          property.address_line,
          property.neighbourhood,
          property.price_cents,
          property.bedrooms,
          property.bathrooms,
          property.area_sqft,
          property.property_type,
          property.description,
          property.features,
          property.status,
          agentIds[property.agent],
          property.latitude,
          property.longitude,
          property.seed,
          property.listed_at,
          property.expires_at,
        ],
      );
      propertyIds.push(inserted.rows[0].id);

      for (const [index, feature] of ['Exterior', 'Interior', 'Detail'].entries()) {
        await client.query(
          `INSERT INTO re_property_media (property_id, alt_text, seed, position)
           VALUES ($1,$2,$3,$4)`,
          [
            inserted.rows[0].id,
            `Generated abstract artwork — ${property.title} ${feature.toLowerCase()}`,
            `${property.seed}-${index}`,
            index,
          ],
        );
      }
    }

    const first = propertyIds[0];
    const second = propertyIds[1];
    const third = propertyIds[2];

    await client.query(
      `INSERT INTO re_viewings (property_id, agent_id, name, email, phone, requested_date, message, status)
       VALUES ($1,$2,'Sara Whitfield','sara@example.test','+1 555 0110','2026-12-18','We would like to see the garden on a Saturday morning.','requested'),
              ($3,$4,'Tom Bexley','tom@example.test','+1 555 0111','2026-12-19','','confirmed'),
              ($5,$6,'Priya Raman','priya@example.test','+1 555 0112','2026-12-20','Is the orchard included?','requested')`,
      [
        first,
        agentIds[0],
        second,
        agentIds[1],
        third,
        agentIds[2],
      ],
    );

    for (const [key, value] of Object.entries(SETTINGS)) {
      await client.query(
        `INSERT INTO re_site_settings (key, value) VALUES ($1,$2)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
        [key, value],
      );
    }

    process.stdout.write(`seeded real-estate scenario (${propertyIds.length} properties)\n`);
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
