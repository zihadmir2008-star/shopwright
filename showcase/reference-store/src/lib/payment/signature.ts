import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Webhook signatures.
 *
 * A provider proves that a webhook really came from it by signing the raw
 * body with a secret only it and this server know. The shape below is the
 * one every major provider uses, and it is the part that must not change:
 *
 *   header: `t=<unix seconds>,v1=<hex hmac>`
 *   signed payload: `<timestamp>.<raw body>`
 *
 * The timestamp is inside the signed payload, so an attacker cannot replay an
 * old signature over a new body, and the tolerance check limits how long a
 * captured request stays useful.
 */

/** The header a provider signature arrives in. */
export const SIGNATURE_HEADER = 'x-shopwright-signature';

/** How old a signed request may be, in seconds. */
export const DEFAULT_TOLERANCE_SECONDS = 300;

/** The hex HMAC-SHA256 of `<timestamp>.<raw body>`. */
export function signPayload(rawBody: string, secret: string, timestamp: number): string {
  return createHmac('sha256', secret).update(`${timestamp}.${rawBody}`, 'utf8').digest('hex');
}

/** Build the header value a provider would send for this body. */
export function buildSignatureHeader(rawBody: string, secret: string, timestamp: number): string {
  return `t=${timestamp},v1=${signPayload(rawBody, secret, timestamp)}`;
}

/**
 * Pull the timestamp and the signature out of a header.
 * Returns null when the header is missing a part or the timestamp is not a
 * number — a malformed header is a failed verification, never a default.
 */
export function parseSignatureHeader(header: string): { timestamp: number; signature: string } | null {
  let timestamp: number | null = null;
  let signature: string | null = null;

  for (const part of header.split(',')) {
    const separator = part.indexOf('=');
    if (separator === -1) continue;
    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (key === 't') {
      const parsed = Number.parseInt(value, 10);
      if (Number.isFinite(parsed)) timestamp = parsed;
    } else if (key === 'v1') {
      signature = value;
    }
  }

  if (timestamp === null || !signature) return null;
  return { timestamp, signature };
}

/**
 * Verify a webhook signature.
 *
 * Returns false — never throws — when the header is missing, malformed,
 * stale, or does not match. The comparison is constant-time so that the
 * response time does not leak how much of the signature was guessed right.
 */
export function verifySignature(params: {
  rawBody: string;
  header: string | null | undefined;
  secret: string;
  /** The current time, in unix seconds. */
  now: number;
  toleranceSeconds?: number;
}): boolean {
  const { rawBody, header, secret, now } = params;
  if (!header || !secret) return false;

  const parsed = parseSignatureHeader(header);
  if (!parsed) return false;

  const tolerance = params.toleranceSeconds ?? DEFAULT_TOLERANCE_SECONDS;
  const age = Math.abs(now - parsed.timestamp);
  if (!Number.isFinite(age) || age > tolerance) return false;

  return safeEqual(signPayload(rawBody, secret, parsed.timestamp), parsed.signature);
}

/** Compare two strings without leaking how many leading characters matched. */
function safeEqual(expected: string, received: string): boolean {
  const left = Buffer.from(expected, 'utf8');
  const right = Buffer.from(received, 'utf8');
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/**
 * Read a header without caring about its case.
 * Providers differ: some send `X-Signature`, some send `x-signature`.
 */
export function readHeader(
  headers: Record<string, string> | Headers | undefined,
  name: string,
): string | undefined {
  if (!headers) return undefined;
  const wanted = name.toLowerCase();

  if (typeof (headers as Headers).get === 'function') {
    return (headers as Headers).get(name) ?? undefined;
  }

  const record = headers as Record<string, string>;
  for (const [key, value] of Object.entries(record)) {
    if (key.toLowerCase() === wanted) return value;
  }
  return undefined;
}
