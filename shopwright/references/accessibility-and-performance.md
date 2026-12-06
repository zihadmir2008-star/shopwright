# Accessibility & Performance Reference

Executable rules and code for WCAG 2.2 AA conformance and a measured performance budget in
a Next.js App Router site.

Applies to: Next.js App Router, React, Tailwind CSS, shadcn/ui, `motion`,
`lucide-react`, Playwright, axe-core.

Sibling references (path is relative to the skill root):
`references/testing-and-quality-assurance.md`, `references/seo-and-content.md`,
`references/acceptance-criteria.md`, `references/backend-architecture.md`.

---

## 1. Baseline definition

The accessibility baseline is **WCAG 2.2 Level AA**. The performance baseline is the
current Core Web Vitals thresholds, measured at the 75th percentile of real user traffic:

| Metric | Threshold | What it measures |
| --- | --- | --- |
| LCP (Largest Contentful Paint) | ≤ 2.5 s | When the largest visible element finished rendering |
| INP (Interaction to Next Paint) | ≤ 200 ms | How long the page takes to respond to a user interaction |
| CLS (Cumulative Layout Shift) | ≤ 0.1 | How much visible content jumps while loading |

Verify the current published thresholds at `web.dev/articles/vitals` before repeating them
in a report or a contract; they are periodically revised. The values above are the ones in
force for this skill; if the official page disagrees, follow the official page and note the
discrepancy in the completion report.

### 1.1 The tension rule

> Never sacrifice usability for an effect. Every animation is removable through
> `prefers-reduced-motion`, and no accessibility feature is ever traded away for a
> performance number.

Concretely:

- If a measurement cannot be made because removing the effect fixes it, keep the effect out
  of the critical path and remove it for reduced-motion users.
- A visual effect never becomes the only way to communicate state. If a toast is the only
  signal that a save succeeded, the form also shows a persistent inline confirmation.
- A performance budget is never met by deleting a focus ring, an alt attribute, an error
  message, or a keyboard path.

---

## 2. Accessibility implementation

### 2.1 Semantic HTML first

- A `<button>` performs an action; a `<a>` navigates. A clickable `<div>` with an `onClick`
  is a defect: it is not focusable, has no role, and does not respond to Enter or Space.
- A `<nav>` for navigation, `<main>` for the primary content, `<header>` and `<footer>` for
  the page frame, `<aside>` for complementary content, `<section>` for a themed grouping
  with a heading.
- Exactly one `<main>` per page. One `<h1>` per page.
- Lists are `<ul>`/`<ol>`/`<li>`, not a stack of `<div>`s.
- Tables are `<table>` with `<caption>`, `<thead>`, `<th scope="col">`, and `<tbody>`.

```tsx
// correct
<button type="button" onClick={addToCart}>Add to cart</button>

// incorrect
<div onClick={addToCart}>Add to cart</div>
```

### 2.2 Landmarks and heading order

- Landmarks present: `<header>`, `<nav>`, `<main>`, `<footer>`. Give each nav an accessible
  name when there is more than one: `<nav aria-label="Primary">`, `<nav aria-label="Footer">`.
- Heading levels descend without skipping. A card title inside a section is `h3` under a
  section `h2`.
- Validate the order programmatically in a Playwright assertion (see §3.3).

### 2.3 Keyboard navigation

- Every interactive element is reachable with <kbd>Tab</kbd> and operable with <kbd>Enter</kbd>
  or <kbd>Space</kbd> (buttons and links), <kbd>Escape</kbd> (dialogs, menus), arrow keys
  (tabs, menus, listbox), and <kbd>Home</kbd>/<kbd>End</kbd> where the pattern requires them.
- No positive `tabindex`. Use `tabIndex={0}` for a custom widget and `tabIndex={-1}` for a
  programmatically focused element that should not be in the tab order.
- `Escape` closes any overlay.
- Focus is never lost: after a dialog closes, focus returns to the trigger.

### 2.4 Visible focus

The default focus ring must be visible on every interactive element, including on dark
backgrounds and inside cards.

```css
/* src/app/globals.css — Tailwind v4 */
@layer base {
  :root {
    --ring: oklch(0.55 0.16 250);
  }

  /* Keep the ring visible on dark surfaces. */
  :focus-visible {
    outline: 2px solid var(--ring);
    outline-offset: 2px;
    border-radius: inherit;
  }

  /* Only remove the ring where a replacement is guaranteed by :focus-visible. */
  :focus:not(:focus-visible) {
    outline: none;
  }
}

/* Never remove the outline without a replacement. */
a:focus-visible,
button:focus-visible,
input:focus-visible,
select:focus-visible,
textarea:focus-visible,
[role='button']:focus-visible,
[tabindex]:focus-visible {
  outline: 2px solid var(--ring);
  outline-offset: 2px;
}
```

If a design system removes outlines, restore them with a higher-contrast ring, and verify
the ring is at least 2 px thick with 3:1 contrast against adjacent colours (WCAG 2.2
"Focus Appearance" applies at AAA; 2.4.7 "Focus Visible" is the AA requirement).

### 2.5 Skip link

The first focusable element on every page is a skip link. It is visually hidden until
focused, then visible and positioned at the top-left of the viewport.

```tsx
// src/components/layout/SkipLink.tsx
export function SkipLink() {
  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:text-black focus:shadow-lg"
    >
      Skip to main content
    </a>
  );
}
```

```tsx
// src/app/[locale]/layout.tsx
import { SkipLink } from '@/components/layout/SkipLink';

<SkipLink />
<Header />
<main id="main-content" tabIndex={-1}>{children}</main>
<Footer />
```

`main` carries `tabIndex={-1}` so the skip link can move focus to it in every browser.
`#main-content` must exist exactly once in the document.

### 2.6 Accessible names

- Every interactive element has a non-empty accessible name.
- Icon-only buttons use `<span className="sr-only">Remove item</span>` inside the button.
- A visible text label takes priority over `aria-label`; use `aria-label` only to add
  information that the visible text lacks. A visible "Save" button labelled
  `aria-label="Save your shipping address"` is fine; a visible "Save" button labelled
  `aria-label="Submit"` is harmful because voice-control users say "click Save".
- `<Image>` always has an `alt` attribute: descriptive for informative images, `alt=""` for
  decorative images.

```tsx
<button type="button" onClick={removeItem}>
  <Trash2 aria-hidden="true" className="size-4" />
  <span className="sr-only">Remove {product.name} from cart</span>
</button>
```

### 2.7 ARIA: the first rule of ARIA

No ARIA is better than bad ARIA. Native HTML carries the semantics already.

| Pattern | Native HTML | Only add ARIA when |
| --- | --- | --- |
| Button | `<button>` | Never, unless an unusual role is genuinely required |
| Dialog | `<dialog>` or a div with `role="dialog"` | Always add `aria-modal="true"` and a label |
| Disclosure | `<button aria-expanded>` + controlled region | Always pair `aria-expanded` with `aria-controls` |
| Tabs | `<button role="tab" aria-selected>` in `role="tablist"` | When the visual design is not a plain list of links |
| Combobox | `<input role="combobox" aria-expanded aria-controls>` | When filtering suggestions live |
| Live region | `<div aria-live="polite">` | Only for messages that appear without a page load |

- `aria-label` overrides the element's content as the accessible name. Do not use it to
  rename a button whose visible text is already correct.
- `aria-hidden="true"` removes an element from the accessibility tree. Use it only for
  decorative icons or content duplicated elsewhere.
- `role="presentation"` / `role="none"` removes list semantics from a wrapper that exists
  purely for styling.
- `aria-describedby` and `aria-labelledby` must point at real element IDs that exist in the
  same document.

### 2.8 Form validation messaging

Three mechanisms, used together:

1. The error message is programmatically associated with its input.
2. The invalid input is marked `aria-invalid="true"`.
3. An error summary at the top of the form receives focus on submit failure and links to
   each failing field.

```tsx
// src/components/forms/Field.tsx
import { useId } from 'react';

type FieldProps = {
  label: string;
  error?: string;
  hint?: string;
  children: (props: {
    id: string;
    'aria-invalid': boolean;
    'aria-describedby': string | undefined;
  }) => React.ReactNode;
};

export function Field({ label, error, hint, children }: FieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ');

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children({
        id,
        'aria-invalid': Boolean(error),
        'aria-describedby': describedBy || undefined,
      })}
      {hint ? (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
```

```tsx
// src/components/forms/ErrorSummary.tsx
'use client';

import { useEffect, useRef } from 'react';

type ErrorSummaryProps = {
  errors: Array<{ fieldId: string; message: string }>;
};

export function ErrorSummary({ errors }: ErrorSummaryProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (errors.length > 0) ref.current?.focus();
  }, [errors.length]);

  if (errors.length === 0) return null;

  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="alert"
      aria-labelledby="error-summary-heading"
      className="rounded-md border border-destructive bg-destructive/10 p-4"
    >
      <h2 id="error-summary-heading" className="text-sm font-semibold">
        There is a problem
      </h2>
      <ul className="mt-2 list-disc pl-5">
        {errors.map((error) => (
          <li key={error.fieldId}>
            <a href={`#${error.fieldId}`}>{error.message}</a>
          </li>
        ))}
      </ul>
    </div>
  );
}
```

Server-side validation errors from a Server Action are returned to the client and rendered
through the same components, so a validation failure is announced, not just coloured red.

### 2.9 Dialog: focus trap, `aria-modal`, Escape, focus return

```tsx
// src/components/ui/dialog.tsx
'use client';

import { useCallback, useEffect, useId, useRef } from 'react';
import { useFocusTrap } from '@/hooks/useFocusTrap';

type DialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
};

export function Dialog({ open, onOpenChange, title, description, children }: DialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  // useId, not Math.random(): the id must be identical on the server and on the client,
  // or the aria-labelledby pairing causes a hydration mismatch.
  const titleId = useId();
  const descriptionId = `${titleId}-description`;

  // Remember the trigger so focus can be restored on close.
  useEffect(() => {
    if (open) {
      triggerRef.current = document.activeElement as HTMLElement | null;
    }
  }, [open]);

  const handleClose = useCallback(() => {
    onOpenChange(false);
    triggerRef.current?.focus();
  }, [onOpenChange]);

  // The trap and the Escape handling live in the reusable hook (§2.10).
  useFocusTrap(panelRef, open, handleClose);

  // Move focus inside on open, and lock the background scroll.
  useEffect(() => {
    if (!open) return;

    const panel = panelRef.current;
    const previouslyFocused = document.activeElement as HTMLElement | null;

    const focusFirst = () => {
      const focusables = panel?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusables && focusables.length > 0) {
        focusables[0].focus();
      } else {
        panel?.focus();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(focusFirst, 0);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(focusTimer);
      // If the trigger is gone (unmounted mid-dialog), fall back to the body.
      (previouslyFocused ?? document.body).focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-black/50"
        onClick={handleClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className="relative w-full max-w-lg rounded-lg bg-white p-6 shadow-xl"
      >
        <h2 id={titleId} className="text-lg font-semibold">
          {title}
        </h2>
        {description ? (
          <p id={descriptionId} className="mt-1 text-sm text-muted-foreground">
            {description}
          </p>
        ) : null}
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}
```

Two details worth copying into every dialog: the title id comes from `useId()` so the
server and the client render the same `aria-labelledby` value, and the focus trap itself
comes from the shared hook rather than being re-implemented per component.

Checklist for every overlay: focus moves inside on open; focus is trapped by
<kbd>Tab</kbd>/<kbd>Shift+Tab</kbd>; <kbd>Escape</kbd> closes; focus returns to the trigger on
close; background scroll is locked; `aria-modal="true"` is set; the dialog has a programmatic
name.

### 2.10 Focus trap hook (reusable)

```ts
// src/hooks/useFocusTrap.ts
'use client';

import { useEffect, type RefObject } from 'react';

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function useFocusTrap(
  containerRef: RefObject<HTMLElement | null>,
  active: boolean,
  onEscape?: () => void,
) {
  useEffect(() => {
    if (!active) return;
    const container = containerRef.current;
    if (!container) return;

    const getFocusables = () =>
      Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (element) => element.offsetParent !== null,
      );

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onEscape?.();
        return;
      }
      if (event.key !== 'Tab') return;

      const focusables = getFocusables();
      if (focusables.length === 0) {
        event.preventDefault();
        container.focus();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const activeElement = document.activeElement;

      if (event.shiftKey && (activeElement === first || !container.contains(activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [containerRef, active, onEscape]);
}
```

### 2.11 Drawers and sheets

A drawer is a dialog with a different shape: same `role="dialog"`, same
`aria-modal="true"`, same focus trap, same Escape handling, same focus return. Style it with
`data-[state=open]:translate-x-0` transitions and keep the semantics identical. A drawer
that only slides in visually, without `aria-modal`, is a modal to sighted users and a
regular `<div>` to everyone else.

### 2.12 Tabs, accordions, menus

Tabs — follow the WAI-ARIA tabs pattern:

```tsx
<div role="tablist" aria-label="Product details" className="flex gap-1">
  {tabs.map((tab) => (
    <button
      key={tab.id}
      role="tab"
      id={`tab-${tab.id}`}
      aria-selected={tab.id === activeTab}
      aria-controls={`panel-${tab.id}`}
      tabIndex={tab.id === activeTab ? 0 : -1}
      onClick={() => setActiveTab(tab.id)}
      onKeyDown={(event) => {
        if (event.key === 'ArrowRight') setActiveTab(nextTabId());
        if (event.key === 'ArrowLeft') setActiveTab(previousTabId());
      }}
    >
      {tab.label}
    </button>
  ))}
</div>
<div role="tabpanel" id={`panel-${activeTab}`} aria-labelledby={`tab-${activeTab}`} tabIndex={0}>
  {activeTabContent}
</div>
```

Accordion — use the native disclosure pattern:

```tsx
<div>
  <h3>
    <button
      type="button"
      aria-expanded={isOpen}
      aria-controls={`panel-${id}`}
      id={`trigger-${id}`}
      onClick={() => setOpen((value) => !value)}
    >
      {title}
    </button>
  </h3>
  <div id={`panel-${id}`} role="region" aria-labelledby={`trigger-${id}`} hidden={!isOpen}>
    {content}
  </div>
</div>
```

Menus — a menu is for a list of *actions*, not a list of *links*. A navigation dropdown is a
nav with links and it does not need `role="menu"`.

### 2.13 Tables

```tsx
<table className="w-full border-collapse text-left text-sm">
  <caption className="sr-only">Orders placed in the last 30 days</caption>
  <thead>
    <tr>
      <th scope="col">Order</th>
      <th scope="col">Date</th>
      <th scope="col">Total</th>
      <th scope="col">Status</th>
    </tr>
  </thead>
  <tbody>
    {orders.map((order) => (
      <tr key={order.id}>
        <th scope="row" className="font-medium">
          <a href={`/en/account/orders/${order.id}`}>{order.reference}</a>
        </th>
        <td>{formatDate(order.createdAt)}</td>
        <td>{formatMoney(order.total)}</td>
        <td>{order.status}</td>
      </tr>
    ))}
  </tbody>
</table>
```

- `<th scope="col">` in the header row, `<th scope="row">` for the row's identity cell.
- A table used purely for layout must be replaced with CSS grid or flexbox — a layout table
  makes the content unreadable to a screen reader.
- Sortable columns: put `aria-sort="ascending | descending | none"` on the `<th>`, and make
  the sort control a `<button>` inside the `<th>`.

### 2.14 Colour contrast

WCAG 2.2 AA requires 4.5:1 for normal text, 3:1 for large text (18.66 px bold or 24 px
regular and above), and 3:1 for non-text contrast (UI component boundaries, icons that
carry meaning, focus indicators).

The formula: `(L1 + 0.05) / (L2 + 0.05)`, where `L` is the relative luminance of each
colour. Relative luminance per channel: `c = channel / 255`, then
`c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4`, and `L = 0.2126R + 0.7152G + 0.0722B`.

```ts
// src/lib/color/contrast.ts
export function relativeLuminance(hex: string): number {
  const value = hex.replace('#', '');
  const channels = [0, 2, 4].map((offset) => {
    const c = parseInt(value.slice(offset, offset + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

export function contrastRatio(foreground: string, background: string): number {
  const l1 = relativeLuminance(foreground);
  const l2 = relativeLuminance(background);
  const [lighter, darker] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (lighter + 0.05) / (darker + 0.05);
}
```

Use it in a unit test rather than by eye:

```ts
import { describe, expect, it } from 'vitest';
import { contrastRatio } from '@/lib/color/contrast';

describe('contrastRatio', () => {
  it('reports the ratio for a known pair', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
  });

  it('flags body text below the 4.5:1 AA threshold', () => {
    expect(contrastRatio('#9ca3af', '#ffffff')).toBeLessThan(4.5);
  });
});
```

Never convey information by colour alone. Errors are marked with an icon and text, not just
a red border.

### 2.15 Target size (WCAG 2.2 new criterion, 2.5.8)

Minimum 24×24 CSS pixels for a pointer target, with these exceptions: inline links in a
sentence, targets sized by the author, essential cases, and spacing that makes an undersized
target effectively large enough.

- Icon buttons get `size-9` (36 px) or larger, not `size-4`.
- Adjacent destructive controls get at least 8 px of separation so a mis-tap cannot hit the
  wrong one.
- Use `p-2` padding to grow the hit area without changing the visual size.

```tsx
<button
  type="button"
  aria-label="Remove item"
  className="inline-flex size-9 items-center justify-center rounded-md"
>
  <Trash2 aria-hidden="true" className="size-4" />
</button>
```

### 2.16 Reduced motion

```css
/* src/app/globals.css */
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

For `motion` (Framer Motion), use the `useReducedMotion` hook and the `MotionConfig`
provider:

```tsx
// src/components/providers/MotionProvider.tsx
'use client';

import { MotionConfig } from 'motion/react';
import { useReducedMotion } from 'motion/react';

export function MotionProvider({ children }: { children: React.ReactNode }) {
  const reduceMotion = useReducedMotion();

  return (
    <MotionConfig reducedMotion={reduceMotion ? 'always' : 'never'}>{children}</MotionConfig>
  );
}
```

`reducedMotion="always"` makes `motion` skip transform and layout animations while keeping
opacity changes, which keeps state transitions legible without motion.

Autoplaying video, parallax, and scroll-jacking are disabled entirely under reduced motion.
Any looping decorative animation is stopped, not merely shortened.

### 2.17 Screen-reader announcements for dynamic UI

```tsx
// src/components/ui/toaster.tsx
'use client';

import { useEffect, useState } from 'react';

type Toast = { id: number; message: string };

export function Toaster() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  // The live region exists in the DOM before any message arrives, so the first
  // announcement is not swallowed by the region being inserted at the same time.
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex flex-col gap-2">
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {toasts.map((toast) => (
          <p key={toast.id}>{toast.message}</p>
        ))}
      </div>
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className="pointer-events-auto rounded-md bg-neutral-900 px-4 py-2 text-sm text-white shadow-lg"
        >
          {toast.message}
        </div>
      ))}
    </div>
  );
}
```

Rules for live regions:

- Use `aria-live="polite"` for confirmations and status; use `aria-live="assertive"` (or
  `role="alert"`) only for errors that interrupt.
- The live region container must exist in the DOM before the message is inserted.
- Do not announce the entire page after a client-side navigation.
- A toast that is the only feedback for a failed action must also appear inline next to the
  control that failed.

### 2.18 Images and media

- Informative images: descriptive `alt`.
- Decorative images: `alt=""`.
- Purely decorative background images via CSS: not in the accessibility tree at all.
- Video: `<video>` needs captions (`<track kind="captions">`) if it carries meaning.
- An icon that is the only content of a control needs a text alternative — a `<span
  className="sr-only">` inside the control.

### 2.19 Language of a page and of parts

- `<html lang="bn">` / `<html lang="en">` set per locale.
- A passage in another language inside a page: `<span lang="en">`.

---

## 3. Accessibility testing

### 3.1 axe-core in Playwright

```bash
npm install --save-dev @axe-core/playwright axe-core
```

```ts
// e2e/helpers/a11y.ts
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

export async function analyseA11y(page: Page) {
  return new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
}
```

```ts
// e2e/a11y.spec.ts
import { test, expect } from '@playwright/test';
import { analyseA11y } from './helpers/a11y';

const routes = ['/en', '/en/shop', '/en/products/olive-running-shoe', '/en/cart', '/en/login'];

for (const route of routes) {
  test(`no serious axe violations on ${route}`, async ({ page }) => {
    await page.goto(route);
    await page.waitForLoadState('networkidle');

    const results = await analyseA11y(page);
    const blocking = results.violations.filter(
      (violation) => violation.impact === 'serious' || violation.impact === 'critical',
    );

    expect(
      blocking.map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        nodes: violation.nodes.map((node) => node.target),
      })),
    ).toEqual([]);
  });
}
```

`serious` and `critical` violations fail the build. `moderate` and `minor` violations are
recorded in the QA checklist as known issues with a stated reason, not silently dropped.

### 3.1.1 Reporting an automated pass honestly

Two rules, and they are the difference between a useful report and a false one.

**1. Prove the harness can fail.** A clean axe run means nothing if the harness
would report a violation as "clean" no matter what. Inject a known defect into a
real page — an `<img>` with no `alt`, a `<button>` with no accessible name —
and assert that axe reports the matching rule ids before trusting a zero:

```ts
const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
const found = results.violations.map((v) => v.id);
expect(found).toContain('image-alt');
expect(found).toContain('button-name');
```

**2. Say what the pass did not cover.** An automated pass is a real result and
it is still not a manual pass. The report names the tool and the rule set
(`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22a`, `wcag22aa`), the routes
and the viewport it ran at, the violation count by impact — and then it states
plainly that **no screen reader was used**, that the keyboard walkthrough was
not done, and that reflow at 320 px and 200 % zoom was not tested. A page can
have no axe violations and be unusable with a screen reader.

Audit the states a user actually meets. An empty cart is not the page a shopper
uses; the same is true of a closed `<dialog>`, whose contents are not in the
accessibility tree at all.

### 3.2 Keyboard-only walkthrough

Automate the parts that can be automated, then walk the rest by hand and record it.

```ts
// e2e/keyboard.spec.ts
import { test, expect } from '@playwright/test';

test('the skip link moves focus to main content', async ({ page }) => {
  await page.goto('/en');

  await page.keyboard.press('Tab');
  const firstFocus = await page.evaluate(() => document.activeElement?.textContent?.trim());
  expect(firstFocus).toBe('Skip to main content');

  await page.keyboard.press('Enter');
  await expect(page.locator('#main-content')).toBeFocused();
});

test('the add-to-cart dialog traps focus and restores it on Escape', async ({ page }) => {
  await page.goto('/en/products/olive-running-shoe');

  const trigger = page.getByRole('button', { name: /add to cart/i });
  await trigger.focus();
  await page.keyboard.press('Enter');

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  // Tab through every focusable element; focus must never leave the dialog.
  for (let index = 0; index < 12; index += 1) {
    await page.keyboard.press('Tab');
    const insideDialog = await page.evaluate(() => {
      const dialogElement = document.querySelector('[role="dialog"]');
      return dialogElement?.contains(document.activeElement) ?? false;
    });
    expect(insideDialog).toBe(true);
  }

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});
```

Manual walkthrough, recorded in `templates/qa-checklist.md`:

| Step | Action | Expected | Result |
| --- | --- | --- | --- |
| 1 | Tab from page load | Skip link is the first stop and becomes visible | |
| 2 | Tab through the header | Every nav item is reachable and the order matches the visual order | |
| 3 | Open the mobile nav | Focus moves into the drawer; Escape closes it and returns focus | |
| 4 | Complete the checkout form with errors | An error summary receives focus and each error links to its field | |
| 5 | Open a product dialog | Focus is inside; Tab cycles; Escape closes; focus returns to the trigger | |
| 6 | Add to cart with the mouse | A confirmation is announced in the live region | |

### 3.3 Heading order assertion

```ts
test('heading levels never skip', async ({ page }) => {
  await page.goto('/en/shop');

  const levels = await page
    .locator('h1, h2, h3, h4, h5, h6')
    .evaluateAll((nodes) =>
      nodes
        .filter((node) => (node as HTMLElement).offsetParent !== null)
        .map((node) => Number(node.tagName.slice(1))),
    );

  expect(levels[0]).toBe(1);

  for (let index = 1; index < levels.length; index += 1) {
    expect(levels[index] - levels[index - 1]).toBeLessThanOrEqual(1);
  }
});
```

### 3.4 Screen-reader spot checks

Automated tools catch roughly a third of accessibility defects. For each archetype, run one
manual pass with at least one screen reader and record what was heard:

| Check | What to listen for | Where to record |
| --- | --- | --- |
| Navigation | Landmark names announced ("navigation, Primary") | QA checklist |
| Page title | A unique title that identifies the page | QA checklist |
| Headings | A single H1, then a sensible outline | QA checklist |
| Buttons | A name matching the visible label | QA checklist |
| Form errors | The summary announced, then each field's error | QA checklist |
| Add to cart | A confirmation announced politely | QA checklist |
| Dialog | Name, role, and state announced on entry | QA checklist |
| Price changes | The new total announced after a quantity change | QA checklist |

### 3.5 What to record

For every page reviewed, record: route, viewport, the axe violation count by impact, the
keyboard walkthrough result, the screen-reader result, and any defect with a screenshot
path. Use `templates/qa-checklist.md` as the artifact.

---

## 4. Performance budget

### 4.1 Core Web Vitals thresholds

LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1, at the 75th percentile. Verify the current values at
`web.dev/articles/vitals` before citing them.

### 4.2 Bundle and asset budgets

| Budget | Limit | How to measure |
| --- | --- | --- |
| First Load JS (shared) | ≤ 120 KB gzip | `next build` output, "First Load JS" column |
| Route bundle (any single route) | ≤ 170 KB gzip | `next build` output per route |
| Client JS on a content page | ≤ 40 KB gzip | The build output minus the framework baseline |
| Hero image | ≤ 250 KB | File size of the uploaded asset before optimisation |
| Product card image | ≤ 80 KB | File size of the uploaded asset |
| Font payload (per weight, per subset) | ≤ 45 KB | WOFF2 file size |
| Total fonts loaded on a page | ≤ 3 files | `next/font` output |
| Third-party scripts | 0 on checkout and product pages | Network log |

A route that exceeds the route budget must justify it in the completion report or be
refactored — a carousel, an editor, and a chart library on the same page is a common cause.

### 4.3 Images

- Always use `next/image` for content images. Set `sizes` correctly — a wrong `sizes`
  attribute makes the browser pick the wrong candidate and download a needlessly large file.
- `priority` (or `preload`) only on the single LCP image of the page. Two priority images
  compete for bandwidth and both get worse.
- Everything below the fold is lazy by default; do not add `loading="eager"` to it.
- Use `fill` with a sized parent for responsive cards, or explicit `width`/`height` for
  fixed-size images. Never use `fill` without a positioned parent with a defined height.
- Use `placeholder="blur"` with a tiny base64 preview for large hero images only; the blur
  placeholder itself is inlined into the HTML and costs bytes on every page load.

```tsx
// above-the-fold hero: the only priority image on the page
<Image
  src={hero.src}
  alt={hero.alt}
  fill
  priority
  sizes="100vw"
  className="object-cover"
/>

// below-the-fold card
<Image
  src={card.src}
  alt={card.alt}
  width={640}
  height={800}
  sizes="(min-width: 1280px) 320px, (min-width: 768px) 45vw, 92vw"
  className="h-auto w-full rounded-lg"
/>
```

```tsx
// responsive art direction with a local source set
<picture>
  <source media="(min-width: 1024px)" srcSet="/images/hero-wide.avif" type="image/avif" />
  <source media="(min-width: 1024px)" srcSet="/images/hero-wide.webp" type="image/webp" />
  <Image src="/images/hero.avif" alt={hero.alt} fill priority sizes="100vw" />
</picture>
```

Rules:

- Serve AVIF with a WebP fallback and a raster fallback for older browsers.
- The `alt` comes from the media record, not from the file name.
- Never use `<img>` with a raw `<img>` element for content images; it loses the optimiser,
  the `sizes` handling, and the lazy loading.

### 4.4 Fonts

```ts
// src/app/layout.tsx
import { Inter, Noto_Sans_Bengali } from 'next/font/google';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-latin',
  preload: true,
});

const bengali = Noto_Sans_Bengali({
  subsets: ['bengali'],
  display: 'swap',
  variable: '--font-bengali',
  preload: true,
});

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${bengali.variable}`}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
```

- `next/font` self-hosts the font files at build time: no third-party request, no
  render-blocking CSS from a font CDN, and no privacy issue.
- `display: 'swap'` shows the fallback immediately instead of blocking text on an invisible
  font. Use `display: 'optional'` for a site where a slow font is worse than a fallback.
- Subset aggressively: `latin` for English, `bengali` for Bengali. Do not ship a
  Devanagari-range Bengali font to every page.
- Only preload the fonts used above the fold. Preloading every weight defeats the point.
- Reduce the number of weights: two weights (a text weight and a semibold for headings) is
  usually enough.

### 4.5 Avoiding layout shift

- Every image, video, and embed has a reserved box: `width`/`height`, or a `fill` parent
  with `aspect-ratio`.
- Font fallback metrics are adjusted so the swap does not move text:

```css
@font-face {
  font-family: 'Inter Fallback';
  src: local('Arial');
  size-adjust: 107%;
  ascent-override: 90%;
  descent-override: 22%;
  line-gap-override: 0%;
}
```

- No content is injected above existing content after load. Announcements, banners, and
  toasts are absolutely positioned or reserved in the layout.
- Skeletons match the final content's dimensions.

### 4.6 JavaScript budget and code splitting

- Prefer Server Components. A component becomes a Client Component only when it needs
  state, an event handler, a browser API, or a client-only library.
- `motion` components are client components. Wrap them so the motion library is only
  loaded on the routes that animate, and only for the interactive island.
- Use `next/dynamic` for heavy, below-the-fold, or conditionally rendered widgets.

```tsx
// src/components/catalog/ProductGallery.tsx
'use client';

import dynamic from 'next/dynamic';

const Lightbox = dynamic(() => import('./Lightbox'), {
  ssr: false,
  loading: () => <div className="aspect-square w-full animate-pulse rounded-lg bg-muted" />,
});

export function ProductGallery({ images }: { images: Array<{ src: string; alt: string }> }) {
  return (
    <div>
      {/* the first image renders server-side as a normal next/image */}
      <Lightbox images={images} />
    </div>
  );
}
```

- Route-level splitting is automatic in the App Router: each route is its own bundle.
  Do not defeat it by importing a page-level component into the root layout.
- Never import an entire icon library into a server-rendered module. `lucide-react`
  supports per-icon imports (`import { ShoppingCart } from 'lucide-react'`) — keep it that
  way.
- Audit the client payload in production, not in development:

```bash
npm run build
npm run start
# then open the Network panel, filter by JS, and record the transferred total per route
```

### 4.7 Data fetching and caching

```ts
// src/lib/catalog/products.ts
import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';

export const getProductBySlug = cache(async (slug: string) => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('products')
    .select('id, slug, name, short_description, hero_image_path, status, updated_at')
    .eq('slug', slug)
    .eq('status', 'published')
    .single();

  if (error) return null;
  return data;
});
```

- `cache()` deduplicates identical calls within a single request.
- `fetch` in a Server Component with no `cache: 'no-store'` is cached by default. Use
  `cache: 'no-store'` only for data that must be fresh (cart, order status).
- Wrap a dynamic route in `Suspense` with a skeleton so the rest of the page streams
  immediately.
- Never fetch in a Client Component when the data is available on the server. Pass it as
  props instead.

### 4.8 Database query performance

- Select only the columns used. `select('*')` on a wide table ships bytes nobody reads.
- Index every column used in a `where`, `order`, or `join` clause.
- Paginate with a limit and an explicit `order` — an unbounded query on the products table
  will eventually time out.
- Use a count query separately when a total is needed for pagination.
- Check the query plan in the Supabase SQL editor with `explain analyze` before optimising a
  slow query.

```sql
-- run in the Supabase SQL editor for any query that is slow in production
explain analyze
select id, slug, name, price_minor
from products
where status = 'published'
order by created_at desc
limit 24;
```

- N+1 queries are the most common performance defect in this stack: a product grid that
  fetches the category for each product in a loop issues N+1 round trips. Fetch the relation
  in one query with a Supabase join or an embedded resource.

### 4.9 Animation cost

- Animate `transform` and `opacity` only. Animating `width`, `height`, `top`, or `left`
  triggers layout on every frame.
- Keep concurrent animated elements under ~100 on a page; beyond that, jank is visible on
  mid-range devices.
- Do not animate a large blurred backdrop; the blur filter is expensive to composite.
- Use `will-change` sparingly — it reserves memory for every element it touches.

---

## 5. Measurement

### 5.1 Report Core Web Vitals to an endpoint

```bash
npm install web-vitals
```

```ts
// src/components/providers/WebVitalsReporter.tsx
'use client';

import { useReportWebVitals } from 'next/web-vitals';

export function WebVitalsReporter() {
  useReportWebVitals((metric) => {
    const body = JSON.stringify({
      name: metric.name,
      value: metric.value,
      rating: metric.rating,
      id: metric.id,
      path: metric.path,
      navigationType: metric.navigationType,
    });

    // sendBeacon survives the page unloading, unlike fetch
    if (navigator.sendBeacon) {
      navigator.sendBeacon('/api/vitals', body);
    } else {
      void fetch('/api/vitals', { method: 'POST', body, keepalive: true });
    }
  });

  return null;
}
```

```ts
// src/app/api/vitals/route.ts
import { NextResponse } from 'next/server';
import { z } from 'zod';

const payloadSchema = z.object({
  name: z.string(),
  value: z.number(),
  rating: z.string(),
  id: z.string(),
  path: z.string(),
  navigationType: z.string(),
});

export async function POST(request: Request) {
  const parsed = payloadSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid payload' }, { status: 400 });
  }

  // Persist to the analytics store of choice. Log it when no store is configured so the
  // data is not silently lost.
  console.info('[web-vitals]', parsed.data);

  return NextResponse.json({ ok: true });
}
```

The `path` is essential: without it, the report cannot distinguish which page is slow.
The payload is validated with `zod` because it arrives from the browser and is untrusted
input.

### 5.2 Lighthouse CI

```bash
npm install --save-dev @lhci/cli
```

```js
// lighthouserc.js
module.exports = {
  ci: {
    collect: {
      startServerCommand: 'npm run start',
      startServerReadyPattern: 'Ready',
      url: [
        'http://localhost:3000/en',
        'http://localhost:3000/en/shop',
        'http://localhost:3000/en/products/olive-running-shoe',
        'http://localhost:3000/en/cart',
      ],
      numberOfRuns: 3,
      settings: {
        preset: 'desktop',
        chromeFlags: '--no-sandbox --headless',
      },
    },
    assert: {
      assertions: {
        'categories:performance': ['error', { minScore: 0.9 }],
        'categories:accessibility': ['error', { minScore: 0.95 }],
        'categories:seo': ['error', { minScore: 0.9 }],
        'categories:best-practices': ['error', { minScore: 0.9 }],
        'first-contentful-paint': ['warn', { maxNumericValue: 2000 }],
        'largest-contentful-paint': ['error', { maxNumericValue: 2500 }],
        'cumulative-layout-shift': ['error', { maxNumericValue: 0.1 }],
        'total-blocking-time': ['error', { maxNumericValue: 300 }],
        'uses-responsive-images': 'warn',
        'offscreen-images': 'error',
        'unminified-javascript': 'warn',
      },
    },
    upload: {
      target: 'temporary-public-storage',
    },
  },
};
```

```bash
npx lhci autorun
```

`largest-contentful-paint` in Lighthouse is a lab metric measured on a simulated mobile
connection; it is not the field INP. Use Lighthouse for regression gating in CI and the
`web-vitals` reporter for field data.

### 5.3 Verifying the budgets in CI

```bash
# 1. the build prints the per-route JS sizes; fail the job when a route is over budget
npm run build 2>&1 | tee build-output.txt

# 2. assert the budgets with a small script
node scripts/check-bundle-budget.mjs
```

```js
// scripts/check-bundle-budget.mjs
import { readFile } from 'node:fs/promises';

const ROUTE_BUDGET_KB = 170;
const buildOutput = await readFile('build-output.txt', 'utf8');

// Next.js prints a route table with a "First Load JS" column, e.g.
// ○ /en/products/olive-running-shoe     142.3 kB
const routePattern = /([○●ƒ]+)\s+(\/\S+)\s+([\d.]+)\s*kB/g;
const violations = [];

for (const match of buildOutput.matchAll(routePattern)) {
  const [, marker, route, sizeText] = match;
  const sizeKb = Number.parseFloat(sizeText);

  // Dynamic routes are marked with a symbol; their first-load figure excludes
  // per-request data, which is the number that matters for the bundle budget.
  const isStatic = marker === '○' || marker === '●';
  if (isStatic && sizeKb > ROUTE_BUDGET_KB) {
    violations.push(`${route} ships ${sizeKb} kB, budget is ${ROUTE_BUDGET_KB} kB`);
  }
}

if (violations.length > 0) {
  console.error('Bundle budget exceeded:\n' + violations.join('\n'));
  process.exit(1);
}

console.log('Bundle budget OK');
```

Run the same checks as part of the pipeline in
`references/testing-and-quality-assurance.md` and in the deployment workflow in
`references/vercel-deployment.md`.

### 5.4 Manual profiling

- Chrome DevTools → Performance → record a load, look at the Long Tasks panel and the
  main-thread flame chart.
- Next.js DevTools shows the component tree and the render cost of each boundary.
- React DevTools Profiler highlights a slow commit caused by a large client component.
- Test on a throttled CPU (4× slowdown) — a page that feels fine on a workstation can be
  unusable on a mid-range phone.

---

## 6. Accessibility and performance together

| Situation | Decision |
| --- | --- |
| A sticky header causes a layout shift as it appears | Reserve its height in the layout; do not remove the sticky behaviour |
| A carousel animation is expensive | Reduce the number of animated elements; keep the carousel keyboard accessible |
| A video background delays LCP | Use a poster image as the LCP element and load the video after interaction |
| `motion` pushes a page over the JS budget | Load it dynamically on the interactive island only |
| A blur placeholder increases the HTML size | Use blur only on the single hero image |
| A web font causes FOUT and CLS | Use `display: swap` plus adjusted fallback metrics; do not hide the text |
| Reduced motion would break the meaning of an animation | Replace the animation with a static state change, not by disabling the feedback |
| A skeleton screen is cheaper than loading data client-side | Keep the skeleton, but ensure it matches the final layout so CLS stays at zero |

---

## 7. Pre-release accessibility and performance checklist

Print this and fill it in. Record the measured number, not a judgement.

- [ ] Axe-core: 0 serious, 0 critical violations on every listed route
- [ ] Axe-core: moderate/minor violations listed with a reason
- [ ] Keyboard-only pass completed on every critical journey
- [ ] Screen-reader spot check completed on at least one journey per archetype
- [ ] Skip link present and functional on every page
- [ ] Focus visible on every interactive element
- [ ] Every dialog: focus trap, Escape, `aria-modal`, focus return
- [ ] Every form: `aria-invalid`, `aria-describedby`, focusable error summary
- [ ] Live region announces cart, save, and error outcomes
- [ ] Heading order verified programmatically
- [ ] Target size ≥ 24×24 CSS px on all pointer targets
- [ ] Contrast ratio ≥ 4.5:1 for body text, ≥ 3:1 for large text and UI borders
- [ ] Reduced motion verified with the OS setting enabled
- [ ] LCP ≤ 2.5 s (measured)
- [ ] INP ≤ 200 ms (measured, or field data if available)
- [ ] CLS ≤ 0.1 (measured)
- [ ] Route bundle ≤ 170 KB gzip (measured)
- [ ] Images: `next/image` only, correct `sizes`, at most one `priority` per page
- [ ] Fonts: self-hosted via `next/font`, subsetted, `display: swap`
- [ ] No layout shift observed during load (measured with the DevTools performance panel)
- [ ] Lighthouse CI thresholds pass

Any unchecked box must appear in the "Unverified" or "Known issues" section of the
completion report from `references/acceptance-criteria.md`. An unchecked box is not a
failure — an unreported unchecked box is.
