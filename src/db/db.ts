import Dexie, { type Table } from 'dexie';
import type { ErrorEntry, Food, FoodLog, Profile, Setting, Weight } from './types';

export const SCHEMA_VERSION = 1;

export class AppDb extends Dexie {
  profile!: Table<Profile, string>;
  foods!: Table<Food, string>;
  foodLogs!: Table<FoodLog, string>;
  weights!: Table<Weight, string>;
  settings!: Table<Setting, string>;
  errorLog!: Table<ErrorEntry, string>;

  constructor(name = 'simpletrack') {
    super(name);
    // Опубликованную версию не менять: новая структура = новый version() с переносом и тестом.
    this.version(SCHEMA_VERSION).stores({
      profile: 'id',
      foods: 'id, barcode, origin',
      foodLogs: 'id, dayKey',
      weights: 'id, dayKey',
      settings: 'id, &key',
      errorLog: 'id, time',
    });
  }
}

export const db = new AppDb();
