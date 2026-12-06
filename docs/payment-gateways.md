# Regional gateways and cash on delivery

The card path is the obvious one. Three regional gateways and cash on delivery
each settle differently, and the difference decides **how a merchant proves that
money arrived**.

This document states the server-side verification steps for each, and the
caveat that has to travel with every one of them.

---

## The rule that applies to all of them

**The browser never tells you that a payment succeeded.**

The customer is redirected back to your site with a flag in the URL — `?success=true`,
a session variable, a query parameter. That flag is attacker-controlled. The
order moves when your **server** confirms the payment, and not before.

For the three gateways below, that confirmation is a **server-to-server call
your server makes**. For cash on delivery there is no provider, and the
confirmation is the collection record.

---

## bKash

**How the customer pays.** The server creates a payment with the app key, the
app secret, the amount and a merchant invoice number, and redirects the
customer to the page bKash returns.

**How the server verifies.** The merchant calls bKash's payment-status
endpoint from the server, with the `paymentID` that was issued, the app key and
the app secret. The common bKash integration does not push a webhook for every
payment; the status query is the verification.

**What to check in the response.**

- the status is a success status
- the amount equals the order total — not a number the browser sent
- the `paymentID` matches the one the server issued
- the merchant invoice number matches the order

**What to store.** The `paymentID`, against the payment. Without it a repeated
callback cannot be detected.

---

## Nagad

**How the customer pays.** The same shape as bKash: the server creates a
charge, the customer is redirected, and the merchant settles it afterwards.

**How the server verifies.** The merchant calls Nagad's status endpoint from
the server with the payment reference and the credentials.

**What to check in the response.**

- the status is a success status
- the amount equals the order total
- the reference matches the one the server issued

---

## SSLCommerz

**How the customer pays.** The server creates a session with the store id and
the store password, and redirects the customer to the hosted page SSLCommerz
returns.

**How the server verifies.** The merchant calls SSLCommerz's validation API
from the server with the `val_id`, the store id and the store password. The
call returns the transaction status, the amount, the currency and the
transaction id.

**What to check in the response.**

- the transaction status is valid
- the amount and the currency equal the order total
- the transaction id has not already been applied to another order

---

## Cash on delivery

**How the customer pays.** Nothing happens at checkout. The courier takes the
money.

**How the server verifies.** There is no provider call. The verification is the
order state machine and the collection record:

- the order is created `pending` and moves to `confirmed` with "cash due"
- it may only become `paid` when a collection record exists, carrying
  `collected_at` and `collected_by`
- the collection is reconciled against the shift report

**What to check.** A state transition to `paid` with no collection record must
be refused. That refusal is the control.

---

## The caveat

For any of these three gateways, a guide written from the provider's published
contract is **not verified against the live service**, and the completion report
has to say so in those words:

> **Not verified against the live service.** The adapter for this gateway was
> written from the provider's published contract and exercised in test mode
> only. No sandbox account was opened and no live or sandbox API call was
> made, so the request shape, the response shape, the signature scheme and the
> settlement behaviour are all unconfirmed against the real service.

The same sentence applies to **cash on delivery**: the state machine and the
collection record can be implemented and tested, but no cash was collected and
no courier was involved, so the collection workflow and the return rate are
unverified.

---

## What this repository actually proves

| Method | Implemented | Exercised in test mode | Called against the live service |
|---|---|---|---|
| Card (provider-agnostic adapter) | Yes | Yes — 15 tests | **No** |
| bKash | Adapter guide only | No | **No** |
| Nagad | Adapter guide only | No | **No** |
| SSLCommerz | Adapter guide only | No | **No** |
| Cash on delivery | State machine only | Yes — the `cod` method is in the payment contract | **No** |

The card adapter's test-mode provider is real, runnable code:
[`showcase/reference-store/src/lib/payment/`](../showcase/reference-store/src/lib/payment/README.md).
It proves **our** code — the idempotency rules, the ordering rules, the amount
check, the signature check. It proves **nothing** about any provider's API,
because no provider API was called.

The generic guidance lives in
[`shopwright/references/payment-integration.md`](../shopwright/references/payment-integration.md)
§12.
