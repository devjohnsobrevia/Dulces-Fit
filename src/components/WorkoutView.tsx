import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { MUSCLE_GROUPS, searchExercises } from '../data/exercisesEs';
import type {
  LoggedExercise,
  MuscleGroup,
  RoutineExercise,
  WorkoutRoutine,
} from '../types';
import { formatShortDateEs, getMondayOfWeek, toISODate } from '../utils/nutrition';
import {
  calcCompletedSets,
  calcWeeklyWorkoutStats,
  calcWorkoutVolume,
  formatDurationClock,
} from '../utils/workouts';

interface WorkoutViewProps {
  pendingRoutineId?: string | null;
  onConsumedPendingRoutine?: () => void;
}

type WorkoutSubMode = 'overview' | 'active' | 'editor';

interface ActiveSessionState {
  routineId?: string;
  nombre: string;
  startedAtMs: number;
  ejercicios: LoggedExercise[];
  notas: string;
}

export const WorkoutView: React.FC<WorkoutViewProps> = ({
  pendingRoutineId,
  onConsumedPendingRoutine,
}) => {
  const { routines, workouts, saveRoutine, deleteRoutine, addWorkout, deleteWorkout } =
    useApp();

  const [subMode, setSubMode] = useState<WorkoutSubMode>('overview');
  const [activeSession, setActiveSession] = useState<ActiveSessionState | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [restRemainingSec, setRestRemainingSec] = useState<number | null>(null);
  const [showExercisePicker, setShowExercisePicker] = useState(false);
  const [exQuery, setExQuery] = useState('');
  const [exGroup, setExGroup] = useState<MuscleGroup | 'Todos'>('Todos');
  const [customExName, setCustomExName] = useState('');
  const [savingWorkout, setSavingWorkout] = useState(false);

  // Historial expandible
  const [expandedWorkoutId, setExpandedWorkoutId] = useState<string | null>(null);

  // Editor de rutina
  const [editingRoutineId, setEditingRoutineId] = useState<string | undefined>(undefined);
  const [routineName, setRoutineName] = useState('');
  const [routineFocus, setRoutineFocus] = useState('');
  const [routineDuration, setRoutineDuration] = useState('45');
  const [routineExercises, setRoutineExercises] = useState<RoutineExercise[]>([]);
  const [editorSearch, setEditorSearch] = useState('');
  const [savingRoutine, setSavingRoutine] = useState(false);

  const todayIso = toISODate();
  const weeklyStats = useMemo(
    () => calcWeeklyWorkoutStats(workouts, getMondayOfWeek(todayIso)),
    [workouts, todayIso]
  );

  // Iniciar rutina recibida desde "Hoy"
  useEffect(() => {
    if (!pendingRoutineId) return;
    const found = routines.find((r) => r.id === pendingRoutineId);
    if (found) {
      startFromRoutine(found);
    }
    onConsumedPendingRoutine?.();
  }, [pendingRoutineId, routines, onConsumedPendingRoutine]);

  // Cronómetro de sesión y timer de descanso
  useEffect(() => {
    if (subMode !== 'active' || !activeSession) return;
    const id = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - activeSession.startedAtMs) / 1000));
      setRestRemainingSec((prev) => {
        if (prev == null) return null;
        return prev <= 1 ? null : prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [subMode, activeSession]);

  const startFromRoutine = (routine: WorkoutRoutine) => {
    const logged: LoggedExercise[] = routine.ejercicios.map((ex) => ({
      id: `le-${ex.id}-${Date.now()}`,
      nombre: ex.nombre,
      grupo: ex.grupo,
      series: Array.from({ length: Math.max(1, ex.series_objetivo) }, () => ({
        reps: parseInt(ex.reps_objetivo, 10) || 10,
        peso_kg: ex.peso_objetivo_kg || 0,
        completada: false,
      })),
    }));
    setActiveSession({
      routineId: routine.id,
      nombre: routine.nombre,
      startedAtMs: Date.now(),
      ejercicios: logged,
      notas: '',
    });
    setElapsedSec(0);
    setRestRemainingSec(null);
    setShowExercisePicker(false);
    setSubMode('active');
  };

  const startFreeWorkout = () => {
    setActiveSession({
      nombre: 'Entrenamiento libre',
      startedAtMs: Date.now(),
      ejercicios: [],
      notas: '',
    });
    setElapsedSec(0);
    setRestRemainingSec(null);
    setShowExercisePicker(true);
    setSubMode('active');
  };

  const openRoutineEditor = (routine?: WorkoutRoutine) => {
    if (routine) {
      setEditingRoutineId(routine.id);
      setRoutineName(routine.nombre);
      setRoutineFocus(routine.enfoque);
      setRoutineDuration(String(routine.duracion_est_min));
      setRoutineExercises(routine.ejercicios.map((e) => ({ ...e })));
    } else {
      setEditingRoutineId(undefined);
      setRoutineName('');
      setRoutineFocus('');
      setRoutineDuration('45');
      setRoutineExercises([]);
    }
    setEditorSearch('');
    setSubMode('editor');
  };

  const filteredCatalog = useMemo(
    () => searchExercises(exQuery, exGroup),
    [exQuery, exGroup]
  );

  const editorCatalog = useMemo(
    () => searchExercises(editorSearch, 'Todos'),
    [editorSearch]
  );

  // ============================================================================
  // VISTA: SESIÓN ACTIVA DE ENTRENAMIENTO
  // ============================================================================
  if (subMode === 'active' && activeSession) {
    const liveVolume = calcWorkoutVolume(activeSession.ejercicios);
    const setsInfo = calcCompletedSets(activeSession.ejercicios);

    const updateSet = (
      exIdx: number,
      setIdx: number,
      patch: Partial<{ reps: number; peso_kg: number; completada: boolean }>
    ) => {
      setActiveSession((prev) => {
        if (!prev) return prev;
        const nextEx = prev.ejercicios.map((ex, i) => {
          if (i !== exIdx) return ex;
          return {
            ...ex,
            series: ex.series.map((s, j) => (j === setIdx ? { ...s, ...patch } : s)),
          };
        });
        return { ...prev, ejercicios: nextEx };
      });
      if (patch.completada === true) {
        setRestRemainingSec(90);
      }
    };

    const addSetToExercise = (exIdx: number) => {
      setActiveSession((prev) => {
        if (!prev) return prev;
        const nextEx = prev.ejercicios.map((ex, i) => {
          if (i !== exIdx) return ex;
          const last = ex.series[ex.series.length - 1] ?? {
            reps: 10,
            peso_kg: 20,
            completada: false,
          };
          return {
            ...ex,
            series: [...ex.series, { ...last, completada: false }],
          };
        });
        return { ...prev, ejercicios: nextEx };
      });
    };

    const removeSetFromExercise = (exIdx: number, setIdx: number) => {
      setActiveSession((prev) => {
        if (!prev) return prev;
        const nextEx = prev.ejercicios.map((ex, i) => {
          if (i !== exIdx) return ex;
          return { ...ex, series: ex.series.filter((_, j) => j !== setIdx) };
        });
        return { ...prev, ejercicios: nextEx };
      });
    };

    const addExerciseToSession = (nombre: string, grupo?: MuscleGroup, sets = 3, reps = 10) => {
      setActiveSession((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          ejercicios: [
            ...prev.ejercicios,
            {
              id: `le-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              nombre,
              grupo,
              series: Array.from({ length: sets }, () => ({
                reps,
                peso_kg: 0,
                completada: false,
              })),
            },
          ],
        };
      });
      setShowExercisePicker(false);
      setCustomExName('');
    };

    const removeExerciseFromSession = (exIdx: number) => {
      setActiveSession((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          ejercicios: prev.ejercicios.filter((_, i) => i !== exIdx),
        };
      });
    };

    const handleFinishWorkout = async () => {
      setSavingWorkout(true);
      try {
        const durationMin = Math.max(1, Math.round(elapsedSec / 60));
        await addWorkout({
          fecha: todayIso,
          nombre_rutina: activeSession.nombre.trim() || 'Entrenamiento',
          routine_id: activeSession.routineId,
          duracion_min: durationMin,
          volumen_total_kg: liveVolume,
          ejercicios: activeSession.ejercicios,
          notas: activeSession.notas.trim(),
        });
        setActiveSession(null);
        setSubMode('overview');
      } finally {
        setSavingWorkout(false);
      }
    };

    return (
      <div className="flex flex-col gap-5 pb-16">
        {/* Session Header & Timer */}
        <header className="rounded-2xl bg-surface-container-low border border-outline-variant p-4 flex flex-col gap-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <span className="text-[11px] font-semibold uppercase tracking-[0.4px] text-primary-container">
                Sesión en curso
              </span>
              <input
                type="text"
                value={activeSession.nombre}
                onChange={(e) =>
                  setActiveSession((p) => (p ? { ...p, nombre: e.target.value } : p))
                }
                className="w-full bg-transparent font-headline text-xl font-bold text-on-surface focus:outline-none border-b border-transparent focus:border-primary-container"
              />
            </div>

            <span className="rounded-full bg-surface-container-high border border-outline-variant px-3 py-1 font-mono text-sm font-bold text-primary-container tabular-nums shrink-0">
              {formatDurationClock(elapsedSec)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-surface-container p-2.5 flex flex-col">
              <span className="text-[11px] text-on-surface-variant">Series completadas</span>
              <span className="font-mono text-base font-bold tabular-nums text-secondary">
                {setsInfo.completed} / {setsInfo.total}
              </span>
            </div>
            <div className="rounded-xl bg-surface-container p-2.5 flex flex-col">
              <span className="text-[11px] text-on-surface-variant">Volumen acumulado</span>
              <span className="font-mono text-base font-bold tabular-nums text-primary-container">
                {liveVolume.toLocaleString('es-CL')} kg
              </span>
            </div>
          </div>

          {/* Rest Timer Bar */}
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-outline-variant">
            <span className="text-xs font-semibold text-on-surface-variant flex items-center gap-1">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                timer
              </span>
              {restRemainingSec != null ? (
                <span className="font-mono text-tertiary font-bold tabular-nums">
                  Descanso: {formatDurationClock(restRemainingSec)}
                </span>
              ) : (
                <span>Descanso rápido</span>
              )}
            </span>
            <div className="flex items-center gap-1">
              {[60, 90, 120].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setRestRemainingSec(sec)}
                  className="px-2.5 py-1 rounded-full bg-surface-container-high border border-outline-variant font-mono text-[11px] font-semibold hover:border-primary-container"
                >
                  {sec}s
                </button>
              ))}
              {restRemainingSec != null && (
                <button
                  type="button"
                  onClick={() => setRestRemainingSec(null)}
                  aria-label="Saltar descanso"
                  className="px-2 py-1 rounded-full bg-error-container/50 text-error text-[11px] font-semibold"
                >
                  Saltar
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Exercise Cards */}
        {activeSession.ejercicios.map((ex, exIdx) => (
          <section
            key={ex.id}
            className="rounded-2xl bg-surface-container-low border border-outline-variant p-4 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-title text-[15px] font-semibold text-on-surface">
                  {ex.nombre}
                </h2>
                {ex.grupo && (
                  <span className="font-mono text-[11px] text-on-surface-variant">{ex.grupo}</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => removeExerciseFromSession(exIdx)}
                aria-label={`Quitar ${ex.nombre}`}
                className="p-1.5 rounded-full text-on-surface-variant hover:text-error"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  delete
                </span>
              </button>
            </div>

            <div className="grid grid-cols-[32px_1fr_1fr_40px_28px] gap-2 text-[11px] font-semibold text-on-surface-variant px-1">
              <span>#</span>
              <span>Peso (kg)</span>
              <span>Reps</span>
              <span className="text-center">OK</span>
              <span />
            </div>

            <div className="flex flex-col gap-2">
              {ex.series.map((s, setIdx) => (
                <div
                  key={setIdx}
                  className={`grid grid-cols-[32px_1fr_1fr_40px_28px] gap-2 items-center rounded-xl p-1.5 transition-colors ${
                    s.completada
                      ? 'bg-surface-container border border-primary-container/50'
                      : 'bg-surface-container/60'
                  }`}
                >
                  <span className="font-mono text-xs text-center font-semibold text-on-surface-variant">
                    {setIdx + 1}
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={s.peso_kg}
                    onChange={(e) =>
                      updateSet(exIdx, setIdx, { peso_kg: Number(e.target.value) || 0 })
                    }
                    aria-label={`Peso serie ${setIdx + 1}`}
                    className="w-full rounded-lg bg-surface-container-low border border-outline-variant px-2 py-1.5 font-mono text-sm text-center tabular-nums"
                  />
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={s.reps}
                    onChange={(e) =>
                      updateSet(exIdx, setIdx, { reps: Number(e.target.value) || 0 })
                    }
                    aria-label={`Repeticiones serie ${setIdx + 1}`}
                    className="w-full rounded-lg bg-surface-container-low border border-outline-variant px-2 py-1.5 font-mono text-sm text-center tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => updateSet(exIdx, setIdx, { completada: !s.completada })}
                    aria-label={`Completar serie ${setIdx + 1}`}
                    aria-pressed={s.completada}
                    className={`w-9 h-9 rounded-full flex items-center justify-center mx-auto transition-colors ${
                      s.completada
                        ? 'bg-primary-container text-on-primary-container'
                        : 'bg-surface-container-high border border-outline-variant text-on-surface-variant'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      check
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeSetFromExercise(exIdx, setIdx)}
                    aria-label="Eliminar serie"
                    className="text-on-surface-variant hover:text-error flex items-center justify-center"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      close
                    </span>
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => addSetToExercise(exIdx)}
              className="w-full rounded-full bg-surface-container-high border border-outline-variant py-2 text-xs font-semibold text-on-surface hover:border-primary-container"
            >
              + Añadir serie
            </button>
          </section>
        ))}

        {/* Add Exercise Drawer */}
        <div className="rounded-2xl bg-surface-container-low border border-outline-variant p-4 flex flex-col gap-3">
          <button
            type="button"
            onClick={() => setShowExercisePicker((v) => !v)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-surface-container-high border border-outline-variant py-2.5 min-h-[44px] text-xs font-semibold hover:border-primary-container"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {showExercisePicker ? 'expand_less' : 'add'}
            </span>
            <span>{showExercisePicker ? 'Ocultar ejercicios' : 'Añadir ejercicio'}</span>
          </button>

          {showExercisePicker && (
            <div className="flex flex-col gap-2.5 pt-2 border-t border-outline-variant">
              <input
                type="search"
                value={exQuery}
                onChange={(e) => setExQuery(e.target.value)}
                placeholder="Buscar ejercicio (press, sentadilla, remo...)"
                className="w-full rounded-full bg-surface-container border border-outline-variant px-4 py-2 min-h-[42px] text-sm"
              />
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
                {(['Todos', ...MUSCLE_GROUPS] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setExGroup(g)}
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold shrink-0 ${
                      exGroup === g
                        ? 'bg-secondary text-on-secondary'
                        : 'bg-surface-container border border-outline-variant text-on-surface-variant'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
              <div className="max-h-52 overflow-y-auto flex flex-col gap-1.5">
                {filteredCatalog.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      addExerciseToSession(
                        item.nombre,
                        item.grupo,
                        item.series_default,
                        parseInt(item.reps_default, 10) || 10
                      )
                    }
                    className="w-full text-left rounded-xl bg-surface-container px-3 py-2.5 flex items-center justify-between hover:border hover:border-primary-container"
                  >
                    <div>
                      <div className="text-xs font-semibold">{item.nombre}</div>
                      <div className="font-mono text-[10px] text-on-surface-variant">
                        {item.grupo} · {item.series_default}×{item.reps_default}
                      </div>
                    </div>
                    <span className="material-symbols-outlined text-[18px] text-primary-container">
                      add
                    </span>
                  </button>
                ))}
              </div>

              <div className="flex gap-2 pt-1 border-t border-outline-variant">
                <input
                  type="text"
                  value={customExName}
                  onChange={(e) => setCustomExName(e.target.value)}
                  placeholder="Otro ejercicio personalizado..."
                  className="flex-1 rounded-xl bg-surface-container border border-outline-variant px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  disabled={!customExName.trim()}
                  onClick={() => addExerciseToSession(customExName.trim())}
                  className="rounded-full bg-secondary-container text-on-secondary-container px-4 py-2 text-xs font-semibold disabled:opacity-50"
                >
                  Agregar
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Notes & Bottom Bar */}
        <input
          type="text"
          value={activeSession.notas}
          onChange={(e) =>
            setActiveSession((p) => (p ? { ...p, notas: e.target.value } : p))
          }
          placeholder="Notas de la sesión (opcional)..."
          className="w-full rounded-xl bg-surface-container-low border border-outline-variant px-4 py-3 text-sm"
        />

        <div className="grid grid-cols-[1fr_1.6fr] gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveSession(null);
              setSubMode('overview');
            }}
            className="rounded-full bg-surface-container-high border border-outline-variant py-3 min-h-[44px] text-xs font-semibold"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={savingWorkout || activeSession.ejercicios.length === 0}
            onClick={() => void handleFinishWorkout()}
            className="rounded-full bg-primary-container text-on-primary-container py-3 min-h-[44px] text-sm font-semibold hover:bg-primary disabled:opacity-45"
          >
            {savingWorkout ? 'Guardando...' : 'Finalizar y guardar'}
          </button>
        </div>
      </div>
    );
  }

  // ============================================================================
  // VISTA: CREAR / EDITAR RUTINA
  // ============================================================================
  if (subMode === 'editor') {
    const handleSaveRoutineForm = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!routineName.trim() || routineExercises.length === 0) return;
      setSavingRoutine(true);
      try {
        await saveRoutine({
          id: editingRoutineId,
          nombre: routineName.trim(),
          enfoque: routineFocus.trim() || 'Fuerza general',
          duracion_est_min: Math.max(10, Number(routineDuration) || 45),
          ejercicios: routineExercises,
        });
        setSubMode('overview');
      } finally {
        setSavingRoutine(false);
      }
    };

    return (
      <form onSubmit={handleSaveRoutineForm} className="flex flex-col gap-5">
        <header className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSubMode('overview')}
            aria-label="Volver"
            className="inline-flex items-center justify-center rounded-full bg-surface-container border border-outline-variant w-10 h-10"
          >
            <span className="material-symbols-outlined text-[20px]">arrow_back</span>
          </button>
          <h1 className="font-headline text-[24px] font-bold">
            {editingRoutineId ? 'Editar rutina' : 'Nueva rutina'}
          </h1>
        </header>

        <div className="rounded-2xl bg-surface-container-low border border-outline-variant p-4 flex flex-col gap-3">
          <div>
            <label className="block text-xs font-semibold text-on-surface-variant mb-1">
              Nombre de la rutina
            </label>
            <input
              type="text"
              required
              value={routineName}
              onChange={(e) => setRoutineName(e.target.value)}
              placeholder="Ej: Torso Fuerza, Pierna A..."
              className="w-full rounded-xl bg-surface-container border border-outline-variant px-3.5 py-2.5 min-h-[44px] text-sm"
            />
          </div>
          <div className="grid grid-cols-[1.5fr_1fr] gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Enfoque muscular
              </label>
              <input
                type="text"
                value={routineFocus}
                onChange={(e) => setRoutineFocus(e.target.value)}
                placeholder="Pecho · Hombros"
                className="w-full rounded-xl bg-surface-container border border-outline-variant px-3.5 py-2.5 min-h-[44px] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Duración (min)
              </label>
              <input
                type="number"
                min="10"
                max="180"
                value={routineDuration}
                onChange={(e) => setRoutineDuration(e.target.value)}
                className="w-full rounded-xl bg-surface-container border border-outline-variant px-3.5 py-2.5 min-h-[44px] font-mono text-sm"
              />
            </div>
          </div>
        </div>

        {/* Ejercicios seleccionados */}
        <section className="flex flex-col gap-2.5">
          <h2 className="font-headline text-lg font-semibold">
            Ejercicios ({routineExercises.length})
          </h2>
          {routineExercises.map((ex, idx) => (
            <div
              key={ex.id}
              className="rounded-2xl bg-surface-container-low border border-outline-variant p-3.5 flex flex-col gap-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-title text-sm font-semibold">{ex.nombre}</span>
                <button
                  type="button"
                  onClick={() =>
                    setRoutineExercises((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="text-on-surface-variant hover:text-error"
                >
                  <span className="material-symbols-outlined text-[18px]">delete</span>
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] text-on-surface-variant mb-0.5">Series</label>
                  <input
                    type="number"
                    min="1"
                    max="12"
                    value={ex.series_objetivo}
                    onChange={(e) =>
                      setRoutineExercises((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, series_objetivo: Number(e.target.value) || 3 }
                            : item
                        )
                      )
                    }
                    className="w-full rounded-lg bg-surface-container border border-outline-variant px-2 py-1.5 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-on-surface-variant mb-0.5">Reps</label>
                  <input
                    type="text"
                    value={ex.reps_objetivo}
                    onChange={(e) =>
                      setRoutineExercises((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, reps_objetivo: e.target.value } : item
                        )
                      )
                    }
                    className="w-full rounded-lg bg-surface-container border border-outline-variant px-2 py-1.5 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-on-surface-variant mb-0.5">
                    Peso (kg)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={ex.peso_objetivo_kg}
                    onChange={(e) =>
                      setRoutineExercises((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, peso_objetivo_kg: Number(e.target.value) || 0 }
                            : item
                        )
                      )
                    }
                    className="w-full rounded-lg bg-surface-container border border-outline-variant px-2 py-1.5 font-mono text-xs"
                  />
                </div>
              </div>
            </div>
          ))}
        </section>

        {/* Buscador catálogo para rutina */}
        <section className="rounded-2xl bg-surface-container-low border border-outline-variant p-4 flex flex-col gap-2.5">
          <span className="text-xs font-semibold text-on-surface-variant">
            Agregar ejercicios del catálogo
          </span>
          <input
            type="search"
            value={editorSearch}
            onChange={(e) => setEditorSearch(e.target.value)}
            placeholder="Buscar ejercicio..."
            className="w-full rounded-full bg-surface-container border border-outline-variant px-4 py-2 text-xs"
          />
          <div className="max-h-44 overflow-y-auto flex flex-col gap-1.5">
            {editorCatalog.slice(0, 12).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  setRoutineExercises((prev) => [
                    ...prev,
                    {
                      id: `re-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                      nombre: item.nombre,
                      grupo: item.grupo,
                      series_objetivo: item.series_default,
                      reps_objetivo: item.reps_default,
                      peso_objetivo_kg: 20,
                      descanso_seg: item.descanso_default_seg,
                    },
                  ])
                }
                className="text-left rounded-xl bg-surface-container px-3 py-2 flex items-center justify-between text-xs hover:border hover:border-primary-container"
              >
                <span>{item.nombre}</span>
                <span className="material-symbols-outlined text-[18px] text-primary-container">
                  add
                </span>
              </button>
            ))}
          </div>
        </section>

        <button
          type="submit"
          disabled={savingRoutine || !routineName.trim() || routineExercises.length === 0}
          className="w-full rounded-full bg-primary-container text-on-primary-container py-3 min-h-[44px] text-sm font-semibold disabled:opacity-45"
        >
          {savingRoutine ? 'Guardando...' : 'Guardar rutina'}
        </button>
      </form>
    );
  }

  // ============================================================================
  // VISTA: OVERVIEW (RUTINAS + HISTORIAL)
  // ============================================================================
  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <header className="flex items-center justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <h1 className="font-headline text-[26px] leading-[32px] tracking-[-0.5px] font-bold">
              Entreno
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-surface-container-high border border-outline-variant px-2.5 py-1 font-mono text-xs">
              <span className="material-symbols-outlined text-[14px] text-primary-container">
                fitness_center
              </span>
              {weeklyStats.sessions} esta sem
            </span>
          </div>
          <p className="font-mono text-xs text-on-surface-variant tabular-nums">
            {weeklyStats.totalMinutes} min · {weeklyStats.totalVolumeKg.toLocaleString('es-CL')} kg
            movidos
          </p>
        </div>

        <button
          type="button"
          onClick={() => openRoutineEditor()}
          className="inline-flex items-center gap-1 rounded-full bg-primary-container text-on-primary-container px-3.5 py-2 min-h-[40px] text-xs font-semibold hover:bg-primary transition-colors"
        >
          <span className="material-symbols-outlined text-[18px]">add</span>
          <span>Rutina</span>
        </button>
      </header>

      {/* Quick Free Workout CTA */}
      <button
        type="button"
        onClick={startFreeWorkout}
        className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-surface-container-high border border-outline-variant text-on-surface px-4 py-2.5 min-h-[44px] text-sm font-semibold hover:border-primary-container transition-colors"
      >
        <span className="material-symbols-outlined text-[18px] text-secondary">bolt</span>
        <span>Iniciar entrenamiento libre</span>
      </button>

      {/* Mis Rutinas */}
      <section aria-label="Mis rutinas" className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-xl font-semibold">Mis rutinas</h2>
          <span className="font-mono text-xs text-on-surface-variant">
            {routines.length} guardadas
          </span>
        </div>

        {routines.length === 0 ? (
          <div className="rounded-2xl bg-surface-container-low border border-outline-variant p-5 text-center space-y-2">
            <p className="text-sm font-semibold">Aún no tienes rutinas</p>
            <p className="text-xs text-on-surface-variant">
              Crea tu primera rutina o inicia un entrenamiento libre.
            </p>
          </div>
        ) : (
          routines.map((r) => (
            <article
              key={r.id}
              className="w-full rounded-2xl bg-surface-container border border-outline-variant p-4 flex flex-col gap-3.5"
            >
              <header className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="material-symbols-outlined text-[22px] text-primary-container shrink-0"
                    aria-hidden="true"
                  >
                    fitness_center
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-title text-lg font-semibold text-on-surface truncate">
                      {r.nombre}
                    </h3>
                    {r.enfoque && (
                      <p className="text-xs text-on-surface-variant truncate">{r.enfoque}</p>
                    )}
                  </div>
                </div>

                <span className="inline-flex items-center justify-center rounded-full bg-surface-container-high text-on-surface-variant border border-outline-variant px-2.5 py-1 font-mono text-xs tabular-nums shrink-0">
                  {r.duracion_est_min} min
                </span>
              </header>

              <div className="flex flex-col gap-1.5">
                {r.ejercicios.slice(0, 3).map((ex) => (
                  <div
                    key={ex.id}
                    className="flex items-center justify-between py-1.5 border-b border-outline-variant last:border-b-0"
                  >
                    <span className="text-sm text-on-surface truncate pr-2">{ex.nombre}</span>
                    <span className="font-mono text-xs text-on-surface-variant tabular-nums shrink-0">
                      {ex.series_objetivo}×{ex.reps_objetivo}
                      {ex.peso_objetivo_kg > 0 ? ` · ${ex.peso_objetivo_kg} kg` : ''}
                    </span>
                  </div>
                ))}
              </div>

              <footer className="flex items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-1">
                  <span className="text-xs text-on-surface-variant mr-1">
                    {r.ejercicios.length} ejercicios
                  </span>
                  <button
                    type="button"
                    onClick={() => openRoutineEditor(r)}
                    aria-label={`Editar ${r.nombre}`}
                    className="p-1.5 rounded-full text-on-surface-variant hover:text-on-surface"
                  >
                    <span className="material-symbols-outlined text-[17px]">edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteRoutine(r.id)}
                    aria-label={`Eliminar ${r.nombre}`}
                    className="p-1.5 rounded-full text-on-surface-variant hover:text-error"
                  >
                    <span className="material-symbols-outlined text-[17px]">delete</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => startFromRoutine(r)}
                  className="inline-flex items-center justify-center gap-1 rounded-full bg-primary-container text-on-primary-container px-5 py-2.5 min-h-[44px] text-xs font-semibold hover:bg-primary active:scale-[0.98]"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    play_arrow
                  </span>
                  <span>Iniciar rutina</span>
                </button>
              </footer>
            </article>
          ))
        )}
      </section>

      {/* Historial de entrenamientos */}
      <section aria-label="Historial de entrenamientos" className="flex flex-col gap-2.5">
        <h2 className="font-headline text-xl font-semibold">Historial reciente</h2>

        {workouts.length === 0 ? (
          <p className="rounded-2xl bg-surface-container-low border border-outline-variant p-4 text-xs text-on-surface-variant">
            Aún no has completado ningún entrenamiento.
          </p>
        ) : (
          <div className="flex flex-col gap-2.5">
            {workouts.map((w) => {
              const isOpen = expandedWorkoutId === w.id;
              const { completed } = calcCompletedSets(w.ejercicios);
              return (
                <div
                  key={w.id}
                  className="rounded-2xl bg-surface-container-low border border-outline-variant overflow-hidden"
                >
                  <div className="p-4 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setExpandedWorkoutId(isOpen ? null : w.id)}
                      className="flex-1 text-left min-w-0"
                    >
                      <div className="font-title text-[15px] font-semibold truncate">
                        {w.nombre_rutina}
                      </div>
                      <div className="font-mono text-xs text-on-surface-variant tabular-nums mt-0.5">
                        {formatShortDateEs(w.fecha)} · {w.duracion_min} min · {completed} series
                      </div>
                    </button>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-sm font-bold text-primary-container tabular-nums">
                        {w.volumen_total_kg.toLocaleString('es-CL')} kg
                      </span>
                      <button
                        type="button"
                        onClick={() => void deleteWorkout(w.id)}
                        aria-label="Eliminar entrenamiento"
                        className="p-1.5 rounded-full text-on-surface-variant hover:text-error"
                      >
                        <span className="material-symbols-outlined text-[18px]">delete</span>
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="border-t border-outline-variant bg-surface-container px-4 py-3 flex flex-col gap-2">
                      {w.ejercicios.map((ex) => (
                        <div key={ex.id} className="text-xs">
                          <div className="font-semibold text-on-surface">{ex.nombre}</div>
                          <div className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                            {ex.series
                              .filter((s) => s.completada)
                              .map((s) => `${s.reps}×${s.peso_kg}kg`)
                              .join(' · ') || 'Sin series completadas'}
                          </div>
                        </div>
                      ))}
                      {w.notas && (
                        <p className="text-xs text-on-surface-variant italic">Nota: {w.notas}</p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
