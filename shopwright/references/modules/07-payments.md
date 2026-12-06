# Module 07 — Payments

Card data must never touch this application. Everything else in this module is about
being certain that a payment happened, that it happened once, and that it happened
for the right amount.

## Scope

**In scope.** The provider-agnostic adapter interface, hosted checkout, the webhook
contract, signature verification, idempotency, the regional gateway adapters, cash on
delivery, and the states a payment moves through.

**Out of scope.** The order record (module 06) and the invoice (module 17). This
module produces the payment status that the order state machine consumes.

**The invariant.** An order is paid when a signature-verified webhook says the
provider captured the money — never when the browser came back with a success URL.

## Data model

### `payments`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | Primary key |
| `order_id` | uuid | References `orders` |
| `provider` | text | Not null. `stripe`, `bkash`, `sslcommerz`, `cod`, and so on |
| `provider_reference` | text | Not null. The provider's own identifier. Unique with `provider` |
| `amount_minor` | bigint | Not null. The amount that was captured |
| `currency` | text | Not null |
| `status` | `payment_status` | `pending`, `authorized`, `captured`, `failed`, `refunded`, `partially_refunded` |
| `method` | text | Nullable. `card`, `wallet`, `bank_transfer`, `cash_on_delivery` |
| `captured_at` | timestamptz | Nullable |
| `created_at` | timestamptz | Not null, default now |

The row holds a provider reference and an amount. It never holds a card number, a
card expiry, a security code, or a full bank account number.

### `payment_events`

The append-only webhook ledger.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | Primary key |
| `payment_id` | uuid | Nullable. Null for an event about an unknown payment |
| `provider` | text | Not null |
| `provider_event_id` | text | **Unique.** The provider's event identifier |
| `type` | text | Not null. The event type |
| `payload` | jsonb | Not null. The raw body, for replay and audit |
| `signature_valid` | boolean | Not null. Whether the signature verified |
| `received_at` | timestamptz | Not null, default now |

The unique constraint on `provider_event_id` is what makes webhook handling
idempotent: a replayed delivery hits the constraint and is ignored.

## Routes

| Route | Method | Purpose |
|---|---|---|
| `/api/payments/session` | POST | Creates a checkout session with the provider and returns its URL |
| `/api/payments/webhook/[provider]` | POST | The webhook. Signature-verified, idempotent, out-of-order tolerant |
| `/checkout/return` | GET | Where the browser lands after a hosted checkout. Displays status; never grants it |
| `/api/payments/[id]/refund` | POST | Admin-only. Refunds, with a reason |
| `/admin/payments` | GET | Admin listing |

## The adapter interface

One interface, many providers. The rest of the application never learns which
provider it is talking to.

```ts
interface PaymentProvider {
  readonly name: string;
  createCheckoutSession(input: CheckoutSessionInput): Promise<CheckoutSession>;
  capture(reference: string, amountMinor: number): Promise<CaptureResult>;
  refund(reference: string, amountMinor: number, reason: string): Promise<RefundResult>;
  verifyWebhook(rawBody: string, headers: Headers): WebhookVerification;
  parseWebhook(rawBody: string): NormalisedPaymentEvent;
}
```

`NormalisedPaymentEvent` is the provider-independent shape the rest of the system
consumes:

```ts
interface NormalisedPaymentEvent {
  providerEventId: string;
  type: 'payment.succeeded' | 'payment.failed' | 'payment.refunded' | 'charge.refunded';
  providerReference: string;
  amountMinor: number;
  currency: string;
  occurredAt: string;
}
```

### The webhook contract

Every provider handler does the same five things, in this order:

1. **Read the raw body.** The signature is computed over the exact bytes. Parsing
   and re-serialising changes them and breaks verification.
2. **Verify the signature** with the provider's algorithm and the shared secret.
   A payload that does not verify is recorded with `signature_valid = false` and
   rejected.
3. **Check the timestamp** against a tolerance window. A payload older than the
   window is a replay and is rejected.
4. **Insert the event** by `provider_event_id`. A conflict means the event has
   already been handled, and the handler returns success without acting again.
5. **Apply the effect** in a transaction, then return a success status.

**Out-of-order events.** A refund may arrive before the capture. The handler
compares the event's amount against what has already been applied and takes the
smaller of the two, rather than assuming an order.

### Provider adapters

| Provider | Model | Notes |
|---|---|---|
| Stripe-style hosted checkout | The browser is redirected to the provider's page | The reference implementation. Hosted fields only. No card data on this origin |
| Regional wallet | Hosted page or a redirect, then a webhook | bKash, Nagad and similar wallets: the customer approves on the provider's page |
| SSLCommerz-style gateway | Redirect, then a webhook | A bank or card gateway with a session identifier |
| Cash on delivery | No provider | Needs a confirmation step, a maximum order value, and a rule that blocks it for some zones |

**Cash on delivery needs three rules**, or it becomes an order-fraud hole: a maximum
order value, a per-customer open-order limit, and a zone restriction.

## UI states

| State | Behaviour |
|---|---|
| Paying | The customer is on the provider's page. This application shows a pending state |
| Paid | The webhook has confirmed it. The confirmation page says so |
| Failed | The reason is stated generically to the customer and specifically in the log |
| Cancelled | The customer abandoned the hosted page. The order stays retryable |
| Pending review | The provider says the payment is under review. The order is `pending_payment` |
| Refunded | The refund succeeded. The order moves to `refunded` |
| Webhook rejected | The signature did not verify. Nothing changes; the attempt is logged |

## Security requirements

- **PCI scope reduction.** Only hosted fields or a hosted checkout. Card data never
  reaches a form on this origin, never enters a log, and never enters an error
  report. State the scope reduction in the completion report rather than claiming
  full compliance.
- **Webhook signature verification** over the raw body, with the secret held in the
  environment and never in the repository.
- **Timestamp tolerance** so an old, replayed payload is refused.
- **Idempotency keys** on every provider call that can be retried, so a network
  timeout does not become a second charge.
- **The amount is checked.** The amount in the webhook is compared with the order's
  expected amount. A mismatch is a failure, not a success.
- **The currency is checked.** A webhook in a different currency from the order is
  rejected.
- **The order identity is checked.** The webhook must reference the order it claims
  to pay. A provider reference that maps to no order is recorded and ignored.
- **A browser redirect is not proof.** The return route reads the order and shows
  whatever the server believes. It never sets an order to paid.
- **Payment secrets are per-environment** and never exposed to the browser.

## Acceptance tests

1. A webhook with a valid signature updates the order; a webhook with an invalid
   signature changes nothing and is recorded as invalid.
2. A webhook signed over a modified body is rejected.
3. The same webhook delivered twice produces one `payment_events` row and one
   transition.
4. A webhook whose amount does not match the order leaves the order unpaid.
5. A webhook whose currency does not match the order leaves the order unpaid.
6. A webhook for an unknown provider reference changes nothing.
7. A webhook that arrives twice, with the second one older, does not reduce the
   captured amount below zero.
8. A webhook outside the timestamp tolerance is rejected.
9. The return route alone cannot move an order to paid.
10. No card number, expiry or security code appears in any log line, database row,
   error report or analytics event.
11. A timeout and retry of a capture call produces one charge, not two.

## Do not

- Do not put a card field on your own origin.
- Do not trust a redirect, a query parameter or a client-side confirmation.
- Do not verify a webhook after parsing and re-serialising the body.
- Do not act on a webhook before the idempotency check.
- Do not mark an order paid without a matching, verified amount and currency.
- Do not log the raw webhook body when it may contain a card-adjacent field.
- Do not store the provider secret in the repository or in a public environment
  variable.
- Do not allow cash on delivery without a maximum order value and a per-customer
  limit.
