import { describe, it, expect } from 'vitest';

import { FakePaymentProvider } from '../src/lib/payment/fake';
import { PaymentService } from '../src/lib/payment/service';
import { InMemoryPaymentStore } from '../src/lib/payment/store';
import { PaymentError } from '../src/lib/payment/types';
import { createOrderPaymentPort, InMemoryOrderStore, type Order } from '../src/lib/orders';
import { sequenceIds } from '../src/lib/runtime';

/**
 * The payment adapter, in test mode.
 *
 * The fake provider never opens a socket and never moves money. What it does
 * is let a test drive every branch a real provider has — a success, a provider
 * failure, a replayed webhook, a webhook that arrives late, and a webhook that
 * carries the wrong amount — and then observe exactly what the server did
 * about it.
 *
 * No live provider call is made anywhere in this file. The live provider is
 * not exercised, and that limitation is stated in `src/lib/payment/README.md`
 * and in the repository's validation record.
 */

const SECRET = 'test-secret-not-a-real-credential';
const NOW_SECONDS = 1_800_000_000;
const ORDER_TOTAL = 25_000;

function makeOrder(overrides: Partial<Order> = {}): Order {
  const now = new Date(NOW_SECONDS * 1000).toISOString();
  return {
    id: 'order_0001',
    orderNumber: 'SW-000001',
    customerId: 'cus_1',
    email: 'buyer@example.test',
    status: 'pending',
    lines: [
      {
        variantId: 'CW-1',
        sku: 'CW-1',
        productName: 'Card wallet',
        quantity: 1,
        unitPriceMinor: ORDER_TOTAL,
        lineTotalMinor: ORDER_TOTAL,
      },
    ],
    subtotalMinor: ORDER_TOTAL,
    discountMinor: 0,
    shippingMinor: 0,
    taxMinor: 0,
    totalMinor: ORDER_TOTAL,
    currency: 'USD',
    couponCode: null,
    idempotencyKey: 'checkout_1',
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function setup() {
  const payments = new InMemoryPaymentStore();
  const orders = new InMemoryOrderStore();
  const order = makeOrder();
  orders.insert(order);

  const provider = new FakePaymentProvider({
    secret: SECRET,
    now: () => NOW_SECONDS,
  });

  const service = new PaymentService({
    provider,
    store: payments,
    orders: createOrderPaymentPort(orders),
    clock: () => new Date(NOW_SECONDS * 1000),
    ids: sequenceIds('pay'),
  });

  return { payments, orders, order, provider, service };
}

async function createPayment(service: PaymentService, overrides: Record<string, unknown> = {}) {
  return service.createPayment({
    orderId: 'order_0001',
    amountMinor: ORDER_TOTAL,
    currency: 'USD',
    method: 'card',
    customer: { email: 'buyer@example.test' },
    idempotencyKey: 'checkout_1',
    ...overrides,
  });
}

describe('a successful payment', () => {
  it('creates one payment for the order total', async () => {
    const { service, payments } = setup();

    const result = await createPayment(service);

    expect(result.provider).toBe('fake');
    expect(result.status).toBe('pending');
    expect(payments.listPayments()).toHaveLength(1);
    expect(payments.listPayments()[0].amountMinor).toBe(ORDER_TOTAL);
    expect(payments.listPayments()[0].currency).toBe('USD');
  });

  it('captures exactly once, for exactly the amount and currency', async () => {
    const { service, payments, provider, orders } = setup();
    const created = await createPayment(service);

    const webhook = provider.buildWebhook({
      eventId: 'evt_1',
      type: 'payment.succeeded',
      providerReference: created.providerReference,
      amountMinor: ORDER_TOTAL,
      currency: 'USD',
    });

    const outcome = await service.handleWebhook(webhook);

    expect(outcome).toEqual({
      outcome: 'applied',
      eventId: 'evt_1',
      paymentId: payments.listPayments()[0].id,
      status: 'captured',
    });

    const captures = payments.listCaptures();
    expect(captures).toHaveLength(1);
    expect(captures[0].amountMinor).toBe(ORDER_TOTAL);
    expect(captures[0].currency).toBe('USD');

    expect(orders.findById('order_0001')?.status).toBe('paid');
  });

  it('never creates a second payment for the same checkout attempt', async () => {
    const { service, payments } = setup();
    const first = await createPayment(service);
    const second = await createPayment(service);

    expect(second.providerReference).toBe(first.providerReference);
    expect(payments.listPayments()).toHaveLength(1);
  });

  it('refuses a payment for an order that does not exist', async () => {
    const { service } = setup();
    await expect(createPayment(service, { orderId: 'order_9999' })).rejects.toThrow(
      /No order was found/,
    );
  });

  it('gives each payment its own id', async () => {
    const { service, payments, orders } = setup();
    orders.insert(
      makeOrder({ id: 'order_0002', orderNumber: 'SW-000002', idempotencyKey: 'checkout_2' }),
    );

    await createPayment(service, { orderId: 'order_0001', idempotencyKey: 'checkout_1' });
    await createPayment(service, { orderId: 'order_0002', idempotencyKey: 'checkout_2' });

    const ids = payments.listPayments().map((payment) => payment.id);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
  });
});

describe('a provider failure', () => {
  it('records no payment and no capture', async () => {
    const { service, payments, provider } = setup();

    provider.setOutcome({
      kind: 'error',
      code: 'provider_unavailable',
      message: 'The provider is not answering.',
      retriable: true,
    });

    await expect(createPayment(service)).rejects.toThrow(PaymentError);
    expect(payments.listPayments()).toHaveLength(0);
    expect(payments.listCaptures()).toHaveLength(0);
  });

  it('is reported as retriable, so the caller retries rather than failing the customer', async () => {
    const { service, provider } = setup();

    provider.setOutcome({
      kind: 'error',
      code: 'provider_unavailable',
      message: 'The provider is not answering.',
      retriable: true,
    });

    await expect(createPayment(service)).rejects.toMatchObject({
      code: 'provider_unavailable',
      retriable: true,
    });
  });

  it('reports a decline as not retriable', async () => {
    const { service, provider } = setup();

    provider.setOutcome({
      kind: 'error',
      code: 'provider_declined',
      message: 'The card was declined.',
      retriable: false,
    });

    await expect(createPayment(service)).rejects.toMatchObject({
      code: 'provider_declined',
      retriable: false,
    });
  });
});

describe('a duplicate webhook', () => {
  it('is applied exactly once', async () => {
    const { service, payments, provider } = setup();
    const created = await createPayment(service);

    const webhook = provider.buildWebhook({
      eventId: 'evt_duplicate',
      type: 'payment.succeeded',
      providerReference: created.providerReference,
      amountMinor: ORDER_TOTAL,
      currency: 'USD',
    });

    const first = await service.handleWebhook(webhook);
    const second = await service.handleWebhook(webhook);

    expect(first.outcome).toBe('applied');
    expect(second.outcome).toBe('duplicate');
    expect(payments.listCaptures()).toHaveLength(1);
  });

  it('takes the money once, not twice', async () => {
    const { service, payments, provider } = setup();
    const created = await createPayment(service);

    const webhook = provider.buildWebhook({
      eventId: 'evt_duplicate',
      type: 'payment.succeeded',
      providerReference: created.providerReference,
      amountMinor: ORDER_TOTAL,
      currency: 'USD',
    });

    await service.handleWebhook(webhook);
    await service.handleWebhook(webhook);

    const captured = payments.listPayments()[0].capturedMinor;
    expect(captured).toBe(ORDER_TOTAL);
  });
});

describe('an out-of-order webhook', () => {
  it('does not move a refunded order back to captured', async () => {
    const { service, payments, orders, provider } = setup();
    const created = await createPayment(service);

    // The money arrives.
    await service.handleWebhook(
      provider.buildWebhook({
        eventId: 'evt_success',
        type: 'payment.succeeded',
        providerReference: created.providerReference,
        amountMinor: ORDER_TOTAL,
        currency: 'USD',
      }),
    );

    // Then it is refunded.
    await service.handleWebhook(
      provider.buildWebhook({
        eventId: 'evt_refund',
        type: 'payment.refunded',
        providerReference: created.providerReference,
        amountMinor: ORDER_TOTAL,
        currency: 'USD',
      }),
    );

    expect(orders.findById('order_0001')?.status).toBe('refunded');

    // A late success arrives, out of order. It must not undo the refund.
    const late = await service.handleWebhook(
      provider.buildWebhook({
        eventId: 'evt_late_success',
        type: 'payment.succeeded',
        providerReference: created.providerReference,
        amountMinor: ORDER_TOTAL,
        currency: 'USD',
      }),
    );

    expect(late.outcome).toBe('ignored');
    expect(late).toMatchObject({ reason: 'illegal_transition' });
    expect(payments.listPayments()[0].status).toBe('refunded');
    expect(orders.findById('order_0001')?.status).toBe('refunded');
    expect(payments.listCaptures()).toHaveLength(1);
  });

  it('ignores an event it does not recognise instead of guessing', async () => {
    const { service, payments, provider } = setup();
    const created = await createPayment(service);

    const outcome = await service.handleWebhook(
      provider.buildWebhook({
        eventId: 'evt_unknown',
        type: 'payment.something_new',
        providerReference: created.providerReference,
        amountMinor: ORDER_TOTAL,
        currency: 'USD',
      }),
    );

    expect(outcome.outcome).toBe('ignored');
    expect(payments.listCaptures()).toHaveLength(0);
  });
});

describe('a webhook whose amount does not match', () => {
  it('is refused, and the order is not paid', async () => {
    const { service, payments, orders, provider } = setup();
    const created = await createPayment(service);

    const outcome = await service.handleWebhook(
      provider.buildWebhook({
        eventId: 'evt_wrong_amount',
        type: 'payment.succeeded',
        providerReference: created.providerReference,
        amountMinor: 99,
        currency: 'USD',
      }),
    );

    expect(outcome.outcome).toBe('rejected');
    expect(outcome).toMatchObject({ reason: 'amount_mismatch' });
    expect(payments.listCaptures()).toHaveLength(0);
    expect(orders.findById('order_0001')?.status).toBe('pending');
  });

  it('is recorded, so the refusal is visible rather than silent', async () => {
    const { service, payments, provider } = setup();
    const created = await createPayment(service);

    await service.handleWebhook(
      provider.buildWebhook({
        eventId: 'evt_wrong_amount',
        type: 'payment.succeeded',
        providerReference: created.providerReference,
        amountMinor: 99,
        currency: 'USD',
      }),
    );

    const event = payments.findEvent('evt_wrong_amount');
    expect(event?.outcome).toBe('rejected');
    expect(event?.reason).toBe('amount_mismatch');
    expect(event?.amountMinor).toBe(99);
  });

  it('refuses a payment whose amount does not match the order', async () => {
    const { service } = setup();
    await expect(createPayment(service, { amountMinor: 1 })).rejects.toMatchObject({
      code: 'amount_mismatch',
    });
  });
});
