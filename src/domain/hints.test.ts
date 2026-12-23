import { describe, expect, it } from 'vitest';
import { shiftDay } from './dates';
import { fiberNorm, hint } from './hints';

describe('подсказки', () => {
  it('зависят от показателя, цели и близости к норме', () => {
    expect(hint('calories', 1000, 2000, 'lose').text).toContain('можно ещё 1');
    expect(hint('calories', 1800, 2000, 'lose').tone).toBe('near');
    expect(hint('calories', 2150, 2000, 'lose').text).toBe('Превышено на 150 ккал');
    expect(hint('calories', 1900, 2000, 'gain').text).toContain('добрать');
    expect(hint('fiber', 10, 25, 'lose').text).toBe('Желательно добрать: ещё 15 г');
    expect([fiberNorm(1800), fiberNorm(3000)]).toEqual([25, 42]);
    expect(hint('protein', 100, 100, 'keep').text).toBe('Набрано');
    expect(hint('fat', 70.04, 70, 'keep').tone).toBe('near');
  });
  it('сдвигает день через границы месяца и года', () => {
    expect(shiftDay('2026-01-01', -1)).toBe('2025-12-31');
    expect(shiftDay('2028-02-28', 1)).toBe('2028-02-29');
  });
});
