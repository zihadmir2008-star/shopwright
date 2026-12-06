import { describe, it, expect } from 'vitest';

import {
  addMinor,
  formatMoney,
  majorFromMinor,
  minorUnitExponent,
  minorUnitsFromMajor,
  multiplyMinor,
} from '../src/lib/money';

describe('the minor-unit exponent', () => {
  it('is zero for the currencies that have no minor unit', () => {
    expect(minorUnitExponent('JPY')).toBe(0);
    expect(minorUnitExponent('KRW')).toBe(0);
    expect(minorUnitExponent('ISK')).toBe(0);
  });

  it('is three for the currencies with three decimal digits', () => {
    expect(minorUnitExponent('KWD')).toBe(3);
    expect(minorUnitExponent('BHD')).toBe(3);
  });

  it('is two for everything else', () => {
    expect(minorUnitExponent('USD')).toBe(2);
    expect(minorUnitExponent('EUR')).toBe(2);
  });
});

describe('minorUnitsFromMajor', () => {
  it('turns dollars into cents', () => {
    expect(minorUnitsFromMajor(12.34, 'USD')).toBe(1234);
  });

  it('turns yen into whole units', () => {
    expect(minorUnitsFromMajor(1200, 'JPY')).toBe(1200);
  });

  it('turns dinars into fils', () => {
    expect(minorUnitsFromMajor(1.234, 'KWD')).toBe(1234);
  });

  it('refuses a negative amount', () => {
    expect(() => minorUnitsFromMajor(-1, 'USD')).toThrow(RangeError);
  });

  it('refuses an amount that is not a finite number', () => {
    expect(() => minorUnitsFromMajor(Number.NaN, 'USD')).toThrow(RangeError);
    expect(() => minorUnitsFromMajor(Number.POSITIVE_INFINITY, 'USD')).toThrow(RangeError);
  });
});

describe('majorFromMinor', () => {
  it('turns cents back into dollars', () => {
    expect(majorFromMinor(1234, 'USD')).toBe(12.34);
  });

  it('refuses a fractional amount of minor units', () => {
    expect(() => majorFromMinor(12.5, 'USD')).toThrow(RangeError);
  });
});

describe('formatMoney', () => {
  it('formats dollars for the English locale', () => {
    expect(formatMoney(123456, 'USD', 'en')).toBe('$1,234.56');
  });

  it('formats yen without fraction digits', () => {
    expect(formatMoney(1200, 'JPY', 'en')).toBe('¥1,200');
  });

  it('formats dinars with three fraction digits', () => {
    expect(formatMoney(1234, 'KWD', 'en')).toBe('KWD 1.234');
  });
});

describe('addMinor', () => {
  it('adds two amounts', () => {
    expect(addMinor(100, 250)).toBe(350);
  });

  it('refuses an amount that is not a whole number of minor units', () => {
    expect(() => addMinor(100, 0.5)).toThrow(RangeError);
  });
});

describe('multiplyMinor', () => {
  it('multiplies a unit price by a quantity', () => {
    expect(multiplyMinor(28900, 3)).toBe(86700);
  });

  it('rounds half up', () => {
    expect(multiplyMinor(105, 0.5)).toBe(53);
    expect(multiplyMinor(101, 0.5)).toBe(51);
  });

  it('refuses an amount that is not a whole number of minor units', () => {
    expect(() => multiplyMinor(10.5, 2)).toThrow(RangeError);
  });

  it('refuses a factor that is not a finite number', () => {
    expect(() => multiplyMinor(100, Number.NaN)).toThrow(RangeError);
  });
});
