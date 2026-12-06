import { describe, it, expect } from 'vitest';

import {
  addLine,
  buildIdempotencyKey,
  cartSubtotalMinor,
  MAX_LINE_QUANTITY,
  mergeLines,
  parseCartCookie,
  removeLine,
  setQuantity,
  type CartLine,
} from '../src/lib/cart';

const LINES: CartLine[] = [
  { variantId: 'CW-1', quantity: 1 },
  { variantId: 'ET-1', quantity: 2 },
];

describe('addLine', () => {
  it('adds a line that is not there yet', () => {
    expect(addLine(LINES, { variantId: 'FS-1', quantity: 1 })).toHaveLength(3);
  });

  it('raises the quantity of a line that is already there', () => {
    expect(addLine(LINES, { variantId: 'ET-1', quantity: 3 })).toEqual([
      { variantId: 'CW-1', quantity: 1 },
      { variantId: 'ET-1', quantity: 5 },
    ]);
  });

  it('refuses a quantity that is not a positive whole number', () => {
    expect(() => addLine(LINES, { variantId: 'FS-1', quantity: 0 })).toThrow(RangeError);
    expect(() => addLine(LINES, { variantId: 'FS-1', quantity: 1.5 })).toThrow(RangeError);
  });
});

describe('removeLine', () => {
  it('drops the line', () => {
    expect(removeLine(LINES, 'ET-1')).toEqual([{ variantId: 'CW-1', quantity: 1 }]);
  });

  it('leaves the other lines alone when the line is not there', () => {
    expect(removeLine(LINES, 'FS-1')).toEqual(LINES);
  });
});

describe('setQuantity', () => {
  it('sets the quantity of a line', () => {
    expect(setQuantity(LINES, 'ET-1', 7)).toEqual([
      { variantId: 'CW-1', quantity: 1 },
      { variantId: 'ET-1', quantity: 7 },
    ]);
  });

  it('refuses a quantity that is not a positive whole number', () => {
    expect(() => setQuantity(LINES, 'ET-1', 0)).toThrow(RangeError);
    expect(() => setQuantity(LINES, 'ET-1', -3)).toThrow(RangeError);
    expect(() => setQuantity(LINES, 'ET-1', 2.5)).toThrow(RangeError);
  });
});

describe('mergeLines', () => {
  it('folds duplicate lines together', () => {
    expect(
      mergeLines([
        { variantId: 'ET-1', quantity: 1 },
        { variantId: 'ET-1', quantity: 2 },
      ]),
    ).toEqual([{ variantId: 'ET-1', quantity: 3 }]);
  });

  it('leaves a clean cart alone', () => {
    expect(mergeLines(LINES)).toEqual(LINES);
  });
});

describe('cartSubtotalMinor', () => {
  it('adds up the priced lines', () => {
    expect(
      cartSubtotalMinor([
        { unitPriceMinor: 28900, quantity: 2 },
        { unitPriceMinor: 16400, quantity: 1 },
      ]),
    ).toBe(74200);
  });

  it('refuses a quantity that is not a positive whole number', () => {
    expect(() => cartSubtotalMinor([{ unitPriceMinor: 28900, quantity: 0 }])).toThrow(RangeError);
  });
});

describe('the per-line maximum', () => {
  it('refuses a line that holds more than the maximum', () => {
    expect(() => addLine(LINES, { variantId: 'FS-1', quantity: MAX_LINE_QUANTITY + 1 })).toThrow(
      RangeError,
    );
    expect(() => setQuantity(LINES, 'ET-1', MAX_LINE_QUANTITY + 1)).toThrow(RangeError);
  });

  it('refuses to raise a line past the maximum', () => {
    expect(() =>
      addLine([{ variantId: 'ET-1', quantity: 8 }], { variantId: 'ET-1', quantity: 5 }),
    ).toThrow(RangeError);
  });

  it('drops a cookie line that holds more than the maximum', () => {
    const cookie = encodeURIComponent(
      JSON.stringify([{ variantId: 'ET-1', quantity: 5000 }]),
    );
    expect(parseCartCookie(cookie)).toEqual([]);
  });

  it('drops a merged line that would hold more than the maximum', () => {
    expect(
      mergeLines([
        { variantId: 'ET-1', quantity: 8 },
        { variantId: 'ET-1', quantity: 5 },
      ]),
    ).toEqual([]);
  });

  it('keeps a line that is exactly at the maximum', () => {
    expect(addLine(LINES, { variantId: 'FS-1', quantity: MAX_LINE_QUANTITY })).toHaveLength(3);
  });
});

describe('buildIdempotencyKey', () => {
  it('gives two different keys', () => {
    expect(buildIdempotencyKey('order')).not.toBe(buildIdempotencyKey('order'));
  });

  it('keeps the scope in the key', () => {
    expect(buildIdempotencyKey('order')).toMatch(/^order:/);
  });
});
