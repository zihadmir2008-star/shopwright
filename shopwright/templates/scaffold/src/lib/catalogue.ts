/**
 * The demo catalogue.
 *
 * This is the seed the brief produced. It is enough to render the storefront
 * end to end; it is not the real catalogue. When the database is connected,
 * `listProducts` becomes a query and every price comes from the server.
 */

export type CatalogueOption = {
  label: string;
  hex: string;
};

export type CatalogueProduct = {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  priceMinor: number;
  currency: string;
  options: CatalogueOption[];
  skuPrefix: string;
};

export type CatalogueVariant = {
  id: string;
  sku: string;
  productSlug: string;
  label: string;
  hex: string;
  priceMinor: number;
  currency: string;
  active: boolean;
};

const CATALOGUE: readonly CatalogueProduct[] = {{catalogSeedJson}};

/** Every product in the catalogue, in the order the brief listed them. */
export function listProducts(): readonly CatalogueProduct[] {
  return CATALOGUE;
}

/** The product with this slug, or null when the slug is unknown. */
export function findProduct(slug: string): CatalogueProduct | null {
  return CATALOGUE.find((product) => product.slug === slug) ?? null;
}

/**
 * The purchasable variants of a product.
 * The variant identifier is the SKU until the database supplies real UUIDs.
 */
export function variantsFor(product: CatalogueProduct): CatalogueVariant[] {
  return product.options.map((option, index) => ({
    id: `${product.skuPrefix}-${index + 1}`,
    sku: `${product.skuPrefix}-${index + 1}`,
    productSlug: product.slug,
    label: option.label,
    hex: option.hex,
    priceMinor: product.priceMinor,
    currency: product.currency,
    active: true,
  }));
}

/** The variant with this identifier and the product it belongs to, or null. */
export function findVariant(
  variantId: string,
): { product: CatalogueProduct; variant: CatalogueVariant } | null {
  for (const product of CATALOGUE) {
    for (const variant of variantsFor(product)) {
      if (variant.id === variantId) {
        return { product, variant };
      }
    }
  }
  return null;
}

/**
 * The product image.
 *
 * The demo catalogue has no photography, so the artwork is drawn from the
 * variant colour and the product name. Replace this with the real image URL
 * once the media library is connected.
 */
export function productArtDataUri(product: CatalogueProduct): string {
  const swatch = product.options[0]?.hex ?? '#1C1917';
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800">',
    `<rect width="800" height="800" fill="${swatch}"/>`,
    '<text x="400" y="420" text-anchor="middle" font-family="Georgia, serif" font-size="44" fill="#FAFAF9">',
    product.name,
    '</text>',
    '</svg>',
  ].join('');
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
