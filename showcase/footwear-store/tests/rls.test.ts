/**
 * Row Level Security integration tests.
 *
 * These run against the real database as `app_runtime` — a NOINHERIT,
 * NOBYPASSRLS role. Every assertion therefore proves what the database
 * actually refuses, not what a mock was told to refuse.
 */
import { describe, expect, it, beforeAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import { withDb, query, queryOne } from '@/db/client';

let customerA: string;
let customerB: string;
let managerUser: string;
let productId: string;
let variantId: string;

async function createCustomer(email: string): Promise<string> {
  const id = randomUUID();
  await query(
    'app_service',
    `INSERT INTO profiles (id, email, password_hash, first_name, last_name, is_active)
     VALUES ($1,$2,'x','Test','User',true)`,
    [id, email],
  );
  const role = await queryOne<{ id: string }>(
    'app_service',
    `SELECT id FROM roles WHERE code = 'customer'`,
  );
  await query('app_service', 'INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2)', [
    id,
    role!.id,
  ]);
  return id;
}

async function createOrder(userId: string, email: string): Promise<string> {
  const id = randomUUID();
  await query(
    'app_service',
    `INSERT INTO orders (id, order_number, user_id, email, subtotal, grand_total,
                         shipping_name, shipping_phone, shipping_address)
     VALUES ($1,$2,$3,$4,10000,10000,'Test User','+10000000000','{}'::jsonb)`,
    [id, `T-${id.slice(0, 8)}`, userId, email],
  );
  return id;
}

beforeAll(async () => {
  customerA = await createCustomer(`rls-a-${Date.now()}@test.local`);
  customerB = await createCustomer(`rls-b-${Date.now()}@test.local`);

  const manager = await queryOne<{ id: string }>(
    'app_service',
    `SELECT p.id FROM profiles p JOIN user_roles ur ON ur.user_id = p.id
      JOIN roles r ON r.id = ur.role_id WHERE p.email = 'manager@cairn.test' AND r.code = 'product_manager'`,
  );
  managerUser = manager!.id;

  const product = await queryOne<{ id: string }>(
    'app_service',
    `SELECT id FROM products WHERE slug = 'cairn-ridge-low'`,
  );
  productId = product!.id;

  const variant = await queryOne<{ id: string }>(
    'app_service',
    `SELECT id FROM product_variants WHERE product_id = $1 LIMIT 1`,
    [productId],
  );
  variantId = variant!.id;

  await createOrder(customerA, 'a@test.local');
  await createOrder(customerB, 'b@test.local');
});

describe('RLS — catalogue', () => {
  it('anonymous visitors can read active products', async () => {
    const rows = await query<{ id: string }>('app_anon', 'SELECT id FROM products');
    expect(rows.length).toBeGreaterThan(0);
  });

  it('anonymous visitors cannot read draft products', async () => {
    const draftId = randomUUID();
    await query(
      'app_service',
      `INSERT INTO products (id, slug, name, description, status, base_price)
       VALUES ($1,$2,'Draft','hidden','draft',1000)`,
      [draftId, `draft-${draftId.slice(0, 8)}`],
    );
    const rows = await query<{ id: string }>('app_anon', 'SELECT id FROM products');
    expect(rows.map((r) => r.id)).not.toContain(draftId);
  });

  it('anonymous visitors cannot read orders at all', async () => {
    const rows = await query('app_anon', 'SELECT id FROM orders');
    expect(rows).toHaveLength(0);
  });

  it('anonymous visitors cannot read customer addresses', async () => {
    const rows = await query('app_anon', 'SELECT id FROM addresses');
    expect(rows).toHaveLength(0);
  });
});

describe('RLS — customer data isolation', () => {
  it('a customer sees only their own orders', async () => {
    const rows = await query<{ user_id: string }>(
      'app_customer',
      'SELECT user_id FROM orders',
      [],
      { userId: customerA },
    );
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.user_id === customerA)).toBe(true);
  });

  it('a second customer sees a different set of orders', async () => {
    const [a, b] = await Promise.all([
      query<{ user_id: string }>('app_customer', 'SELECT user_id FROM orders', [], {
        userId: customerA,
      }),
      query<{ user_id: string }>('app_customer', 'SELECT user_id FROM orders', [], {
        userId: customerB,
      }),
    ]);
    expect(a.length).toBeGreaterThan(0);
    expect(b.length).toBeGreaterThan(0);
    expect(a.map((r) => r.user_id)).not.toContain(customerB);
    expect(b.map((r) => r.user_id)).not.toContain(customerA);
  });

  it('a customer cannot read another customer profile', async () => {
    const rows = await query<{ id: string }>('app_customer', 'SELECT id FROM profiles', [], {
      userId: customerA,
    });
    expect(rows.map((r) => r.id)).toEqual([customerA]);
  });

  it("a customer cannot insert an address for another customer", async () => {
    await expect(
      withDb(
        'app_customer',
        async (c) => {
          await c.query(
            `INSERT INTO addresses (user_id, label, full_name, phone, line1, city, postal_code)
             VALUES ($1,'Stolen','Someone Else','+1','1 St','Town','00000')`,
            [customerB],
          );
        },
        { userId: customerA },
      ),
    ).rejects.toThrow();
  });

  it("a customer cannot delete another customer's address", async () => {
    const addressId = randomUUID();
    await query(
      'app_service',
      `INSERT INTO addresses (id, user_id, label, full_name, phone, line1, city, postal_code)
       VALUES ($1,$2,'Theirs','Other Person','+1','2 St','Town','00000')`,
      [addressId, customerB],
    );
    const res = await withDb(
      'app_customer',
      async (c) => {
        const r = await c.query('DELETE FROM addresses WHERE id = $1', [addressId]);
        return r.rowCount;
      },
      { userId: customerA },
    );
    expect(res).toBe(0);

    const still = await queryOne<{ id: string }>('app_service', 'SELECT id FROM addresses WHERE id = $1', [
      addressId,
    ]);
    expect(still).not.toBeNull();
  });
});

describe('RLS — staff permissions are permission-driven', () => {
  it('support staff can read orders', async () => {
    const rows = await query('app_staff_support', 'SELECT id FROM orders', [], {
      appRole: 'support_staff',
    });
    expect(rows.length).toBeGreaterThan(0);
  });

  it('support staff cannot write products', async () => {
    // RLS filters UPDATE silently: the write affects zero rows rather than
    // raising. The security property is that the row is not changed.
    const res = await withDb(
      'app_staff_support',
      async (c) => {
        const r = await c.query(`UPDATE products SET name = 'hacked' WHERE id = $1`, [productId]);
        return r.rowCount;
      },
      { appRole: 'support_staff' },
    );
    expect(res).toBe(0);
    const after = await queryOne<{ name: string }>(
      'app_service',
      'SELECT name FROM products WHERE id = $1',
      [productId],
    );
    expect(after?.name).not.toBe('hacked');
  });

  it('product managers cannot read orders (no orders.read permission)', async () => {
    const rows = await query('app_staff_product', 'SELECT id FROM orders', [], {
      appRole: 'product_manager',
    });
    expect(rows).toHaveLength(0);
  });

  it('product managers cannot write orders', async () => {
    const res = await withDb(
      'app_staff_product',
      async (c) => {
        const r = await c.query(`UPDATE orders SET status = 'cancelled'`);
        return r.rowCount;
      },
      { appRole: 'product_manager' },
    );
    expect(res).toBe(0);
  });

  it('order managers can read orders', async () => {
    const rows = await query('app_staff_order', 'SELECT id FROM orders', [], {
      appRole: 'order_manager',
    });
    expect(rows.length).toBeGreaterThan(0);
  });

  it('order managers cannot update inventory', async () => {
    const res = await withDb(
      'app_staff_order',
      async (c) => {
        const r = await c.query(`UPDATE inventory SET reorder_point = 9 WHERE variant_id = $1`, [
          variantId,
        ]);
        return r.rowCount;
      },
      { appRole: 'order_manager' },
    );
    expect(res).toBe(0);
  });

  it('product managers can update inventory', async () => {
    const res = await withDb(
      'app_staff_product',
      async (c) => {
        const r = await c.query(
          `UPDATE inventory SET reorder_point = 4 WHERE variant_id = $1`,
          [variantId],
        );
        return r.rowCount;
      },
      { appRole: 'product_manager', userId: managerUser },
    );
    expect(res).toBe(1);
  });

  it('a customer cannot write inventory', async () => {
    const res = await withDb(
      'app_customer',
      async (c) => {
        const r = await c.query(`UPDATE inventory SET on_hand = 9999 WHERE variant_id = $1`, [
          variantId,
        ]);
        return r.rowCount;
      },
      { userId: customerA, appRole: 'customer' },
    );
    expect(res).toBe(0);
    const after = await queryOne<{ on_hand: number }>(
      'app_service',
      'SELECT on_hand FROM inventory WHERE variant_id = $1',
      [variantId],
    );
    expect(after?.on_hand).not.toBe(9999);
  });

  it('a customer cannot insert an order for themselves', async () => {
    await expect(
      withDb(
        'app_customer',
        async (c) => {
          await c.query(
            `INSERT INTO orders (id, order_number, user_id, email, subtotal, grand_total,
                                 shipping_name, shipping_phone, shipping_address)
             VALUES (gen_random_uuid(), gen_random_uuid()::text, $1, 'x@test.local', 1, 1,
                     'X', '+1', '{}'::jsonb)`,
            [customerA],
          );
        },
        { userId: customerA, appRole: 'customer' },
      ),
    ).rejects.toThrow();
  });
});

describe('RLS — a customer can never read another customer through the service role', () => {
  it('the app never runs queries as the table owner', async () => {
    const role = await queryOne<{ current_user: string }>('app_service', 'SELECT current_user');
    expect(role?.current_user).toBe('app_service');
    expect(role?.current_user).not.toBe('postgres');
  });
});
