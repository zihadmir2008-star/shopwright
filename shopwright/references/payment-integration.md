# Payment Integration

Payments are where a mistake becomes a customer's money problem. This document
specifies the architecture that stays correct when you add a second provider, a second
currency, or a retry.

> **Provider specifics are deliberately not hardcoded.** Endpoints, field names,
> signatures and settlement rules change. Read each provider's **current official
> documentation** before implementing an adapter, and verify in the provider's
> sandbox. The adapter interface, the state machine, idempotency and the webhook
> contract below are provider-independent and are the part that matters.

---

## 1. Architecture: adapters, not vendor logic

Business logic must not know which provider processed a payment.

```
Checkout service          →  PaymentProvider interface  →  Stripe / bKash / SSLCommerz / COD
      ↑                            ↑
      │                            └── provider adapter (one folder each)
      └── computes the amount, chooses a provider, records the result
```

```ts
// src/server/payments/types.ts
export type PaymentMethod = 'card' | 'mobile_wallet' | 'bank_transfer' | 'cod';

export interface CreatePaymentInput {
  orderId: string;
  amount: number;             // minor units
  currency: string;           // ISO 4217
  method: PaymentMethod;
  customer: {
    email: string;
    name?: string;
    phone?: string;
  };
  idempotencyKey: string;
  returnUrl: string;
  cancelUrl: string;
  metadata?: Record<string, string>;
}

export interface CreatePaymentResult {
  provider: string;
  providerReference: string;  // the provider's intent/session id
  status: PaymentStatus;
  /** Where the browser should be sent to complete the payment. */
  redirectUrl?: string;
  /** Present for providers that return inline details (e.g. a mobile number). */
  instructions?: string;
}

export interface VerifyWebhookInput {
  headers: Headers;
  rawBody: string;
}

export interface ProviderEvent {
  provider: string;
  eventId: string;            // unique per provider event — used for replay protection
  type: string;               // 'payment.succeeded', 'payment.failed', ...
  providerReference: string;
  amount?: number;
  currency?: string;
  raw: unknown;
}

export interface PaymentProvider {
  readonly name: string;
  readonly supportedMethods: readonly PaymentMethod[];

  createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult>;
  verifyWebhook(input: VerifyWebhookInput): Promise<ProviderEvent>;
  refund(providerReference: string, amount: number, reason?: string): Promise<{ refundReference: string }>;
  getStatus(providerReference: string): Promise<{ status: PaymentStatus; raw: unknown }>;
}
```

### 1.1 Registry

```ts
// src/server/payments/registry.ts
import 'server-only';
import type { PaymentProvider } from './types';
import { stripeProvider } from './stripe';
import { codProvider } from './cod';

const providers = new Map<string, PaymentProvider>(
  [stripeProvider, codProvider].map((p) => [p.name, p])
);

export function getProvider(name: string): PaymentProvider {
  const provider = providers.get(name);
  if (!provider) throw new Error(`Unknown payment provider: ${name}`);
  return provider;
}

export function availableProviders(): PaymentProvider[] {
  return [...providers.values()];
}
```

### 1.2 Choosing a provider

| Provider | Strong fit | Notes |
|---|---|---|
| Stripe | International cards, wallets, subscriptions | Widest documentation; hosted checkout keeps card data off your server |
| SSLCommerz | Bangladesh cards, mobile banking, internet banking | Domestic gateway; local settlement |
| bKash | Bangladesh mobile wallet | Popular consumer wallet; often used for low-value orders |
| Nagad | Bangladesh mobile wallet | Same shape as bKash |
| Razorpay | India | Cards, UPI, wallets |
| PayPal | International, buyer-side accounts | Good for cross-border; higher fees |
| Cash on Delivery | Cash-on-delivery markets | No card handling; shifts risk to fulfilment and reconciliation |

Rules:

1. **Default to a hosted checkout page or the provider's hosted fields.** Card data
   must never touch your server.
2. **Offer at least two methods** where the audience expects it (for example card +
   mobile wallet, or card + COD).
3. **COD is a business decision, not a technical one.** It raises return rates and
   needs a collection workflow and an order state that says "cash due".
4. **Keep every adapter behind the interface.** Switching provider must mean adding a
   file, not rewriting the checkout.

---

## 2. The payment state machine

```
                        ┌──────────────┐
                        │  initiated   │  order + payment rows created
                        └──────┬───────┘
                               │ provider session created
                        ┌──────▼───────┐
                        │   pending    │  waiting for the user or the provider
                        └──────┬───────┘
                ┌──────────────┼──────────────┐
         ┌──────▼──────┐ ┌─────▼──────┐ ┌─────▼──────┐
         │requires_    │ │ authorized │ │  failed    │
         │action       │ └─────┬──────┘ └────────────┘
         └──────┬──────┘       │ capture
                │              │
                └──────┬───────┘
                       ▼
                ┌─────────────┐   refund    ┌──────────────────┐
                │  captured   │────────────▶│ partially_refunded│
                │  ( = paid ) │             └──────────────────┘
                └──────┬──────┘                        │
                       │            full refund        │
                       ├───────────────────────────────▶┌──────────┐
                       ▼                                │ refunded │
                ┌─────────────┐                        └──────────┘
                │  disputed   │
                └─────────────┘
```

Transitions and their side effects:

| From → To | Trigger | Side effects |
|---|---|---|
| initiated → pending | Provider session created | Record provider reference |
| pending → requires_action | Provider requires 3DS / OTP | Return the redirect to the browser |
| pending → authorized | Provider authorized | None yet — funds not captured |
| authorized → captured | Capture or auto-capture | Mark the order paid, trigger fulfilment |
| pending → failed | Provider reported failure | Release stock reservation, notify the customer |
| any → cancelled | Timeout or user cancellation | Release the reservation |
| captured → partially_refunded | Partial refund | Update the order's refund totals |
| captured → refunded | Full refund | Restore stock if the policy says so |
| captured → disputed | Chargeback opened | Flag the order for manual review |

**Rules:**

- Only the **server** advances the state. The browser may request a payment; it may
  never declare one successful.
- A transition that is not in this table is a bug. Enforce it with a guard:

```ts
const ALLOWED: Record<PaymentStatus, PaymentStatus[]> = {
  initiated: ['pending', 'cancelled', 'failed'],
  pending: ['requires_action', 'authorized', 'captured', 'failed', 'cancelled'],
  requires_action: ['authorized', 'captured', 'failed', 'cancelled'],
  authorized: ['captured', 'failed', 'cancelled'],
  captured: ['partially_refunded', 'refunded', 'disputed'],
  partially_refunded: ['refunded', 'disputed'],
  failed: [],
  cancelled: [],
  refunded: [],
  disputed: ['refunded'],
};

export function assertTransition(from: PaymentStatus, to: PaymentStatus): void {
  if (!ALLOWED[from]?.includes(to)) {
    throw new Error(`Illegal payment transition: ${from} → ${to}`);
  }
}
```

- Record every transition in `payment_events` with the provider's event id.

---

## 3. Data model

```sql
create table payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders (id) on delete cascade,
  provider text not null,
  provider_reference text,
  method payment_method not null,
  status payment_status not null default 'initiated',
  amount bigint not null,
  currency char(3) not null,
  idempotency_key text unique,
  error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payments_amount_positive check (amount > 0)
);

create unique index payments_provider_ref_key
  on payments (provider, provider_reference)
  where provider_reference is not null;

create table payment_events (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references payments (id) on delete cascade,
  from_status payment_status,
  to_status payment_status not null,
  provider_event_id text not null,
  raw_payload jsonb,
  created_at timestamptz not null default now(),
  unique (provider_event_id)   -- replay protection
);
```

`unique (provider_event_id)` is what makes webhook handling idempotent: a replayed
event fails the insert and the handler returns early.

---

## 4. Checkout flow

The order is created **first**, from server-computed totals. The payment is then
created for exactly that amount.

```ts
// src/server/services/checkout.ts
export async function startCheckout(input: CheckoutInput) {
  const order = await placeOrder({
    items: input.items,
    shippingAddress: input.shippingAddress,
    shippingMethod: input.shippingMethod,
    couponCode: input.couponCode,
    idempotencyKey: input.idempotencyKey,   // from the client, stable per attempt
  });

  const provider = getProvider(input.provider);
  const method = provider.supportedMethods.includes(input.method) ? input.method : 'cod';

  const result = await provider.createPayment({
    orderId: order.id,
    amount: order.total_amount,        // ← from the database, never from the client
    currency: order.currency,
    method,
    customer: {
      email: input.email,
      phone: input.phone,
    },
    idempotencyKey: `${input.idempotencyKey}:${order.id}`,
    returnUrl: `${siteUrl}/orders/${order.id}/confirmation`,
    cancelUrl: `${siteUrl}/checkout?cancelled=1`,
    metadata: { orderId: order.id },
  });

  await db.from('payments').insert({
    order_id: order.id,
    provider: provider.name,
    provider_reference: result.providerReference,
    method,
    status: result.status,
    amount: order.total_amount,
    currency: order.currency,
    idempotency_key: `${input.idempotencyKey}:${order.id}`,
  });

  return { orderId: order.id, redirectUrl: result.redirectUrl, instructions: result.instructions };
}
```

### 4.1 The amount is never client-supplied

This is the rule. The browser sends *what the customer wants to buy*. The server
computes the price, the discount, the shipping and the tax, and the payment is
created for that amount. A tampered payload changes nothing, because the payload's
amount field is not read.

Add a belt-and-braces check inside the provider adapter:

```ts
const expected = await getOrderTotal(orderId);
if (expected !== input.amount) {
  throw new Error('Payment amount does not match the order.');
}
```

### 4.2 Idempotency keys

- Generate a key **client-side** when the user starts the checkout, and reuse it for
  retries of that same attempt.
- Store it on the order (`orders.idempotency_key`) and on the payment.
- `placeOrder` returns the existing order if the key has been seen — so a double
  click or a refresh cannot create two orders.
- Pass the key to the provider as its idempotency key, so a network retry does not
  create two payment intents.

```ts
// The browser generates this once per checkout attempt.
const idempotencyKey = crypto.randomUUID();
```

---

## 5. Webhooks

### 5.1 The route

```ts
// app/api/webhooks/[provider]/route.ts
import { headers } from 'next/headers';
import { getProvider } from '@/server/payments/registry';
import { processProviderEvent } from '@/server/payments/process-event';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ provider: string }> }
) {
  const { provider: providerName } = await params;

  // The RAW body is required for signature verification.
  const rawBody = await request.text();
  const headerList = await headers();

  const provider = getProvider(providerName);

  let event;
  try {
    event = await provider.verifyWebhook({
      headers: headerList,
      rawBody,
    });
  } catch {
    // Do not reveal the reason — it helps an attacker.
    return new Response('invalid signature', { status: 400 });
  }

  await processProviderEvent(event);

  return new Response('ok', { status: 200 });
}
```

### 5.2 Signature verification

Each provider uses its own scheme, but the shape is the same: compute an HMAC over
the raw body with the webhook secret, compare in constant time, and reject on
mismatch.

```ts
// src/server/payments/stripe.ts
import { createHmac, timingSafeEqual } from 'node:crypto';

function verifyStripeSignature(rawBody: string, signatureHeader: string, secret: string): boolean {
  const parts = signatureHeader.split(',');
  const timestamp = parts.find((p) => p.startsWith('t='))?.slice(2);
  const signature = parts.find((p) => p.startsWith('v1='))?.slice(3);

  if (!timestamp || !signature) return false;

  // Reject stale timestamps to limit replay.
  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(age) || age > 300) return false;

  const expected = createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody}`, 'utf8')
    .digest('hex');

  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signature, 'utf8');

  return a.length === b.length && timingSafeEqual(a, b);
}
```

> The provider's exact header format and signing payload differ. **Verify it in the
> provider's current documentation** and confirm with a real sandbox webhook
> delivery. Getting this wrong means either rejecting valid payments or accepting
> forged ones.

### 5.3 Idempotent processing

```ts
export async function processProviderEvent(event: ProviderEvent) {
  // 1. Replay protection: the unique constraint makes the insert the arbiter.
  const { error } = await db.from('payment_events').insert({
    payment_id: paymentIdFor(event),   // resolve first
    from_status: current?.status ?? null,
    to_status: nextStatusFor(event),
    provider_event_id: event.eventId,
    raw_payload: event.raw,
  });

  if (error?.code === '23505') {
    // Already processed — this is a duplicate delivery. Acknowledge and stop.
    return { duplicate: true };
  }
  if (error) throw error;

  // 2. Apply the state transition inside a transaction, with the guard.
  await db.transaction(async (tx) => {
    const payment = await lockPayment(tx, paymentIdFor(event));
    assertTransition(payment.status, nextStatusFor(event));
    // ...update payment, update order, release stock, enqueue the fulfilment email
  });

  return { duplicate: false };
}
```

**Always return `200` for an event you have already processed.** Returning an error
makes the provider retry forever.

### 5.4 Never trust the browser's "payment succeeded"

The browser is redirected back from the provider with a success flag in the URL. That
flag is **advisory only**. The order becomes paid when the webhook arrives, or when
the server queries the provider's API directly:

```ts
// The return URL handler reconciles rather than trusting the query string.
export async function confirmPayment(orderId: string) {
  const payment = await getLatestPayment(orderId);
  const provider = getProvider(payment.provider);

  // Ask the provider directly.
  const status = await provider.getStatus(payment.provider_reference!);

  if (status.status === 'captured') {
    await markPaymentCaptured(payment.id, status.raw);
  }

  return { status: status.status };
}
```

Some providers have no reliable webhooks for certain methods. For those, reconcile on
a schedule (a cron job that polls unsettled payments) **and** on the return visit.

---

## 6. Refunds

```ts
export async function refundOrder(orderId: string, amountMinor: number, actorId: string) {
  return db.transaction(async (tx) => {
    // 1. Authorize (done by the caller before this function).
    const payment = await tx.from('payments').select('*').eq('order_id', orderId).single();

    // 2. Never refund more than was captured.
    const { data: refunds } = await tx.from('refunds').select('amount').eq('payment_id', payment.id);
    const refunded = (refunds ?? []).reduce((sum, r) => sum + r.amount, 0);

    if (refunded + amountMinor > payment.amount) {
      throw new Error('Refund exceeds the captured amount.');
    }

    // 3. Record the intent BEFORE calling the provider, so a crash leaves a trace.
    const { data: refund } = await tx.from('refunds').insert({
      payment_id: payment.id,
      order_id: orderId,
      amount: amountMinor,
      currency: payment.currency,
      status: 'pending',
      created_by: actorId,
    }).select().single();

    // 4. Call the provider outside the transaction where possible.
    const provider = getProvider(payment.provider);
    const result = await provider.refund(payment.provider_reference!, amountMinor);

    await tx.from('refunds').update({
      status: 'succeeded',
      provider_reference: result.refundReference,
    }).eq('id', refund.id);

    // 5. Update the payment and order statuses.
    const totalRefunded = refunded + amountMinor;
    const fullyRefunded = totalRefunded >= payment.amount;

    await tx.from('payments').update({
      status: fullyRefunded ? 'refunded' : 'partially_refunded',
    }).eq('id', payment.id);

    // 6. Audit it.
    await tx.from('audit_logs').insert({
      actor_id: actorId,
      action: 'order.refund',
      entity_type: 'order',
      entity_id: orderId,
      metadata: { amount: amountMinor, provider: payment.provider },
    });

    return refund;
  });
}
```

**Never call the provider inside an open database transaction** if you can avoid it —
it holds locks while waiting on the network. If you must, keep the timeout short and
reconcile afterwards.

### 6.1 Cash on delivery

COD has no provider. The adapter does one thing: mark the payment as
`pending` with method `cod`, and the order moves to `confirmed` with "cash due".

- Do not capture payment on delivery without a collection record.
- Add a `collected_at` and `collected_by` to the order when the staff member collects.
- Reconcile COD collection against the shift report.

---

## 7. PCI obligations

| Rule | Detail |
|---|---|
| **Never store PAN or CVV.** Not in the database, not in logs, not in analytics |
| Use hosted checkout pages or the provider's hosted fields | The card number never touches your server, which keeps you in SAQ-A scope |
| If you must render card fields yourself | Use the provider's client-side component, and you move into SAQ-D scope — with correspondingly heavier obligations |
| You may record | The provider's reference, the amount, the currency, the status, a brand code, and `last4` **only if the provider gives it to you for display** |
| Never log | Full card numbers, CVV, track data, or full provider responses containing them |
| Tokenize | The provider's token/reference is the only identifier you keep |
| Do not log the full webhook payload without filtering | Providers often include partial PAN — redact before storing |

A one-line summary: **the less card data that touches your systems, the smaller your
compliance burden.**

---

## 8. Sandbox and live modes

1. **Operate in test mode until real credentials are explicitly configured.**
2. **Never fabricate credentials** and never claim an integration is live.
3. Keep the mode explicit in configuration and surface it in the admin UI:

```ts
export const paymentMode = env.STRIPE_SECRET_KEY?.startsWith('sk_live_')
  ? 'live'
  : 'test';
```

4. A test-mode key must be impossible to mistake for a live key — label the checkout
   visibly in development.
5. Before going live, run the **live-readiness checklist** below.

---

## 9. Test plan

Write these as automated tests where possible.

| Scenario | Expected |
|---|---|
| Successful payment | Webhook verified → status `captured` → order marked paid → fulfilment triggered |
| Declined card | Status `failed` → reservation released → customer shown a clear message |
| Invalid webhook signature | `400`, no state change, event logged |
| Replayed webhook (same event id) | Second delivery is a no-op; the order is not credited twice |
| Amount mismatch | The server's computed total wins; a tampered client total changes nothing |
| Duplicate checkout click | One order, one payment (idempotency key) |
| Provider timeout | Retry with backoff; the idempotency key prevents a duplicate intent |
| Webhook arrives before the return page | The webhook wins; the return page just reconciles |
| Refund exceeding the captured amount | Rejected with a clear error |
| Partial then full refund | Status moves `captured` → `partially_refunded` → `refunded` |
| Unauthenticated webhook POST | `401`/`400` — the endpoint is public but rejects unsigned calls |
| COD order | No provider call; order confirmed with "cash due"; collection recorded |

```ts
// tests/integration/payments.test.ts
it('rejects a tampered amount', async () => {
  const { error } = await startCheckout({
    items: [{ variantId, quantity: 1 }],
    amount: 1,                  // ← the client claims it costs 1
    idempotencyKey: 'test-1',
  });

  // The order total comes from the database, not from `amount`.
  expect(order.total_amount).toBe(99000);
});
```

---

## 10. Live-readiness checklist

- [ ] Live keys configured **and** the provider's dashboard shows the account is
      enabled for live transactions.
- [ ] Webhook endpoint registered in the provider's dashboard, pointing at the
      production URL, with the production secret.
- [ ] Webhook signature verification tested with a real delivery from the provider's
      test tooling.
- [ ] Replay protection verified (the same event id twice is processed once).
- [ ] Return URL and cancel URL point at the production domain.
- [ ] Amount validation tested with a tampered client payload.
- [ ] Refund flow tested end to end with a real (small) live transaction.
- [ ] Reconciliation job scheduled for unsettled payments.
- [ ] No card data in the database, in logs, or in error reports.
- [ ] Admin refund action is behind `orders.refund` and writes an audit log.
- [ ] Payment failures surface a helpful message without leaking provider internals.
- [ ] Currency, tax and rounding confirmed against the provider's expectations.

---

## 11. Reporting honestly

If you implemented a Stripe adapter but never ran a real transaction, say:

> "Stripe adapter implemented and unit-tested against the sandbox. The webhook
> signature path was verified with a simulated payload; no live transaction has been
> processed because no production credentials were available."

Do **not** say "payments are integrated and working".

## 12. Regional gateways and cash on delivery

The gateways in section 1.2 that are regional — **bKash**, **Nagad**,
**SSLCommerz** — and **cash on delivery** do not all settle the same way, and
the difference matters for how a merchant proves that money arrived.

The rule that applies to all of them: **the browser never tells you that a
payment succeeded.** The customer is redirected back to your site with a flag in
the URL, and that flag is attacker-controlled. Every one of these methods is
verified by a **server-to-server call your server makes**, and the result of
that call — not the redirect — is what moves the order.

### 12.1 The server-side verification steps

| Method | How the customer pays | How the server verifies | What to check in the response |
|---|---|---|---|
| **bKash** | Redirect to a bKash page | The merchant calls bKash's payment-status endpoint from the server with the `paymentID`, the app key and the app secret | `status` is a success status, the amount equals the order total, the `paymentID` matches the one issued, and the merchant invoice number matches the order |
| **Nagad** | Redirect to a Nagad page | The merchant calls Nagad's status endpoint from the server with the payment reference and the credentials | the status is a success status, the amount equals the order total, and the reference matches the one issued |
| **SSLCommerz** | Redirect to a hosted page | The merchant calls SSLCommerz's validation API from the server with the `val_id`, the store id and the store password | the transaction status is valid, the amount and currency equal the order total, and the transaction id is not one already applied |
| **Cash on delivery** | Nothing — the customer pays the courier | No provider call. The order state machine and the collection record are the verification | the order is `confirmed` with "cash due"; it may only become `paid` when a collection record exists with `collected_at` and `collected_by` |

Four rules that apply to every row:

1. **The verification call goes out from the server**, with the merchant secret
   in the request body. Never from the browser, and never with the secret in a
   `NEXT_PUBLIC_` variable.
2. **The amount is compared to the order total**, not to a number the
   browser sent. A response whose amount differs from the order is refused and
   recorded, exactly like a webhook with the wrong amount.
3. **The provider's own id is stored against the payment**, and the order
   records that id. Without it, a duplicate callback cannot be detected.
4. **The transition is idempotent.** A second verification of the same
   payment reference must not move the order twice and must not create a
   second capture.

### 12.2 The caveat that has to be written down

For any of these three gateways, a guide written from the provider's published
contract is **not verified against the live service**. It has to say so, in
those words, in the completion report:

> **Not verified against the live service.** The adapter for this gateway was
> written from the provider's published contract and exercised in test mode
> only. No sandbox account was opened and no live or sandbox API call was
> made, so the request shape, the response shape, the signature scheme and the
> settlement behaviour are all unconfirmed against the real service.

The same sentence applies to **cash on delivery**: the state machine and the
collection record can be implemented and tested, but no cash was collected and
no courier was involved, so the collection workflow and the return rate are
unverified.

### 12.3 What "test mode" means for these gateways

A test-mode adapter for a regional gateway is a **fake provider**: it takes the
same input, produces the same output shape, and lets the checkout, the
idempotency rules and the order state machine be tested without an account.
The reference implementation of exactly that shape lives in
`showcase/reference-store/src/lib/payment/` — a `fake` provider that can be
driven into a success, a provider failure, a duplicate callback, an
out-of-order callback and an amount mismatch, and a `live` provider that
refuses to run without credentials.

A fake provider proves **your** code. It proves nothing about the gateway. Say
both things.

Related: `references/ecommerce-blueprint.md` (checkout flow),
`references/database-design.md` (orders, payments, refunds schema),
`references/backend-architecture.md` (service layer, idempotency),
`references/application-security.md` (payment security controls),
`references/admin-dashboard-blueprint.md` (order and refund management),
`templates/security-checklist.md` (the pre-ship checklist).
