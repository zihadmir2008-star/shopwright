/**
 * Measures the local implementation with the same instrument used on the
 * reference site, so the two can be compared on measured values rather than
 * on assertions.
 *
 *   node tools/measure-implementation.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = path.resolve(process.argv[2] ?? path.join(process.cwd(), '..', '..'));
const BASE = process.env.IMPLEMENTATION_URL ?? 'http://localhost:3000';
const OUT = path.join(ROOT, 'validation', 'visual-comparisons', 'implementation-measurements.json');

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();

const measurements = {};

/* ---------------- homepage ---------------- */
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });

measurements.home = await page.evaluate(() => {
  const out = {};
  const header = document.querySelector('header');
  if (header) out.headerHeight = Math.round(header.getBoundingClientRect().height);

  const body = getComputedStyle(document.body);
  out.fontFamily = body.fontFamily.split(',')[0].replace(/['"]/g, '');
  out.fontSize = body.fontSize;
  out.textColor = body.color;
  out.backgroundColor = body.backgroundColor;

  const container = document.querySelector('.container-page');
  if (container) {
    const b = container.getBoundingClientRect();
    out.containerWidth = Math.round(b.width);
    out.containerX = Math.round(b.x);
  }

  const h1 = document.querySelector('h1');
  if (h1) {
    const s = getComputedStyle(h1);
    out.h1 = {
      text: h1.textContent.trim().replace(/\s+/g, ' ').slice(0, 60),
      size: s.fontSize,
      weight: s.fontWeight,
      family: s.fontFamily.split(',')[0].replace(/['"]/g, ''),
      color: s.color,
    };
  }

  const cta = [...document.querySelectorAll('a.btn-primary, button.btn-primary')][0];
  if (cta) {
    const s = getComputedStyle(cta);
    out.primaryButton = {
      text: cta.textContent.trim().slice(0, 24),
      background: s.backgroundColor,
      color: s.color,
      height: Math.round(cta.getBoundingClientRect().height),
      borderRadius: s.borderRadius,
      fontSize: s.fontSize,
      fontWeight: s.fontWeight,
    };
  }

  const badge = document.querySelector('.badge-discount');
  if (badge) {
    const s = getComputedStyle(badge);
    out.discountBadge = {
      text: badge.textContent.trim().slice(0, 12),
      background: s.backgroundColor,
      color: s.color,
      width: Math.round(badge.getBoundingClientRect().width),
      height: Math.round(badge.getBoundingClientRect().height),
      borderRadius: s.borderRadius,
    };
  }

  const card = document.querySelector('article');
  if (card) {
    const b = card.getBoundingClientRect();
    const img = card.querySelector('img');
    const title = card.querySelector('h3');
    const price = card.querySelector('p span');
    const titleStyle = title ? getComputedStyle(title) : null;
    const priceStyle = price ? getComputedStyle(price) : null;
    out.productCard = {
      width: Math.round(b.width),
      imageBox: img
        ? {
            width: Math.round(img.getBoundingClientRect().width),
            height: Math.round(img.getBoundingClientRect().height),
            naturalWidth: img.naturalWidth,
            naturalHeight: img.naturalHeight,
          }
        : null,
      title: titleStyle
        ? { size: titleStyle.fontSize, weight: titleStyle.fontWeight, color: titleStyle.color }
        : null,
      price: priceStyle
        ? { size: priceStyle.fontSize, weight: priceStyle.fontWeight, color: priceStyle.color }
        : null,
    };
  }

  const grid = document.querySelector('article')?.parentElement;
  if (grid) {
    const tops = new Map();
    for (const el of grid.querySelectorAll('article')) {
      const r = el.getBoundingClientRect();
      const key = Math.round(r.y);
      tops.set(key, (tops.get(key) ?? 0) + 1);
    }
    out.gridColumns = Math.max(...tops.values());
  }

  return out;
});

/* ---------------- shop ---------------- */
await page.goto(`${BASE}/shop`, { waitUntil: 'networkidle' });

measurements.shop = await page.evaluate(() => {
  const out = {};
  const sidebar = document.querySelector('aside[aria-label="Product filters"]');
  if (sidebar) {
    const b = sidebar.getBoundingClientRect();
    out.sidebarWidth = Math.round(b.width);
    out.sidebarX = Math.round(b.x);
  }

  const imgs = [...document.querySelectorAll('article img')].filter(
    (i) => i.getBoundingClientRect().width > 10,
  );
  if (imgs.length) {
    const r = imgs[0].getBoundingClientRect();
    out.cardImage = { width: Math.round(r.width), height: Math.round(r.height) };
    const xs = [...new Set(imgs.map((i) => Math.round(i.getBoundingClientRect().x)))].sort(
      (a, b) => a - b,
    );
    out.cardImageXPositions = xs;
    out.columnPitch = xs.length > 1 ? xs[1] - xs[0] : null;
  }

  const select = document.querySelector('select#sort');
  if (select) {
    const s = getComputedStyle(select);
    out.sortSelect = {
      height: Math.round(select.getBoundingClientRect().height),
      border: s.border,
      borderRadius: s.borderRadius,
      fontSize: s.fontSize,
    };
  }

  const crumb = document.querySelector('nav[aria-label="Breadcrumb"]');
  if (crumb) {
    const s = getComputedStyle(crumb);
    out.breadcrumb = { size: s.fontSize, weight: s.fontWeight, color: s.color };
  }

  out.productCount = document.querySelectorAll('article').length;

  const facetHeadings = [...document.querySelectorAll('aside h2')].map((h) => h.textContent.trim());
  out.facetGroups = facetHeadings;

  return out;
});

/* ---------------- product ---------------- */
await page.goto(`${BASE}/product/cairn-ridge-low`, { waitUntil: 'networkidle' });

measurements.product = await page.evaluate(() => {
  const out = {};
  const h1 = document.querySelector('h1');
  if (h1) {
    const s = getComputedStyle(h1);
    out.title = { size: s.fontSize, weight: s.fontWeight, color: s.color };
  }
  const price = document.querySelector('form p span');
  if (price) {
    const s = getComputedStyle(price);
    out.price = { size: s.fontSize, weight: s.fontWeight, color: s.color };
  }
  const cta = document.querySelector('button[type=submit]');
  if (cta) {
    const s = getComputedStyle(cta);
    out.addToCart = {
      text: cta.textContent.trim().slice(0, 24),
      background: s.backgroundColor,
      color: s.color,
      height: Math.round(cta.getBoundingClientRect().height),
      borderRadius: s.borderRadius,
      fontSize: s.fontSize,
      fontWeight: s.fontWeight,
    };
  }
  const gallery = document.querySelector('main img');
  if (gallery) {
    const r = gallery.getBoundingClientRect();
    out.galleryImage = { width: Math.round(r.width), height: Math.round(r.height) };
  }
  const legends = [...document.querySelectorAll('fieldset legend')].map((l) =>
    l.textContent.trim().replace(/\s+/g, ' '),
  );
  out.selectorLegends = legends;
  out.sizeButtonCount = document.querySelectorAll('fieldset button').length;
  const sku = [...document.querySelectorAll('span')].find((s) => s.textContent.startsWith('SKU:'));
  out.sku = sku ? sku.textContent.trim().slice(0, 40) : null;
  return out;
});

/* ---------------- cart ---------------- */
await page.goto(`${BASE}/cart`, { waitUntil: 'networkidle' });
measurements.cart = await page.evaluate(() => {
  const out = {};
  out.bodyText = document.body.innerText.replace(/\s+/g, ' ').slice(0, 160);
  const totals = [...document.querySelectorAll('dt')].map((d) => d.textContent.trim());
  out.totalLabels = totals;
  return out;
});

await browser.close();

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify({ measuredAt: new Date().toISOString(), base: BASE, measurements }, null, 2));
process.stdout.write(JSON.stringify(measurements, null, 2));
process.stdout.write(`\nwritten to ${OUT}\n`);
