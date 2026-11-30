import 'server-only';
import { query, queryOne, type DbContext } from '@/db/client';

/**
 * Catalogue reads.
 *
 * The catalogue is public, so these queries always run as `app_anon`. The
 * public-read RLS policies are identical for anon / guest / customer, and
 * using the narrowest role means a catalogue page can never accidentally
 * inherit a customer's write scope.
 */

export type ProductSummary = {
  id: string;
  slug: string;
  name: string;
  subtitle: string | null;
  basePrice: number;
  compareAt: number | null;
  imageUrl: string;
  imageAlt: string;
  ratingAvg: number;
  ratingCount: number;
  categorySlug: string | null;
  categoryName: string | null;
  colourNames: string[];
  sizes: string[];
  availableSizes: string[];
  variants: {
    id: string;
    sku: string;
    colorName: string;
    colorHex: string;
    sizeLabel: string;
    sizeSort: number;
    price: number;
    compareAt: number | null;
    available: number;
  }[];
  isFeatured: boolean;
  isNewArrival: boolean;
};

export type SortKey = 'featured' | 'newest' | 'price-asc' | 'price-desc' | 'rating' | 'name';

export type ProductQuery = {
  category?: string;
  collection?: string;
  q?: string;
  sizes?: string[];
  colours?: string[];
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  inStockOnly?: boolean;
  sort?: SortKey;
  page?: number;
  perPage?: number;
};

export type FacetValue = { value: string; label: string; count: number; hex?: string };

export type Facets = {
  sizes: FacetValue[];
  colours: FacetValue[];
  categories: FacetValue[];
  priceRange: { min: number; max: number };
};

const PAGE_SIZE = 12;

export async function listProducts(params: ProductQuery = {}): Promise<{
  products: ProductSummary[];
  total: number;
  page: number;
  perPage: number;
  pages: number;
}> {
  const {
    category,
    collection,
    q,
    sizes,
    colours,
    minPrice,
    maxPrice,
    minRating,
    inStockOnly,
    sort = 'featured',
    page = 1,
    perPage = PAGE_SIZE,
  } = params;

  const where: string[] = ['p.status = \'active\''];
  const values: unknown[] = [];

  if (category) {
    values.push(category);
    where.push(`c.slug = $${values.length}`);
  }
  if (collection) {
    values.push(collection);
    where.push(
      `EXISTS (SELECT 1 FROM collection_products cp JOIN collections col ON col.id = cp.collection_id
                WHERE cp.product_id = p.id AND col.slug = $${values.length})`,
    );
  }
  if (q) {
    values.push(`%${q}%`);
    where.push(
      `(p.name ILIKE $${values.length} OR p.subtitle ILIKE $${values.length} OR p.description ILIKE $${values.length})`,
    );
  }
  if (sizes?.length) {
    values.push(sizes);
    where.push(
      `EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id AND v.size_label = ANY($${values.length}))`,
    );
  }
  if (colours?.length) {
    values.push(colours);
    where.push(
      `EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id AND v.color_name = ANY($${values.length}))`,
    );
  }
  if (typeof minPrice === 'number') {
    values.push(minPrice);
    where.push(`p.base_price >= $${values.length}`);
  }
  if (typeof maxPrice === 'number') {
    values.push(maxPrice);
    where.push(`p.base_price <= $${values.length}`);
  }
  if (typeof minRating === 'number') {
    values.push(minRating);
    where.push(`p.rating_avg >= $${values.length}`);
  }
  if (inStockOnly) {
    where.push(
      `EXISTS (SELECT 1 FROM product_variants v JOIN inventory i ON i.variant_id = v.id
                WHERE v.product_id = p.id AND (i.on_hand - i.reserved) > 0)`,
    );
  }

  const whereSql = where.join(' AND ');

  const orderSql: Record<SortKey, string> = {
    featured: 'p.is_featured DESC, p.rating_avg DESC, p.created_at DESC',
    newest: 'p.created_at DESC, p.name ASC',
    'price-asc': 'p.base_price ASC, p.name ASC',
    'price-desc': 'p.base_price DESC, p.name ASC',
    rating: 'p.rating_avg DESC, p.rating_count DESC',
    name: 'p.name ASC',
  };

  const countRow = await queryOne<{ total: string }>(
    'app_anon',
    `SELECT COUNT(*)::text AS total
       FROM products p LEFT JOIN categories c ON c.id = p.category_id
      WHERE ${whereSql}`,
    values,
  );
  const total = Number(countRow?.total ?? 0);

  const offset = (page - 1) * perPage;
  const rows = await query<ProductSummary>(
    'app_anon',
    `SELECT p.id, p.slug, p.name, p.subtitle, p.base_price AS "basePrice",
            p.compare_at AS "compareAt", p.rating_avg::float8 AS "ratingAvg",
            p.rating_count AS "ratingCount", p.is_featured AS "isFeatured",
            p.is_new_arrival AS "isNewArrival",
            c.slug AS "categorySlug", c.name AS "categoryName",
            COALESCE(img.url, '/products/placeholder.svg') AS "imageUrl",
            COALESCE(img.alt_text, p.name) AS "imageAlt",
            COALESCE(cols.names, '{}') AS "colourNames",
            COALESCE(szs.labels, '{}') AS "sizes",
            COALESCE(szs.available, '{}') AS "availableSizes",
            COALESCE(vars.data, '[]'::json) AS "variants"
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       LEFT JOIN LATERAL (
            SELECT pi.url, pi.alt_text FROM product_images pi
             WHERE pi.product_id = p.id ORDER BY pi.sort_order, pi.id LIMIT 1
       ) img ON true
       LEFT JOIN LATERAL (
            SELECT ARRAY_AGG(DISTINCT v.color_name) AS names FROM product_variants v
             WHERE v.product_id = p.id AND v.is_active
       ) cols ON true
       LEFT JOIN LATERAL (
            SELECT ARRAY_AGG(s.size_label ORDER BY s.size_sort) AS labels,
                   ARRAY_AGG(s.size_label ORDER BY s.size_sort) FILTER (WHERE s.available) AS available
              FROM (
                SELECT v.size_label, MIN(v.size_sort) AS size_sort,
                       BOOL_OR(EXISTS (SELECT 1 FROM inventory i
                                        WHERE i.variant_id = v.id
                                          AND (i.on_hand - i.reserved) > 0)) AS available
                  FROM product_variants v
                 WHERE v.product_id = p.id AND v.is_active
                 GROUP BY v.size_label
              ) s
       ) szs ON true
       LEFT JOIN LATERAL (
            SELECT json_agg(json_build_object(
                     'id', v.id, 'sku', v.sku, 'colorName', v.color_name,
                     'colorHex', v.color_hex, 'sizeLabel', v.size_label,
                     'sizeSort', v.size_sort, 'price', v.price, 'compareAt', v.compare_at,
                     'available', GREATEST(COALESCE(i.on_hand,0) - COALESCE(i.reserved,0), 0)
                   ) ORDER BY v.color_name, v.size_sort) AS data
              FROM product_variants v
              LEFT JOIN inventory i ON i.variant_id = v.id
             WHERE v.product_id = p.id AND v.is_active
       ) vars ON true
      WHERE ${whereSql}
      ORDER BY ${orderSql[sort]}
      LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
    [...values, perPage, offset],
  );

  return {
    products: rows,
    total,
    page,
    perPage,
    pages: Math.max(1, Math.ceil(total / perPage)),
  };
}

export async function getFacets(params: ProductQuery = {}): Promise<Facets> {
  const [sizes, colours, categories, price] = await Promise.all([
    query<{ value: string; count: string }>(
      'app_anon',
      `SELECT v.size_label AS value, COUNT(DISTINCT v.product_id)::text AS count
         FROM product_variants v JOIN products p ON p.id = v.product_id
        WHERE p.status = 'active' AND v.is_active
        GROUP BY v.size_label
        ORDER BY MIN(v.size_sort), v.size_label`,
    ),
    query<{ value: string; count: string; hex: string }>(
      'app_anon',
      `SELECT v.color_name AS value, COUNT(DISTINCT v.product_id)::text AS count,
              MIN(v.color_hex) AS hex
         FROM product_variants v JOIN products p ON p.id = v.product_id
        WHERE p.status = 'active' AND v.is_active
        GROUP BY v.color_name ORDER BY v.color_name`,
    ),
    query<{ value: string; label: string; count: string }>(
      'app_anon',
      `SELECT c.slug AS value, c.name AS label, COUNT(p.id)::text AS count
         FROM categories c LEFT JOIN products p ON p.category_id = c.id AND p.status = 'active'
        WHERE c.is_active GROUP BY c.slug, c.name, c.sort_order ORDER BY c.sort_order`,
    ),
    queryOne<{ min: string; max: string }>(
      'app_anon',
      `SELECT COALESCE(MIN(base_price),0)::text AS min, COALESCE(MAX(base_price),0)::text AS max
         FROM products WHERE status = 'active'`,
    ),
  ]);

  return {
    sizes: sizes.map((s) => ({ value: s.value, label: s.value, count: Number(s.count) })),
    colours: colours.map((c) => ({
      value: c.value,
      label: c.value,
      count: Number(c.count),
      hex: c.hex,
    })),
    categories: categories.map((c) => ({
      value: c.value,
      label: c.label,
      count: Number(c.count),
    })),
    priceRange: { min: Number(price?.min ?? 0), max: Number(price?.max ?? 0) },
  };
}

export type ProductDetail = ProductSummary & {
  description: string;
  fitNotes: string | null;
  materials: string | null;
  careInstructions: string | null;
  categoryId: string | null;
  variants: {
    id: string;
    sku: string;
    colorName: string;
    colorHex: string;
    sizeLabel: string;
    sizeSort: number;
    price: number;
    compareAt: number | null;
    available: number;
  }[];
  images: { id: string; url: string; alt: string; variantId: string | null }[];
  reviews: {
    id: string;
    authorName: string;
    rating: number;
    title: string | null;
    body: string;
    createdAt: string;
  }[];
};

export async function getProductBySlug(slug: string): Promise<ProductDetail | null> {
  const product = await queryOne<ProductDetail>(
    'app_anon',
    `SELECT p.id, p.slug, p.name, p.subtitle, p.description, p.base_price AS "basePrice",
            p.compare_at AS "compareAt", p.rating_avg::float8 AS "ratingAvg",
            p.rating_count AS "ratingCount",
            p.fit_notes AS "fitNotes", p.materials AS "materials",
            p.care_instructions AS "careInstructions", p.category_id AS "categoryId",
            p.is_featured AS "isFeatured", p.is_new_arrival AS "isNewArrival",
            c.slug AS "categorySlug", c.name AS "categoryName",
            COALESCE((SELECT pi.url FROM product_images pi WHERE pi.product_id = p.id
                       ORDER BY pi.sort_order, pi.id LIMIT 1), '/products/placeholder.svg') AS "imageUrl",
            COALESCE((SELECT pi.alt_text FROM product_images pi WHERE pi.product_id = p.id
                       ORDER BY pi.sort_order, pi.id LIMIT 1), p.name) AS "imageAlt",
            '{}'::text[] AS "colourNames", '{}'::text[] AS "sizes", '{}'::text[] AS "availableSizes",
            '[]'::json AS "variants"
       FROM products p LEFT JOIN categories c ON c.id = p.category_id
      WHERE p.slug = $1 AND p.status = 'active'`,
    [slug],
  );

  if (!product) return null;

  const [variants, images, reviews] = await Promise.all([
    query<ProductDetail['variants'][number]>(
      'app_anon',
      `SELECT v.id, v.sku, v.color_name AS "colorName", v.color_hex AS "colorHex",
              v.size_label AS "sizeLabel", v.size_sort AS "sizeSort", v.price,
              v.compare_at AS "compareAt",
              GREATEST(COALESCE(i.on_hand,0) - COALESCE(i.reserved,0), 0) AS available
         FROM product_variants v
         LEFT JOIN inventory i ON i.variant_id = v.id
        WHERE v.product_id = $1 AND v.is_active
        ORDER BY v.color_name, v.size_sort`,
      [product.id],
    ),
    query<ProductDetail['images'][number]>(
      'app_anon',
      `SELECT id, url, alt_text AS alt, variant_id AS "variantId"
         FROM product_images WHERE product_id = $1 ORDER BY sort_order, id`,
      [product.id],
    ),
    query<ProductDetail['reviews'][number]>(
      'app_anon',
      `SELECT id, author_name AS "authorName", rating, title, body,
              to_char(created_at, 'YYYY-MM-DD') AS "createdAt"
         FROM reviews WHERE product_id = $1 AND status = 'published'
        ORDER BY created_at DESC LIMIT 20`,
      [product.id],
    ),
  ]);

  product.variants = variants;
  product.images = images;
  product.reviews = reviews;
  product.colourNames = [...new Set(variants.map((v) => v.colorName))];
  product.sizes = [...new Set(variants.map((v) => v.sizeLabel))].sort((a, b) =>
    Number(a) - Number(b),
  );
  product.availableSizes = [
    ...new Set(variants.filter((v) => v.available > 0).map((v) => v.sizeLabel)),
  ].sort((a, b) => Number(a) - Number(b));

  return product;
}

export async function getCategories() {
  return query<{ slug: string; name: string; description: string; count: number }>(
    'app_anon',
    `SELECT c.slug, c.name, COALESCE(c.description,'') AS description,
            COUNT(p.id)::int AS count
       FROM categories c LEFT JOIN products p ON p.category_id = c.id AND p.status = 'active'
      WHERE c.is_active GROUP BY c.slug, c.name, c.description, c.sort_order ORDER BY c.sort_order`,
  );
}

export async function getCollections() {
  return query<{ slug: string; name: string; description: string }>(
    'app_anon',
    `SELECT slug, name, COALESCE(description,'') AS description
       FROM collections WHERE is_active ORDER BY sort_order`,
  );
}

export async function getCmsPage(slug: string) {
  return queryOne<{ slug: string; title: string; summary: string | null; body: string }>(
    'app_anon',
    `SELECT slug, title, summary, body FROM cms_pages WHERE slug = $1 AND status = 'published'`,
    [slug],
  );
}

export async function getFaqs() {
  return query<{ id: string; category: string; question: string; answer: string }>(
    'app_anon',
    `SELECT id, category, question, answer FROM faqs ORDER BY sort_order`,
  );
}

/** Distinct colour hexes for swatch rendering. */
export async function getColourSwatches() {
  return query<{ colorName: string; colorHex: string }>(
    'app_anon',
    `SELECT DISTINCT v.color_name AS "colorName", v.color_hex AS "colorHex"
       FROM product_variants v JOIN products p ON p.id = v.product_id
      WHERE p.status = 'active' AND v.is_active
      ORDER BY v.color_name`,
  );
}

export type RelatedProduct = { slug: string; name: string; price: number; imageUrl: string };

export async function getRelatedProducts(productId: string, categorySlug: string | null) {
  return query<RelatedProduct>(
    'app_anon',
    `SELECT p.slug, p.name, p.base_price AS price,
            COALESCE((SELECT pi.url FROM product_images pi WHERE pi.product_id = p.id
                       ORDER BY pi.sort_order LIMIT 1), '/products/placeholder.svg') AS "imageUrl"
       FROM products p LEFT JOIN categories c ON c.id = p.category_id
      WHERE p.status = 'active' AND p.id <> $1 AND ($2::text IS NULL OR c.slug = $2)
      ORDER BY p.rating_avg DESC, p.name LIMIT 4`,
    [productId, categorySlug],
  );
}

export type Context = DbContext;
