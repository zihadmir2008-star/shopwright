# Measured layout rules

Abstract, measurable layout geometry for a premium storefront. Every value below was
measured on a working reference implementation and then generalised. **There is no
attribution and no brand here on purpose** — these are geometry rules, not a target
to copy pixel for pixel.

**How to use this.** Treat each value as a default with a tolerance, not as a law.
Change it when the brand, the catalogue or the content demands it — then change it
once, in the token sheet, and let every component inherit the change.

**Where these live.** The numbers here belong in the design-token sheet
(`templates/design-system-template.md`) and in the theme file, never in a component.

---

## 1. The container

| Property | Value | Tolerance | Note |
|---|---|---|---|
| Content max width | 1200 px | ± 8 px | The largest measure that keeps a line of text readable |
| Viewport gutter | 24 px mobile, 32 px tablet and up | ± 2 px | The fluid space outside the container |
| Filter sidebar | 280 px | ± 8 px | Only on listing pages at desktop widths |
| Sidebar ↔ grid gap | 32 px | ± 4 px | |
| Grid column gap | 24 px | ± 4 px | |
| Section vertical padding | 64 px desktop, 40 px mobile | ± 8 px | The rhythm between page sections |

## 2. The grid

| Breakpoint | Columns | Product image |
|---|---|---|
| 1280 px and up | 4 | Square, 1 : 1 |
| 768 – 1279 px | 3 | Square, 1 : 1 |
| 480 – 767 px | 2 | Square, 1 : 1 |
| Below 480 px | 2 | Square, 1 : 1 |

On a listing page at 1024 px and up, the grid sits beside a 280 px filter sidebar.
Below that, the sidebar becomes a collapsible drawer and the grid takes the full
width. The column count never changes because of the sidebar.

## 3. Type

| Role | Size | Weight | Line height |
|---|---|---|---|
| Body | 16 px | 400 | 1.65 |
| Product card title | 15 px | 400 | 1.4 |
| Product card price | 15 px | 700 | 1.4 |
| Listing product title | 32 px | 700 | 1.2 |
| Listing price | 26 px | 700 | 1.2 |
| Breadcrumb | 14 px | 700 | 1.4 |
| Meta and SKU | 14 px | 400 | 1.4 |
| Section heading | 30 px | 700 | 1.2 |
| Button label | 15 px | 700 | letter-spacing 0.02 em |

**The hierarchy rule.** One family carries body and interface text. A single display
family carries headings and prices. **Weight, not size count, separates levels** —
a scale with twelve sizes is a scale nobody can hold in their head.

**The section heading.** A display heading at 30 px and 700, centred, with a 1 px rule
on each side — rule, label, rule. It is a strong, recognisable pattern that costs
almost nothing to implement.

## 4. Buttons and controls

| Control | Height | Radius | Padding | Label |
|---|---|---|---|---|
| Primary call to action | 40 px | 100 px (pill) | 0 19 px | 15 px / 700 / 0.02 em |
| Secondary | 40 px | 100 px | 0 19 px | 15 px / 700 |
| Ghost | 40 px | 100 px | 0 19 px | 15 px / 700 |
| Icon add-to-cart | 24 × 30 px circle | 50 % | — | An inline SVG, never an emoji |
| Quantity stepper | 40 px tall, 88 px wide | 100 px (pill) | — | A number input flanked by two buttons |
| Sort control | 38 px | 0 px | 0 10 px | A native select |

**The pill rule.** Buttons use a fully rounded radius; cards and panels use 0. A
project that mixes both at random looks like it has two component libraries.

## 5. The product card

| Property | Value | Note |
|---|---|---|
| Module width | 201 – 240 px, fluid | Fills the grid column |
| Image box | Square, 1 : 1 | The image is never cropped to a different ratio |
| Image background | A raised surface | Distinct from the page, so a missing image still has a frame |
| Card radius | 0 | |
| Card shadow | None | Flat modules on a pale field |
| Title | 15 px / 400 | One line, truncated |
| Price | 15 px / 700 | |
| Discount badge | A circle at the top-left of the image | The badge sits on the image, not beside it |
| Struck-through original price | Above the current price | Only when there is a discount |
| Hover | The image swaps, a full-width action bar appears across the bottom of the image | The bar is 34 px tall |

## 6. The header and the footer

| Element | Measurement | Note |
|---|---|---|
| Top utility bar | ~28 px | A deep background; contact details on one side, links on the other |
| Logo | 56 × 56 px | An original mark |
| Cart label | The live total, formatted | The header shows the running total, not a bare count |
| Main row | Logo, category switcher, navigation, search, cart | |
| Footer | Four link columns and a brand column on a deep background | Light text |

## 7. Motion

| Property | Value |
|---|---|
| Duration scale | 120 / 200 / 320 / 480 ms |
| Entrance easing | `cubic-bezier(0.22, 1, 0.36, 1)` |
| Hover easing | `ease-out` |
| Properties animated | `transform` and `opacity` only |
| Never animated | `height`, `box-shadow`, `filter` — they force layout or paint on every frame |
| Reduced motion | Every duration collapses to 1 ms; parallax and marquees are disabled |

## 8. Accessibility targets

| Rule | Value |
|---|---|
| Body text contrast | At least 4.5 : 1 |
| Large text and interface borders | At least 3 : 1 |
| Focus ring | 2 px solid, 2 px offset, in the accent colour |
| Touch targets | At least 44 × 44 px |
| Every image | Alt text |
| Every form field | A visible label |
| Every error | Text, never colour alone |
| Keyboard operation | The navigation, the quick view, the cart, the filters and the checkout are completable with the keyboard alone |

## 9. The responsive matrix

| Viewport | Header | Grid | Listing |
|---|---|---|---|
| 1920 px | Full | 4 columns, container centred | Sidebar visible |
| 1440 px | Full | 4 columns | Sidebar visible |
| 1024 px | Full | 4 columns | Sidebar visible |
| 768 px | Condensed | 3 columns | Sidebar becomes a filter drawer |
| 390 px | Logo, search and cart; navigation in a slide-in drawer | 2 columns | Filter drawer |
| 360 px | Logo, search and cart | 2 columns | Filter drawer |

## 10. What these rules deliberately leave out

1. **Imagery.** The geometry of a 1 : 1 image box is a rule. What fills it is a
   brand decision.
2. **Colour.** The palette is derived from the brand, and the contrast targets in
   section 8 are what the palette has to satisfy.
3. **Copy.** The voice is the brand's. The measurements above say nothing about it.
4. **Pixel parity.** These numbers describe a composition that works. Matching another
   implementation exactly is neither the goal nor a pass condition.
