import { readHeader, SIGNATURE_HEADER, verifySignature } from './signature';
import {
  PaymentError,
  type CreatePaymentInput,
  type CreatePaymentResult,
  type PaymentMethod,
  type PaymentProvider,
  type PaymentStatus,
  type ProviderEvent,
  type VerifyWebhookInput,
} from './types';

/**
 * The live payment provider.
 *
 * This is the adapter that would move real money. It refuses to start
 * without credentials, so a half-configured deployment fails loudly at
 * startup instead of taking a payment it cannot reconcile.
 *
 * **No test in this repository calls this class.** The webhook signature
 * scheme, the idempotency rule, the state machine and the amount check are
 * all covered against the fake provider, which implements the same contract.
 * What is *not* verified here is that the provider on the other end of the
 * network speaks this shape. That has to be checked in the provider's own
 * sandbox with real credentials — see `README.md` in this folder.
 */

export type LiveProviderOptions = {
  /** The provider's secret API key. */
  apiKey: string;
  /** The webhook signing secret, used to verify incoming webhooks. */
  webhookSecret: string;
  /** The provider's API root. */
  baseUrl?: string;
  /** Injected for testing the adapter's own request building, never the network. */
  fetchImpl?: typeof fetch;
  /** The current time, in unix seconds. */
  now?: () => number;
};

type LiveChargeResponse = {
  id: string;
  status: string;
  checkout_url?: string;
};

export class LivePaymentProvider implements PaymentProvider {
  readonly name: string;
  readonly mode = 'live' as const;
  readonly supportedMethods: readonly PaymentMethod[] = ['card', 'mobile_wallet'];

  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly options: LiveProviderOptions) {
    if (!options.apiKey || !options.webhookSecret) {
      throw new PaymentError(
        'not_configured',
        'The live payment provider refuses to start without an API key and a webhook secret.',
        { retriable: false },
      );
    }
    this.name = options.baseUrl ? new URL(options.baseUrl).hostname : 'live';
    this.baseUrl = options.baseUrl ?? 'https://api.payments.invalid/v1';
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  /**
   * Create the charge.
   *
   * The amount is sent exactly as the server computed it. The idempotency
   * key is sent as a header so that a retry of the same attempt cannot
   * create a second charge.
   */
  async createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult> {
    const body = await this.request<LiveChargeResponse>('/charges', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.options.apiKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': input.idempotencyKey,
      },
      body: JSON.stringify({
        amount_minor: input.amountMinor,
        currency: input.currency,
        reference: input.orderId,
        method: input.method,
        customer_email: input.customer.email,
        metadata: input.metadata ?? {},
      }),
    });

    return {
      provider: this.name,
      providerReference: body.id,
      status: mapStatus(body.status),
      ...(body.checkout_url === undefined ? {} : { redirectUrl: body.checkout_url }),
    };
  }

  /**
   * Verify the webhook signature and decode the event.
   *
   * The body is signed by the provider with the webhook secret, and the
   * check is the same one the fake provider performs — only the secret and
   * the payload shape differ.
   */
  async verifyWebhook(input: VerifyWebhookInput): Promise<ProviderEvent> {
    const header = readHeader(input.headers, SIGNATURE_HEADER);
    const valid = verifySignature({
      rawBody: input.rawBody,
      header,
      secret: this.options.webhookSecret,
      now: this.options.now ? this.options.now() : Math.floor(Date.now() / 1000),
    });

    if (!valid) {
      throw new PaymentError('invalid_signature', 'The webhook signature did not verify.', {
        retriable: false,
      });
    }

    const payload = JSON.parse(input.rawBody) as {
      id?: unknown;
      type?: unknown;
      data?: { reference?: unknown; amount?: unknown; currency?: unknown; occurred_at?: unknown };
    };

    if (typeof payload.id !== 'string' || typeof payload.type !== 'string') {
      throw new PaymentError('invalid_request', 'The webhook body is missing an id or a type.');
    }
    if (typeof payload.data?.reference !== 'string') {
      throw new PaymentError('invalid_request', 'The webhook body is missing its payment reference.');
    }

    return {
      provider: this.name,
      eventId: payload.id,
      type: payload.type,
      providerReference: payload.data.reference,
      amountMinor: typeof payload.data.amount === 'number' ? payload.data.amount : undefined,
      currency: typeof payload.data.currency === 'string' ? payload.data.currency : undefined,
      occurredAt:
        typeof payload.data.occurred_at === 'string' ? payload.data.occurred_at : undefined,
      raw: payload,
    };
  }

  async refund(
    providerReference: string,
    amountMinor: number,
    reason?: string,
  ): Promise<{ refundReference: string }> {
    const body = await this.request<{ id: string }>('/refunds', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.options.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        reference: providerReference,
        amount_minor: amountMinor,
        ...(reason === undefined ? {} : { reason }),
      }),
    });
    return { refundReference: body.id };
  }

  async getStatus(providerReference: string): Promise<{ status: PaymentStatus; raw: unknown }> {
    const body = await this.request<{ status: string }>(
      `/charges/${encodeURIComponent(providerReference)}`,
      {
        method: 'GET',
        headers: { Authorization: `Bearer ${this.options.apiKey}` },
      },
    );
    return { status: mapStatus(body.status), raw: body };
  }

  /**
   * Call the provider's API.
   *
   * A network failure is retriable: the caller should try again with the
   * same idempotency key. A declined card is not: the shopper has to act.
   */
  private async request<T>(path: string, init: RequestInit): Promise<T> {
    let response: Response;
    try {
      response = await this.fetchImpl(`${this.baseUrl}${path}`, init);
    } catch (error) {
      throw new PaymentError(
        'provider_unavailable',
        `The payment provider could not be reached: ${error instanceof Error ? error.message : 'unknown error'}.`,
        { retriable: true },
      );
    }

    if (response.status === 402) {
      throw new PaymentError('provider_declined', 'The payment was declined.', {
        retriable: false,
      });
    }

    if (!response.ok) {
      throw new PaymentError(
        'provider_unavailable',
        `The payment provider answered with ${String(response.status)}.`,
        { retriable: response.status >= 500 },
      );
    }

    return (await response.json()) as T;
  }
}

/** Map the provider's status word onto this shop's status. */
function mapStatus(status: string): PaymentStatus {
  switch (status) {
    case 'pending':
    case 'requires_payment_method':
      return 'pending';
    case 'requires_action':
      return 'requires_action';
    case 'authorized':
      return 'authorized';
    case 'succeeded':
    case 'captured':
      return 'captured';
    case 'failed':
      return 'failed';
    case 'cancelled':
      return 'cancelled';
    case 'partially_refunded':
      return 'partially_refunded';
    case 'refunded':
      return 'refunded';
    case 'disputed':
      return 'disputed';
    default:
      return 'pending';
  }
}
