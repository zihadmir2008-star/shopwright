import type { Clock, IdGenerator } from '../runtime';
import type { PaymentCapture, PaymentEventRecord, PaymentRecord, PaymentStore } from './store';
import {
  PaymentError,
  type CreatePaymentResult,
  type OrderPaymentPort,
  type PaymentMethod,
  type PaymentProvider,
  type PaymentStatus,
  type ProviderEvent,
} from './types';

/**
 * The payment service.
 *
 * Everything that must be true regardless of which provider took the money
 * lives here:
 *
 * - a payment is created for the order's server-computed total, never for a
 *   number the browser sent;
 * - a provider event is applied at most once, even when the provider
 *   delivers it twice;
 * - a late event never moves an order backwards;
 * - an event whose amount does not match the order is refused and recorded.
 *
 * The service is given its store, its clock, its id generator and its
 * provider, so every one of those rules can be exercised without a database
 * and without a network.
 */

/**
 * The legal moves.
 *
 * A transition that is not in this table is a bug, not a branch to handle.
 */
export const ALLOWED_TRANSITIONS: Readonly<Record<PaymentStatus, readonly PaymentStatus[]>> = {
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

/** True when a payment may move from one status to another. */
export function isTransitionAllowed(from: PaymentStatus, to: PaymentStatus): boolean {
  return (ALLOWED_TRANSITIONS[from] ?? []).includes(to);
}

/**
 * The status a provider event asks for.
 *
 * `payment.succeeded` and `payment.captured` both mean "the money is taken".
 * Anything the server does not recognise is ignored rather than guessed at.
 */
const EVENT_STATUS: Readonly<Record<string, PaymentStatus>> = {
  'payment.pending': 'pending',
  'payment.authorized': 'authorized',
  'payment.succeeded': 'captured',
  'payment.captured': 'captured',
  'payment.failed': 'failed',
  'payment.cancelled': 'cancelled',
  'payment.refunded': 'refunded',
  'payment.disputed': 'disputed',
};

/** The status an event type asks for, or null when the type is not known. */
export function statusForEventType(type: string): PaymentStatus | null {
  return EVENT_STATUS[type] ?? null;
}

export type PaymentServiceDeps = {
  provider: PaymentProvider;
  store: PaymentStore;
  orders: OrderPaymentPort;
  clock: Clock;
  ids: IdGenerator;
};

/** What the server did with a provider event. */
export type WebhookOutcome =
  | { outcome: 'applied'; eventId: string; paymentId: string; status: PaymentStatus }
  | { outcome: 'duplicate'; eventId: string; paymentId: string | null }
  | { outcome: 'ignored'; eventId: string; paymentId: string; reason: string }
  | { outcome: 'rejected'; eventId: string; paymentId: string | null; reason: string };

export type CreatePaymentArgs = {
  orderId: string;
  amountMinor: number;
  currency: string;
  method: PaymentMethod;
  customer: { email: string; name?: string };
  idempotencyKey: string;
  metadata?: Record<string, string>;
};

export class PaymentService {
  constructor(private readonly deps: PaymentServiceDeps) {}

  /**
   * Create the payment for an order.
   *
   * The amount is checked against the order before the provider is called, so
   * a tampered amount never reaches the provider at all. The same idempotency
   * key always returns the same payment, so a double click or a retry cannot
   * create two charges.
   */
  async createPayment(args: CreatePaymentArgs): Promise<CreatePaymentResult> {
    const { store, orders, clock, ids, provider } = this.deps;

    const existing = store.findByIdempotencyKey(args.idempotencyKey);
    if (existing) {
      return {
        provider: existing.provider,
        providerReference: existing.providerReference,
        status: existing.status,
      };
    }

    if (!Number.isInteger(args.amountMinor) || args.amountMinor <= 0) {
      throw new PaymentError(
        'invalid_request',
        'A payment amount must be a positive whole number of minor units.',
        { retriable: false },
      );
    }

    const order = orders.getOrderAmount(args.orderId);
    if (!order) {
      throw new PaymentError('unknown_payment', `No order was found for "${args.orderId}".`, {
        retriable: false,
      });
    }

    if (order.amountMinor !== args.amountMinor || order.currency !== args.currency) {
      throw new PaymentError(
        'amount_mismatch',
        'The payment amount does not match the order total.',
        {
          retriable: false,
          details: {
            orderAmountMinor: order.amountMinor,
            requestedAmountMinor: args.amountMinor,
            orderCurrency: order.currency,
            requestedCurrency: args.currency,
          },
        },
      );
    }

    // The provider may throw. When it does, no payment record is written and
    // no capture happens — the order is untouched and the caller may retry.
    const result = await provider.createPayment({
      orderId: args.orderId,
      amountMinor: args.amountMinor,
      currency: args.currency,
      method: args.method,
      customer: args.customer,
      idempotencyKey: args.idempotencyKey,
      ...(args.metadata === undefined ? {} : { metadata: args.metadata }),
    });

    const now = clock().toISOString();
    const record: PaymentRecord = {
      id: ids(),
      orderId: args.orderId,
      provider: result.provider,
      providerReference: result.providerReference,
      method: args.method,
      status: result.status,
      amountMinor: args.amountMinor,
      currency: args.currency,
      idempotencyKey: args.idempotencyKey,
      capturedMinor: 0,
      refundedMinor: 0,
      createdAt: now,
      updatedAt: now,
    };
    store.insert(record);

    return result;
  }

  /**
   * Handle one provider event.
   *
   * The order of the checks is the whole point:
   *
   * 1. the signature is verified by the provider before anything else;
   * 2. an event id that has already been seen is a duplicate and stops here;
   * 3. an event whose amount is not the order's amount is refused;
   * 4. a move that the state machine does not allow is ignored, so a late
   *    event cannot move the order backwards;
   * 5. only then is the order moved forward.
   */
  async handleWebhook(input: {
    headers: Record<string, string>;
    rawBody: string;
  }): Promise<WebhookOutcome> {
    const { store, provider, orders, clock, ids } = this.deps;

    let event: ProviderEvent;
    try {
      event = await provider.verifyWebhook(input);
    } catch (error) {
      if (error instanceof PaymentError) throw error;
      throw new PaymentError('invalid_signature', 'The webhook could not be verified.', {
        retriable: false,
      });
    }

    // Replay protection. The provider delivered an event the server has
    // already applied, so it is acknowledged and nothing changes.
    const seen = store.findEvent(event.eventId);
    if (seen) {
      return { outcome: 'duplicate', eventId: event.eventId, paymentId: seen.paymentId };
    }

    const payment = store.findByProviderReference(event.providerReference);
    if (!payment) {
      this.record(store, {
        eventId: event.eventId,
        paymentId: null,
        type: event.type,
        fromStatus: null,
        toStatus: null,
        outcome: 'rejected',
        reason: 'unknown_payment',
        amountMinor: event.amountMinor ?? null,
        createdAt: clock().toISOString(),
      });
      return { outcome: 'rejected', eventId: event.eventId, paymentId: null, reason: 'unknown_payment' };
    }

    // The amount on the webhook is checked against the amount the payment was
    // created for. A mismatch is refused and recorded, never applied.
    if (event.amountMinor !== undefined && event.amountMinor !== payment.amountMinor) {
      this.record(store, {
        eventId: event.eventId,
        paymentId: payment.id,
        type: event.type,
        fromStatus: payment.status,
        toStatus: null,
        outcome: 'rejected',
        reason: 'amount_mismatch',
        amountMinor: event.amountMinor,
        createdAt: clock().toISOString(),
      });
      return {
        outcome: 'rejected',
        eventId: event.eventId,
        paymentId: payment.id,
        reason: 'amount_mismatch',
      };
    }

    if (event.currency !== undefined && event.currency !== payment.currency) {
      this.record(store, {
        eventId: event.eventId,
        paymentId: payment.id,
        type: event.type,
        fromStatus: payment.status,
        toStatus: null,
        outcome: 'rejected',
        reason: 'currency_mismatch',
        amountMinor: event.amountMinor ?? null,
        createdAt: clock().toISOString(),
      });
      return {
        outcome: 'rejected',
        eventId: event.eventId,
        paymentId: payment.id,
        reason: 'currency_mismatch',
      };
    }

    const target = statusForEventType(event.type);
    if (!target) {
      this.record(store, {
        eventId: event.eventId,
        paymentId: payment.id,
        type: event.type,
        fromStatus: payment.status,
        toStatus: null,
        outcome: 'ignored',
        reason: 'unknown_event_type',
        amountMinor: event.amountMinor ?? null,
        createdAt: clock().toISOString(),
      });
      return {
        outcome: 'ignored',
        eventId: event.eventId,
        paymentId: payment.id,
        reason: 'unknown_event_type',
      };
    }

    // The payment is already in the state the event asks for. Applying it
    // again would be a second capture of the same money.
    if (target === payment.status) {
      this.record(store, {
        eventId: event.eventId,
        paymentId: payment.id,
        type: event.type,
        fromStatus: payment.status,
        toStatus: target,
        outcome: 'ignored',
        reason: 'already_in_state',
        amountMinor: event.amountMinor ?? null,
        createdAt: clock().toISOString(),
      });
      return {
        outcome: 'ignored',
        eventId: event.eventId,
        paymentId: payment.id,
        reason: 'already_in_state',
      };
    }

    // A late event — a `payment.succeeded` that arrives after the order was
    // captured and refunded, say — would move the order backwards. It is
    // refused, and the order keeps the state it already had.
    if (!isTransitionAllowed(payment.status, target)) {
      this.record(store, {
        eventId: event.eventId,
        paymentId: payment.id,
        type: event.type,
        fromStatus: payment.status,
        toStatus: target,
        outcome: 'ignored',
        reason: 'illegal_transition',
        amountMinor: event.amountMinor ?? null,
        createdAt: clock().toISOString(),
      });
      return {
        outcome: 'ignored',
        eventId: event.eventId,
        paymentId: payment.id,
        reason: 'illegal_transition',
      };
    }

    const now = clock().toISOString();
    const updated: PaymentRecord = {
      ...payment,
      status: target,
      capturedMinor: target === 'captured' ? payment.amountMinor : payment.capturedMinor,
      refundedMinor: target === 'refunded' ? payment.amountMinor : payment.refundedMinor,
      updatedAt: now,
    };
    store.update(updated);

    if (target === 'captured') {
      const capture: PaymentCapture = {
        id: ids(),
        paymentId: payment.id,
        amountMinor: payment.amountMinor,
        currency: payment.currency,
        providerReference: payment.providerReference,
        capturedAt: now,
      };
      store.insertCapture(capture);
      orders.markPaid(payment.orderId, now);
    } else if (target === 'refunded') {
      orders.markRefunded(payment.orderId, now);
    } else if (target === 'failed') {
      orders.markFailed(payment.orderId, now);
    }

    this.record(store, {
      eventId: event.eventId,
      paymentId: payment.id,
      type: event.type,
      fromStatus: payment.status,
      toStatus: target,
      outcome: 'applied',
      amountMinor: event.amountMinor ?? null,
      createdAt: now,
    });

    return { outcome: 'applied', eventId: event.eventId, paymentId: payment.id, status: target };
  }

  /** Write an event to the ledger. */
  private record(store: PaymentStore, event: PaymentEventRecord): void {
    store.insertEvent(event);
  }
}
