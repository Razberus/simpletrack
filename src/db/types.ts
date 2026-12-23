export interface Base {
  id: string;
  userId: string;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
  version: number;
}
export interface Nutrients { calories: number; protein: number; fat: number; carbs: number }
export interface Profile extends Base {
  sex: 'male' | 'female';
  birthDate: string;
  heightCm: number;
  weightKg: number;
  targetWeightKg: number;
  activity: 'min' | 'light' | 'medium' | 'high' | 'veryHigh';
  goal: 'lose' | 'keep' | 'gain';
  macroPercent: { protein: number; fat: number; carbs: number };
  manualNorm: Nutrients | null;
}
export interface Serving { id: string; name: string; grams: number }
export interface Food extends Base, Nutrients {
  fiber?: number;
  name: string;
  brand?: string;
  barcode?: string;
  category: string;
  servings: Serving[];
  origin: 'base' | 'own';
  source: string;
  searchText: string;
}
export interface FoodLog extends Base {
  dayKey: string;
  timezoneOffset: number;
  mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack1' | 'snack2';
  foodId: string;
  snapshot: Nutrients & { name: string; brand?: string; fiber?: number };
  amount: number;
  servingName: string | null;
  servingGrams: number | null;
  grams: number;
}
export interface DayNorm extends Base, Nutrients {
  dayKey: string;
  goal: Profile['goal'];
  activity: Profile['activity'];
  manual: boolean;
}
export interface Weight extends Base { dayKey: string; weight: number }
export interface Setting extends Base { key: string; value: string | number }
export interface ErrorEntry { id: string; time: number; code: string; message: string; appVersion: string }
