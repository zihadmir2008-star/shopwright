# The payment adapter

The adapter is the seam between the checkout and whichever provider took the
money. Business logic never learns which provider it is talking to.

## What is here

| File | Purpose |
|---|---|
| `types.ts` | The provider-neutral contract: `PaymentProvider`, the statuses, the error codes, the webhook event |
| `service.ts` | The rules that hold whichever provider is in use: idempotency, ordering, amount matching, the capture-once rule |
| `fake.ts` | The **test-mode** provider. Offline, deterministic, and drivable into every branch a real provider has |
| `live.ts` | The live provider. It refuses to run without credentials, and nothing in this repository configures it |
| `signature.ts` | The webhook signature scheme: `t=<unix>,v1=<hex hmac>` over `<timestamp>.<raw body>` |
| `store.ts` | The payment ledger: payments, captures and events. The in-memory implementation is what the tests use |

## The contract in one paragraph

A provider creates a payment, verifies a webhook, refunds, and reports status.
Everything else — whether the amount matches the order, whether a webhook is a
replay, whether a late event would move the order backwards — is decided in
`service.ts` and is the same for every provider. That is the point: a second
provider must not be a second set of rules.

## Running it in test mode

The fake provider is the test mode. It never opens a socket, never reads a
credential and never moves money.

```ts
const provider = new FakePaymentProvider({ secret: 'test-secret', now: () => 1_800_000_000 });
const service = new PaymentService({
  provider,
  store: new InMemoryPaymentStore(),
  orders: createOrderPaymentPort(new InMemoryOrderStore()),
  clock: () => new Date(1_800_000_000 * 1000),
  ids: sequenceIds('pay'),
});
```

Drive it:

```ts
// succeed
provider.setOutcome({ kind: 'succeed' });

// a provider failure, retriable
provider.setOutcome({
  kind: 'error',
  code: 'provider_unavailable',
  message: 'The provider is not answering.',
  retriable: true,
});

// a signed webhook you can deliver — and deliver twice
const webhook = provider.buildWebhook({
  eventId: 'evt_1',
  type: 'payment.succeeded',
  providerReference: 'fake_ref_0001',
  amountMinor: 25_000,
  currency: 'USD',
});
await service.handleWebhook(webhook);
await service.handleWebhook(webhook);   // duplicate — applied once
```

The cases the reference suite drives, all of them in
`showcase/reference-store/tests/payments.test.ts`:

| Case | What the server must do |
|---|---|
| Success | Exactly one capture, for exactly the amount and currency; the order is marked paid |
| Provider failure | No payment record, no capture, and the error says whether it is retriable |
| Duplicate webhook | Applied once. The second delivery is recorded as a duplicate and nothing moves |
| Out-of-order webhook | A late success after a refund is refused; the order keeps the state it had |
| Amount mismatch | Refused and recorded. The capture never happens and the order is not paid |
| Forged signature | Refused. The signature does not verify, so nothing is applied at all |

## Live mode

`live.ts` is a **stub**. It refuses to send when it is not configured, and this
repository does not configure it.

> **No live payment was made from this repository.** No provider account was
> opened, no sandbox key was issued and no real or sandbox charge was
> processed. The adapter, the webhook verification, the idempotency rules and
> the ordering rules are specified and unit-tested; the provider's own API is
> unconfirmed against the live service.

To make it real, replace the body of `live.ts` with the provider's SDK calls
and implement `createPayment`, `verifyWebhook`, `refund` and `getStatus`.
Nothing in `service.ts` changes.

## Regional gateways and cash on delivery

bKash, Nagad, SSLCommerz and cash on delivery each settle differently, and
each needs its own server-side verification. The steps, and the caveat that has
to travel with them, are in
[`docs/payment-gateways.md`](../../../../docs/payment-gateways.md) and in
`shopwright/references/payment-integration.md` §12.

The short version: the browser never tells you a payment succeeded. Every one
of these methods is confirmed by a server-to-server call your server makes, and
none of them is **verified against the live service** here.
