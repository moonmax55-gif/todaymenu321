export interface SchoolInfo {
  atptCode: string;
  officeName: string;
  schoolCode: string;
  schoolName: string;
  schoolType: string;
  address: string;
}

export interface MealDish {
  name: string;
  allergens: number[];
  raw: string;
}

export interface NutritionItem {
  label: string;
  value: string;
}

export interface OriginItem {
  ingredient: string;
  origin: string;
}

export interface MealRecord {
  date: string; // YYYYMMDD
  mealCode: string; // 1: 조식, 2: 중식, 3: 석식
  mealName: string;
  dishes: MealDish[];
  calories: string;
  nutrition: NutritionItem[];
  origins: OriginItem[];
}

export interface MealsResponse {
  meals: MealRecord[];
  apiKeyConfigured: boolean;
  notice?: string;
}

export interface SchoolSearchResponse {
  schools: SchoolInfo[];
  apiKeyConfigured: boolean;
  notice?: string;
}

export const ALLERGEN_LABELS: Record<number, string> = {
  1: '난류',
  2: '우유',
  3: '메밀',
  4: '땅콩',
  5: '대두',
  6: '밀',
  7: '고등어',
  8: '게',
  9: '새우',
  10: '돼지고기',
  11: '복숭아',
  12: '토마토',
  13: '아황산류',
  14: '호두',
  15: '닭고기',
  16: '쇠고기',
  17: '오징어',
  18: '조개류',
  19: '잣',
};
