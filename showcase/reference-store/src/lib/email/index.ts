/**
 * Transactional email.
 *
 * The store sends a handful of transactional messages: an order confirmation,
 * a shipping update, a password reset. They are rendered here, and they are
 * delivered by a **transport**.
 *
 * Two transports ship:
 *
 * - `LogTransport` — captures the rendered message in memory and writes it to a
 *   local log file. It opens no socket. It is what the tests use, and it is
 *   what a development machine uses, so a template can be read exactly as the
 *   customer would receive it without a provider account existing.
 * - `SmtpTransport` — a stub for a real provider. It refuses to run until it
 *   is configured, and this repository never configures it, so **no message
 *   has ever been delivered from here**. The limitation is recorded in the
 *   validation record rather than left implied.
 */

/** One rendered message. */
export type EmailMessage = {
  to: string;
  subject: string;
  /** The plain-text body. Every message carries one. */
  text: string;
  /** The HTML body. */
  html: string;
  /** Where the message came from, for the audit trail. */
  template: string;
  /** Free-form values the template needs, kept so a test can assert on them. */
  data?: Record<string, string>;
};

/** How a message leaves the building. */
export interface EmailTransport {
  readonly name: string;
  /** True when the transport actually talks to a provider. */
  readonly delivers: boolean;
  send(message: EmailMessage): Promise<void>;
}

/**
 * The capture transport.
 *
 * It keeps every message it was given so a test can assert on the rendered
 * output, and it appends the message to a log file so a developer can read it
 * after the fact. It never opens a socket.
 */
export class LogTransport implements EmailTransport {
  readonly name = 'log';
  readonly delivers = false;

  /** Every message this transport was given, in order. */
  readonly sent: EmailMessage[] = [];

  constructor(private readonly options: { logFile?: string } = {}) {}

  async send(message: EmailMessage): Promise<void> {
    this.sent.push(message);

    if (!this.options.logFile) return;

    // Appended, never truncated: a log of what was sent is a record.
    const { appendFile } = await import('node:fs/promises');
    await appendFile(this.options.logFile, renderForLog(message), 'utf8');
  }
}

/**
 * The provider stub.
 *
 * It is a stub on purpose. A real SMTP client, a real API client and a real
 * sandbox key are three different things, and pretending that one of them
 * exists in this repository would turn "the template renders" into "the email
 * was delivered". It refuses instead.
 */
export class SmtpTransport implements EmailTransport {
  readonly name = 'smtp';
  readonly delivers = true;

  constructor(private readonly options: { host?: string; port?: number; user?: string; password?: string }) {}

  async send(message: EmailMessage): Promise<void> {
    throw new Error(
      `SmtpTransport is not configured in this repository, so the "${message.template}" ` +
        'message was not delivered. Configure a provider before using this transport, and read ' +
        'src/lib/email/README.md for the SPF, DKIM and DMARC steps the sending domain needs.',
    );
  }

  /** True when this transport has everything it needs to send. */
  get configured(): boolean {
    const { host, port, user, password } = this.options;
    return Boolean(host && port && user && password);
  }
}

/** Render a message as a log line. */
function renderForLog(message: EmailMessage): string {
  return [
    `--- ${message.template} ---`,
    `to: ${message.to}`,
    `subject: ${message.subject}`,
    '',
    message.text,
    '',
  ].join('\n');
}

// ---------------------------------------------------------------- templates

/** What an order confirmation needs to render. */
export type OrderConfirmationData = {
  orderNumber: string;
  customerName: string;
  /** The total in minor units. */
  totalMinor: number;
  currency: string;
  /** One line per item. */
  items: Array<{ name: string; quantity: number; lineTotalMinor: number }>;
  /** A link to the order page. */
  orderUrl: string;
};

/** Format minor units as an amount, without pulling in the money helper. */
function formatAmount(minor: number, currency: string): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(minor / 100);
}

/**
 * The order confirmation.
 *
 * The plain-text body is not a fallback — it is the version the customer
 * reads in a plain-text mail client, so it carries the whole message on its
 * own.
 */
export function renderOrderConfirmation(data: OrderConfirmationData): EmailMessage {
  const total = formatAmount(data.totalMinor, data.currency);
  const subject = `Your order ${data.orderNumber} is confirmed`;

  const text = [
    `Hello ${data.customerName},`,
    '',
    `Thank you for your order. We have it.`,
    '',
    ...data.items.map(
      (item) => `  ${item.quantity} x ${item.name} — ${formatAmount(item.lineTotalMinor, data.currency)}`,
    ),
    '',
    `Total: ${total}`,
    '',
    `Follow your order: ${data.orderUrl}`,
    '',
    '— Aurelia Leatherworks',
  ].join('\n');

  const html = [
    '<div style="font-family:Georgia,serif;color:#1c1917;max-width:560px">',
    `<h1 style="font-size:22px">${escapeHtml(subject)}</h1>`,
    `<p>Hello ${escapeHtml(data.customerName)},</p>`,
    '<p>Thank you for your order. We have it.</p>',
    '<table style="width:100%;border-collapse:collapse">',
    ...data.items.map(
      (item) =>
        `<tr><td style="padding:6px 0">${escapeHtml(item.name)} &times; ${item.quantity}</td>` +
        `<td style="padding:6px 0;text-align:right">${escapeHtml(
          formatAmount(item.lineTotalMinor, data.currency),
        )}</td></tr>`,
    ),
    '</table>',
    `<p><strong>Total: ${escapeHtml(total)}</strong></p>`,
    `<p><a href="${escapeHtml(data.orderUrl)}">Follow your order</a></p>`,
    '<p>&mdash; Aurelia Leatherworks</p>',
    '</div>',
  ].join('\n');

  return {
    to: '',
    subject,
    text,
    html,
    template: 'order-confirmation',
    data: { orderNumber: data.orderNumber, total },
  };
}

/** What a password reset needs to render. */
export type PasswordResetData = {
  customerName: string;
  /** The single-use reset link. */
  resetUrl: string;
  /** How long the link stays valid. */
  expiresInMinutes: number;
};

/**
 * The password reset.
 *
 * The message carries a link and nothing else. It never carries a password,
 * because the server never has one to give: the reset link is the whole
 * credential, and it works exactly once.
 */
export function renderPasswordReset(data: PasswordResetData): EmailMessage {
  const subject = 'Reset your password';

  const text = [
    `Hello ${data.customerName},`,
    '',
    'Use the link below to set a new password.',
    '',
    data.resetUrl,
    '',
    `The link stops working in ${data.expiresInMinutes} minutes, and it works once.`,
    'If you did not ask for this, you can ignore this message.',
    '',
    '— Aurelia Leatherworks',
  ].join('\n');

  const html = [
    '<div style="font-family:Georgia,serif;color:#1c1917;max-width:560px">',
    `<h1 style="font-size:22px">${escapeHtml(subject)}</h1>`,
    `<p>Hello ${escapeHtml(data.customerName)},</p>`,
    '<p>Use the link below to set a new password.</p>',
    `<p><a href="${escapeHtml(data.resetUrl)}">Set a new password</a></p>`,
    `<p style="color:#78716c;font-size:13px">The link stops working in ${data.expiresInMinutes} minutes, and it works once.</p>`,
    '<p style="color:#78716c;font-size:13px">If you did not ask for this, you can ignore this message.</p>',
    '</div>',
  ].join('\n');

  return {
    to: '',
    subject,
    text,
    html,
    template: 'password-reset',
    data: { resetUrl: data.resetUrl },
  };
}

/** Escape the five characters that matter inside HTML. */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
