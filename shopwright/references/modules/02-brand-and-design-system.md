# Module 02 — Brand and design system

A premium storefront is a single system applied consistently, not a set of good
screens. This module produces that system: one token source, applied everywhere, with
a measurable quality bar behind it.

## Scope

**In scope.** The token architecture (colour, typography, spacing, radii, elevation,
grid, motion); light and dark; the contrast requirements; the originality rule for
imagery; the copy voice; the states every surface must handle.

**Out of scope.** The catalogue content, the page layout (module 03), and the
component implementations (module 06 uses these tokens). This module decides *what*
the values are and where they live, not how each screen is arranged.

**One token source.** Every value that appears more than once is a token, defined
once. A component that needs a colour the token sheet does not have is a bug in the
token sheet, not a licence to write a hex value.

## Data model

Tokens are not database rows. They are CSS custom properties in one file, mapped into
the utility framework's theme so a class name exists for each one.

```css
/* src/styles/tokens.css — the single source */
:root {
  --sw-surface: #fafaf9;
  --sw-ink: #0c0a09;
  --sw-accent: #b45309;
  --sw-space-3: 0.75rem;
  --sw-radius-card: 18px;
  --sw-ease-out: cubic-bezier(0.22, 1, 0.36, 1);
}

@theme inline {
  --color-surface: var(--sw-surface);
  --color-ink: var(--sw-ink);
  --color-accent: var(--sw-accent);
  --font-display: var(--sw-font-display), Georgia, serif;
  --ease-out-soft: var(--sw-ease-out);
}
```

**The token families.** Each one gets a scale, not a single value.

| Family | Values | Rule |
|---|---|---|
| Colour — surface | background, raised, sunken | Never more than three steps of depth |
| Colour — ink | body, muted, inverse | Body text at 4.5:1 on its surface, muted at 4.5:1 too |
| Colour — line | default, strong | Lines carry structure, not decoration |
| Colour — accent | base, hover, soft | One accent per brand, used for one job |
| Colour — semantic | success, danger, info | Never used for branding |
| Type | display, body, caption | Body at 16 px minimum; a fluid scale between breakpoints |
| Space | 0.25 rem base | The base unit is 4 px; every gap is a multiple |
| Radius | sm, md, card, pill | Consistent per component family |
| Motion | duration, ease | 150–300 ms; transform and opacity only |

**Where tokens meet the database.** The palette itself is not stored per row. What is
stored per row is the *selection* of an existing token:

- `products` and `cms_pages` carry a `badge_variant` or `accent` column whose value
  is one of a fixed enum (`neutral`, `accent`, `success`, `danger`), never a colour.
- Product imagery lives in `product_images` with its `alt` text and its ordering.
  The rendering style — aspect ratio, border radius, hover behaviour — comes from
  tokens.

## Routes

No route of its own. It defines the surfaces that later modules must cover:

| Surface | Token families it uses |
|---|---|
| Header, announcement bar | Colour (surface, ink), space, type |
| Listing and product card | Colour, radius, elevation, type scale |
| Product gallery | Radius, space, motion (fade, not slide) |
| Cart and checkout | Colour (semantic for totals), focus ring, spacing |
| Admin back-office | A second, calmer accent; the same ink and surface scale |

## UI states

The token system has to cover these, or the surfaces that use them will look broken
in a way no token sheet can fix.

| State | Requirement |
|---|---|
| Focus | A visible ring: 2 px solid, 2 px offset, in the accent colour, on every interactive element. Never removed without a replacement |
| Hover | A colour or opacity transition of 150–300 ms. No scale transform on a layout-affecting element |
| Disabled | Reduced opacity plus `aria-disabled`, never colour alone |
| Loading | A skeleton that matches the shape of the content it replaces. Not a spinner that never resolves |
| Empty | A heading, one line explaining what would be here, and one action |
| Error | The message sits next to the field it concerns, and the field carries `aria-invalid` |
| Reduced motion | Every animation and transition collapses to effectively zero under `prefers-reduced-motion: reduce` |
| Dark mode | The same token names resolve to a dark palette; components never branch on the theme |

## Security requirements

- **No third-party font or script that phones home before consent.** A font request
  from a vendor reveals the visitor's IP and user agent to that vendor. Self-host
  fonts, or load them only after the consent decision (module 16).
- **No tracking pixel or beacon in the token layer.** Tokens are presentation.
- **Original artwork only.** No competitor imagery, no stock photography with an
  unreleased licence, no screenshot of another site. Generate vector artwork from code
  or commission it.
- **No secrets in a token file.** A token file is a public document.

## Acceptance tests

1. One file defines every token. Grep the project for a raw hex colour outside the
   token file and the theme mapping — the only permitted hits are in the token file.
2. Body text meets 4.5:1 against its background; large text and interface borders
   meet 3:1. Compute the ratios; do not eyeball them.
3. Every interactive element has a visible focus ring, verified by tabbing the whole
   page.
4. Every animation is under 300 ms and animates only `transform` and `opacity`.
5. Under `prefers-reduced-motion: reduce`, no element moves.
6. Every image has meaningful alt text; every form control has a label.
7. Interactive targets are at least 44×44 px with 8 px of separation.
8. The layout holds at 360, 390, 768, 1024, 1440 and 1920 px with no horizontal
   scroll and nothing hidden behind a fixed header.
9. No emoji is used as an icon; every icon is an inline SVG from one set.
10. Copy is consistent in voice and contains no placeholder text.

## Do not

- Do not write a colour, radius or spacing value inside a component. Use a token.
- Do not use `outline: none` without a replacement focus style.
- Do not use a positive `tabindex`.
- Do not use emoji as icons.
- Do not use a scale transform on hover for an element that shifts its neighbours.
- Do not ship a spinner as the only loading state.
- Do not use colour as the only signal that something is wrong or selected.
- Do not animate `height`, `box-shadow` or `filter`.
- Do not start the page with a font that blocks the first paint.
