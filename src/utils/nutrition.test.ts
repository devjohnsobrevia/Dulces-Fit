import { describe, expect, it } from 'vitest';
import type { MealEntry, UserProfile } from '../types';
import {
  calcBodyComposition,
  calcKatchMcArdle,
  calcLoggingStreak,
  calcMifflinStJeor,
  calcNutritionTargets,
  computeWeeklySummary,
} from './nutrition';

const baseProfile: UserProfile = {
  user_id: 'u1',
  username: 'carlos',
  nombre: 'Carlos',
  sexo: 'male',
  edad: 29,
  altura_cm: 176,
  nivel_actividad: 'moderado',
  objetivo: 'recomposicion',
  intensidad_objetivo: 'moderado',
  formula_bmr: 'auto',
  peso_inicial_kg: 80,
  grasa_inicial_pct: 20,
};

describe('Fórmulas científicas BMR / TDEE / Macros', () => {
  it('calcula Mifflin-St Jeor correctamente para hombre y mujer', () => {
    // 10*80 + 6.25*176 - 5*29 + 5 = 800 + 1100 - 145 + 5 = 1760
    expect(calcMifflinStJeor(80, 176, 29, 'male')).toBe(1760);
    // 10*60 + 6.25*165 - 5*28 - 161 = 600 + 1031.25 - 140 - 161 = 1330.25 -> 1330
    expect(calcMifflinStJeor(60, 165, 28, 'female')).toBe(1330);
  });

  it('calcula Katch-McArdle y composición corporal correctamente', () => {
    const comp = calcBodyComposition(80, 20);
    expect(comp.fatMassKg).toBe(16);
    expect(comp.leanMassKg).toBe(64);
    // 370 + 21.6 * 64 = 370 + 1382.4 = 1752.4 -> 1752
    expect(calcKatchMcArdle(64)).toBe(1752);
  });

  it('selecciona Katch-McArdle automáticamente cuando hay % de grasa y Mifflin si falta', () => {
    const withFat = calcNutritionTargets(baseProfile, 80, 20);
    expect(withFat.formulaUsed).toBe('katch_mcardle');
    expect(withFat.bmr).toBe(1752);

    const withoutFat = calcNutritionTargets(
      { ...baseProfile, grasa_inicial_pct: null },
      80,
      null
    );
    expect(withoutFat.formulaUsed).toBe('mifflin_st_jeor');
    expect(withoutFat.bmr).toBe(1760);
  });

  it('calcula metas coherentes para los 3 objetivos (bajar peso, recomposición, masa muscular)', () => {
    const cut = calcNutritionTargets(
      { ...baseProfile, objetivo: 'bajar_peso', intensidad_objetivo: 'moderado' },
      80,
      20
    );
    const recomp = calcNutritionTargets(
      { ...baseProfile, objetivo: 'recomposicion', intensidad_objetivo: 'conservador' },
      80,
      20
    );
    const bulk = calcNutritionTargets(
      { ...baseProfile, objetivo: 'aumentar_masa', intensidad_objetivo: 'moderado' },
      80,
      20
    );

    expect(cut.targetCalories).toBeLessThan(cut.tdee);
    expect(recomp.targetCalories).toBe(recomp.tdee);
    expect(bulk.targetCalories).toBeGreaterThan(bulk.tdee);

    // Proteína alta en déficit/recomp según ISSN
    expect(cut.proteinPerKg).toBeGreaterThanOrEqual(1.8);
    expect(recomp.proteinPerKg).toBeGreaterThanOrEqual(1.7);
    expect(bulk.proteinPerKg).toBeGreaterThanOrEqual(1.6);

    // Suma calórica de macros alineada con objetivo
    for (const t of [cut, recomp, bulk]) {
      const macroKcal = t.proteinG * 4 + t.carbsG * 4 + t.fatG * 9;
      expect(Math.abs(macroKcal - t.targetCalories)).toBeLessThanOrEqual(15);
      expect(t.carbsG).toBeGreaterThanOrEqual(40);
    }
  });
});

describe('Resumen y balance calórico semanal', () => {
  it('agrega comidas de la semana y calcula balance vs TDEE y meta', () => {
    const targets = calcNutritionTargets(baseProfile, 80, 20);
    const meals: MealEntry[] = [
      {
        id: 'm1',
        user_id: 'u1',
        fecha: '2026-12-07',
        tiempo_comida: 'desayuno',
        nombre_alimento: 'Huevos + Avena',
        cantidad_g: 200,
        calorias: 600,
        proteina_g: 40,
        carbohidratos_g: 60,
        grasas_g: 20,
      },
      {
        id: 'm2',
        user_id: 'u1',
        fecha: '2026-12-07',
        tiempo_comida: 'almuerzo',
        nombre_alimento: 'Pollo con arroz',
        cantidad_g: 350,
        calorias: 1500,
        proteina_g: 110,
        carbohidratos_g: 170,
        grasas_g: 40,
      },
      {
        id: 'm3',
        user_id: 'u1',
        fecha: '2026-12-08',
        tiempo_comida: 'cena',
        nombre_alimento: 'Salmón con papas',
        cantidad_g: 400,
        calorias: 2100,
        proteina_g: 130,
        carbohidratos_g: 200,
        grasas_g: 80,
      },
      // Comida de otra semana no debe entrar
      {
        id: 'm4',
        user_id: 'u1',
        fecha: '2026-12-14',
        tiempo_comida: 'desayuno',
        nombre_alimento: 'Otro día',
        cantidad_g: 100,
        calorias: 500,
        proteina_g: 20,
        carbohidratos_g: 50,
        grasas_g: 20,
      },
    ];

    const summary = computeWeeklySummary(meals, '2026-12-07', targets);
    expect(summary.loggedDaysCount).toBe(2);
    expect(summary.totalCalories).toBe(4200);
    expect(summary.avgCaloriesLogged).toBe(2100);
    expect(summary.loggedDaysTdee).toBe(targets.tdee * 2);
    expect(summary.balanceVsTdeeLogged).toBe(4200 - targets.tdee * 2);
    expect(summary.macroSplitPct.protein + summary.macroSplitPct.carbs + summary.macroSplitPct.fat).toBe(100);
  });

  it('maneja semana vacía sin divisiones por cero', () => {
    const targets = calcNutritionTargets(baseProfile, 80, 20);
    const summary = computeWeeklySummary([], '2026-12-07', targets);
    expect(summary.loggedDaysCount).toBe(0);
    expect(summary.totalCalories).toBe(0);
    expect(summary.adherenceLabel).toBe('Sin registros');
  });

  it('calcula correctamente la racha de días consecutivos con comidas', () => {
    const mk = (fecha: string): MealEntry => ({
      id: fecha,
      user_id: 'u1',
      fecha,
      tiempo_comida: 'almuerzo',
      nombre_alimento: 'Pollo',
      cantidad_g: 150,
      calorias: 250,
      proteina_g: 45,
      carbohidratos_g: 0,
      grasas_g: 5,
    });
    expect(calcLoggingStreak([], '2026-12-12')).toBe(0);
    // Hoy + ayer + anteayer = 3; hueco el día 9 corta la racha
    const streak = calcLoggingStreak(
      [mk('2026-12-12'), mk('2026-12-11'), mk('2026-12-10'), mk('2026-12-08')],
      '2026-12-12'
    );
    expect(streak).toBe(3);
    // Si hoy aún no registra, ancla en ayer (2 días: 11 y 10)
    expect(
      calcLoggingStreak([mk('2026-12-11'), mk('2026-12-10')], '2026-12-12')
    ).toBe(2);
  });
});
