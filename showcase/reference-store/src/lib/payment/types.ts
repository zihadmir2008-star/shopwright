/**
 * The payment adapter contract.
 *
 * Business logic must not know which provider took the money. Everything the
 * checkout and the webhook route need is expressed here, in provider-neutral
 * terms, and every provider is written against this contract.
 *
 * The amounts in this file are integer minor units, for the same reason the
 * rest of the store uses them: a price is never a float and never a string.
 */

/** The status of a payment, as this shop models it. */
export type PaymentStatus =
  | 'initiated'
  | 'pending'
  | 'requires_action'
  | 'authorized'
  | 'captured'
  | 'failed'
  | 'cancelled'
  | 'partially_refunded'
  | 'refunded'
  | 'disputed';

/** How the customer is paying. */
export type PaymentMethod = 'card' | 'mobile_wallet' | 'bank_transfer' | 'cod';

/**
 * Why a payment operation failed.
 *
 * `retriable` is the field that matters operationally: a retriable failure
 * means "try again later", and a non-retriable failure means "tell the
 * customer". A provider that is down is retriable; a declined card is not.
 */
export type PaymentErrorCode =
  | 'not_configured'
  | 'provider_unavailable'
  | 'provider_declined'
  | 'invalid_signature'
  | 'amount_mismatch'
  | 'unknown_payment'
  | 'illegal_transition'
  | 'invalid_request';

/** A payment failure with a machine-readable code. */
export class PaymentError extends Error {
  readonly code: PaymentErrorCode;
  readonly retriable: boolean;
  readonly details: Readonly<Record<string, unknown>>;

  constructor(
    code: PaymentErrorCode,
    message: string,
    options: { retriable?: boolean; details?: Record<string, unknown> } = {},
  ) {
    super(message);
    this.name = 'PaymentError';
    this.code = code;
    this.retriable = options.retriable ?? false;
    this.details = Object.freeze({ ...(options.details ?? {}) });
  }
}

/** What the caller asks a provider to charge. */
export type CreatePaymentInput = {
  /** The order the money is for. The amount must match the order's total. */
  orderId: string;
  /** Integer minor units. */
  amountMinor: number;
  /** ISO 4217 code, for example `USD`. */
  currency: string;
  method: PaymentMethod;
  customer: {
    email: string;
    name?: string;
  };
  /**
   * A key that is stable for one checkout attempt. The provider must not
   * create a second charge when it sees the same key twice.
   */
  idempotencyKey: string;
  metadata?: Record<string, string>;
};

/** What the provider said when the charge was created. */
export type CreatePaymentResult = {
  provider: string;
  /** The provider's own identifier for this charge. */
  providerReference: string;
  status: PaymentStatus;
  /** Where the browser should be sent to complete the payment. */
  redirectUrl?: string;
  /** Present for providers that return inline instructions instead of a redirect. */
  instructions?: string;
};

/** The raw webhook, exactly as it arrived. */
export type VerifyWebhookInput = {
  /** The request headers. Lookup is case-insensitive. */
  headers: Record<string, string>;
  /** The unparsed body. A signature is computed over these exact bytes. */
  rawBody: string;
};

/** A webhook, after the provider has verified its signature. */
export type ProviderEvent = {
  provider: string;
  /** Unique per provider event. This is what makes replay protection possible. */
  eventId: string;
  /** For example `payment.succeeded`, `payment.failed`, `payment.refunded`. */
  type: string;
  providerReference: string;
  /** Integer minor units, when the provider reports an amount. */
  amountMinor?: number;
  currency?: string;
  occurredAt?: string;
  /** The provider's payload, untouched, for the audit record. */
  raw: unknown;
};

/**
 * The narrow view of an order that the payment service needs.
 *
 * The service is given this instead of the whole order store so that a
 * payment adapter can be exercised without a database.
 */
export interface OrderPaymentPort {
  /** The server-computed total of the order, or null when there is no such order. */
  getOrderAmount(orderId: string): { amountMinor: number; currency: string } | null;
  markPaid(orderId: string, at: string): void;
  markRefunded(orderId: string, at: string): void;
  markFailed(orderId: string, at: string): void;
}

/**
 * A payment provider.
 *
 * Two implementations ship with this repository: `fake` (test mode, offline,
 * deterministic) and `live` (a real charge, refused without credentials).
 */
export interface PaymentProvider {
  /** The provider's name, recorded against every payment. */
  readonly name: string;
  /** `test` providers never move real money. `live` providers do. */
  readonly mode: 'test' | 'live';
  readonly supportedMethods: readonly PaymentMethod[];

  createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult>;

  /**
   * Verify the signature and decode the event.
   * Throws a `PaymentError` with the code `invalid_signature` when the
   * signature does not verify — never returns an unverified event.
   */
  verifyWebhook(input: VerifyWebhookInput): Promise<ProviderEvent>;

  refund(providerReference: string, amountMinor: number, reason?: string): Promise<{ refundReference: string }>;

  getStatus(providerReference: string): Promise<{ status: PaymentStatus; raw: unknown }>;
}
