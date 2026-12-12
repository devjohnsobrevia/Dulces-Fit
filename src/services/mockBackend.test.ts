import { beforeEach, describe, expect, it } from 'vitest';
import { mockBackend } from './mockBackend';

// Polyfill mínimo de localStorage para entorno node de Vitest si hace falta
if (typeof globalThis.localStorage === 'undefined') {
  const store = new Map<string, string>();
  globalThis.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => store.clear(),
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    get length() {
      return store.size;
    },
  };
}

describe('Aislamiento privado por usuario en mockBackend', () => {
  beforeEach(() => {
    mockBackend.resetDemo();
  });

  it('mantiene los datos 100% separados entre demo y amigo2', async () => {
    const s1 = await mockBackend.login('demo', '1234');
    const s2 = await mockBackend.login('amigo2', '1234');

    const b1 = await mockBackend.getBootstrap(s1.token);
    const b2 = await mockBackend.getBootstrap(s2.token);

    expect(b1.meals.every((m) => m.user_id === s1.user_id)).toBe(true);
    expect(b2.meals.every((m) => m.user_id === s2.user_id)).toBe(true);
    expect(b1.measurements.every((m) => m.user_id === s1.user_id)).toBe(true);
    expect(b2.measurements.every((m) => m.user_id === s2.user_id)).toBe(true);

    const added = await mockBackend.addMeal(s2.token, {
      fecha: '2026-12-12',
      tiempo_comida: 'cena',
      nombre_alimento: 'Comida privada de Camila',
      cantidad_g: 200,
      calorias: 320,
      proteina_g: 28,
      carbohidratos_g: 20,
      grasas_g: 12,
    });

    // demo no puede ver ni borrar la comida de amigo2
    const b1After = await mockBackend.getBootstrap(s1.token);
    expect(b1After.meals.some((m) => m.id === added.id)).toBe(false);
    await expect(mockBackend.deleteMeal(s1.token, added.id)).rejects.toThrow();

    // Aislamiento estricto de rutinas y entrenamientos
    expect(b1.routines.every((r) => r.user_id === s1.user_id)).toBe(true);
    expect(b2.routines.every((r) => r.user_id === s2.user_id)).toBe(true);
    expect(b1.workouts.every((w) => w.user_id === s1.user_id)).toBe(true);
    expect(b2.workouts.every((w) => w.user_id === s2.user_id)).toBe(true);

    const wo2 = await mockBackend.addWorkout(s2.token, {
      fecha: '2026-12-12',
      nombre_rutina: 'Entreno privado Camila',
      duracion_min: 40,
      volumen_total_kg: 2400,
      ejercicios: [],
    });
    const b1WoCheck = await mockBackend.getBootstrap(s1.token);
    expect(b1WoCheck.workouts.some((w) => w.id === wo2.id)).toBe(false);
    await expect(mockBackend.deleteWorkout(s1.token, wo2.id)).rejects.toThrow();
  });
});
