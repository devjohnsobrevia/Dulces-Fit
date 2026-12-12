export type Sex = 'male' | 'female';

export type ActivityLevel =
  | 'sedentario'
  | 'ligero'
  | 'moderado'
  | 'activo'
  | 'muy_activo';

export type GoalType = 'bajar_peso' | 'recomposicion' | 'aumentar_masa';

export type GoalIntensity = 'conservador' | 'moderado' | 'agresivo';

export type BmrFormula = 'auto' | 'katch_mcardle' | 'mifflin_st_jeor';

export type MealSlot = 'desayuno' | 'almuerzo' | 'cena' | 'snack';

export type BackendMode = 'demo' | 'sheets';

export interface UserProfile {
  user_id: string;
  username: string;
  nombre: string;
  sexo: Sex;
  edad: number;
  altura_cm: number;
  nivel_actividad: ActivityLevel;
  objetivo: GoalType;
  intensidad_objetivo: GoalIntensity;
  formula_bmr: BmrFormula;
  peso_inicial_kg: number;
  grasa_inicial_pct?: number | null;
}

export interface MealEntry {
  id: string;
  user_id: string;
  fecha: string; // YYYY-MM-DD
  tiempo_comida: MealSlot;
  nombre_alimento: string;
  cantidad_g: number;
  calorias: number;
  proteina_g: number;
  carbohidratos_g: number;
  grasas_g: number;
  fibra_g?: number;
  fuente?: 'catalogo' | 'openfoodfacts' | 'personalizado' | 'manual';
  created_at?: string;
}

export interface MeasurementEntry {
  id: string;
  user_id: string;
  fecha: string; // YYYY-MM-DD
  peso_kg: number;
  grasa_pct?: number | null;
  masa_magra_kg?: number | null;
  masa_grasa_kg?: number | null;
  notas?: string;
  created_at?: string;
}

export interface CustomFood {
  id: string;
  user_id: string;
  nombre: string;
  porcion_default_g: number;
  calorias_100g: number;
  proteina_100g: number;
  carbs_100g: number;
  grasas_100g: number;
  fibra_100g?: number;
}

export interface FoodPortion {
  label: string;
  grams: number;
}

export interface CatalogFood {
  id: string;
  nombre: string;
  categoria:
    | 'Proteínas'
    | 'Carbohidratos'
    | 'Frutas y Verduras'
    | 'Grasas Saludables'
    | 'Lácteos'
    | 'Platos y Snacks';
  calorias_100g: number;
  proteina_100g: number;
  carbs_100g: number;
  grasas_100g: number;
  fibra_100g: number;
  porciones: FoodPortion[];
  fuente: 'catalogo' | 'openfoodfacts' | 'personalizado';
  marca?: string;
}

export interface NutritionTargets {
  weightKg: number;
  bodyFatPct?: number | null;
  leanMassKg?: number | null;
  fatMassKg?: number | null;
  mifflinBmr: number;
  katchBmr?: number | null;
  bmr: number;
  formulaUsed: 'katch_mcardle' | 'mifflin_st_jeor';
  activityMultiplier: number;
  tdee: number;
  goalDeltaPct: number;
  targetCalories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  proteinPerKg: number;
  fatPerKg: number;
  carbsPerKg: number;
  proteinPct: number;
  carbsPct: number;
  fatPct: number;
  weeklyTdee: number;
  weeklyTargetCalories: number;
  expectedWeeklyWeightDeltaKg: number;
  proteinPerMealHintG: number;
  safetyFloorApplied: boolean;
}

export interface DaySummary {
  fecha: string;
  labelShort: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  mealCount: number;
}

export interface WeeklySummary {
  weekStart: string;
  weekEnd: string;
  days: DaySummary[];
  loggedDaysCount: number;
  totalCalories: number;
  totalProteinG: number;
  totalCarbsG: number;
  totalFatG: number;
  avgCaloriesLogged: number;
  avgProteinLogged: number;
  avgCarbsLogged: number;
  avgFatLogged: number;
  weeklyTdeeFull: number;
  weeklyTargetFull: number;
  loggedDaysTdee: number;
  loggedDaysTarget: number;
  balanceVsTargetLogged: number;
  balanceVsTdeeLogged: number;
  theoreticalWeightDeltaKg: number;
  macroSplitPct: {
    protein: number;
    carbs: number;
    fat: number;
  };
  adherenceLabel: 'En meta' | 'Déficit extra' | 'Superávit alto' | 'Sin registros';
}

export interface AuthSession {
  token: string;
  user_id: string;
  username: string;
  nombre: string;
}

export type MuscleGroup =
  | 'Pecho'
  | 'Espalda'
  | 'Piernas'
  | 'Hombros'
  | 'Brazos'
  | 'Core';

export interface RoutineExercise {
  id: string;
  nombre: string;
  grupo: MuscleGroup;
  series_objetivo: number;
  reps_objetivo: string;
  peso_objetivo_kg: number;
  descanso_seg: number;
}

export interface WorkoutRoutine {
  id: string;
  user_id: string;
  nombre: string;
  enfoque: string;
  duracion_est_min: number;
  ejercicios: RoutineExercise[];
  created_at?: string;
}

export interface LoggedSet {
  reps: number;
  peso_kg: number;
  completada: boolean;
}

export interface LoggedExercise {
  id: string;
  nombre: string;
  grupo?: MuscleGroup;
  series: LoggedSet[];
}

export interface WorkoutSession {
  id: string;
  user_id: string;
  fecha: string; // YYYY-MM-DD
  nombre_rutina: string;
  routine_id?: string;
  duracion_min: number;
  volumen_total_kg: number;
  ejercicios: LoggedExercise[];
  notas?: string;
  created_at?: string;
}

export interface BootstrapData {
  profile: UserProfile;
  meals: MealEntry[];
  measurements: MeasurementEntry[];
  customFoods: CustomFood[];
  routines: WorkoutRoutine[];
  workouts: WorkoutSession[];
}
