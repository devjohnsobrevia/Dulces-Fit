import type { LoggedExercise, WorkoutSession } from '../types';
import { addDays } from './nutrition';

/**
 * Calcula el volumen total (kg) sumando peso × repeticiones de todas las series completadas.
 */
export function calcWorkoutVolume(ejercicios: LoggedExercise[]): number {
  let total = 0;
  for (const ex of ejercicios) {
    for (const s of ex.series) {
      if (!s.completada) continue;
      const reps = Math.max(0, Number(s.reps) || 0);
      const peso = Math.max(0, Number(s.peso_kg) || 0);
      total += reps * peso;
    }
  }
  return Math.round(total);
}

/**
 * Cuenta series completadas vs totales en una sesión.
 */
export function calcCompletedSets(ejercicios: LoggedExercise[]): {
  completed: number;
  total: number;
} {
  let completed = 0;
  let total = 0;
  for (const ex of ejercicios) {
    for (const s of ex.series) {
      total += 1;
      if (s.completada) completed += 1;
    }
  }
  return { completed, total };
}

/**
 * Resume sesiones, minutos y volumen total de una semana (Lunes a Domingo).
 */
export function calcWeeklyWorkoutStats(
  workouts: WorkoutSession[],
  weekStartIso: string
): { sessions: number; totalMinutes: number; totalVolumeKg: number } {
  const weekEndIso = addDays(weekStartIso, 6);
  let sessions = 0;
  let totalMinutes = 0;
  let totalVolumeKg = 0;

  for (const w of workouts) {
    if (w.fecha >= weekStartIso && w.fecha <= weekEndIso) {
      sessions += 1;
      totalMinutes += Number(w.duracion_min) || 0;
      totalVolumeKg += Number(w.volumen_total_kg) || 0;
    }
  }

  return {
    sessions,
    totalMinutes: Math.round(totalMinutes),
    totalVolumeKg: Math.round(totalVolumeKg),
  };
}

/**
 * Formatea segundos como reloj tabular MM:SS o HH:MM:SS.
 */
export function formatDurationClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
