import { describe, expect, it } from 'vitest';
import { daysBetween } from './dates';
import { needsWeighIn } from './weighIn';

describe('еженедельное взвешивание', () => {
  it('нужно без записей и через 7 дней', () => {
    expect(needsWeighIn([], '2026-03-08')).toBe(true);
    expect(needsWeighIn([{ dayKey: '2026-03-02' }], '2026-03-08')).toBe(false);
    expect(needsWeighIn([{ dayKey: '2026-03-01' }], '2026-03-08')).toBe(true);
  });
  it('считает дни между датами', () => {
    expect(daysBetween('2026-02-27', '2026-03-06')).toBe(7);
  });
});
