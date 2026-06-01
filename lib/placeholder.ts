import { IS_PLACEHOLDER } from "./supabase/env";
export { IS_PLACEHOLDER };

export const MOCK = {
  setLogs: [] as Array<{ id: string; exerciseId: string; date: string; setNumber: number; weight: number; reps: number; done: boolean }>,
  protein: [] as Array<{ id: string; date: string; item: string; grams: number; protein: number; time?: string }>,
  weight: [] as Array<{ id: string; date: string; weight: number; bodyFat?: number }>,
  photos: [] as Array<{ id: string; date: string; type: "front"|"side"|"back"|"abdomen"; storagePath: string }>,
  settings: { protein_target: 200, weight_goal: 85, weight_unit: "kg" as "kg"|"lb" },
};
