import { describe, expect, it } from 'vitest';
import type { LoggedExercise, WorkoutSession } from '../types';
import {
  calcCompletedSets,
  calcWorkoutVolume,
  calcWeeklyWorkoutStats,
  formatDurationClock,
} from './workouts';

describe('Cálculos de entrenamiento de fuerza', () => {
  it('calcula volumen total considerando únicamente series completadas', () => {
    const ejercicios: LoggedExercise[] = [
      {
        id: 'e1',
        nombre: 'Press banca',
        series: [
          { reps: 8, peso_kg: 80, completada: true }, // 640
          { reps: 8, peso_kg: 80, completada: true }, // 640
          { reps: 6, peso_kg: 85, completada: false }, // ignorada
        ],
      },
      {
        id: 'e2',
        nombre: 'Press militar',
        series: [{ reps: 10, peso_kg: 50, completada: true }], // 500
      },
    ];

    expect(calcWorkoutVolume(ejercicios)).toBe(1780);
    expect(calcCompletedSets(ejercicios)).toEqual({ completed: 3, total: 4 });
  });

  it('resume estadísticas semanales de entrenamientos correctamente', () => {
    const workouts: WorkoutSession[] = [
      {
        id: 'w1',
        user_id: 'u1',
        fecha: '2026-12-07',
        nombre_rutina: 'Empuje',
        duracion_min: 50,
        volumen_total_kg: 6200,
        ejercicios: [],
      },
      {
        id: 'w2',
        user_id: 'u1',
        fecha: '2026-12-10',
        nombre_rutina: 'Pierna',
        duracion_min: 60,
        volumen_total_kg: 9400,
        ejercicios: [],
      },
      {
        id: 'w3',
        user_id: 'u1',
        fecha: '2026-12-14', // semana siguiente
        nombre_rutina: 'Tirón',
        duracion_min: 45,
        volumen_total_kg: 5000,
        ejercicios: [],
      },
    ];

    expect(calcWeeklyWorkoutStats(workouts, '2026-12-07')).toEqual({
      sessions: 2,
      totalMinutes: 110,
      totalVolumeKg: 15600,
    });
  });

  it('formatea relojes de sesión y descanso', () => {
    expect(formatDurationClock(90)).toBe('01:30');
    expect(formatDurationClock(3665)).toBe('1:01:05');
  });
});
