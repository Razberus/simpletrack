import { describe, expect, it } from 'vitest';
import { fullYears } from './dates';
import { calculateNorm, goalConflict, needsDoctorWarning, type NormInput } from './norm';

type Row = [NormInput['sex'], number, number, number, NormInput['activity'], NormInput['goal'], number[]];

// Контрольные примеры из §3 ТЗ: обмен, расход, норма, белки, жиры, углеводы.
const rows: Row[] = [
  ['male', 30, 180, 80, 'min', 'keep', [1780, 2136, 2136, 134, 71, 240]],
  ['male', 30, 180, 80, 'min', 'lose', [1780, 2136, 1816, 114, 61, 204]],
  ['female', 28, 165, 60, 'light', 'keep', [1330, 1829, 1829, 114, 61, 206]],
  ['female', 28, 165, 60, 'light', 'lose', [1330, 1829, 1555, 97, 52, 175]],
  ['male', 45, 175, 100, 'min', 'lose', [1874, 2249, 1911, 119, 64, 215]],
  ['male', 22, 190, 70, 'high', 'gain', [1783, 3075, 3382, 211, 113, 380]],
  ['female', 55, 158, 72, 'medium', 'lose', [1272, 1971, 1675, 105, 56, 188]],
  ['male', 60, 170, 85, 'light', 'keep', [1618, 2224, 2224, 139, 74, 250]],
  ['female', 19, 172, 52, 'veryHigh', 'gain', [1339, 2544, 2799, 175, 93, 315]],
  ['female', 70, 150, 45, 'min', 'lose', [877, 1052, 894, 56, 30, 101]],
];

describe('норма', () => {
  it.each(rows)('%s %i лет, %i см, %i кг, %s, %s', (sex, age, heightCm, weightKg, activity, goal, expected) => {
    const r = calculateNorm({ sex, age, heightCm, weightKg, activity, goal, macroPercent: { protein: 25, fat: 30, carbs: 45 } });
    expect([Math.round(r.bmr), Math.round(r.tdee), r.calories, r.protein, r.fat, r.carbs]).toEqual(expected);
  });
  it('проверяет соответствие цели и веса', () => {
    expect(goalConflict('gain', 80, 75)).toContain('набора');
    expect(goalConflict('lose', 80, 80)).toContain('похудения');
    expect(goalConflict('lose', 80, 75)).toBeNull();
    expect(goalConflict('keep', 80, 60)).toBeNull();
  });
  it('считает полные годы', () => {
    expect(fullYears('1996-12-23', '2026-12-23')).toBe(30);
    expect(fullYears('1996-12-24', '2026-12-23')).toBe(29);
  });
  it('предупреждает о низкой норме', () => {
    expect(needsDoctorWarning(1499, 'male')).toBe(true);
    expect(needsDoctorWarning(1200, 'female')).toBe(false);
  });
});
