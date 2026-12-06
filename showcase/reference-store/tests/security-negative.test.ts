import { describe, it, expect } from 'vitest';

import {
  checkout,
  CheckoutError,
  InMemoryCouponStore,
  InMemoryVariantStore,
  type VariantRecord,
} from '../src/lib/checkout';
import { readOrderForCustomer, readOrderForStaff, InMemoryOrderStore } from '../src/lib/orders';
import { sequenceIds } from '../src/lib/runtime';
import {
  consumeResetToken,
  hashResetToken,
  InMemoryResetTokenStore,
  issueResetToken,
} from '../src/lib/reset-token';
import { FakePaymentProvider } from '../src/lib/payment/fake';
import { PaymentService } from '../src/lib/payment/service';
import { InMemoryPaymentStore } from '../src/lib/payment/store';
import { createOrderPaymentPort } from '../src/lib/orders';

/**
 * The dangerous cases, proved refused.
 *
 * Every test in this file is a negative test: it asserts that something an
 * attacker would try is **refused**. A suite of these is what makes the claim
 * "the security gate is enforced" mean more than "the code reads correctly".
 *
 * The rules are enforced in plain, injectable server modules, so these tests
 * need no database, no network and no browser.
 */

const NOW = new Date('2026-06-01T12:00:00.000Z');

const VARIANT: VariantRecord = {
  variantId: 'CW-1',
  sku: 'CW-1',
  productName: 'Card wallet',
  unitPriceMinor: 12_000,
  stock: 10,
  active: true,
};

function makeDeps(overrides: {
  variants?: InMemoryVariantStore;
  coupons?: InMemoryCouponStore;
  orders?: InMemoryOrderStore;
} = {}) {
  const variants = overrides.variants ?? new InMemoryVariantStore([VARIANT]);
  const coupons = overrides.coupons ?? new InMemoryCouponStore();
  const orders = overrides.orders ?? new InMemoryOrderStore();

  return {
    variants,
    coupons,
    orders,
    pricing: {
      currency: 'USD',
      taxMode: 'exclusive' as const,
      taxRateBps: 2000,
      shippingFlatMinor: 900,
      freeShippingThresholdMinor: 0,
    },
    clock: () => NOW,
    ids: sequenceIds('order'),
  };
}

const REQUEST = {
  lines: [{ variantId: 'CW-1', quantity: 1 }],
  idempotencyKey: 'checkout_1',
  customer: { id: 'cus_1', email: 'buyer@example.test' },
  currency: 'USD',
};

describe('a tampered price at checkout is refused', () => {
  it('rejects a client total that is not the server total', async () => {
    const deps = makeDeps();

    await expect(
      checkout(deps, { ...REQUEST, clientTotalMinor: 1 }),
    ).rejects.toMatchObject({ code: 'tampered_total' });
  });

  it('never uses the price the browser sent', async () => {
    const deps = makeDeps();

    // The client says the wallet costs 1 cent.
    const { order } = await checkout(deps, {
      ...REQUEST,
      lines: [{ variantId: 'CW-1', quantity: 1, unitPriceMinor: 1 }],
    });

    // The server prices it from the catalogue.
    expect(order.lines[0].unitPriceMinor).toBe(12_000);
    expect(order.lines[0].lineTotalMinor).toBe(12_000);
  });

  it('leaves no order behind when the total is refused', async () => {
    const deps = makeDeps();

    await expect(checkout(deps, { ...REQUEST, clientTotalMinor: 1 })).rejects.toThrow(CheckoutError);
    expect(deps.orders.listAll()).toHaveLength(0);
  });
});

describe('a negative quantity is refused', () => {
  it('rejects a negative quantity', async () => {
    const deps = makeDeps();
    await expect(
      checkout(deps, { ...REQUEST, lines: [{ variantId: 'CW-1', quantity: -2 }] }),
    ).rejects.toMatchObject({ code: 'invalid_quantity' });
  });

  it('rejects a zero quantity', async () => {
    const deps = makeDeps();
    await expect(
      checkout(deps, { ...REQUEST, lines: [{ variantId: 'CW-1', quantity: 0 }] }),
    ).rejects.toMatchObject({ code: 'invalid_quantity' });
  });

  it('rejects a fractional quantity', async () => {
    const deps = makeDeps();
    await expect(
      checkout(deps, { ...REQUEST, lines: [{ variantId: 'CW-1', quantity: 1.5 }] }),
    ).rejects.toMatchObject({ code: 'invalid_quantity' });
  });

  it('does not take the stock it refused to sell', async () => {
    const deps = makeDeps();
    await expect(
      checkout(deps, { ...REQUEST, lines: [{ variantId: 'CW-1', quantity: -2 }] }),
    ).rejects.toThrow();
    expect(deps.variants.stockOf('CW-1')).toBe(10);
  });
});

describe('a coupon cannot be replayed', () => {
  function singleUseCoupon() {
    return new InMemoryCouponStore([
      {
        code: 'WELCOME10',
        kind: 'percent',
        value: 10,
        maxRedemptions: 1,
        redeemedCount: 0,
        redeemedBy: [],
        active: true,
      },
    ]);
  }

  it('refuses the second redemption of a single-use coupon', async () => {
    const coupons = singleUseCoupon();
    const deps = makeDeps({ coupons });

    await checkout(deps, { ...REQUEST, couponCode: 'WELCOME10', idempotencyKey: 'checkout_1' });

    await expect(
      checkout(deps, { ...REQUEST, couponCode: 'WELCOME10', idempotencyKey: 'checkout_2' }),
    ).rejects.toMatchObject({ code: 'coupon_already_redeemed' });
  });

  it('applies the discount exactly once', async () => {
    const coupons = singleUseCoupon();
    const deps = makeDeps({ coupons });

    const { order } = await checkout(deps, {
      ...REQUEST,
      couponCode: 'WELCOME10',
      idempotencyKey: 'checkout_1',
    });

    expect(order.discountMinor).toBe(1_200);
    expect(coupons.find('WELCOME10')?.redeemedBy).toHaveLength(1);
  });

  it('refuses a coupon that has expired', async () => {
    const coupons = new InMemoryCouponStore([
      {
        code: 'OLD',
        kind: 'percent',
        value: 10,
        redeemedCount: 0,
        redeemedBy: [],
        active: true,
        expiresAt: '2026-01-01T00:00:00.000Z',
      },
    ]);
    const deps = makeDeps({ coupons });

    const { order } = await checkout(deps, {
      ...REQUEST,
      couponCode: 'OLD',
      idempotencyKey: 'checkout_1',
    });

    expect(order.discountMinor).toBe(0);
    expect(order.couponCode).toBeNull();
  });
});

describe('two checkouts cannot both take the last item', () => {
  it('lets exactly one of them succeed', async () => {
    const deps = makeDeps();
    // One left.
    (deps.variants as InMemoryVariantStore).reserveStock('CW-1', 9);

    const results = await Promise.allSettled([
      checkout(deps, { ...REQUEST, idempotencyKey: 'checkout_a' }),
      checkout(deps, { ...REQUEST, idempotencyKey: 'checkout_b' }),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toMatchObject({ code: 'out_of_stock' });
  });

  it('never lets the stock go negative', async () => {
    const deps = makeDeps();
    (deps.variants as InMemoryVariantStore).reserveStock('CW-1', 9);

    await Promise.allSettled([
      checkout(deps, { ...REQUEST, idempotencyKey: 'checkout_a' }),
      checkout(deps, { ...REQUEST, idempotencyKey: 'checkout_b' }),
    ]);

    expect(deps.variants.stockOf('CW-1')).toBe(0);
  });
});

describe('one customer cannot read another customer order', () => {
  it('refuses customer B reading customer A order', async () => {
    const deps = makeDeps();
    const { order } = await checkout(deps, REQUEST);

    const result = readOrderForCustomer(deps.orders, order.id, 'cus_somebody_else');

    expect(result.ok).toBe(false);
    expect(result).toMatchObject({ reason: 'forbidden' });
  });

  it('lets the customer who placed it read it', async () => {
    const deps = makeDeps();
    const { order } = await checkout(deps, REQUEST);

    const result = readOrderForCustomer(deps.orders, order.id, 'cus_1');

    expect(result.ok).toBe(true);
  });
});

describe('a product manager cannot read orders', () => {
  it('refuses the order surface', async () => {
    const deps = makeDeps();
    const { order } = await checkout(deps, REQUEST);

    const result = readOrderForStaff(deps.orders, order.id, 'product_manager');

    expect(result.ok).toBe(false);
    expect(result).toMatchObject({ reason: 'forbidden' });
  });

  it('still refuses a product manager an order that does not exist, the same way', async () => {
    const deps = makeDeps();

    const result = readOrderForStaff(deps.orders, 'order_9999', 'product_manager');

    expect(result.ok).toBe(false);
    expect(result).toMatchObject({ reason: 'forbidden' });
  });

  it('lets the order manager read it', async () => {
    const deps = makeDeps();
    const { order } = await checkout(deps, REQUEST);

    expect(readOrderForStaff(deps.orders, order.id, 'order_manager').ok).toBe(true);
  });
});

describe('a reset token cannot be used twice', () => {
  const SECRET = 'test-secret-not-a-real-credential';

  it('accepts the token the first time', () => {
    const store = new InMemoryResetTokenStore();
    const deps = { store, secret: SECRET };
    const { token } = issueResetToken(deps, 'cus_1', NOW);

    const result = consumeResetToken(deps, token, NOW);

    expect(result).toEqual({ ok: true, userId: 'cus_1' });
  });

  it('refuses the second use of the same token', () => {
    const store = new InMemoryResetTokenStore();
    const deps = { store, secret: SECRET };
    const { token } = issueResetToken(deps, 'cus_1', NOW);

    consumeResetToken(deps, token, NOW);
    const second = consumeResetToken(deps, token, NOW);

    expect(second).toEqual({ ok: false, reason: 'already_used' });
  });

  it('refuses an unknown token', () => {
    const store = new InMemoryResetTokenStore();
    const deps = { store, secret: SECRET };
    issueResetToken(deps, 'cus_1', NOW);

    expect(consumeResetToken(deps, 'a-token-nobody-issued', NOW)).toEqual({
      ok: false,
      reason: 'unknown_token',
    });
  });

  it('refuses an expired token', () => {
    const store = new InMemoryResetTokenStore();
    const deps = { store, secret: SECRET, ttlMs: 1000 };
    const { token } = issueResetToken(deps, 'cus_1', NOW);

    const later = new Date(NOW.getTime() + 5000);
    expect(consumeResetToken(deps, token, later)).toEqual({ ok: false, reason: 'expired' });
  });

  it('stores only the hash of the token', () => {
    const store = new InMemoryResetTokenStore();
    const deps = { store, secret: SECRET };
    const { token } = issueResetToken(deps, 'cus_1', NOW);

    // The store can find the token by its hash, and what it holds is the
    // hash — never the token that was emailed.
    const stored = store.findByHash(hashResetToken(token, SECRET));
    expect(stored).toBeDefined();
    expect(stored?.tokenHash).toBe(hashResetToken(token, SECRET));
    expect(stored?.tokenHash).not.toContain(token);
  });
});

describe('a forged webhook signature is refused', () => {
  it('rejects a webhook whose body was changed after it was signed', async () => {
    const payments = new InMemoryPaymentStore();
    const orders = new InMemoryOrderStore();
    const provider = new FakePaymentProvider({ secret: 'the-real-secret', now: () => 1_800_000_000 });

    const service = new PaymentService({
      provider,
      store: payments,
      orders: createOrderPaymentPort(orders),
      clock: () => new Date(1_800_000_000 * 1000),
      ids: sequenceIds('pay'),
    });

    const signed = provider.buildWebhook({
      eventId: 'evt_forged',
      type: 'payment.succeeded',
      providerReference: 'fake_ref_0001',
      amountMinor: 100,
      currency: 'USD',
    });

    // The attacker takes a valid webhook and changes the amount in it.
    const forged = {
      ...signed,
      rawBody: signed.rawBody.replace('"amount":100', '"amount":999999'),
    };

    await expect(service.handleWebhook(forged)).rejects.toMatchObject({
      code: 'invalid_signature',
    });
    expect(payments.listCaptures()).toHaveLength(0);
  });

  it('rejects a webhook signed with the wrong secret', async () => {
    const payments = new InMemoryPaymentStore();
    const orders = new InMemoryOrderStore();
    const provider = new FakePaymentProvider({ secret: 'the-real-secret', now: () => 1_800_000_000 });

    const service = new PaymentService({
      provider,
      store: payments,
      orders: createOrderPaymentPort(orders),
      clock: () => new Date(1_800_000_000 * 1000),
      ids: sequenceIds('pay'),
    });

    const attacker = new FakePaymentProvider({ secret: 'the-wrong-secret', now: () => 1_800_000_000 });
    const forged = attacker.buildWebhook({
      eventId: 'evt_forged',
      type: 'payment.succeeded',
      providerReference: 'fake_ref_0001',
      amountMinor: 100,
      currency: 'USD',
    });

    await expect(service.handleWebhook(forged)).rejects.toMatchObject({
      code: 'invalid_signature',
    });
  });

  it('rejects a webhook with no signature at all', async () => {
    const payments = new InMemoryPaymentStore();
    const orders = new InMemoryOrderStore();
    const provider = new FakePaymentProvider({ secret: 'the-real-secret', now: () => 1_800_000_000 });

    const service = new PaymentService({
      provider,
      store: payments,
      orders: createOrderPaymentPort(orders),
      clock: () => new Date(1_800_000_000 * 1000),
      ids: sequenceIds('pay'),
    });

    await expect(
      service.handleWebhook({ headers: {}, rawBody: '{"id":"evt_x","type":"payment.succeeded"}' }),
    ).rejects.toMatchObject({ code: 'invalid_signature' });
  });
});
