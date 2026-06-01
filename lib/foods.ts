export type Food = { id: string; name: string; serving: string; grams: number; protein: number; common?: boolean };

export const FOODS: Food[] = [
  { id: "whey", name: "Whey isolate", serving: "1 scoop", grams: 30, protein: 25, common: true },
  { id: "casein", name: "Casein", serving: "1 scoop", grams: 30, protein: 24 },
  { id: "chicken", name: "Chicken breast", serving: "100g cooked", grams: 100, protein: 30, common: true },
  { id: "beef", name: "Lean beef (sirloin)", serving: "100g cooked", grams: 100, protein: 26 },
  { id: "salmon", name: "Salmon", serving: "100g cooked", grams: 100, protein: 25 },
  { id: "tuna", name: "Tuna (canned)", serving: "100g", grams: 100, protein: 25, common: true },
  { id: "egg", name: "Egg (large)", serving: "1", grams: 50, protein: 6, common: true },
  { id: "egg-white", name: "Egg whites", serving: "100g", grams: 100, protein: 11 },
  { id: "cottage", name: "Cottage cheese", serving: "100g", grams: 100, protein: 11, common: true },
  { id: "greek-yog", name: "Greek yogurt (plain)", serving: "100g", grams: 100, protein: 10, common: true },
  { id: "tofu", name: "Tofu (firm)", serving: "100g", grams: 100, protein: 12 },
  { id: "tempeh", name: "Tempeh", serving: "100g", grams: 100, protein: 20 },
  { id: "edamame", name: "Edamame", serving: "100g", grams: 100, protein: 11 },
  { id: "lentils", name: "Lentils (cooked)", serving: "100g", grams: 100, protein: 9 },
  { id: "quinoa", name: "Quinoa (cooked)", serving: "100g", grams: 100, protein: 4 },
  { id: "oats", name: "Oats (dry)", serving: "50g", grams: 50, protein: 7 },
  { id: "almonds", name: "Almonds", serving: "30g", grams: 30, protein: 6 },
  { id: "pb", name: "Peanut butter", serving: "2 tbsp", grams: 32, protein: 8 },
  { id: "cheddar", name: "Cheddar cheese", serving: "30g", grams: 30, protein: 7 },
  { id: "milk", name: "Milk (whole)", serving: "250ml", grams: 250, protein: 8 },
];

export const COMMON_FOODS = FOODS.filter(f => f.common); // 6 quick-add tiles
