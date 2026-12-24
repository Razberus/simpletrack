import { isDayKey } from '../domain/dates';
import { AppError } from '../domain/errors';
import { parseNumber } from '../domain/numbers';

type Check = (value: unknown, path: string) => void;

const fail = (path: string): never => {
  throw new AppError('IMPORT_INVALID', `Файл повреждён или изменён: ${path}`);
};
const str: Check = (v, p) => void (typeof v === 'string' || fail(p));
const day: Check = (v, p) => void ((typeof v === 'string' && isDayKey(v)) || fail(p));
const num = (min = 0, max = Number.MAX_SAFE_INTEGER): Check => (v, p) => {
  if (typeof v !== 'number') fail(p);
  try {
    parseNumber(v, p, { min, max });
  } catch {
    fail(p);
  }
};
const oneOf = (...list: string[]): Check => (v, p) => void (list.includes(v as string) || fail(p));
const optional = (c: Check): Check => (v, p) => void (v === undefined || c(v, p));
const nullable = (c: Check): Check => (v, p) => void (v === null || c(v, p));
const obj = (shape: Record<string, Check>): Check => (v, p) => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) fail(p);
  for (const [key, check] of Object.entries(shape)) check((v as Record<string, unknown>)[key], `${p}.${key}`);
};
export const list = (c: Check): Check => (v, p) => {
  if (!Array.isArray(v)) fail(p);
  (v as unknown[]).forEach((item, i) => c(item, `${p}[${i}]`));
};

const base = { id: str, userId: str, createdAt: num(), updatedAt: num(), deletedAt: nullable(num()), version: num(1) };
const nutrients = { calories: num(0, 900), protein: num(0, 100), fat: num(0, 100), carbs: num(0, 100) };

export const tableChecks: Record<string, Check> = {
  profile: list(obj({
    ...base,
    sex: oneOf('male', 'female'),
    birthDate: day,
    heightCm: num(100, 250),
    weightKg: num(30, 300),
    targetWeightKg: num(30, 300),
    activity: oneOf('min', 'light', 'medium', 'high', 'veryHigh'),
    goal: oneOf('lose', 'keep', 'gain'),
    macroPercent: obj({ protein: num(0, 100), fat: num(0, 100), carbs: num(0, 100) }),
    // Ручная норма задаётся на день, поэтому пределы не «на 100 г».
    manualNorm: nullable(obj({ calories: num(), protein: num(), fat: num(), carbs: num() })),
  })),
  foods: list(obj({
    ...base, ...nutrients,
    name: str, fiber: optional(num(0, 100)), brand: optional(str), barcode: optional(str), category: str,
    servings: list(obj({ id: str, name: str, grams: num(0.1, 5000) })),
    origin: oneOf('base', 'own'), source: str, searchText: str,
  })),
  foodLogs: list(obj({
    ...base,
    dayKey: day,
    timezoneOffset: num(-840, 720),
    mealType: oneOf('breakfast', 'lunch', 'dinner', 'snack1', 'snack2'),
    foodId: str,
    snapshot: obj({ ...nutrients, fiber: optional(num(0, 100)), name: str, brand: optional(str) }),
    amount: num(), servingName: nullable(str), servingGrams: nullable(num()), grams: num(),
  })),
  norms: list(obj({
    ...base,
    dayKey: day,
    calories: num(), protein: num(), fat: num(), carbs: num(),
    goal: oneOf('lose', 'keep', 'gain'),
    activity: oneOf('min', 'light', 'medium', 'high', 'veryHigh'),
    manual: (v, p) => void (typeof v === 'boolean' || fail(p)),
  })),
  weights: list(obj({ ...base, dayKey: day, weight: num(30, 300) })),
  settings: list(obj({ ...base, key: str, value: (v, p) => void (typeof v === 'string' || num()(v, p)) })),
  errorLog: list(obj({ id: str, time: num(), code: str, message: str, appVersion: str })),
};

type Composition = { protein: number; fat: number; carbs: number; fiber?: number };
type Checked = { deletedAt: number | null };

const overweight = (n: Composition): boolean => n.protein + n.fat + n.carbs + (n.fiber ?? 0) > 100.0001;

/** Правила, связывающие несколько полей или записей. Вызывается после проверки типов. */
export function checkIntegrity(tables: Record<string, unknown[]>): void {
  const profiles = tables.profile as Checked[];
  if (profiles.filter((p) => p.deletedAt === null).length > 1) fail('несколько анкет');

  const barcodes = new Set<string>();
  for (const food of tables.foods as (Composition & Checked & { name: string; barcode?: string })[]) {
    if (overweight(food)) fail(`у продукта «${food.name}» состав больше 100 г`);
    if (food.deletedAt !== null || !food.barcode) continue;
    if (barcodes.has(food.barcode)) fail(`два продукта со штрих-кодом ${food.barcode}`);
    barcodes.add(food.barcode);
  }

  for (const log of tables.foodLogs as { snapshot: Composition & { name: string } }[]) {
    if (overweight(log.snapshot)) fail(`в дневнике у «${log.snapshot.name}» состав больше 100 г`);
  }
}
