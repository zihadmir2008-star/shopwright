# Changelog

All notable changes to this project are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project uses
[semantic versioning](https://semver.org/spec/v2.0.0.html).

The skill package carries its own changelog at
[`shopwright/CHANGELOG.md`](shopwright/CHANGELOG.md), with the package-level detail
for every release. This file is the project-level view.

---

## [Unreleased]

Nothing yet.

---

## [2.0.0] — 2026-12-06

The overhaul. E-commerce becomes the primary path, the skill becomes one fast,
mergeable plan instead of a broad catalogue of documents, and the repository stops
carrying pictures of websites.

### Breaking changes

- **The skill is renamed.** The package folder, the `name` field in the frontmatter
  and the package README title all change from `universal-premium-web-architect` to
  **`shopwright`**. The GitHub repository is renamed to `shopwright` as the last
  step of this change; that rename needs repository-administration permission, so
  the owner performs it in **Settings → General → Repository → Name**.
- **`SKILL.md` is restructured around an E-commerce Fast Path.** The 13-step
  workflow becomes 8 ordered stages plus a stage 0 that scaffolds the project. The
  other industries remain as secondary archetypes, loaded only when the request is
  not e-commerce, and they no longer add weight to the e-commerce path.
- **No interface screenshots are committed.** Every raster image of a website or
  user interface is removed from the repository — the screenshot sets, the
  comparison composites, the pixel-difference maps and the scenario captures. The
  logo, the hero banner, the architecture diagram and the generated motion assets
  remain. The validator now fails the build if a raster image that is not a
  generated motion asset is committed.
- **The release archive is no longer committed.** `universal-premium-web-architect-v1.1.0.zip`
  was tracked in git. Release archives now go to GitHub Releases only, and the
  validator's CI fails if a `.zip` is committed.
- **The reference audit and the pixel-difference reports are removed.** The
  competitor-branded audit and the visual-comparison report were public documents
  containing another company's assets and brand names. The measurable layout rules
  that were derived from that work survive as
  `shopwright/references/measured-layout-rules.md`, with no attribution and no
  brand, because they are geometry rather than somebody's identity.
- **The tooling that only produced screenshots is removed.** The capture, compare,
  contact-sheet and GIF tools went with the images they made. The repository keeps
  the tooling that still does something: the validator, the generator, the route
  counter, the publish-safety check, the release scripts and the motion renderer.

### Added

- **A scaffold generator** — `shopwright/scripts/scaffold.mjs` turns a small JSON
  brief into the project skeleton: the folder layout, the environment template,
  the SQL migrations, the row-level-security policies, the design tokens and the
  test stubs. The brief is validated against `templates/brief.schema.json`, and
  `templates/brief.example.json` is a worked example. The agent fills in the
  brand, the catalogue and the copy instead of writing boilerplate token by token.
- **Twenty module specifications** under `shopwright/references/modules/`. Each one
  covers a module of the build and states its scope, data model, routes, UI
  states, security requirements, acceptance tests and a "do not" list. The
  validator checks that each one carries all seven sections, in order.
- **A mergeable security gate** — `shopwright/references/security-quick-gate.md`.
  The 27 baseline checks plus 45 e-commerce gap checks, each mapped to an OWASP
  ASVS 5.0.0 chapter, each with a severity, an implementation note, a test method
  and the evidence to record. The validator fails if any check is missing one of
  those, or if the ASVS mapping table omits a check.
- **A checkable premium quality bar** — `shopwright/references/premium-quality-bar.md`
  turns "premium" into criteria a script or a reviewer can actually check, and
  marks which criteria are mandatory.
- **A stack-tier definition** — `shopwright/references/stack-tiers.md` and
  `docs/stacks.md`, including what the label **"untested stack"** means in a
  report and the sentence template that has to accompany it.
- **A motion-graphics explainer** — `tools/motion/` renders a silent,
  caption-carrying 1920×1080 explainer from original code and shapes: a prompt
  typing itself, the pipeline as connected nodes, the tokens blooming into a
  wireframe, the security gate ticking between "verified" and "not verified", the
  database and role diagram, and the title card. The source renders with one
  command and ships with a text alternative.
- **A weekly improvement workflow** — `.github/workflows/weekly-improvement.yml`
  runs the validator, looks for outdated pinned versions and removed framework
  APIs, and opens a single issue with what it finds. It never opens a duplicate.
- **A scaffold regression test** — `shopwright/scripts/test-scaffold.mjs` runs the
  generator against the example brief and asserts the expected files, the
  feature-gated inclusions and exclusions, the absence of unresolved placeholders
  and the shape of the generated migrations and tokens.
- **Repository polish** — `CHANGELOG.md`, `ROADMAP.md`, `CODEOWNERS`, `SUPPORT.md`,
  `CITATION.cff`, `docs/architecture.md`, `docs/how-it-works.md`, `docs/stacks.md`,
  `docs/security.md`, `docs/faq.md`, `docs/validation.md`, `docs/bn/README.md`,
  issue templates, a pull-request template and Dependabot configuration.

### Changed

- **The validator** now checks the new frontmatter name, the twenty module
  sections, the security gate's completeness, the absence of committed interface
  screenshots, the absence of Bengali outside `docs/bn/`, and the absence of a
  document that prescribes a framework version. Its line budget for `SKILL.md`
  drops from 500 lines to 250.
- **The CI workflow** gains a scaffold job and a reference-storefront job, loses
  the release-archive validation job that depended on the committed `.zip`, and
  gains a check that no raster interface screenshot is committed. The action
  versions are pinned to current majors.
- **The brand assets** — the logo, the hero banner and the architecture diagram —
  now carry the Shopwright name.
- **The prose no longer pins framework versions.** The documents said "Next.js 15"
  and similar in five places. They now say "current stable" and tell the reader to
  resolve the version with `npm view <package> version`, which is the rule the
  repository already claimed to follow.

### Removed

- The 95 raster interface screenshots, the workflow GIF, the release archive, the
  competitor reference audit, the visual-comparison report and the pixel-difference
  summary.
- `shopwright/references/nutrobite-reference-audit.md`.
- The capture, compare, contact-sheet, GIF and one-off patch tooling.
- The remaining Bengali text in the repository outside `docs/bn/`.

---

## [1.1.0] — 2026-12-05

The multi-industry acceptance release. Full detail in
[`shopwright/CHANGELOG.md`](shopwright/CHANGELOG.md).

### Added

- Five further industry applications — portfolio, AI SaaS, restaurant, real estate
  and marketplace — each with its own database, migrations, row-level-security
  policies, design system and test suite.
- Two more worked examples, for real estate and for portfolios.
- The ordered runtime-fallback plan for when the preferred stack is unreachable.

### Fixed

Seventeen defects found by that acceptance run, including the row-level-security
helper creation order, the `INSERT … RETURNING` policy interaction, the missing
table privilege that only failed at request time, and the canonical table
vocabulary that three documents had spelled three different ways.

---

## [1.0.0] — 2026-11-30

The first release. Twenty references, seven templates, four worked examples and the
dependency-free validator. Full detail in
[`shopwright/CHANGELOG.md`](shopwright/CHANGELOG.md).

[Unreleased]: https://github.com/zihadmir2008-star/universal-premium-web-architect/compare/v2.0.0...HEAD
[2.0.0]: https://github.com/zihadmir2008-star/universal-premium-web-architect/compare/v1.1.0...v2.0.0
[1.1.0]: https://github.com/zihadmir2008-star/universal-premium-web-architect/releases/tag/v1.1.0
[1.0.0]: https://github.com/zihadmir2008-star/universal-premium-web-architect/releases/tag/v1.0.0
