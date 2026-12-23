import { describe, expect, it } from 'vitest';
import { caloriesSuspicious, parseNutrients } from './food';
import { matches, searchText } from './search';

describe('поиск', () => {
  const text = searchText('Молоко 3,2% «Ёлочка»', 'Простоквашино', 'Молочные');
  it('ищет слова в любом порядке, ё как е', () => {
    expect(matches(text, 'простоквашино МОЛОКО')).toBe(true);
    expect(matches(text, 'елочка 3,2%')).toBe(true);
    expect(matches(text, '')).toBe(true);
    expect(matches(text, 'молоко кефир')).toBe(false);
    expect(matches(searchText('Хлеб', undefined, 'Хлеб'), '%')).toBe(false);
  });
});

describe('свой продукт', () => {
  const ok = { calories: '60', protein: '2,9', fat: '3,2', carbs: '4,7' };
  it('проверяет значения на 100 г', () => {
    expect(parseNutrients(ok).protein).toBe(2.9);
    expect(() => parseNutrients({ ...ok, calories: '901' })).toThrow();
    expect(() => parseNutrients({ ...ok, protein: '60', carbs: '50' })).toThrow('100 г');
  });
  it('замечает странные калории', () => {
    expect(caloriesSuspicious(parseNutrients(ok))).toBe(false);
    expect(caloriesSuspicious(parseNutrients({ ...ok, calories: '600' }))).toBe(true);
  });
});
