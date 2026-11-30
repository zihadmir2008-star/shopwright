# Security Policy

## Supported versions

| Version | Supported |
|---|---|
| 1.1.x | ✅ |
| 1.0.x | Security fixes only |

## Reporting a vulnerability

**Do not open a public issue for a security problem.**

Email the maintainers privately, or use GitHub's
"Report a vulnerability" button on the Security tab of the repository
(private advisory). Include:

- what the vulnerability is, and which file or document it lives in,
- how to reproduce it,
- the impact you believe it has.

You will get an acknowledgement within 3 working days and an assessment within
10. Please give us a reasonable window to publish a fix before disclosing
publicly. We are happy to credit you.

## What counts as a vulnerability in this project

This repository ships **documentation and an example application**. The
interesting attack surface is in the example application, not in the prose.

Examples of things worth reporting:

- a reference document that instructs an agent to build something insecure —
  for example, "trust the price the browser sent" or "check the role in the
  client only";
- a missing RLS policy, or a policy with a `USING (true)` where a customer
  scope was intended, in `showcase/footwear-store/src/db/migrations/`;
- a server action or route handler in the showcase that mutates state without
  an authorization check;
- a documented pattern that leaks one customer's data into another's query;
- the validator accepting a package that contains a live credential.

Things that are **not** vulnerabilities:

- the showcase uses a clearly labelled **test payment adapter** and seeded
  development accounts. These are documented, not hidden. See
  `references/runtime-fallbacks.md`;
- the showcase binds to `localhost` in development;
- documentation that describes an insecure pattern in order to warn against it.

## The validator as a security control

`scripts/validate-skill.mjs` is part of the security surface: it is the gate
that keeps credentials and unprotected files out of a published skill package.
It fails on:

- credential-shaped strings in any file, including dotfiles;
- a `.env` file inside the package;
- broken internal file references and `#anchor` targets;
- references that are not routed from `SKILL.md`;
- frontmatter that a real YAML parser would reject;
- a `SKILL.md` over its line limit, or a file over its size limit;
- binary files, CRLF endings and UTF-8 BOMs.

If you find a way to make it pass a package it should reject, that **is** a
vulnerability. Please report it.
