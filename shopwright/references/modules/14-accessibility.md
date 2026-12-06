# Module 14 — Accessibility

Accessibility is not a final pass. It is a property of the markup, the tokens and the
component structure, and it is decided in the first hour of the build or not at all.

## Scope

**In scope.** The WCAG 2.2 AA requirements, keyboard paths, screen-reader paths, focus
management, form semantics, error announcements, motion sensitivity, and the criteria
that are easiest to miss.

**Out of scope.** A full audit report and the legal obligation. This module states
what the build must satisfy and how to check it.

**The standard.** WCAG 2.2 level AA. Where a shop is regulated, the bar is higher
than AA, and this module is the floor rather than the goal.

## Data model

No table. What the module specifies is the markup contract:

| Surface | Required semantics |
|---|---|
| Header navigation | `nav` with an accessible name; the current page marked with `aria-current="page"` |
| Listing | A `ul` or `ol` of products; the result count in a live region |
| Product form | A `form` with a `fieldset` and `legend` for the variant axis |
| Price | Text, not an image. A currency is announced, not read as a bare number |
| Cart quantity | A labelled number input with the accessible name "Quantity" |
| Toast and messages | `role="status"` for success, `role="alert"` for errors |
| Dialog | The native `dialog` element, or a managed focus trap with a labelled title |
| Form error | The message referenced by the field through `aria-describedby` |

## Routes

Every route must be completable with the keyboard alone, from the first focusable
element to the confirmation.

| Flow | Keyboard path |
|---|---|
| Find a product | Tab to the search field → type → arrow through the suggestions → Enter → Tab through the listing → Enter on a card |
| Add to cart | Tab to the variant picker → arrow keys to change the variant → Tab to add to cart → Enter → the count is announced |
| Check out | Tab through every field → the error summary takes focus → fix the first error → Tab to the next step |
| Pay | Tab to the pay button → Enter → the pending state is announced |
| Recover a password | Tab to the field → Enter → the neutral confirmation is announced |
| Use the back-office | The same, including every bulk action and the destructive confirmation |

## UI states

| State | Requirement |
|---|---|
| Focus visible | A 2 px ring with a 2 px offset, on every interactive element. It is never removed without a replacement |
| Focus not obscured | A sticky header must not cover the focused element. This is a WCAG 2.2 criterion and a common failure |
| Error announced | The error summary receives focus and the message is associated with the field through `aria-describedby` |
| Loading announced | The region carries `aria-busy` while it loads and a polite live region for the result |
| Selected state | Marked with `aria-pressed` or `aria-selected`, not by colour alone |
| Disabled | `aria-disabled` with an explanation, not colour alone |
| Drag and drop | Every drag interaction has a keyboard alternative. This is a WCAG 2.2 criterion |
| Motion | Under `prefers-reduced-motion: reduce`, every animation collapses to effectively zero |
| Timeout | A session timeout warns before it expires and offers to extend it |
| Captcha | A captcha, when one exists, has a keyboard-operable alternative. This is a WCAG 2.2 criterion |

## Security requirements

- **No secret through an accessible name.** An `aria-label` is visible in the
  accessibility tree. A token, an internal identifier or a private name must never be
  in one.
- **No personal data in an error message.** An error that names a customer's address
  or account is a disclosure, and screen-reader users hear it.
- **Authentication does not require a cognitive test.** A captcha or a puzzle is an
  accessible-authentication failure unless an alternative exists.
- **Do not disable the browser's own security features.** Autocomplete on a payment
  field that stores a card is a problem — which is another reason card fields live on
  the provider's origin.
- **Session expiry warns and offers a continuation** rather than discarding the
  customer's input silently.

## Acceptance tests

1. Every route is completable with the keyboard alone, with a visible focus
   indicator at every step.
2. An automated accessibility scan reports no critical or serious violations on
   the home, listing, product, cart, checkout, confirmation, account and sign-in
   routes. Paste the report into the completion report.
3. Every form control has an associated label; every image has alt text.
4. Body text measures at least 4.5:1 against its background; large text and
   interface boundaries at least 3:1.
5. Interactive targets are at least 44×44 px with 8 px of separation.
6. The error summary receives focus after a failed submission and the field error is
   announced with the field.
7. Under `prefers-reduced-motion: reduce`, nothing on the page moves.
8. A sticky header does not obscure a focused element when the page is scrolled.
9. Every dialog traps focus while it is open and returns focus to the element that
   opened it.
10. A screen-reader pass narrates the home, the listing, the product and the
    checkout coherently, with the price, the availability and the error announced.
11. A captcha, if present, is keyboard operable.

## Do not

- Do not use a positive `tabindex`.
- Do not remove a focus outline without putting a visible replacement in its place.
- Do not use colour as the only signal.
- Do not use an `aria-label` where a visible label already exists.
- Do not use a `div` with a click handler where a `button` belongs.
- Do not use a placeholder as a label.
- Do not hide an error from assistive technology.
- Do not require a drag, a hover or a pointer gesture.
- Do not require a captcha with no alternative.
- Do not let a sticky header cover the focused element.
