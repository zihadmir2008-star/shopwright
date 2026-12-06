import { buildSignatureHeader, readHeader, SIGNATURE_HEADER, verifySignature } from './signature';
import {
  PaymentError,
  type CreatePaymentInput,
  type CreatePaymentResult,
  type PaymentErrorCode,
  type PaymentMethod,
  type PaymentProvider,
  type PaymentStatus,
  type ProviderEvent,
  type VerifyWebhookInput,
} from './types';

/**
 * The fake payment provider.
 *
 * This is the test-mode implementation. It never opens a socket, never reads
 * a credential and never moves money. What it does is let a test drive every
 * branch the real provider has — a success, a provider failure, a replayed
 * webhook, a webhook that arrives late, and a webhook that carries the wrong
 * amount — and then observe exactly what the server did about it.
 *
 * It is deterministic: the same script always produces the same ids, the same
 * references and the same order of events.
 */

/** What the provider should do when it is asked to create a payment. */
export type FakeOutcome =
  | { kind: 'succeed' }
  | {
      kind: 'error';
      code: PaymentErrorCode;
      message: string;
      /** A provider that is down is retriable. A declined card is not. */
      retriable: boolean;
    };

/** A webhook the fake provider has signed, ready to be delivered. */
export type SignedWebhook = {
  rawBody: string;
  headers: Record<string, string>;
};

/** What a test asks the fake provider to sign. */
export type FakeWebhookRequest = {
  /** The provider's event id. Deliver the same id twice to test replay. */
  eventId: string;
  type: string;
  providerReference: string;
  /** The amount the webhook claims. Omit to leave the amount out. */
  amountMinor?: number;
  currency?: string;
  occurredAt?: string;
};

/** The payload shape the fake provider signs. */
type FakeWebhookPayload = {
  id: string;
  type: string;
  data: {
    reference: string;
    amount?: number;
    currency?: string;
    occurredAt?: string;
  };
};

export class FakePaymentProvider implements PaymentProvider {
  readonly name = 'fake';
  readonly mode = 'test' as const;
  readonly supportedMethods: readonly PaymentMethod[] = [
    'card',
    'mobile_wallet',
    'bank_transfer',
    'cod',
  ];

  /** Everything the provider was asked to create. A test asserts on this. */
  readonly createdPayments: CreatePaymentInput[] = [];
  /** Every refund that was requested. */
  readonly refunds: { providerReference: string; amountMinor: number; reason?: string }[] = [];
  /** Every webhook that was offered for verification, signed or not. */
  readonly verifiedWebhooks: VerifyWebhookInput[] = [];

  private outcome: FakeOutcome = { kind: 'succeed' };
  private sequence = 0;
  private readonly results = new Map<string, CreatePaymentResult>();

  constructor(
    private readonly options: {
      /** The secret the fake provider signs webhooks with. */
      secret: string;
      /** The current time, in unix seconds. */
      now: () => number;
    },
  ) {}

  /**
   * Choose what the provider does next.
   * Call it with `{ kind: 'succeed' }` to go back to charging normally.
   */
  setOutcome(outcome: FakeOutcome): void {
    this.outcome = outcome;
  }

  async createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult> {
    this.createdPayments.push(input);

    if (this.outcome.kind === 'error') {
      throw new PaymentError(this.outcome.code, this.outcome.message, {
        retriable: this.outcome.retriable,
        details: { orderId: input.orderId },
      });
    }

    this.sequence += 1;
    const providerReference = `fake_ref_${String(this.sequence).padStart(4, '0')}`;
    const result: CreatePaymentResult = {
      provider: this.name,
      providerReference,
      status: 'pending',
      redirectUrl: `https://payments.fake.invalid/checkout/${providerReference}`,
    };
    this.results.set(providerReference, result);
    return result;
  }

  async verifyWebhook(input: VerifyWebhookInput): Promise<ProviderEvent> {
    this.verifiedWebhooks.push(input);

    const header = readHeader(input.headers, SIGNATURE_HEADER);
    const valid = verifySignature({
      rawBody: input.rawBody,
      header,
      secret: this.options.secret,
      now: this.options.now(),
    });

    if (!valid) {
      throw new PaymentError('invalid_signature', 'The webhook signature did not verify.', {
        retriable: false,
      });
    }

    const payload = parsePayload(input.rawBody);

    return {
      provider: this.name,
      eventId: payload.id,
      type: payload.type,
      providerReference: payload.data.reference,
      amountMinor: payload.data.amount,
      currency: payload.data.currency,
      occurredAt: payload.data.occurredAt,
      raw: payload,
    };
  }

  async refund(
    providerReference: string,
    amountMinor: number,
    reason?: string,
  ): Promise<{ refundReference: string }> {
    this.refunds.push({ providerReference, amountMinor, reason });
    this.sequence += 1;
    return { refundReference: `fake_refund_${String(this.sequence).padStart(4, '0')}` };
  }

  async getStatus(providerReference: string): Promise<{ status: PaymentStatus; raw: unknown }> {
    const result = this.results.get(providerReference);
    if (!result) {
      throw new PaymentError('unknown_payment', `No payment was found for "${providerReference}".`);
    }
    return { status: result.status, raw: result };
  }

  /**
   * Sign a webhook, ready to be delivered to the payment service.
   *
   * The amount is a field of the webhook, not a field of the server's record,
   * so a test can sign a webhook that claims the wrong amount and watch the
   * server refuse it.
   */
  buildWebhook(request: FakeWebhookRequest): SignedWebhook {
    const payload: FakeWebhookPayload = {
      id: request.eventId,
      type: request.type,
      data: {
        reference: request.providerReference,
        ...(request.amountMinor === undefined ? {} : { amount: request.amountMinor }),
        ...(request.currency === undefined ? {} : { currency: request.currency }),
        occurredAt: request.occurredAt ?? new Date(this.options.now() * 1000).toISOString(),
      },
    };

    const rawBody = JSON.stringify(payload);
    const timestamp = this.options.now();

    return {
      rawBody,
      headers: {
        'content-type': 'application/json',
        [SIGNATURE_HEADER]: buildSignatureHeader(rawBody, this.options.secret, timestamp),
      },
    };
  }
}

function parsePayload(rawBody: string): FakeWebhookPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    throw new PaymentError('invalid_request', 'The webhook body is not valid JSON.');
  }

  if (typeof parsed !== 'object' || parsed === null) {
    throw new PaymentError('invalid_request', 'The webhook body is not an object.');
  }

  const candidate = parsed as Partial<FakeWebhookPayload>;
  if (typeof candidate.id !== 'string' || typeof candidate.type !== 'string') {
    throw new PaymentError('invalid_request', 'The webhook body is missing an id or a type.');
  }
  if (typeof candidate.data !== 'object' || candidate.data === null) {
    throw new PaymentError('invalid_request', 'The webhook body is missing its data.');
  }

  return {
    id: candidate.id,
    type: candidate.type,
    data: {
      reference: candidate.data.reference,
      ...(candidate.data.amount === undefined ? {} : { amount: candidate.data.amount }),
      ...(candidate.data.currency === undefined ? {} : { currency: candidate.data.currency }),
      ...(candidate.data.occurredAt === undefined ? {} : { occurredAt: candidate.data.occurredAt }),
    },
  };
}
