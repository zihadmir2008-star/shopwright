import type { PaymentMethod, PaymentStatus } from './types';

/**
 * The payment ledger.
 *
 * The service writes here and reads back. The interface is the seam that
 * lets the payment logic be tested without a database: the in-memory
 * implementation below is the stand-in, and the PostgreSQL implementation in
 * `db/migrations/0001_core_schema.sql` is the one that ships.
 */

/** One payment, from the first request to the last refund. */
export type PaymentRecord = {
  id: string;
  orderId: string;
  provider: string;
  providerReference: string;
  method: PaymentMethod;
  status: PaymentStatus;
  /** The amount the payment was created for, in minor units. */
  amountMinor: number;
  currency: string;
  /** Stable for one checkout attempt, so a retry never creates a second payment. */
  idempotencyKey: string;
  /** How much has been captured. Zero until the money is actually taken. */
  capturedMinor: number;
  /** How much has been refunded. */
  refundedMinor: number;
  createdAt: string;
  updatedAt: string;
};

/**
 * One capture.
 *
 * A capture is a separate record rather than a flag on the payment, because
 * "exactly one capture for the exact amount" is the assertion that proves a
 * replayed webhook did not take the money twice.
 */
export type PaymentCapture = {
  id: string;
  paymentId: string;
  amountMinor: number;
  currency: string;
  providerReference: string;
  capturedAt: string;
};

/** What happened to a provider event. */
export type PaymentEventOutcome = 'applied' | 'duplicate' | 'ignored' | 'rejected';

/**
 * One provider event and what the server did about it.
 *
 * Rejected and ignored events are recorded too. A rejected event is one the
 * server refused to apply — a forged or mismatched amount. An ignored event
 * is a legitimate event that would have moved the order backwards.
 */
export type PaymentEventRecord = {
  /** The provider's event id. The store keeps these unique. */
  eventId: string;
  paymentId: string | null;
  type: string;
  fromStatus: PaymentStatus | null;
  toStatus: PaymentStatus | null;
  outcome: PaymentEventOutcome;
  /** Why the event was ignored or rejected. */
  reason?: string;
  amountMinor?: number | null;
  createdAt: string;
};

export interface PaymentStore {
  insert(payment: PaymentRecord): void;
  update(payment: PaymentRecord): void;
  findById(id: string): PaymentRecord | undefined;
  findByIdempotencyKey(key: string): PaymentRecord | undefined;
  findByProviderReference(reference: string): PaymentRecord | undefined;
  listPayments(): PaymentRecord[];

  insertCapture(capture: PaymentCapture): void;
  listCaptures(): PaymentCapture[];

  insertEvent(event: PaymentEventRecord): void;
  findEvent(eventId: string): PaymentEventRecord | undefined;
  listEvents(): PaymentEventRecord[];
}

/**
 * The in-memory ledger.
 *
 * This is what the tests and the local test-mode server use. It is not a
 * substitute for the database: a process restart loses it, and two processes
 * do not share it.
 */
export class InMemoryPaymentStore implements PaymentStore {
  private readonly payments = new Map<string, PaymentRecord>();
  private readonly captures: PaymentCapture[] = [];
  private readonly events = new Map<string, PaymentEventRecord>();

  insert(payment: PaymentRecord): void {
    this.payments.set(payment.id, payment);
  }

  update(payment: PaymentRecord): void {
    this.payments.set(payment.id, payment);
  }

  findById(id: string): PaymentRecord | undefined {
    return this.payments.get(id);
  }

  findByIdempotencyKey(key: string): PaymentRecord | undefined {
    for (const payment of this.payments.values()) {
      if (payment.idempotencyKey === key) return payment;
    }
    return undefined;
  }

  findByProviderReference(reference: string): PaymentRecord | undefined {
    for (const payment of this.payments.values()) {
      if (payment.providerReference === reference) return payment;
    }
    return undefined;
  }

  listPayments(): PaymentRecord[] {
    return [...this.payments.values()];
  }

  insertCapture(capture: PaymentCapture): void {
    this.captures.push(capture);
  }

  listCaptures(): PaymentCapture[] {
    return [...this.captures];
  }

  insertEvent(event: PaymentEventRecord): void {
    // The event id is the replay guard. Storing it twice is a bug, so the
    // second write is refused rather than silently overwriting the first.
    if (this.events.has(event.eventId)) {
      throw new Error(`The payment event "${event.eventId}" has already been recorded.`);
    }
    this.events.set(event.eventId, event);
  }

  findEvent(eventId: string): PaymentEventRecord | undefined {
    return this.events.get(eventId);
  }

  listEvents(): PaymentEventRecord[] {
    return [...this.events.values()];
  }
}
