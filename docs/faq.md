# Frequently asked questions

Direct answers. If a question is not here, open an issue or a discussion.

---

### Which stack does it pick?

Next.js at the current stable release, with TypeScript in strict mode and PostgreSQL
or Supabase. That is the Tier 1 stack, and it is the default when the request does
not constrain the stack. If the request names a stack, that stack wins — see
[`docs/stacks.md`](stacks.md) for what each tier guarantees.

### Do I need Docker?

No. The skill's reference implementation starts a local PostgreSQL without a
container runtime. The database is real and the row-level-security policies are
exercised against it. If Docker is available, a container is equally fine.

### Do I need a paid service?

No. Nothing in the skill requires a paid account. Payment providers, email providers
and hosting are optional: the skill prepares the configuration and lists the
remaining manual steps, and it never claims a deployment happened when it did not.

### Can it work offline?

Partly. The skill package itself is dependency-free and runs offline. The validator,
the scaffold generator and the scaffold test need nothing but Node. Building a
generated project needs the npm registry, and the framework's font loader may need
the network at build time — the reference implementation falls back to a system font
stack when it cannot reach one.

### What happens when a provider credential is missing?

The build continues with everything that does not depend on it, and the credential
is recorded as an outstanding manual step. Payment falls back to a clearly labelled
test adapter; email is written to a local mailbox. The completion report lists the
missing credentials in its own section rather than burying them.

### How long does a build take?

A scaffold and a brief take minutes. A complete storefront — catalogue, cart,
checkout, payments, accounts, admin, tests and the security gate — is a long piece
of work, and the skill's cost budget says what to skip for an MVP and what to batch
into one turn. It does not pretend an MVP and a finished store cost the same.

### Is the generated code TypeScript strict?

Yes, on Tier 1. The scaffold's `tsconfig.json` enables `strict`, and the generated
reference storefront passes `tsc --noEmit` in CI.

### Is the admin panel separate from the storefront?

Yes. A separate layout, a separate session, its own permission matrix, and — where
the deployment allows it — a separate origin. The skill's rule is that a route group
is a routing convenience and not a security boundary; the authorisation check runs on
the server for every action.

### How are passwords stored?

With Argon2id, or with the identity provider's maintained storage when one is in
use. The parameters are recorded in the completion report. Session tokens are random
bytes whose SHA-256 hash is stored, so a database dump contains no usable session.

### Are card details ever stored?

No. The skill requires hosted checkout or hosted fields, so card data is entered on
the payment provider's page and never reaches the application. The order stores the
provider's reference. See check G23 in the security gate.

### Can it deploy?

It prepares and, where credentials and authorisation exist, performs the deployment.
When they do not, it produces the configuration, the migration order and the runbook,
and states plainly that the deployment was not done. It never claims a deployment
succeeded because a build passed locally.

### How do I use it with Cursor, Codex or Gemini CLI?

Copy the `shopwright/` folder into that client's skills directory and restart the
session. The exact path differs per client and changes between versions, so check
the client's current documentation. The list is in the repository README.

### What does the completion report contain?

Implemented, tested, unverified, missing credentials, known issues, and deployment
status. The unverified section is never empty, because there always is something
that was not run. It ends with the sentence: "This report is a review, not a
guarantee of security."

### What is not covered?

A marketing site, a blog, a landing page, a pure backend API, and anything with no
interface. Those need a normal, focused approach rather than this skill. The
secondary industry archetypes are covered too, but e-commerce is the primary path.

### How do I change the skill's name?

The name appears in the folder name, the `name` field in `SKILL.md` frontmatter, and
the package README title. It is a find-and-replace. The validator checks that the
frontmatter name matches the folder, so a half-finished rename fails the build
rather than shipping.

### How do I add a new industry archetype?

Add it to `shopwright/references/industry-archetypes.md` with the same shape as the
existing ones — the routing table at the top, then the archetype's classification,
routes, entities and workflows. Then add a worked example under
`shopwright/examples/`. The validator checks that every document in `references/`
and `examples/` is routed from `SKILL.md`, so a new file that nobody routes fails
the build until it is.

### Can the generated project use my existing architecture?

Yes, and it should. Step 1 of the workflow inspects the working directory and
respects the stack, the folder layout, the authentication and the styling that are
already there. The scaffold generator is for a new project; an existing project is
read, not overwritten.

### Why was the repository renamed from `universal-premium-web-architect` to
`shopwright`?

Because the package, the frontmatter name and the package README were renamed
first, and the GitHub repository was renamed to match afterwards, so that the
repository, the skill and the package all carry one name. The rename happened in
**Settings → General → Repository → Name**. GitHub keeps the old URL as a
redirect, so old clones and old links keep working.

### Are the numbers in this repository's README real?

They come from commands in this repository, and the ones that could not be
reproduced have been marked as such. [`docs/validation.md`](validation.md) says
which is which, including the artefacts that were removed in v2.0.0.
