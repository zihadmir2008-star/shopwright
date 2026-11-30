# Premium UI Components

Reusable component specifications for a production site. Each entry gives the
**purpose**, the **anatomy**, the **responsive behavior**, the **interaction states**,
the **accessibility requirements**, and a **code sketch**.

**Token layer:** all colors, sizes, radii, shadows and easings come from
`references/design-system-playbook.md`. Never hardcode a literal value here or in a
component — reference the token (`bg-surface`, `rounded-md`, `shadow-elev-1`,
`ease-standard`). If a value is not a token, it is a defect.

**Duration/easing vocabulary:** `150 ms` micro, `250 ms` standard, `400 ms` emphasis,
never above `600 ms`. Easings: `--ease-standard`, `--ease-entrance`, `--ease-exit`,
`--ease-emphasized`. Full details in `references/motion-animation-engineering.md`.

---

## 1. Component library conventions

### 1.1 Directory layout

```
src/components/
  ui/                  # primitives, one file per component (shadcn/ui pattern)
    button.tsx
    dialog.tsx
    input.tsx
  marketing/           # public-site composites
    announcement-bar.tsx
    site-header.tsx
    hero.tsx
    product-card.tsx
    footer.tsx
  admin/               # admin composites
    data-table.tsx
    kpi-card.tsx
  patterns/            # cross-cutting behaviours
    empty-state.tsx
    error-state.tsx
    loading-skeleton.tsx
    submit-button.tsx
```

### 1.2 Rules

1. **Composition over configuration.** A component with more than ~8 props is two
   components. Do not build a `<Card>` that can also be a banner, a modal and a table.
2. **Variants via `cva`.** One component, a typed variant map, no boolean prop soup.
3. **Server by default.** A component is a server component until it needs state,
   effects or browser APIs. Mark the file `use client` only for that reason.
4. **Never a database model.** Components read typed view models assembled by a
   server-side query. A component never queries the database directly.
5. **One focus treatment.** `focus-visible:outline-2 focus-visible:outline-offset-2
   focus-visible:outline-ring` on every interactive element, from one shared class.
6. **No literal color.** `text-[#333]` is a bug. Use semantic tokens so dark mode works.

### 1.3 The variant pattern

```tsx
// src/components/ui/button.tsx
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md ' +
    'font-medium transition-colors duration-150 ease-standard ' +
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ' +
    'disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-primary-foreground hover:bg-primary-hover',
        secondary: 'bg-surface text-ink border border-border hover:bg-surface-hover',
        ghost: 'text-ink hover:bg-surface-hover',
        danger: 'bg-destructive text-destructive-foreground hover:bg-destructive-hover',
      },
      size: {
        sm: 'h-9 px-3 text-body-sm',
        md: 'h-11 px-5 text-body',
        lg: 'h-13 px-7 text-body-lg',
        icon: 'h-10 w-10',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
```

### 1.4 Server/client boundary table

| Component | Mode | Why |
|---|---|---|
| Announcement bar | Server | Static content; dismiss state via a tiny client child if needed |
| Site header | Server shell + client nav | Shell renders links on the server; only the menu toggles on the client |
| Mobile nav drawer | Client | Needs open/close state, focus trap, scroll lock |
| Mega menu | Client | Hover/focus open state |
| Hero | Server | Content only; the entrance animation wraps it as a client child |
| Product card | Server | Price and stock are server-computed; the add-to-cart button is client |
| Quick view modal | Client | Portal, focus trap, fetching variant data |
| Product gallery | Client | Thumbnail state, zoom, keyboard navigation |
| Cart drawer | Client | Cart state lives in a client provider |
| Filters panel | Client | Range/checkbox state |
| Data table | Server shell + client controls | Rows render on the server; sort/filter/pagination are client or URL-driven |
| Charts | Client | Needs a measurement pass; render a skeleton until mounted |
| Toasts | Client | Portal + timer |
| Dialog / confirm | Client | Focus trap, Escape |
| Settings forms | Client | Field state + pending state |
| Footer | Server | Static links |
| Auth pages | Server shell + client form | Form state and submit feedback |

**Pattern — pass server-rendered children into a client shell.** Keeps content on the
server while the interactive frame is a client component.

```tsx
// components/patterns/drawer.tsx  ('use client')
export function Drawer({ open, onClose, title, children }: DrawerProps) {
  // focus trap, Escape, scroll lock, aria-modal
  return (
    <div role="dialog" aria-modal="true" aria-label={title}>
      <div className="scroll-lock">{children}</div>
    </div>
  );
}

// app/(shop)/layout.tsx  (server)
<DrawerShell open={drawerOpen} title="Shopping cart">
  <CartContents />   {/* server-rendered children, hydrated inside the client shell */}
</DrawerShell>
```

### 1.5 Shared state treatments

| State | Treatment |
|---|---|
| Focus | `focus-visible` ring from `--shadow-focus` / `outline-ring`; never remove it |
| Hover | Color/opacity shift only, `duration-150 ease-standard` |
| Active | 1px inset or `scale-[0.98]` on pressable items |
| Disabled | `opacity-50` + `pointer-events-none`; **never** `cursor-not-allowed` alone |
| Loading | Replace the label with a spinner, keep the button's width to prevent layout shift |
| Error | Inline message tied to the field; the whole form keeps its state |
| Empty | A real empty state with an action — never a blank area |

---

## 2. Component specifications

### 2.1 Announcement bar

**Purpose:** surface a single high-priority message (promotion, shipping notice, outage).
**Anatomy:** optional label · message · optional link · optional dismiss.
**Responsive:** single line on mobile; label and message stack below `sm`. Truncate
with a "more" link rather than hiding the message.
**States:** dismiss is client state; if dismissed, persist in a cookie so it stays
dismissed across pages.
**A11y:** use `<aside role="region" aria-label="Announcement">`; do not use
`role="alert"` (too noisy); the dismiss button needs an accessible name
("Dismiss announcement").

```tsx
export function AnnouncementBar({ message, href }: { message: string; href?: string }) {
  return (
    <aside role="region" aria-label="Announcement" className="bg-ink text-inverted">
      <div className="mx-auto flex max-w-content items-center justify-center gap-3 px-gutter py-2 text-body-sm">
        {href ? <a href={href} className="underline underline-offset-4">{message}</a> : <span>{message}</span>}
      </div>
    </aside>
  );
}
```

### 2.2 Header

**Purpose:** site-wide orientation and access to search, cart and account.
**Anatomy:** logo · primary nav · utilities (search, cart, account) · mobile menu trigger.
**Responsive:** below `lg`, collapse the primary nav into a drawer; keep search and
cart visible in the utility row.
**States:** sticky variants add a border and elevation on scroll.
**A11y:** `<header>` landmark; the logo is the home link with an accessible name;
skip-link target lives immediately after the header.

### 2.3 Sticky navigation

**Purpose:** keep category/nav access available while scrolling long catalog pages.
**Responsive:** sticky on desktop; on mobile use a bottom-anchored mini-bar or a
floating cart button rather than eating vertical space.
**States:** add `shadow-elev-1` and a top border once `scrollY > 8`.
**A11y:** the sticky header must not obscure focused elements — add
`scroll-margin-top` to all `id` targets, or a `scroll-padding-top` on `html`.

### 2.4 Desktop nav

**Purpose:** top-level navigation with optional dropdowns.
**Anatomy:** list of links; one may be a mega-menu trigger.
**States:** hover and `focus-visible` both open a dropdown — keyboard users must not
be excluded. `:focus-within` is the CSS-only fallback.
**A11y:** `<nav aria-label="Primary">`; `<ul>`/`<li>`; current page marked with
`aria-current="page"`.

### 2.5 Mobile nav drawer

**Purpose:** full navigation on small screens.
**Anatomy:** overlay · panel · close button · nav list (optionally accordion groups).
**Responsive:** panel is 100% width below `sm`, max 380 px above it.
**States:** slide in from the right, `250 ms`, `ease-entrance`; close `150 ms`,
`ease-exit`.
**A11y:** `role="dialog"`, `aria-modal="true"`, focus moved into the panel on open,
focus returned to the trigger on close, `Escape` closes, background scroll locked,
`inert` on the rest of the page.

### 2.6 Mega menu

**Purpose:** expose a category tree plus featured content without leaving the page.
**Anatomy:** column of groups · featured panel (image + promo) · optional CTA.
**Responsive:** collapses to the mobile drawer accordion below `lg`.
**States:** opens on hover (desktop) and on click/focus (always).
**A11y:** the trigger is a `<button>` with `aria-expanded` and `aria-controls`; the
panel is a `<div>` referenced by that id; `Escape` closes and returns focus to the
trigger; **do not** use `role="menu"` — that pattern is for application-style menus,
not navigation.

### 2.7 Hero section

**Purpose:** establish the value proposition in one screen.
**Anatomy:** eyebrow · headline · subhead · primary CTA · secondary CTA · media.
**Responsive:** text over media below `md`; split layout above. Headline scales via
`text-h1` (already fluid).
**States:** entrance animation — staggered fade/translate, `400 ms`, `ease-entrance`,
respecting reduced motion.
**A11y:** exactly one `<h1>`; the media has meaningful `alt` or `alt=""` if
decorative; CTAs are real links or buttons.

### 2.8 Editorial layout

**Purpose:** long-form narrative sections — story, values, craft.
**Anatomy:** alternating text/image blocks, pull quotes, stat callouts.
**Responsive:** single column below `md`; 12-column grid above.
**States:** scroll reveal per block, `once`, staggered by ~60 ms.
**A11y:** heading order must be sequential; a pull quote uses `<blockquote><cite>`.

### 2.9 Product card

**Purpose:** present one purchasable product in a grid.
**Anatomy:** media (with hover alternate) · badge (discount/new/out-of-stock) · title ·
price row · rating · variant hint · quick actions (quick view, add to cart).
**Responsive:** 1–2 columns on mobile; the title clamps to 2 lines; the price row
never wraps.
**States:** hover swaps the image; out-of-stock disables add-to-cart and shows a
"notify me" affordance; "adding" shows a spinner in place of the icon.
**A11y:** the whole card is not one link — use a link on the title/image only, and
separate buttons, so keyboard users can reach the actions. The price is text, not an
`aria-label` on a bare div. Badge text states the fact ("Save 21%"), not "badge".

```tsx
<article className="group relative flex flex-col gap-3">
  <div className="relative aspect-square overflow-hidden rounded-lg bg-surface-hover">
    <img src={product.image} alt={product.name} className="h-full w-full object-cover" loading="lazy" />
    {product.discountPercent && (
      <span className="absolute left-3 top-3 rounded-full bg-primary px-2 py-1 text-caption">
        Save {product.discountPercent}%
      </span>
    )}
  </div>
  <h3 className="text-body line-clamp-2">
    <a href={`/products/${product.slug}`} className="hover:underline">{product.name}</a>
  </h3>
  <p className="text-body font-medium tabular-nums">{formatPrice(product.price)}</p>
</article>
```

### 2.10 Service card

**Purpose:** describe a service or capability.
**Anatomy:** icon (optional) · title · description · link.
**Responsive:** stacks below `sm`; equal heights via grid, not fixed height.
**A11y:** the icon is decorative (`aria-hidden`); the title is the link text.

### 2.11 Category card

**Purpose:** drive navigation into a collection.
**Anatomy:** image · title · item count · link.
**Responsive:** 2 columns mobile, 4+ desktop.
**A11y:** the entire card is one link with a clear accessible name
("Sneakers — 24 products").

### 2.12 Featured collection

**Purpose:** promote a curated set (new arrivals, best sellers, seasonal edit).
**Anatomy:** section heading · optional link · horizontal scroll on mobile, grid on
desktop.
**Responsive:** scroll-snap row below `md`.
**A11y:** the scroller has `role="group"` and a label; items are in document order.

### 2.13 Feature section

**Purpose:** explain a differentiator, often with supporting proof.
**Anatomy:** heading · body · supporting visual or metric · optional link.
**Responsive:** stacks below `md`.
**A11y:** heading order sequential.

### 2.14 Testimonials

**Purpose:** social proof.
**Anatomy:** quote · attribution (name, role/context) · optional rating · optional avatar.
**Responsive:** one column mobile, 2–3 desktop.
**States:** carousel optional; if you use one, provide a pause control and keyboard
support.
**A11y:** `<figure>`/`<blockquote>`/`<figcaption>`. **Never fabricate testimonials** —
use real, attributable quotes or omit the section entirely. Do not mark up
`aggregateRating` structured data unless the ratings are real.

### 2.15 Statistics band

**Purpose:** communicate scale or proof points.
**Anatomy:** 2–4 figures · label · optional qualifier.
**Responsive:** 2 columns mobile, 4 desktop.
**States:** count up on scroll into view, `400 ms`; show the final number instantly
under reduced motion.
**A11y:** the number is real text, not a canvas; the label is associated.

### 2.16 Pricing section

**Purpose:** present plans and drive selection.
**Anatomy:** plan name · price · billing period toggle · feature list · CTA · badge
("Most popular").
**Responsive:** cards stack below `lg`; the highlighted plan is not reordered.
**States:** the period toggle is a client component; prices come from the server for
the default period and update over a server action.
**A11y:** the toggle is a labelled group of radio buttons, not a switch without a
label; the feature list is a `<ul>`; the recommended plan is marked in text, not
only by color.

### 2.17 Comparison section

**Purpose:** contrast plans or tiers.
**Anatomy:** table with a feature column and one column per plan · check/dash cells ·
row group headers.
**Responsive:** horizontal scroll with a sticky first column below `lg`; on mobile
consider per-plan cards instead of a squeezed table.
**A11y:** real `<table>` with `<caption>`, `<th scope="col">` and `<th scope="row">`;
a check is `aria-label="Included"` or visually-hidden text, not a bare icon.

### 2.18 Image gallery

**Purpose:** show a product or space from several angles.
**Anatomy:** main image · thumbnail strip · zoom · optional fullscreen lightbox.
**Responsive:** thumbnails become a horizontal strip below `md`; the lightbox goes
full-bleed.
**States:** zoom on click; swipe between images on touch.
**A11y:** thumbnails are real `<button>`s in a group with an accessible name
("View image 3 of 6"); arrow keys move between them; the lightbox is a dialog with
focus trap and `Escape`.

### 2.19 Video section

**Purpose:** show motion, product demo or brand film.
**Anatomy:** poster image · play control · captions/transcript · optional chapters.
**Responsive:** 16:9 container, `object-fit: cover`.
**States:** click-to-play (no autoplay with sound); loading spinner over the poster.
**A11y:** the control has an accessible name; captions/transcript are required for
meaningful video; never autoplay audio.

### 2.20 Newsletter form

**Purpose:** capture email for marketing.
**Anatomy:** label (visually hidden if the placeholder is not a label) · input · submit ·
consent line · success/error message.
**Responsive:** stacks below `sm`.
**States:** pending disables the button; success replaces the form with a confirmation
announced via `aria-live="polite"`.
**A11y:** a placeholder is **not** a label. Associate errors with `aria-describedby`
and `aria-invalid`.

### 2.21 Search interface

**Purpose:** find products or content.
**Anatomy:** input · submit · optional category scope · suggestions · recent searches ·
result count.
**Responsive:** full-width on mobile; inline in the header on desktop.
**States:** loading (skeleton list), no results (suggest alternatives), error (retry).
**A11y:** wrap in a `<search>` element or a labelled `<form role="search">`; results
count announced via `aria-live="polite"`; the input has a visible or programmatic
label.

### 2.22 Footer

**Purpose:** secondary navigation, contact, legal, trust.
**Anatomy:** brand + short statement · link columns (grouped by audience) · contact /
location · social · legal row.
**Responsive:** 4 columns desktop, 2 tablet, 1 mobile with accordions.
**States:** accordions are client components on mobile, static lists on desktop.
**A11y:** `<footer>` landmark; heading levels sequential; each column has a heading
that is not just a label ("For customers", "Company").

### 2.23 Contact form

**Purpose:** receive enquiries.
**Anatomy:** name · email · subject/topic · message · consent · submit · error summary.
**Responsive:** single column below `md`; two columns above for short fields.
**States:** field-level validation on blur, form-level on submit; pending state;
success state.
**A11y:** error summary at the top with links to each invalid field; every input has
a `<label>`; `aria-invalid` + `aria-describedby` on errors; never rely on color
alone.

### 2.24 Authentication pages

**Purpose:** sign in, sign up, reset password, verify email.
**Anatomy:** brand mark · form card · heading · fields · primary action · alternate
action · security note.
**Responsive:** centered card, max width `--container-reading`.
**States:** pending (button spinner), invalid (inline errors), rate-limited (explicit
message with retry time), password strength hint, "check your email" state.
**A11y:** `autocomplete` attributes on every field (`email`, `current-password`,
`new-password`); the error summary receives focus on failure; do not disable submit
on invalid input — let the user submit and show errors.

### 2.25 Dashboard cards (KPI)

**Purpose:** summarize a metric with context.
**Anatomy:** label · value · delta (with direction) · optional sparkline · optional link.
**Responsive:** 1–2 columns mobile, 4 desktop.
**States:** loading skeleton matching the final height; error state with retry.
**A11y:** the delta states direction in text ("up 12% vs last month"), not only an
arrow; use `tabular-nums` so digits align.

### 2.26 Data tables

**Purpose:** show and manipulate records.
**Anatomy:** toolbar (search, filters, actions) · header row (sortable columns) ·
body rows · pagination · selection column · bulk action bar.
**Responsive:** below `lg`, collapse to stacked cards with a label/value list per
row, or allow horizontal scroll with a sticky first column.
**States:** loading (skeleton rows), empty (empty state + action), error (retry),
no filter results (cleared filters prompt), selected (count + actions).
**A11y:** `<table>` with `<caption class="sr-only">`; `<th scope="col">`; sortable
headers are `<button>`s inside `<th>` with `aria-sort`; row actions have accessible
names including the row's subject ("Archive order 1042").

### 2.27 Charts

**Purpose:** show a trend or composition.
**Anatomy:** title · chart · legend · value axis · optional tooltip.
**Responsive:** charts must be readable at 360 px — reduce tick density, allow
horizontal scroll for wide series, and always pair with a summary number.
**States:** no data ("no data for this range"), loading skeleton, error.
**A11y:** provide a text summary or a data table alternative; do not encode meaning in
color alone; the tooltip is not the only way to read a value.
**Rule:** in a demo environment only, label clearly that data is sample data. Never
present fabricated analytics as real.

### 2.28 Settings pages

**Purpose:** configure account, store, or domain settings.
**Anatomy:** sectioned form groups · label + description + control · save bar.
**Responsive:** single column below `lg`; two columns above with sticky section nav.
**States:** dirty state enables the save bar; pending disables it; success toast;
per-field errors keep the user's input.
**A11y:** each control has a `<label>` and, where useful, an `aria-describedby`
description; the save bar is a `role="status"` region announcing "Unsaved changes".

### 2.29 Confirmation dialog

**Purpose:** confirm a destructive or irreversible action.
**Anatomy:** title · consequence description · item name · cancel · confirm.
**Responsive:** centered; on mobile becomes a bottom sheet.
**States:** pending on confirm; destructive variant for irreversible actions.
**A11y:** `role="alertdialog"`, `aria-describedby` pointing at the consequence text,
focus moved to the **cancel** button (or the least destructive action) on open,
`Escape` cancels, focus returns to the trigger on close.

### 2.30 Toast notifications

**Purpose:** transient feedback.
**Anatomy:** message · optional action (undo) · dismiss.
**Responsive:** stacked at the bottom on mobile, bottom-right on desktop.
**States:** success · error · warning · info; auto-dismiss for success/info only;
errors persist until dismissed.
**A11y:** the live region is `aria-live="polite"` (errors may use `assertive`);
never put the only copy of an error in a toast — also render it inline.

### 2.31 Empty state

**Purpose:** explain why there is nothing here and what to do next.
**Anatomy:** short illustration or icon · title · one-sentence explanation · primary
action · optional secondary link.
**Responsive:** centered, max width reading container.
**A11y:** the icon is decorative; the title is a heading.

### 2.32 Loading skeleton

**Purpose:** reserve space while data loads, preventing layout shift.
**Anatomy:** shapes mirroring the final content's geometry.
**Responsive:** the skeleton mirrors the responsive layout, not a desktop copy.
**States:** shimmer is optional and must stop under reduced motion.
**A11y:** `aria-hidden="true"` on the skeleton plus a `role="status"` message
("Loading products"); never let a skeleton be the only label.

### 2.33 Error state

**Purpose:** recover from a failure.
**Anatomy:** what failed · what the user can do · retry action · support link.
**Responsive:** inline within the failed region, not a full-page takeover for partial
failures.
**States:** inline error · full-page error · toast for background failures.
**A11y:** `role="alert"` for the error region; the retry button is reachable by
keyboard; error copy never exposes stack traces or internal identifiers.

---

## 3. Component acceptance checklist

Before calling the UI done:

- [ ] Every interactive element has a visible `focus-visible` state.
- [ ] Every form control has a programmatic label.
- [ ] Every image has `alt` (empty when decorative).
- [ ] Every interactive target is ≥ 44 × 44 px on touch.
- [ ] Dialogs trap focus, close on `Escape`, and restore focus.
- [ ] Menus open on keyboard, not only on hover.
- [ ] Loading, empty and error states exist for every data-bound region.
- [ ] No component hardcodes a color, size, radius, shadow or duration.
- [ ] Server components stay server components unless state requires otherwise.
- [ ] No layout shift on load (skeletons match final geometry).
- [ ] All motion respects `prefers-reduced-motion`.

Related: `references/design-system-playbook.md` (tokens),
`references/motion-animation-engineering.md` (animation),
`references/accessibility-and-performance.md` (a11y and performance budgets),
`templates/design-system-template.md` (the token sheet artifact).
