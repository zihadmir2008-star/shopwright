# Module 15 — Internationalisation

English is the default and often the only language. Internationalisation here means
one locale plus a seam that does not have to be rewritten when a second one arrives.

## Scope

**In scope.** The locale layer, the optional Bengali locale, formatting per locale,
right-to-left safety, the locale switcher, and the `hreflang` setup.

**Out of scope.** Machine translation, and translating the marketing copy — that is
the owner's work. The skill builds the structure; the words come from the owner.

**The rule.** A locale value is user input. Validate it against an allowlist before
it touches a path, a query or a template.

## Data model

Two options for translated content. Pick one and justify it in the brief.

**Option A — a locale key on each translatable column.** `title_en`, `title_bn`. One
row, no join, and the fallback is a `coalesce` in the query.

```sql
select coalesce(nullif(title_bn, ''), title_en) as title
  from public.products
 where id = $1;
```

**Option B — a translation table.**

```sql
create table public.product_translations (
  product_id uuid not null references public.products (id) on delete cascade,
  locale text not null,
  title text not null,
  description text,
  primary key (product_id, locale)
);
```

Option A is simpler and fine for two locales on a single table. Option B is better
when the number of translatable fields grows, when several tables need the same
treatment, or when a translator needs to work in one place. For a shop with a
Bengali option, Option A on `products` and `cms_pages` is usually enough — and the
brief must say which was chosen and why.

The locale list itself is configuration, not data:

| Setting | Value |
|---|---|
| Default locale | `en` |
| Enabled locales | `en`, `bn` |
| Locale prefix strategy | Prefix every locale, including the default — one rule, no exceptions |
| Right-to-left locales | None currently. The layout must still not assume left-to-right |

## Routes

| Route | Purpose |
|---|---|
| `/` | The default locale |
| `/[locale]` | The locale-prefixed tree |
| `/api/locale` | Reads and writes the visitor's locale preference |

With the prefix strategy, `/shop` is a redirect to `/en/shop` and `/en/shop` is the
canonical URL. One rule, no "sometimes prefixed" ambiguity, and the canonical tags
are unambiguous.

**The `hreflang` set** for a page in `en` and `bn`:

```html
<link rel="alternate" hreflang="en" href="https://example.com/en/product/x" />
<link rel="alternate" hreflang="bn" href="https://example.com/bn/product/x" />
<link rel="alternate" hreflang="x-default" href="https://example.com/en/product/x" />
```

## UI states

| State | Behaviour |
|---|---|
| Missing translation | Falls back to the default locale and says so. It does not show an empty string |
| Unknown locale prefix | A 404, or a redirect to the default locale. Never a locale chosen by accident |
| Right-to-left locale | The layout mirrors. The reading direction follows the locale, not the browser |
| Locale switcher | Preserves the current page. Switching from a product goes to the same product in the other locale, or to the not-found state if there is no translation |
| Numbers and dates | Formatted per locale. The currency symbol comes from the locale and the currency code together |
| Longer translated text | The layout must not break. German and Bengali both expand relative to English |

## Security requirements

- **The locale is validated against an allowlist.** A request for `/../../etc` or
  `/xx` is rejected before it is used. The allowlist is the enabled locale list, not
  a pattern.
- **A locale is never interpolated into a file path, a query or a template without
  validation.** A validated locale still goes through the same sanitising as any
  other input when it reaches a query.
- **The locale is not trusted from a header alone.** A preference header may inform
  the choice, but the chosen locale is always one of the enabled ones.
- **The currency and the locale are independent.** Formatting uses the locale for the
  shape and the currency for the symbol and the code. A Bengali locale with a dollar
  currency formats as `$1,234.56`, not `৳`.
- **No cross-locale leakage.** A row visible in one locale is not automatically
  visible in another if the content is unpublished in it.
- **Personal data in a URL is still personal data.** A locale prefix does not change
  that a query string with an email address is a leak.

## Acceptance tests

1. An unknown locale prefix returns a 404 or a redirect to the default, never a 200
   with an untranslated page.
2. A path traversal attempt in the locale segment is rejected.
3. A missing Bengali translation falls back to English and the page says which
   locale it is showing.
4. The locale switcher keeps the customer on the same product.
5. Currency formatting follows the currency code, not the locale. The price is
   announced with the currency.
6. Dates and numbers are formatted per locale.
7. Every page emits a complete and reciprocal `hreflang` set, including
   `x-default`.
8. The canonical URL on a localised page points at the localised URL.
9. The layout does not depend on left-to-right: it holds with a right-to-left
   locale enabled.
10. A longer translation does not overflow or clip.

## Do not

- Do not build a locale from an unvalidated header or parameter.
- Do not concatenate translated sentences; use a formatter with placeholders.
- Do not assume the reading direction is left-to-right.
- Do not mix a locale's number format with the wrong currency symbol.
- Do not translate a product name into a slug and expect the slug to be stable.
- Do not add a second locale without the `hreflang` set and the fallback rule.
- Do not use a locale in a file path without validating it.
