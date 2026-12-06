import { describe, it, expect } from 'vitest';

import {
  LogTransport,
  renderOrderConfirmation,
  renderPasswordReset,
  SmtpTransport,
} from '../src/lib/email';

/**
 * The transactional email templates.
 *
 * The transport used here is the capture transport: it opens no socket and
 * delivers nothing. **No message was sent from this test.** What is proved is
 * that the templates render, that they carry the right information, and that
 * they do not leak something they must not.
 */

const ORDER = {
  orderNumber: 'SW-000042',
  customerName: 'Robin Vale',
  totalMinor: 25_000,
  currency: 'USD',
  items: [
    { name: 'Slim card wallet', quantity: 1, lineTotalMinor: 18_000 },
    { name: 'Brass key fob', quantity: 2, lineTotalMinor: 7_000 },
  ],
  orderUrl: 'https://example.test/orders/SW-000042',
};

describe('the order confirmation', () => {
  const message = renderOrderConfirmation(ORDER);

  it('names the order in the subject', () => {
    expect(message.subject).toContain('SW-000042');
  });

  it('carries every line of the order', () => {
    expect(message.text).toContain('Slim card wallet');
    expect(message.text).toContain('Brass key fob');
    expect(message.text).toContain('2 x Brass key fob');
  });

  it('carries the total as money, not as minor units', () => {
    expect(message.text).toContain('$250.00');
    expect(message.text).not.toContain('25000');
  });

  it('carries the link to the order', () => {
    expect(message.text).toContain(ORDER.orderUrl);
    expect(message.html).toContain(ORDER.orderUrl);
  });

  it('greets the customer by name', () => {
    expect(message.text).toContain('Robin Vale');
  });

  it('escapes HTML in anything that came from outside', () => {
    const hostile = renderOrderConfirmation({ ...ORDER, customerName: '<script>alert(1)</script>' });
    expect(hostile.html).not.toContain('<script>');
    expect(hostile.html).toContain('&lt;script&gt;');
  });
});

describe('the password reset', () => {
  const message = renderPasswordReset({
    customerName: 'Robin Vale',
    resetUrl: 'https://example.test/reset/abc123',
    expiresInMinutes: 60,
  });

  it('carries the reset link', () => {
    expect(message.text).toContain('https://example.test/reset/abc123');
    expect(message.html).toContain('https://example.test/reset/abc123');
  });

  it('says the link works once and how long it lasts', () => {
    expect(message.text).toContain('works once');
    expect(message.text).toContain('60 minutes');
  });

  it('never carries a password value', () => {
    // The only credential in the message is the single-use link. No password
    // is embedded, because the server never has one to give.
    expect(message.text).not.toMatch(/pass(?:word)?\s*(?:is|=|:)\s*\S+/i);
    expect(message.html).not.toMatch(/pass(?:word)?\s*(?:is|=|:)\s*\S+/i);
  });

  it('carries the reset link exactly once', () => {
    const matches = message.text.match(/https:\/\/example\.test\/reset\/abc123/g);
    expect(matches).toHaveLength(1);
  });
});

describe('the transports', () => {
  it('the capture transport keeps what it was given and delivers nothing', async () => {
    const transport = new LogTransport();
    const message = { ...renderOrderConfirmation(ORDER), to: 'buyer@example.test' };

    await transport.send(message);

    expect(transport.delivers).toBe(false);
    expect(transport.sent).toHaveLength(1);
    expect(transport.sent[0].to).toBe('buyer@example.test');
    expect(transport.sent[0].subject).toContain('SW-000042');
  });

  it('the provider transport refuses to send, because it is not configured here', async () => {
    const transport = new SmtpTransport({});

    expect(transport.configured).toBe(false);
    await expect(transport.send(renderOrderConfirmation(ORDER))).rejects.toThrow(
      /was not delivered/,
    );
  });
});
