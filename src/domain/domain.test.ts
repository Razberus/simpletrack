import { describe, expect, it } from 'vitest';
import { dateToDayKey, dayKeyToDate, isDayKey, maskDate, toDayKey } from './dates';
import { parseNumber } from './numbers';

const range = { min: 0, max: 100 };

describe('числа и даты', () => {
  it('принимает запятую и точку', () => {
    expect(parseNumber(' 3,2 ', 'x', range)).toBe(3.2);
    expect(parseNumber('3.2', 'x', range)).toBe(3.2);
  });
  it('отклоняет мусор и выход за пределы', () => {
    for (const bad of ['', 'abc', '1e2', '0x10', '101', '-1', null, NaN]) {
      expect(() => parseNumber(bad, 'x', range)).toThrow();
    }
  });
  it('берёт день по местным часам', () => {
    expect(toDayKey(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
    expect(isDayKey('2028-02-29')).toBe(true);
    expect(isDayKey('2026-02-29')).toBe(false);
  });
});

describe('ввод даты', () => {
  it('ставит точки и разбирает дату', () => {
    expect(maskDate('15011996')).toBe('15.01.1996');
    expect(maskDate('150')).toBe('15.0');
    expect(dateToDayKey('15.01.1996')).toBe('1996-01-15');
    expect(dateToDayKey('31.02.1996')).toBeNull();
    expect(dayKeyToDate('1996-01-15')).toBe('15.01.1996');
  });
});
