import Dexie, { type Table } from 'dexie';
import type { DayNorm, ErrorEntry, Food, FoodLog, Profile, Setting, Weight } from './types';

export const SCHEMA_VERSION = 2;

export class AppDb extends Dexie {
  profile!: Table<Profile, string>;
  foods!: Table<Food, string>;
  foodLogs!: Table<FoodLog, string>;
  weights!: Table<Weight, string>;
  settings!: Table<Setting, string>;
  errorLog!: Table<ErrorEntry, string>;
  norms!: Table<DayNorm, string>;

  constructor(name = 'simpletrack') {
    super(name);
    // Опубликованную версию не менять: новая структура = новый version() с переносом и тестом.
    this.version(1).stores({
      profile: 'id',
      foods: 'id, barcode, origin',
      foodLogs: 'id, dayKey',
      weights: 'id, dayKey',
      settings: 'id, &key',
      errorLog: 'id, time',
    });
    // 2: история норм по дням. Прежние таблицы не меняются.
    this.version(SCHEMA_VERSION).stores({ norms: 'id, &dayKey' });
  }
}

export const db = new AppDb();
