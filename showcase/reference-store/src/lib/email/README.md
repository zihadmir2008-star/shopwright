# Transactional email

The store sends a small number of transactional messages — an order
confirmation, a shipping update, a password reset — and this folder is what
renders and delivers them.

## What is here

| File | Purpose |
|---|---|
| `index.ts` | The transport contract, the capture transport, the provider stub, and the templates |
| `templates` (in `index.ts`) | `renderOrderConfirmation` and `renderPasswordReset` |

## The two transports

### `LogTransport` — the capture transport

It renders nothing and sends nothing over a network. It keeps each message in
memory and appends it to a log file, so a template can be read exactly as a
customer would receive it without a provider account existing.

```ts
const transport = new LogTransport({ logFile: './.mail/outbox.log' });
await transport.send({ ...renderOrderConfirmation(data), to: 'buyer@example.test' });
```

This is what the test suite uses, and it is what a development machine uses.

### `SmtpTransport` — the provider stub

It **refuses to send** until it is configured. This repository does not
configure it, and no provider account exists for it.

> **No message has been delivered from this repository.** The templates are
> rendered and asserted in tests; nothing was sent to a real inbox. The
> repository's validation record states this in the same words.

## Sending domain: SPF, DKIM and DMARC

These are set on the DNS records of the domain that sends the mail — not in
this codebase. The steps, in the order they have to be done:

### 1. Pick the sending subdomain

Use a dedicated subdomain, for example `mail.example.test`. Sending from the
apex domain is what causes a brand's domain reputation to be spent on
transactional mail.

### 2. SPF — declare the sending servers

SPF is a DNS `TXT` record on the sending subdomain. It lists every server
allowed to send on the domain's behalf:

```dns
mail.example.test.  IN  TXT  "v=spf1 include:_spf.provider.example ~all"
```

- Exactly **one** SPF record per domain. Two records is an SPF permerror, and
  receivers treat it as "no SPF at all".
- End with `~all` (soft fail) while the record is being rolled out, and move to
  `-all` (hard fail) only once every legitimate sender is listed.
- Do not exceed ten DNS lookups in the record.

### 3. DKIM — sign the messages

DKIM is a public key in DNS and a private key in the sending server.

1. Generate a key pair — 2048-bit RSA, and **one key per sending subdomain**:
   `openssl genrsa -out mail.key 2048`
2. Put the public key in a `TXT` record named
   `<selector>._domainkey.mail.example.test`, with the key in base64.
3. Configure the provider to sign with the private key and to use the same
   selector.
4. Rotate: add the new key, switch to it, then remove the old one. Two
   selectors can be published at once for exactly this reason.

### 4. DMARC — say what to do when SPF and DKIM disagree

DMARC is a `TXT` record on the **sending** domain:

```dns
_dmarc.mail.example.test.  IN  TXT  "v=DMARC1; p=none; rua=mailto:dmarc@example.test"
```

Start with `p=none` and a `rua` address so the aggregate reports arrive. Read
them. When the reports show that everything passes, move to `p=quarantine`, and
then to `p=reject`.

### 5. Check it

Send a message to a public checker and confirm that **SPF, DKIM and DMARC all
pass**, and that the alignment matches (the `d=` and `s=` domains line up with
the `From` domain).

### 6. Keep the sending domain aligned

The visible `From:` address should be on the same domain as the SPF and DKIM
records. A `From:` on the apex domain signed by `mail.example.test` passes
DMARC only with relaxed alignment, and fails with strict alignment.

## Checklist before the first real send

- [ ] SPF record published, exactly one, and checked by a verifier
- [ ] DKIM key published, the provider configured to sign, and the message verified
- [ ] DMARC published at `p=none` with an address to receive the reports
- [ ] The `From:` domain is aligned with the SPF and DKIM domains
- [ ] The sending subdomain is used, not the apex domain
- [ ] Bounce and complaint handling is set up (a high bounce rate costs the domain its reputation)
- [ ] The provider's sandbox has been switched off, or the live key is a separate secret
