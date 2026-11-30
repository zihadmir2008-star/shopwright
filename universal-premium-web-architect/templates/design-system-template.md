# Design System Template

**When to load this:** during Step 5 (design system generation), after classifying the
request and before writing any component. The filled artifact becomes
`docs/design-system.md` in the project.

**How to fill it:** work through §1–§13 in order. Each decision in the playbook feeds
the next. Where you use a value, record the **actual value** — a hex code, a px
number, a font name — never "brand color" or "appropriate spacing". The value of this
artifact is that a reviewer can check the code against it.

**Definition of done:** every color has a role and a recorded contrast ratio; every
type step has a size, weight and line height; the token block in §12 is a complete,
copy-pasteable `@theme`; the anti-generic checklist in §13 passes.

The derivation method is in
[references/design-system-playbook.md](../references/design-system-playbook.md).

---

## 1. Blank form

```markdown
# Design System — [Brand name]

## 1. Brand personality
[3–5 adjectives, e.g. precise · grounded · understated · warm]

## 2. Positioning
[One sentence: for whom, what it does, why it is different]

## 3. Design register
[Premium | Luxury | Artisan | Mass-market | Clinical | Playful | Trustworthy finance | Warm hospitality]

## 4. Colour roles

| Role | Token | Value (OKLCH) | Value (hex) | Contrast on surface | Notes |
|---|---|---|---|---|---|
| Primary | `--brand-600` | | | — | |
| Primary hover | `--brand-700` | | | — | |
| Accent | `--accent-600` | | | | |
| Background | `--background` | | | — | |
| Surface | `--surface` | | | — | |
| Surface hover | `--surface-hover` | | | — | |
| Border | `--border` | | | — | |
| Text / ink | `--ink` | | | on `--background` | |
| Muted text | `--ink-muted` | | | on `--background` | |
| Primary foreground | `--primary-foreground` | | | on `--brand-600` | |
| Success / Warning / Danger / Info | | | | | |

**Ramp generation:** brand anchor H = [ ], C ceiling per lightness step as specified
in the playbook. Accent anchor H = [ ].
**Chosen hues and why:** [ ]
**Dark mode strategy:** [token swap | separate ramps | single theme]
**Light/dark surface contrast:** [ ]

## 5. Typography

| Token | Family | Size | Weight | Line height | Letter spacing | Use |
|---|---|---|---|---|---|---|
| `--font-display` | | | | | | Headlines |
| `--font-sans` | | | | | | Body, UI |
| `--font-mono` | | | | | | Codes, SKUs, IDs |

**Type scale:** [the clamp() values or the fixed sizes]
**Pairing rationale:** [why these two/three]
**Minimum body size:** [16px] · **Body line height:** [1.5]
**Heading letter-spacing:** [e.g. -0.015em]

## 6. Spacing scale

Base unit: [4px]. Scale: [ ] `gutter`: [ ] `section`: [ ]

## 7. Radii

| Token | Value | Use |
|---|---|---|
| `--radius-xs` | | |
| `--radius-sm` | | |
| `--radius-md` | | Default |
| `--radius-lg` | | |
| `--radius-xl` | | |
| `--radius-2xl` | | |
| `--radius-full` | | |

**Radius philosophy:** [sharp | soft | mixed — and which surfaces get which]

## 8. Elevation

| Token | Value | Use |
|---|---|---|
| `--shadow-elev-1` | | Resting cards |
| `--shadow-elev-2` | | Hover, dropdowns |
| `--shadow-elev-3` | | Modals, drawers |
| `--shadow-focus` | | Focus ring |

**Elevation philosophy:** [layered and tinted | single flat | border-only]

## 9. Containers and grid

| Token | Value |
|---|---|
| `--container-narrow` | |
| `--container-reading` | |
| `--container-content` | |
| `--container-wide` | |

**Grid:** [12 columns / gap / whether asymmetric layouts are allowed]
**Breakpoints:** [ ]

## 10. Icons

**Set:** [lucide-react / other] · **Stroke width:** [ ] · **Size scale:** [ ]
**Rules:** [when to use an icon vs. text; decorative icons are `aria-hidden`]

## 11. Motion tokens

| Token | Value | Use |
|---|---|---|
| micro | [150ms] | Hover, focus |
| standard | [250ms] | Dropdowns, tabs |
| emphasis | [400ms] | Hero, modal, drawer |

| Easing | Value | Use |
|---|---|---|
| `--ease-standard` | | Default |
| `--ease-entrance` | | Entering |
| `--ease-exit` | | Leaving |
| `--ease-emphasized` | | Deliberate attention |

**Reduced motion:** [what is removed entirely]

## 12. Component variants

| Component | Variants | Sizes | Notes |
|---|---|---|---|
| Button | | | |
| Input | | | |
| Card | | | |

## 13. Imagery and asset direction

| Aspect | Direction |
|---|---|
| Subject | |
| Lighting | |
| Crop / aspect ratio | |
| Background | |
| Treatment | |
| What is prohibited | |

**Asset sources:** [licensed stock / generated / commissioned / client-provided]

## 14. Dark mode

[Which surfaces invert, what stays, how the toggle works, whether it follows the
system by default]

## 15. Anti-generic checklist

- [ ] No default purple/indigo SaaS gradient
- [ ] Not every card has the same radius
- [ ] No glassmorphism without a functional reason
- [ ] No decorative icon circles
- [ ] Hero is not a centered headline over a busy gradient
- [ ] One recognizable signature device repeated across pages
- [ ] Type pairing is deliberate, not the default sans everywhere
- [ ] Whitespace is intentional, not accidental
- [ ] No fake testimonials, ratings or certifications
```

---

## 2. Worked example — Ateliers Nordschuh

A filled instance. Note the recorded contrast ratios in §4 and the real `clamp()`
values in §5 — these are what make the artifact checkable.

```markdown
# Design System — Ateliers Nordschuh

## 1. Brand personality
Precise · grounded · understated · material

## 2. Positioning
Handmade European footwear for people who keep their shoes for a decade — priced
above fast fashion, below luxury houses.

## 3. Design register
Premium — the luxury rules (monochrome base, one accent, large imagery, restrained
motion) plus one proof layer: a material specification strip on every product page.

## 4. Colour roles

| Role | Token | OKLCH | Hex | Contrast on surface | Notes |
|---|---|---|---|---|---|
| Primary | `--brand-600` | oklch(0.54 0.11 45) | #7A4A28 | — | Cognac/tannin |
| Primary hover | `--brand-700` | oklch(0.45 0.11 45) | #5E381D | — | |
| Accent | `--accent-600` | oklch(0.54 0.09 155) | #2E6B4F | 4.6:1 on surface | Deep green — the single accent |
| Background | `--background` | oklch(0.98 0.008 80) | #FBF8F4 | — | Warm paper |
| Surface | `--surface` | oklch(1 0 0) | #FFFFFF | — | Cards sit on warm paper |
| Surface hover | `--surface-hover` | oklch(0.96 0.01 80) | #F3EEE7 | — | |
| Border | `--border` | oklch(0.88 0.012 80) | #DFD8CE | — | Hairline, never heavy |
| Text / ink | `--ink` | oklch(0.24 0.02 60) | #2C2620 | 13.2:1 on background | Near-black, warm |
| Muted text | `--ink-muted` | oklch(0.52 0.015 70) | #6E665C | 5.4:1 on background | Passes AA for body text |
| Primary foreground | `--primary-foreground` | oklch(0.99 0.005 80) | #FDFBF8 | 6.1:1 on brand-600 | |
| Success | `--success` | oklch(0.55 0.10 150) | #2F7A57 | 4.6:1 | Order states only |
| Warning | `--warning` | oklch(0.70 0.13 75) | #B57B1E | 3.3:1 — large text/icon only | Never body text |
| Danger | `--danger` | oklch(0.52 0.17 25) | #B3352B | 5.7:1 | |
| Info | `--info` | oklch(0.55 0.08 240) | #3D6C96 | 4.8:1 | |

**Ramp generation:** brand anchor H = 45 (cognac/tobacco), C ceiling 0.13 in the
0.50–0.88 L band, 0.09 in the 0.35–0.50 band, 0.05 at L ≤ 0.35.
Accent anchor H = 155 (forest green) — the single accent, used on ≤5% of surface.
**Chosen hues and why:** cognac reads as leather and tanning; the green accent
signals the vegetable-tanned and natural-material story without the cold-blue
default that most generated sites reach for.
**Dark mode strategy:** token swap. Surfaces invert to warm charcoal
(oklch(0.18 0.012 60)); the accent lifts to oklch(0.68 0.10 155) to keep its
contrast on dark. Shadows are replaced by a lighter border in dark mode, because a
dark shadow on a dark surface is invisible.
**Light/dark surface contrast:** 15.8:1 light, 12.1:1 dark.

## 5. Typography

| Token | Family | Size | Weight | Line height | Tracking | Use |
|---|---|---|---|---|---|---|
| `--font-display` | Cormorant Garamond | clamp(2.375rem, 1.9rem + 2.1vw, 4rem) | 500 | 1.1 | -0.015em | Hero, section titles |
| `--font-sans` | Inter | 1rem | 400/500/600 | 1.5 | normal | Body, UI, prices |
| `--font-mono` | JetBrains Mono | 0.875rem | 500 | 1.4 | 0.02em | SKU, order number, size codes |

**Type scale:** display clamp above, then h2 clamp(1.625rem, 1.423rem + 0.897vw,
2.5rem) / 1.15, h3 clamp(1.375rem, 1.289rem + 0.385vw, 1.75rem) / 1.25, body-lg
clamp(1.125rem, 1.096rem + 0.128vw, 1.25rem) / 1.6, body 1rem / 1.5, body-sm
0.875rem / 1.5, caption 0.75rem / 1.4.
**Pairing rationale:** Cormorant carries the craft and editorial register without
looking like a wedding invitation; Inter keeps product data, prices and forms
legible and neutral. The mono face is reserved for identifiers (SKU, order number,
size code) so machine values look like machine values.
**Minimum body size:** 16px · **Body line height:** 1.5
**Heading letter-spacing:** -0.015em

## 6. Spacing scale
Base unit: 4px. Scale: 4 / 8 / 12 / 16 / 24 / 32 / 48 / 64 / 96 / 128.
`gutter`: clamp(1.5rem, 1rem + 2vw, 3rem). `section`: clamp(4rem, 3rem + 4vw, 7rem).

## 7. Radii

| Token | Value | Use |
|---|---|---|
| `--radius-xs` | 2px | Chips, badges |
| `--radius-sm` | 4px | Inputs, small buttons |
| `--radius-md` | 8px | Default — buttons, cards |
| `--radius-lg` | 12px | Large cards, media frames |
| `--radius-xl` | 16px | Panels |
| `--radius-2xl` | 24px | Feature blocks |
| `--radius-full` | 9999px | Pills, avatars |

**Radius philosophy:** deliberately mixed. Product cards use `--radius-lg` (12px);
spec strips and table rows use `--radius-sm` (4px); nothing uses `--radius-2xl`
except one full-bleed feature block. Uniform 16px-everywhere is explicitly rejected.

## 8. Elevation

| Token | Value | Use |
|---|---|---|
| `--shadow-elev-1` | 0 1px 2px -1px rgb(44 38 32 / 0.10), 0 1px 3px 0 rgb(44 38 32 / 0.06) | Resting cards |
| `--shadow-elev-2` | + 0 4px 8px -2px rgb(44 38 32 / 0.08), 0 12px 24px -8px rgb(44 38 32 / 0.06) | Hover, dropdowns |
| `--shadow-elev-3` | + 0 16px 32px -10px rgb(44 38 32 / 0.08), 0 32px 64px -24px rgb(44 38 32 / 0.06) | Modals, drawers |
| `--shadow-focus` | 0 0 0 2px var(--background), 0 0 0 4px var(--ring) | Focus ring |

**Elevation philosophy:** layered and tinted with the ink hue, never pure black.
In dark mode, elevation is expressed as a lighter border instead of a shadow.

## 9. Containers and grid

| Token | Value |
|---|---|
| `--container-narrow` | 48rem (768px) |
| `--container-reading` | 42rem (672px) |
| `--container-content` | 75rem (1200px) |
| `--container-wide` | 90rem (1440px) |

**Grid:** 12 columns, 24px gap, asymmetric splits allowed (7/5 on editorial rows,
4/8 on product/sidebar rows).
**Breakpoints:** 40 / 48 / 64 / 80 / 96 rem.

## 10. Icons
**Set:** lucide-react · **Stroke width:** 1.5 · **Sizes:** 16 / 20 / 24.
**Rules:** icons are decorative and always `aria-hidden`; an icon never carries a
meaning alone — it sits beside a text label. The cart count is the only place a
badge sits on an icon, and it always has an accessible name.

## 11. Motion tokens

| Token | Value | Use |
|---|---|---|
| micro | 150ms | Hover, focus, press |
| standard | 250ms | Dropdowns, tabs, accordions, gallery fades |
| emphasis | 400ms | Hero entrance, modal, cart drawer |

| Easing | Value | Use |
|---|---|---|
| `--ease-standard` | cubic-bezier(0.2, 0, 0, 1) | Default |
| `--ease-entrance` | cubic-bezier(0, 0, 0.2, 1) | Entering |
| `--ease-exit` | cubic-bezier(0.4, 0, 1, 1) | Leaving |
| `--ease-emphasized` | cubic-bezier(0.2, 0, 0, 1) | Drawer, modal |

**Reduced motion:** all transitions and animations are removed, not shortened.
Scroll reveals render content immediately; counters show the final value; the cart
drawer appears without sliding.

## 12. Component variants

| Component | Variants | Sizes | Notes |
|---|---|---|---|
| Button | primary, secondary, ghost, danger | sm 36px / md 44px / lg 52px | 44px minimum touch target |
| Input | default, error, disabled | md / lg | Label always visible |
| Card | product, feature, spec | — | Three distinct shapes, not one shape reused |
| Badge | discount, new, out-of-stock | sm | Text states the fact |

## 13. Imagery and asset direction

| Aspect | Direction |
|---|---|
| Subject | The shoe in context — on stone, linen, worn, in daylight |
| Lighting | Natural, directional, soft shadow |
| Crop / aspect ratio | 3:4 portrait on cards, 4:5 on the PDP, 16:9 for editorial rows |
| Background | Warm neutrals — never pure white, never grey |
| Treatment | Minimal: no heavy filters, no duotone |
| What is prohibited | White cyclorama shots, lifestyle stock with visible brands, images over sharp gradient overlays |

**Asset sources:** licensed stock for the build; generated imagery for placeholders
in development only, clearly labelled as such.

## 14. Dark mode
Available but not the default. The toggle persists the choice; the default follows the
system. Warm charcoal surfaces, the accent lifts for contrast, and shadows become
borders. Product photography is unaffected.

## 15. Anti-generic checklist
- [x] No default purple/indigo SaaS gradient
- [x] Not every card has the same radius — three shapes by component family
- [x] No glassmorphism without a functional reason
- [x] No decorative icon circles
- [x] Hero is a split editorial layout, not a centred headline on a gradient
- [x] One recognizable signature device repeated across pages (the material spec strip)
- [x] Type pairing is deliberate — Cormorant + Inter + JetBrains Mono
- [x] Whitespace is intentional — section rhythm follows the spacing scale
- [x] No fake testimonials, ratings or certifications
```

---

## 3. Notes

- Record **contrast ratios**, not just hex codes. A ratio is checkable; a hex code
  invites an argument.
- Keep the token block (§12 of the playbook) as the single source. This document
  records decisions; `app/globals.css` enforces them.
- If a value is used twice, it is a token. If it is used once and is a one-off
  deliberate exception, note it here with the reason.
