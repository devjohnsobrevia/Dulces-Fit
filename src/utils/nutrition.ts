import type {
  ActivityLevel,
  DaySummary,
  GoalIntensity,
  GoalType,
  MealEntry,
  MeasurementEntry,
  NutritionTargets,
  Sex,
  UserProfile,
  WeeklySummary,
} from '../types';

export const ACTIVITY_MULTIPLIERS: Record<
  ActivityLevel,
  { factor: number; label: string; desc: string }
> = {
  sedentario: {
    factor: 1.2,
    label: 'Sedentario (1.2)',
    desc: 'Trabajo de oficina, poco o nulo ejercicio formal',
  },
  ligero: {
    factor: 1.375,
    label: 'Ligero (1.375)',
    desc: 'Entrenamiento 1–3 días por semana',
  },
  moderado: {
    factor: 1.55,
    label: 'Moderado (1.55)',
    desc: 'Entrenamiento moderado 3–5 días por semana',
  },
  activo: {
    factor: 1.725,
    label: 'Muy activo (1.725)',
    desc: 'Entrenamiento intenso 6–7 días por semana',
  },
  muy_activo: {
    factor: 1.9,
    label: 'Atleta / Doble jornada (1.9)',
    desc: 'Entrenamiento diario exigente o trabajo físico pesado',
  },
};

export const GOAL_DELTAS: Record<GoalType, Record<GoalIntensity, number>> = {
  bajar_peso: {
    conservador: -0.1,
    moderado: -0.15,
    agresivo: -0.2,
  },
  recomposicion: {
    conservador: 0,
    moderado: -0.05,
    agresivo: -0.1,
  },
  aumentar_masa: {
    conservador: 0.05,
    moderado: 0.1,
    agresivo: 0.15,
  },
};

export const GOAL_LABELS: Record<GoalType, { title: string; subtitle: string }> = {
  bajar_peso: {
    title: 'Bajar de peso / Grasa',
    subtitle: 'Déficit 10%–20% + proteína alta para proteger el músculo',
  },
  recomposicion: {
    title: 'Recomposición corporal',
    subtitle: 'Mantenimiento o déficit leve (0% a -10%) + proteína óptima',
  },
  aumentar_masa: {
    title: 'Aumentar masa muscular',
    subtitle: 'Superávit controlado (+5% a +15%) minimizando grasa',
  },
};

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

const round1 = (n: number): number => Math.round(n * 10) / 10;

/**
 * Calcula masa magra y masa grasa a partir del peso y % de grasa corporal.
 */
export function calcBodyComposition(
  weightKg: number,
  bodyFatPct?: number | null
): { leanMassKg: number | null; fatMassKg: number | null } {
  if (
    !Number.isFinite(weightKg) ||
    weightKg <= 0 ||
    bodyFatPct == null ||
    !Number.isFinite(bodyFatPct) ||
    bodyFatPct < 3 ||
    bodyFatPct > 65
  ) {
    return { leanMassKg: null, fatMassKg: null };
  }
  const fatMassKg = round1(weightKg * (bodyFatPct / 100));
  const leanMassKg = round1(weightKg - fatMassKg);
  return { leanMassKg, fatMassKg };
}

/**
 * Ecuación de Mifflin-St Jeor (1990).
 */
export function calcMifflinStJeor(
  weightKg: number,
  heightCm: number,
  age: number,
  sex: Sex
): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return Math.round(sex === 'male' ? base + 5 : base - 161);
}

/**
 * Ecuación de Katch-McArdle (usa Masa Magra / LBM).
 */
export function calcKatchMcArdle(leanMassKg: number): number {
  return Math.round(370 + 21.6 * leanMassKg);
}

/**
 * Calcula metas calóricas y de macronutrientes basadas en evidencia científica:
 * - BMR: Katch-McArdle (cuando hay % grasa) o Mifflin-St Jeor
 * - TDEE: multiplicadores estándar de actividad
 * - Déficit / Recomposición / Superávit: rangos ISSN / Helms / Barakat
 */
export function calcNutritionTargets(
  profile: UserProfile,
  latestWeightKg?: number | null,
  latestBodyFatPct?: number | null
): NutritionTargets {
  const weightKg =
    latestWeightKg && latestWeightKg > 0 ? latestWeightKg : profile.peso_inicial_kg || 75;
  const bodyFatPct =
    latestBodyFatPct != null && latestBodyFatPct >= 3 && latestBodyFatPct <= 65
      ? latestBodyFatPct
      : profile.grasa_inicial_pct != null &&
          profile.grasa_inicial_pct >= 3 &&
          profile.grasa_inicial_pct <= 65
        ? profile.grasa_inicial_pct
        : null;

  const { leanMassKg, fatMassKg } = calcBodyComposition(weightKg, bodyFatPct);

  const mifflinBmr = calcMifflinStJeor(
    weightKg,
    profile.altura_cm || 172,
    profile.edad || 28,
    profile.sexo || 'male'
  );
  const katchBmr = leanMassKg != null ? calcKatchMcArdle(leanMassKg) : null;

  let formulaUsed: 'katch_mcardle' | 'mifflin_st_jeor' = 'mifflin_st_jeor';
  if (profile.formula_bmr === 'katch_mcardle' && katchBmr != null) {
    formulaUsed = 'katch_mcardle';
  } else if (profile.formula_bmr === 'auto' && katchBmr != null) {
    formulaUsed = 'katch_mcardle';
  }

  const bmr = formulaUsed === 'katch_mcardle' && katchBmr != null ? katchBmr : mifflinBmr;
  const activityMultiplier =
    ACTIVITY_MULTIPLIERS[profile.nivel_actividad]?.factor ?? 1.55;
  const tdee = Math.round(bmr * activityMultiplier);

  const goal = profile.objetivo || 'recomposicion';
  const intensity = profile.intensidad_objetivo || 'moderado';
  const goalDeltaPct = GOAL_DELTAS[goal][intensity] ?? 0;

  let targetCalories = Math.round(tdee * (1 + goalDeltaPct));
  const minSafeCalories = profile.sexo === 'female' ? 1200 : 1500;
  let safetyFloorApplied = false;
  if (targetCalories < minSafeCalories) {
    targetCalories = minSafeCalories;
    safetyFloorApplied = true;
  }

  // Proteína basada en ISSN & Helms (2014) / Barakat (2020)
  let rawProteinG: number;
  if (goal === 'bajar_peso') {
    rawProteinG =
      leanMassKg != null
        ? clamp(2.4 * leanMassKg, 1.8 * weightKg, 2.4 * weightKg)
        : 2.0 * weightKg;
  } else if (goal === 'recomposicion') {
    rawProteinG =
      leanMassKg != null
        ? clamp(2.2 * leanMassKg, 1.7 * weightKg, 2.3 * weightKg)
        : 2.0 * weightKg;
  } else {
    rawProteinG = 1.8 * weightKg;
  }
  const proteinG = Math.round(rawProteinG);

  // Grasas para salud hormonal (15-35% kcal con pisos g/kg)
  let rawFatG: number;
  if (goal === 'bajar_peso') {
    rawFatG = clamp((targetCalories * 0.22) / 9, 0.65 * weightKg, 0.9 * weightKg);
  } else if (goal === 'recomposicion') {
    rawFatG = clamp((targetCalories * 0.25) / 9, 0.75 * weightKg, 1.1 * weightKg);
  } else {
    rawFatG = clamp((targetCalories * 0.25) / 9, 0.85 * weightKg, 1.2 * weightKg);
  }
  const fatG = Math.round(rawFatG);

  // Carbohidratos cubren el resto del presupuesto energético para rendimiento en entrenamiento
  const remainingKcal = targetCalories - proteinG * 4 - fatG * 9;
  const carbsG = Math.max(40, Math.round(remainingKcal / 4));

  const actualMacroKcal = proteinG * 4 + carbsG * 4 + fatG * 9;
  const proteinPct = Math.round(((proteinG * 4) / actualMacroKcal) * 100);
  const fatPct = Math.round(((fatG * 9) / actualMacroKcal) * 100);
  const carbsPct = Math.max(0, 100 - proteinPct - fatPct);

  const weeklyTdee = tdee * 7;
  const weeklyTargetCalories = targetCalories * 7;
  // 1 kg de tejido adiposo/corporal mixto ~ 7700 kcal de referencia energética
  const expectedWeeklyWeightDeltaKg = round1(((targetCalories - tdee) * 7) / 7700);
  const proteinPerMealHintG = Math.round(0.4 * weightKg);

  return {
    weightKg: round1(weightKg),
    bodyFatPct,
    leanMassKg,
    fatMassKg,
    mifflinBmr,
    katchBmr,
    bmr,
    formulaUsed,
    activityMultiplier,
    tdee,
    goalDeltaPct,
    targetCalories,
    proteinG,
    carbsG,
    fatG,
    proteinPerKg: round1(proteinG / weightKg),
    fatPerKg: round1(fatG / weightKg),
    carbsPerKg: round1(carbsG / weightKg),
    proteinPct,
    carbsPct,
    fatPct,
    weeklyTdee,
    weeklyTargetCalories,
    expectedWeeklyWeightDeltaKg,
    proteinPerMealHintG,
    safetyFloorApplied,
  };
}

/**
 * Obtiene la última medición del usuario ordenada por fecha descendente.
 */
export function getLatestMeasurement(
  measurements: MeasurementEntry[]
): MeasurementEntry | null {
  if (!measurements.length) return null;
  return [...measurements].sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
}

// --- Utilidades de fecha seguras en zona horaria local ---

export function toISODate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(iso: string, delta: number): string {
  const dt = parseISODate(iso);
  dt.setDate(dt.getDate() + delta);
  return toISODate(dt);
}

export function getMondayOfWeek(iso: string): string {
  const dt = parseISODate(iso);
  const day = dt.getDay(); // 0=Dom, 1=Lun, ...
  const diff = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diff);
  return toISODate(dt);
}

const WEEKDAY_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MONTHS_SHORT = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

const WEEKDAY_LONG = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
];
const MONTHS_LONG = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

export function formatShortDateEs(iso: string): string {
  const dt = parseISODate(iso);
  return `${dt.getDate()} ${MONTHS_SHORT[dt.getMonth()]}`;
}

export function formatLongDateEs(iso: string): string {
  const dt = parseISODate(iso);
  return `${WEEKDAY_LONG[dt.getDay()]}, ${dt.getDate()} de ${MONTHS_LONG[dt.getMonth()]}`;
}

export function formatDayHeaderEs(iso: string, todayIso = toISODate()): string {
  if (iso === todayIso) return `Hoy · ${formatShortDateEs(iso)}`;
  if (iso === addDays(todayIso, -1)) return `Ayer · ${formatShortDateEs(iso)}`;
  if (iso === addDays(todayIso, 1)) return `Mañana · ${formatShortDateEs(iso)}`;
  const dt = parseISODate(iso);
  return `${WEEKDAY_SHORT[dt.getDay()]} · ${formatShortDateEs(iso)}`;
}

/**
 * Cuenta la racha consecutiva de días con al menos 1 comida registrada
 * (anclada en hoy o en ayer si hoy aún no registra comidas).
 */
export function calcLoggingStreak(
  meals: MealEntry[],
  todayIso = toISODate()
): number {
  const loggedDates = new Set(meals.map((m) => m.fecha));
  let cursor = loggedDates.has(todayIso)
    ? todayIso
    : addDays(todayIso, -1);

  if (!loggedDates.has(cursor)) return 0;

  let streak = 0;
  while (loggedDates.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/**
 * Resume la semana (Lunes a Domingo) para gráficos y balance calórico semanal.
 */
export function computeWeeklySummary(
  meals: MealEntry[],
  weekStartIso: string,
  targets: NutritionTargets
): WeeklySummary {
  const weekEndIso = addDays(weekStartIso, 6);
  const dayMap = new Map<string, DaySummary>();

  for (let i = 0; i < 7; i++) {
    const fecha = addDays(weekStartIso, i);
    const dt = parseISODate(fecha);
    dayMap.set(fecha, {
      fecha,
      labelShort: WEEKDAY_SHORT[dt.getDay()],
      calories: 0,
      proteinG: 0,
      carbsG: 0,
      fatG: 0,
      fiberG: 0,
      mealCount: 0,
    });
  }

  for (const meal of meals) {
    const slot = dayMap.get(meal.fecha);
    if (!slot) continue;
    slot.calories += Number(meal.calorias) || 0;
    slot.proteinG += Number(meal.proteina_g) || 0;
    slot.carbsG += Number(meal.carbohidratos_g) || 0;
    slot.fatG += Number(meal.grasas_g) || 0;
    slot.fiberG += Number(meal.fibra_g) || 0;
    slot.mealCount += 1;
  }

  const days = Array.from(dayMap.values()).map((d) => ({
    ...d,
    calories: Math.round(d.calories),
    proteinG: round1(d.proteinG),
    carbsG: round1(d.carbsG),
    fatG: round1(d.fatG),
    fiberG: round1(d.fiberG),
  }));

  const loggedDays = days.filter((d) => d.mealCount > 0);
  const loggedDaysCount = loggedDays.length;

  const totalCalories = days.reduce((s, d) => s + d.calories, 0);
  const totalProteinG = round1(days.reduce((s, d) => s + d.proteinG, 0));
  const totalCarbsG = round1(days.reduce((s, d) => s + d.carbsG, 0));
  const totalFatG = round1(days.reduce((s, d) => s + d.fatG, 0));

  const divisor = Math.max(1, loggedDaysCount);
  const avgCaloriesLogged = loggedDaysCount ? Math.round(totalCalories / divisor) : 0;
  const avgProteinLogged = loggedDaysCount ? Math.round(totalProteinG / divisor) : 0;
  const avgCarbsLogged = loggedDaysCount ? Math.round(totalCarbsG / divisor) : 0;
  const avgFatLogged = loggedDaysCount ? Math.round(totalFatG / divisor) : 0;

  const loggedDaysTdee = targets.tdee * loggedDaysCount;
  const loggedDaysTarget = targets.targetCalories * loggedDaysCount;

  const balanceVsTargetLogged = Math.round(totalCalories - loggedDaysTarget);
  const balanceVsTdeeLogged = Math.round(totalCalories - loggedDaysTdee);
  const theoreticalWeightDeltaKg =
    loggedDaysCount > 0 ? Math.round((balanceVsTdeeLogged / 7700) * 100) / 100 : 0;

  const macroKcalSum = totalProteinG * 4 + totalCarbsG * 4 + totalFatG * 9;
  const macroSplitPct =
    macroKcalSum > 0
      ? {
          protein: Math.round(((totalProteinG * 4) / macroKcalSum) * 100),
          carbs: Math.round(((totalCarbsG * 4) / macroKcalSum) * 100),
          fat: Math.max(
            0,
            100 -
              Math.round(((totalProteinG * 4) / macroKcalSum) * 100) -
              Math.round(((totalCarbsG * 4) / macroKcalSum) * 100)
          ),
        }
      : { protein: 0, carbs: 0, fat: 0 };

  let adherenceLabel: WeeklySummary['adherenceLabel'] = 'Sin registros';
  if (loggedDaysCount > 0) {
    const pctDiff =
      loggedDaysTarget > 0 ? (balanceVsTargetLogged / loggedDaysTarget) * 100 : 0;
    if (Math.abs(pctDiff) <= 7) {
      adherenceLabel = 'En meta';
    } else if (pctDiff < -7) {
      adherenceLabel = 'Déficit extra';
    } else {
      adherenceLabel = 'Superávit alto';
    }
  }

  return {
    weekStart: weekStartIso,
    weekEnd: weekEndIso,
    days,
    loggedDaysCount,
    totalCalories,
    totalProteinG,
    totalCarbsG,
    totalFatG,
    avgCaloriesLogged,
    avgProteinLogged,
    avgCarbsLogged,
    avgFatLogged,
    weeklyTdeeFull: targets.weeklyTdee,
    weeklyTargetFull: targets.weeklyTargetCalories,
    loggedDaysTdee,
    loggedDaysTarget,
    balanceVsTargetLogged,
    balanceVsTdeeLogged,
    theoreticalWeightDeltaKg,
    macroSplitPct,
    adherenceLabel,
  };
}
