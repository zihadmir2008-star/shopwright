# Reference Inspection — REA & Craft Anything

How to study a reference website the way a professional does: **gather evidence, keep
observation and inference separate, and record what you could not determine.**

Both tools described here are **optional enhancements**. If neither is installed, use
the browser and inspection tools you already have and produce the same evidence fields.

> **Installation is an authorization boundary.** `npx rea-agents setup` registers an MCP
> server with an agent and writes to that agent's configuration. Never run it, or install
> global packages, without explicit user approval. The master prompt for this skill says
> exactly this, and so do the upstream projects.

---

## 1. Tool orientation

### 1.1 REA — Reverse Engine Anything

- **Repository:** <https://github.com/morluto/rea> (MIT license)
- **Docs:** <https://rea.tools/guides/> · MCP contracts and CLI guide live in the repo
  under `docs/`
- **Surfaces:** an MCP server (preferred for agents) and a CLI (`rea`)
- **Distribution:** npm package `rea-agents`
- **Targets:** native binaries, JavaScript/Electron apps, .NET assemblies, Android apps,
  firmware, websites, and recorded runtime/network activity
- **Analysis provider:** deep native analysis needs an existing Hopper, Ghidra, IDA or
  Kuna installation; static JavaScript and .NET inspection need none
- **Local-first:** analysis runs on the machine; results carry the evidence and the
  limitations behind each conclusion

```bash
# Register the MCP server + install matching workflow instructions, then restart the agent
npx rea-agents setup

# CLI use without an agent
npx -y rea-agents@latest analyze-javascript-application /absolute/path/to/app --json
npm install --global rea-agents   # provides the `rea` command
rea --help
rea mcp doctor                     # diagnose the MCP connection
```

REA exposes guided MCP prompts (`prompts/list`, `prompts/get`) that are worth using
because they encode a disciplined investigation order:

| Prompt | Use it when |
|---|---|
| `investigate_feature` | Tracing how a specific feature works end to end |
| `compare_application_versions` | Comparing two builds or two candidate implementations |
| `verify_reconstruction` | Checking your rebuild against retained evidence |
| `trace_crash` | Diagnosing a failure from symptoms plus captured evidence |
| `audit_residual_unknowns` | Reviewing what you still do not know and why |
| `prepare_bounded_process_capture` | Designing a controlled experiment before running it |

REA also ships `search_guidance` / `read_guidance_section` so you can find the section
of a bundled guide you need by question, instead of loading everything.

### 1.2 Craft Anything

- **Repository:** <https://github.com/storytold/craft-anything> (dual **MIT OR Apache-2.0**)
- **Status:** early alpha, per the project README — treat command names as
  verify-before-use
- **Engine:** pure Rust, ~320 tools, each exposed as **both** a CLI subcommand and an
  MCP tool
- **Workflow:** **Study → Build → Check → Ready**

```bash
craft-anything-cli commands            # every tool, by toolset
craft-anything-cli mcp                 # serve the tools to any MCP client
craft-anything-cli doctor              # check install, coding agents, engines
craft-anything-cli rebuild https://example.com "Recreate this website"
```

Craft Anything's project layout is a useful convention to borrow even when you do not
use the tool:

```
<project>/
  craft.json            request, target, status, history
  capture/              what was recorded from the target
  app/                  the generated project
  checks/               each comparison against the original
  investigation.cany/   evidence
  inbox/                open questions
```

### 1.3 Clean Room vs Deep

| Mode | What you may read | When |
|---|---|---|
| **Clean Room** (default) | Only what a visitor can see: screenshots, visible text, measured layout, colors, fonts, spacing, opened menus | Any third-party site you do not own |
| **Deep** | Source, files, bundles, scripts, network activity | Sites the user owns, or where the user has explicitly authorized deeper inspection |

**Clean Room is the default and it is a rule about what the tool offers, not an OS
sandbox.** A coding agent you run still acts as you.

Both projects draw the same line: never bypass DRM, logins, paywalls or access
controls; use the tools on software you own or are authorized to examine; and do not
copy logos, photos or text unless you confirm you own them or have permission.

---

## 2. The inspection workflow

Use this whether or not REA/Craft Anything are installed. The tools change *how* you
collect; they do not change *what* you must record.

### Step 1 — Frame the question

Write down what you are trying to learn before you look. "What does the shop page do
with filters and pagination?" produces better evidence than "look at the shop page."

### Step 2 — Map the surface

Enumerate the reachable public surfaces: home, top-level nav targets, listing pages,
detail pages, search, cart, account entry points, policy pages, and the footer.

### Step 3 — Capture, per viewport

Capture each page at the widths that matter. Three widths is the common minimum;
wider is better for layout decisions.

| Width | Typical device | What it reveals |
|---|---|---|
| 360 | small Android | hardest layout; reveals overflow and tap-target problems |
| 390 | modern phone | primary mobile design |
| 768 | tablet portrait | the 2-column / collapsed-nav boundary |
| 1024 | tablet landscape / small laptop | the desktop-nav boundary |
| 1440 | laptop | primary desktop design |
| 1920 | large monitor | container max-width behavior, whether it stretches |

For each capture, record: **visible text**, **measured layout** (block order, column
count, container width, gaps), **colors**, **fonts and type scale**, **spacing rhythm**,
and **the controls present and their labels**.

### Step 4 — Interact and record behavior

Open menus, expand filters, change a variant, add to cart, open a modal, paginate,
submit a form. Record for each interaction:

- **Trigger** — what the user does.
- **Feedback** — what changes visually and immediately.
- **Result** — what the system actually does (URL change, data change, network call).
- **Latency feel** — instant, spinner, skeleton, or layout shift.
- **Recovery** — what happens on error or empty state.

### Step 5 — Classify every finding

Tag each finding:

- `[observed]` — directly seen or measured.
- `[inferred]` — strongly implied by evidence, with the reasoning stated.
- `[unknown]` — could not be determined. **Do not guess.** Record the question you
  would need to answer it.

This is the discipline that separates an inspection from a vibe. REA's core claim is
that results carry their evidence **and their limitations**; mirror that.

### Step 6 — Extract patterns, not content

Convert observations into reusable design and interaction patterns in your own words.
Explicitly exclude: logos, photographs, original copy, personal data, and any code you
did not have the right to copy. What survives is structure, behavior and technique —
which is the reusable part anyway.

### Step 7 — Write the audit

Use this structure for the audit: observed elements · interaction behavior · page
structure · reusable design patterns · responsive observations · design strengths ·
potential improvements · features that require new implementation. For the
measurable layout geometry to record, use `references/measured-layout-rules.md`.

The last section matters most. A reference site shows you *what exists*, not *what a
production build needs*. Call out what you will have to design from scratch.

### Step 8 — Rebuild, then compare

Build your version, screenshot it at the same viewports, and compare **structure**:
order of blocks, information density, affordance placement, interaction feedback.
Do not chase pixel-identical cloning of someone else's brand.

---

## 3. Evidence discipline

### 3.1 Record format

Keep a capture log that an agent can act on:

```markdown
| # | Viewport | Page / control | Observed | Inference | Confidence | Notes |
|---|---------|-----------------|----------|-----------|------------|-------|
| 1 | 1440px  | /shop filter    | Panel collapsed behind a "Filter" button; opens to reveal category list + min/max price | Filter is progressive-disclosure on desktop | high | Applied range echoed as "Price: —" |
| 2 | 360px   | /shop grid      | 2 columns, cards truncate titles with ellipsis | Titles are clamped, not wrapped | medium | No horizontal scroll observed |
```

### 3.2 Confidence and coverage

Report two things for every inspection:

- **Coverage** — which pages, states and viewports you actually looked at.
- **Confidence** — how strongly the evidence supports each conclusion.

State the gaps plainly: "checkout flow not exercised — no test payment method was
used." That sentence is more useful than a confident paragraph of guesses.

### 3.3 Never fabricate evidence

- Do not report a control you did not see.
- Do not describe a color, size or spacing value you did not measure.
- Do not assert a mobile behavior you only inferred from desktop markup.
- Do not report that a reference site's backend "validates prices on the server" —
  that is not visible from the outside. Assume it does **not**, and build it properly.

---

## 4. Recreating a reference under your own brand

When the user says *"Recreate this website using my own brand: \<URL\>"*:

1. **Inspect first** (§2). No inspection, no recreation.
2. **Write the audit** and get the pattern list straight.
3. **Derive a fresh identity** from the *purpose* of the reference, not its palette:
   a new brand, new name, new type pairing, new palette, new copy, new imagery.
4. **Rebuild structure and behavior**, then extend the parts the reference never had
   (the §8 "new implementation" list of the audit).
5. **Compare structurally** at 360/390/768/1024/1440/1920 px and refine.
6. **Report honestly**: what matched structurally, what intentionally differs, and
   what you could not verify.

### IP rules — non-negotiable

| Do not | Do |
|---|---|
| Copy the logo or wordmark | Design an original mark in the same *role* |
| Reuse product/press photography | Use licensed, generated or commissioned imagery |
| Reuse original copy | Write original copy conveying the same information |
| Reuse customer testimonials | Use clearly labelled demo content, or none |
| Copy proprietary source code | Re-implement the behavior |
| Bypass login/paywall to "see the whole site" | Study only what is publicly reachable |

If the user owns the site or has permission, say so and use the appropriate mode.

---

## 5. Tooling decision guide

```
Reference site supplied by the user?
├─ No  → Skip inspection. Classify from the sentence and design from scratch.
└─ Yes
   ├─ Craft Anything installed?  → Use it for Study → Build → Check → Ready.
   │    ├─ It has a clean-room mode: keep it ON for third-party sites.
   │    └─ `craft-anything-cli rebuild <url> "<request>"` runs the whole loop.
   ├─ REA installed?  → Use for JS/Electron app structure and for evidence-backed
   │                     behavior tracing. `investigate_feature` prompt.
   ├─ Browser automation available?  → Capture multi-viewport screenshots and
   │                                   interact to record behavior.
   └─ None of the above?  → Fetch pages, record visible structure and text, mark
                            everything else as [unknown], and say so.
```

**Never install either tool without approval.** Instead:

1. Tell the user what the tool would add (evidence capture, multi-viewport comparison).
2. Show the exact command and what it writes to disk.
3. Ask, then proceed only on a yes.

---

## 6. Common failure modes

| Failure | What it looks like | Fix |
|---|---|---|
| Copying instead of learning | The rebuild is pixel-similar to the reference | Rebuild patterns; re-derive identity |
| Inferred-as-observed | The report states mobile behavior that was never captured | Tag every claim; mark gaps `[unknown]` |
| Ignoring the reference's gaps | The rebuild is a worse version of a weak original | Use the audit's §8 to add what production needs |
| Refusing to build because of IP caution | No site was built at all | Patterns, structure and behavior are not protectable; build with original assets |
| Installing tooling unasked | The user's agent config changed without permission | Ask first, always |
| Treating a static fetch as an inspection | "The mobile nav works" with no mobile capture | Capture the widths, or say it is unverified |
| Studying only the homepage | The report misses listing, detail and checkout patterns | Map the full public surface first |
| Applying an ecommerce template to a non-commerce brief | A restaurant site with a cart | Route by archetype (`references/industry-archetypes.md`) |

---

## 7. Output artifacts

A reference study should produce, in the project folder:

```
docs/
  reference-audit.md      the structured audit (§2.7)
  reference-evidence.md   the capture log with confidence and coverage
  reference-patterns.md   extracted patterns to apply during the build
```

For the layout geometry to record, read
`references/measured-layout-rules.md`.

---

## 8. Sources

- REA — <https://github.com/morluto/rea> · <https://rea.tools/guides/>
- Craft Anything — <https://github.com/storytold/craft-anything>
- Agent Skills specification — <https://agentskills.io/specification>
- OWASP ASVS (5.0.0, 30 May 2025) — <https://owasp.org/www-project-application-security-verification-standard/>

Verify current versions, command names and licensing before depending on them.
