# Accessibility — the automated pass

This repository runs an **automated** accessibility audit against the reference
storefront and records the result here. The audit is real, it was executed, and
the numbers below are its output.

> **No manual screen-reader pass was performed.** No NVDA, no JAWS, no
> VoiceOver, no keyboard-only walkthrough, no zoom-and-reflow check, no
> automated test on a real screen reader. What follows is an axe-core pass and
> nothing more. An automated pass does not replace a manual one, and this
> document does not claim that it does.

---

## What was run

| | |
|---|---|
| Date | 2026-12-06 |
| Tool | `tools/a11y/audit.mjs` — axe-core driven through Playwright |
| Node | v26.14.0 |
| `@axe-core/playwright` | 4.14.1 |
| `axe-core` | 4.14.1 |
| `playwright-core` | 1.65.2 |
| Browser | The system Chrome, driven directly — no browser download |
| Viewport | 1440 × 900, device scale factor 1 |
| Rule set | `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22a`, `wcag22aa` |
| Target | `showcase/reference-store`, served locally on port 3000 |
| Result file | `tools/a11y/last-run.json` |

### Reproducing it

```bash
# 1. start the reference storefront
npm --prefix showcase/reference-store run dev

# 2. run the audit against it
node tools/a11y/audit.mjs http://localhost:3000 --self-check --cart
```

`--self-check` injects two textbook defects — an image with no `alt` and a
button with no accessible name — into a real page and asserts that axe reports
them. A clean report is only meaningful if the harness is capable of failing,
so the self-check runs first and the audit refuses to continue if it does not.

The tool exits `1` when a serious or critical violation is found, so it can be
used as a gate rather than only as a report.

---

## The self-check

```
Self-check
  injected defects: image-alt, button-name
  axe reported:     button-name, image-alt
SELF-CHECK OK: the harness detects known defects.
```

The harness proved it can find a violation that is really there.

---

## The result

**11 routes audited. 0 routes skipped. 0 violations. 0 serious or critical.**

| Route | State | Violations | axe rules passed |
|---|---|---|---|
| `/` | default | 0 | 24 |
| `/shop` | default | 0 | 27 |
| `/product/classic-weekender` | default | 0 | 29 |
| `/cart` | default | 0 | 22 |
| `/checkout` | default | 0 | 22 |
| `/account` | default | 0 | 22 |
| `/wishlist` | default | 0 | 22 |
| `/admin` | default | 0 | 26 |
| `/search` | default | 0 | 26 |
| `/cart` | cart-filled | 0 | 26 |
| `/checkout` | cart-filled | 0 | 30 |

The last two matter more than they look. A shopper with an empty cart sees an
empty-state page, and an empty-state page is not the page a shopper uses. The
`cart-filled` runs set a cart cookie so the real line items, the quantity
controls and the checkout form are what axe actually inspected.

The product route uses `classic-weekender`, a slug read out of
`showcase/reference-store/src/lib/catalogue.ts` rather than hard-coded, so the
audit follows the catalogue.

---

## What this pass does **not** cover

Read this list before treating the zero above as a claim about accessibility.

| Not covered | Why it matters |
|---|---|
| **Screen readers** | axe reads the DOM. It does not hear what NVDA says. A page can have no axe violations and be unusable with a screen reader. |
| **Keyboard operation** | Whether a control can be reached, operated and escaped with the keyboard alone. A focus trap or a missing focus ring is invisible to axe. |
| **Focus order and focus visibility** | axe checks that a focusable element exists; it does not check that the order makes sense or that the focus is visible. |
| **Reflow and zoom** | At 200 % zoom, and at a 320 CSS-pixel viewport, the layout must not lose content. Not tested here. |
| **Text alternatives in context** | axe checks that an `alt` attribute exists. Whether it is *useful* is a judgement, and a judgement a tool cannot make. |
| **Motion and `prefers-reduced-motion`** | Whether the animation is genuinely removable. |
| **Colour contrast in real content** | axe samples computed colours; it does not judge a design. |
| **Mobile viewports and touch targets** | The audit ran at 1440 × 900 only. |
| **Third-party and embedded content** | Anything loaded after the page settled. |
| **Cognitive accessibility** | Plain language, consistent navigation, error messages that say what to do. |

---

## Findings and what was changed

**No violations were found, so nothing was changed to fix one.** That is a
result, not an excuse: the reference storefront was written to the
[premium quality bar](../shopwright/references/premium-quality-bar.md) and the
[accessibility reference](../shopwright/references/accessibility-and-performance.md),
and the audit is what proves those rules held on the real pages.

The rules the storefront is expected to satisfy, and that axe confirmed:

- every image has an `alt` attribute
- every interactive control has an accessible name
- the document has a language
- headings form a hierarchy without skipping levels
- every form control has a label
- colour contrast meets the AA thresholds

---

## What to do next

1. **Do a manual screen-reader pass.** NVDA on Windows, or VoiceOver on macOS.
   Walk the home page, the product page, the cart and the checkout. Write down
   what you hear.
2. **Do a keyboard-only pass.** Unplug the mouse. Reach the cart, reach the
   checkout, submit it, and get back out of any dialog.
3. **Test at 320 CSS pixels and at 200 % zoom.**
4. **Turn on `prefers-reduced-motion`** and check that the motion is gone.
5. **Add the audit to CI.** It is a script with a non-zero exit code; it
   belongs in the workflow next to the other gates.

Until those are done, the honest summary is: *an automated pass found no
violations, and a manual pass has not been performed.*
