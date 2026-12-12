import React, { useMemo, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { useApp } from '../context/AppContext';
import type { MealEntry, MealSlot } from '../types';
import {
  addDays,
  calcLoggingStreak,
  formatDayHeaderEs,
  formatLongDateEs,
  toISODate,
} from '../utils/nutrition';

export type MealModalTab = 'catalogo' | 'internet' | 'mis_comidas' | 'manual';

interface TodayViewProps {
  selectedDate: string;
  onChangeDate: (iso: string) => void;
  onOpenAddMeal: (slot?: MealSlot, initialTab?: MealModalTab) => void;
  onStartRoutine: (routineId?: string) => void;
}

const SLOTS: { key: MealSlot; label: string; iconColor: string }[] = [
  { key: 'desayuno', label: 'Desayuno', iconColor: 'text-secondary' },
  { key: 'almuerzo', label: 'Almuerzo', iconColor: 'text-primary-container' },
  { key: 'cena', label: 'Cena', iconColor: 'text-tertiary' },
  { key: 'snack', label: 'Snacks', iconColor: 'text-on-surface-variant' },
];

export const TodayView: React.FC<TodayViewProps> = ({
  selectedDate,
  onChangeDate,
  onOpenAddMeal,
  onStartRoutine,
}) => {
  const { meals, routines, workouts, targets, deleteMeal, updateMeal } = useApp();
  const [showMacroPie, setShowMacroPie] = useState(false);
  const [expandedSlot, setExpandedSlot] = useState<MealSlot | null>(null);
  const [editingMeal, setEditingMeal] = useState<MealEntry | null>(null);
  const [editGrams, setEditGrams] = useState('');

  const todayIso = toISODate();
  const streak = useMemo(() => calcLoggingStreak(meals, todayIso), [meals, todayIso]);

  const dayWorkout = useMemo(
    () => workouts.find((w) => w.fecha === selectedDate) ?? null,
    [workouts, selectedDate]
  );
  const primaryRoutine = routines[0] ?? null;

  const dayMeals = useMemo(
    () => meals.filter((m) => m.fecha === selectedDate),
    [meals, selectedDate]
  );

  const totals = useMemo(
    () =>
      dayMeals.reduce(
        (acc, m) => ({
          kcal: acc.kcal + (Number(m.calorias) || 0),
          protein: acc.protein + (Number(m.proteina_g) || 0),
          carbs: acc.carbs + (Number(m.carbohidratos_g) || 0),
          fat: acc.fat + (Number(m.grasas_g) || 0),
        }),
        { kcal: 0, protein: 0, carbs: 0, fat: 0 }
      ),
    [dayMeals]
  );

  if (!targets) return null;

  const consumedKcal = Math.round(totals.kcal);
  const goalKcal = targets.targetCalories;
  const remainingKcal = goalKcal - consumedKcal;
  const progressPct = Math.min(100, Math.round((consumedKcal / Math.max(1, goalKcal)) * 100));
  const isOver = consumedKcal > goalKcal * 1.05;

  const macroCalTotal = totals.protein * 4 + totals.carbs * 4 + totals.fat * 9;
  const pieData =
    macroCalTotal > 0
      ? [
          { name: 'Proteína', value: Math.round(totals.protein * 4), color: '#7BD0FF' },
          { name: 'Carbos', value: Math.round(totals.carbs * 4), color: '#B8F227' },
          { name: 'Grasas', value: Math.round(totals.fat * 9), color: '#FFB783' },
        ]
      : [];

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMeal) return;
    const newGrams = Number(editGrams);
    if (!Number.isFinite(newGrams) || newGrams <= 0) return;
    const ratio = newGrams / Math.max(1, editingMeal.cantidad_g);
    await updateMeal(editingMeal.id, {
      cantidad_g: Math.round(newGrams),
      calorias: Math.round(editingMeal.calorias * ratio),
      proteina_g: Math.round(editingMeal.proteina_g * ratio * 10) / 10,
      carbohidratos_g: Math.round(editingMeal.carbohidratos_g * ratio * 10) / 10,
      grasas_g: Math.round(editingMeal.grasas_g * ratio * 10) / 10,
    });
    setEditingMeal(null);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Top Header — DulceFit Stitch */}
      <header className="flex items-center justify-between gap-2">
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="font-headline text-[26px] leading-[32px] tracking-[-0.5px] font-bold text-on-surface">
              {selectedDate === todayIso ? 'Hoy' : formatDayHeaderEs(selectedDate, todayIso)}
            </h1>
            <span
              role="status"
              className="inline-flex items-center gap-1 rounded-full bg-surface-container-high text-on-surface border border-outline-variant px-2.5 py-1 tabular-nums shrink-0"
            >
              <span
                className="material-symbols-outlined ms-fill text-[14px] text-primary-container"
                aria-hidden="true"
              >
                local_fire_department
              </span>
              <span className="font-mono text-xs font-medium">{streak} días</span>
            </span>
          </div>
          <p className="font-body text-sm text-on-surface-variant truncate">
            {formatLongDateEs(selectedDate)}
          </p>
        </div>

        {/* Date Navigation Circular Buttons */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onChangeDate(addDays(selectedDate, -1))}
            aria-label="Día anterior"
            className="inline-flex items-center justify-center rounded-full bg-surface-container text-on-surface border border-outline-variant w-9 h-9 transition-colors duration-100 hover:bg-surface-container-high"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              chevron_left
            </span>
          </button>
          <button
            type="button"
            onClick={() => onChangeDate(todayIso)}
            aria-label="Ir a hoy"
            title="Volver a hoy"
            className={`inline-flex items-center justify-center rounded-full border w-9 h-9 transition-colors duration-100 ${
              selectedDate === todayIso
                ? 'bg-surface-container text-primary-container border-outline-variant'
                : 'bg-primary-container text-on-primary-container border-primary-container'
            }`}
          >
            <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
              calendar_today
            </span>
          </button>
          <button
            type="button"
            onClick={() => onChangeDate(addDays(selectedDate, 1))}
            aria-label="Día siguiente"
            className="inline-flex items-center justify-center rounded-full bg-surface-container text-on-surface border border-outline-variant w-9 h-9 transition-colors duration-100 hover:bg-surface-container-high"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              chevron_right
            </span>
          </button>
        </div>
      </header>

      {/* Calorie & Macro Balance Card — Exact Stitch Layout */}
      <section
        aria-label="Balance calórico y macronutrientes"
        className="w-full rounded-2xl bg-surface-container-low border border-outline-variant p-4 flex flex-col gap-4"
      >
        <header className="flex items-baseline justify-between gap-2">
          <div className="flex flex-col gap-1">
            <span className="font-body text-[11px] font-semibold tracking-[0.4px] text-on-surface-variant uppercase">
              {remainingKcal >= 0 ? 'Calorías restantes' : 'Excedente calórico'}
            </span>
            <div className="flex items-baseline gap-2">
              <span
                className={`font-mono text-[28px] leading-[32px] tracking-[-0.5px] font-bold tabular-nums ${
                  isOver ? 'text-error' : 'text-primary-container'
                }`}
              >
                {remainingKcal >= 0
                  ? remainingKcal.toLocaleString('es-CL')
                  : `+${Math.abs(remainingKcal).toLocaleString('es-CL')}`}
              </span>
              <span className="font-body text-sm text-on-surface-variant">kcal</span>
            </div>
          </div>

          <div className="text-right flex flex-col items-end gap-1">
            <span className="font-body text-[11px] font-semibold tracking-[0.4px] text-on-surface-variant">
              Consumido
            </span>
            <span className="font-mono text-xs font-medium text-on-surface tabular-nums">
              {consumedKcal.toLocaleString('es-CL')} / {goalKcal.toLocaleString('es-CL')}
            </span>
          </div>
        </header>

        {/* Overall Calorie Progress Bar */}
        <div
          className="w-full h-2 rounded-full bg-surface-container-highest overflow-hidden"
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Progreso calórico diario"
        >
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              isOver ? 'bg-error' : 'bg-primary-container'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Sub-meta row: TDEE + Balance + Toggle Gráfico % */}
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 font-mono text-[11px] text-on-surface-variant tabular-nums">
            <span>TDEE {targets.tdee}</span>
            <span>·</span>
            <span className={consumedKcal - targets.tdee <= 0 ? 'text-secondary' : 'text-tertiary'}>
              {consumedKcal - targets.tdee >= 0 ? '+' : ''}
              {consumedKcal - targets.tdee} kcal
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowMacroPie((v) => !v)}
            className="inline-flex items-center gap-1 rounded-full bg-surface-container-high border border-outline-variant px-2.5 py-1 text-[11px] font-semibold text-on-surface hover:border-primary-container transition-colors duration-100"
          >
            <span className="material-symbols-outlined text-[14px] text-secondary" aria-hidden="true">
              {showMacroPie ? 'bar_chart' : 'pie_chart'}
            </span>
            <span>{showMacroPie ? 'Ver barras' : 'Gráfico %'}</span>
          </button>
        </div>

        {/* 3-Column Macro Breakdown or Donut View */}
        {showMacroPie ? (
          <div className="pt-1">
            {pieData.length > 0 ? (
              <div className="flex items-center gap-3">
                <div className="w-32 h-32 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        dataKey="value"
                        innerRadius={32}
                        outerRadius={54}
                        paddingAngle={3}
                        stroke="none"
                      >
                        {pieData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value: number) => `${value} kcal`}
                        contentStyle={{
                          backgroundColor: '#1E2025',
                          borderColor: '#434934',
                          borderRadius: '12px',
                          color: '#E2E2E9',
                          fontSize: '12px',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex-1 space-y-2 text-xs">
                  {pieData.map((item) => {
                    const pct = Math.round((item.value / macroCalTotal) * 100);
                    return (
                      <div
                        key={item.name}
                        className="rounded-xl bg-surface-container px-3 py-2 flex items-center justify-between"
                      >
                        <span className="flex items-center gap-2 font-medium">
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: item.color }}
                          />
                          <span>{item.name}</span>
                        </span>
                        <span className="font-mono tabular-nums font-semibold">
                          {pct}% ({item.value})
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <p className="text-xs text-center text-on-surface-variant py-4">
                Registra una comida para ver tu distribución de macronutrientes.
              </p>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            <MacroTile
              label="Proteína"
              consumed={totals.protein}
              target={targets.proteinG}
              barClass="bg-secondary"
            />
            <MacroTile
              label="Carbos"
              consumed={totals.carbs}
              target={targets.carbsG}
              barClass="bg-primary-container"
            />
            <MacroTile
              label="Grasas"
              consumed={totals.fat}
              target={targets.fatG}
              barClass="bg-tertiary"
            />
          </div>
        )}
      </section>

      {/* Quick Actions — Exact Stitch 1.4fr / 1fr Pills */}
      <section aria-label="Acciones rápidas" className="grid grid-cols-[1.4fr_1fr] gap-2">
        <button
          type="button"
          onClick={() => onOpenAddMeal(undefined, 'catalogo')}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-primary-container text-on-primary-container px-4 py-2.5 min-h-[44px] text-sm font-semibold transition-colors duration-100 ease-out hover:bg-primary active:scale-[0.98]"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            add
          </span>
          <span>Registrar comida</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenAddMeal(undefined, 'internet')}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-surface-container-high text-on-surface border border-outline-variant px-4 py-2.5 min-h-[44px] text-sm font-semibold transition-colors duration-100 ease-out hover:bg-surface-container-highest active:scale-[0.98]"
        >
          <span className="material-symbols-outlined text-[19px]" aria-hidden="true">
            travel_explore
          </span>
          <span>Buscar</span>
        </button>
      </section>

      {/* Today's Workout Card — Exact Stitch card-action */}
      {dayWorkout ? (
        <article
          aria-label="Entrenamiento completado"
          className="w-full rounded-2xl bg-surface-container border border-primary-container/50 p-4 flex flex-col gap-3"
        >
          <header className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="material-symbols-outlined ms-fill text-[22px] text-primary-container shrink-0"
                aria-hidden="true"
              >
                check_circle
              </span>
              <h2 className="font-title text-lg font-semibold text-on-surface truncate">
                {dayWorkout.nombre_rutina}
              </h2>
            </div>
            <span className="inline-flex items-center justify-center rounded-full bg-primary-container text-on-primary-container px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums shrink-0">
              {dayWorkout.duracion_min} min
            </span>
          </header>

          <div className="flex items-center justify-between text-xs text-on-surface-variant">
            <span>{dayWorkout.ejercicios.length} ejercicios completados</span>
            <span className="font-mono font-semibold text-primary-container tabular-nums">
              {dayWorkout.volumen_total_kg.toLocaleString('es-CL')} kg movidos
            </span>
          </div>

          <button
            type="button"
            onClick={() => onStartRoutine(undefined)}
            className="w-full rounded-full bg-surface-container-high border border-outline-variant py-2.5 min-h-[42px] text-xs font-semibold hover:border-primary-container transition-colors"
          >
            Ver módulo Entreno
          </button>
        </article>
      ) : primaryRoutine ? (
        <article
          aria-label="Entrenamiento de hoy"
          className="w-full rounded-2xl bg-surface-container border border-outline-variant p-4 flex flex-col gap-3.5"
        >
          <header className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="material-symbols-outlined text-[22px] text-primary-container shrink-0"
                aria-hidden="true"
              >
                fitness_center
              </span>
              <h2 className="font-title text-lg font-semibold text-on-surface truncate">
                {primaryRoutine.nombre}
              </h2>
            </div>
            <span className="inline-flex items-center justify-center rounded-full bg-surface-container-high text-on-surface-variant border border-outline-variant px-2.5 py-1 font-mono text-xs tabular-nums shrink-0">
              {primaryRoutine.duracion_est_min} min
            </span>
          </header>

          <div className="flex flex-col gap-1.5">
            {primaryRoutine.ejercicios.slice(0, 3).map((ex) => (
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
            <span className="text-sm text-on-surface-variant">
              {primaryRoutine.ejercicios.length} ejercicios en total
            </span>
            <button
              type="button"
              onClick={() => onStartRoutine(primaryRoutine.id)}
              className="inline-flex items-center justify-center gap-1 rounded-full bg-primary-container text-on-primary-container px-5 py-2.5 min-h-[44px] text-sm font-semibold hover:bg-primary active:scale-[0.98]"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                play_arrow
              </span>
              <span>Iniciar rutina</span>
            </button>
          </footer>
        </article>
      ) : null}

      {/* Inline Edit Grams Card */}
      {editingMeal && (
        <form
          onSubmit={handleSaveEdit}
          className="rounded-2xl bg-surface-container border border-primary-container p-4 flex flex-col gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold truncate">
              Editar gramos: {editingMeal.nombre_alimento}
            </span>
            <button
              type="button"
              onClick={() => setEditingMeal(null)}
              className="text-xs text-on-surface-variant hover:text-on-surface"
            >
              Cancelar
            </button>
          </div>
          <div className="flex gap-2">
            <input
              type="number"
              min="1"
              step="1"
              value={editGrams}
              onChange={(e) => setEditGrams(e.target.value)}
              className="flex-1 rounded-xl bg-surface-container-low border border-outline-variant px-3.5 py-2 min-h-[44px] font-mono text-sm focus:outline-none focus:border-primary-container"
            />
            <button
              type="submit"
              className="rounded-full bg-primary-container text-on-primary-container px-5 min-h-[44px] text-xs font-semibold"
            >
              Guardar
            </button>
          </div>
        </form>
      )}

      {/* Today's Meals Section — Stitch card-interactive */}
      <section aria-label="Comidas registradas hoy" className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-headline text-xl leading-[26px] tracking-[-0.25px] font-semibold text-on-surface">
            Comidas de hoy
          </h2>
          <span className="font-mono text-xs font-medium text-on-surface-variant tabular-nums">
            {dayMeals.length} {dayMeals.length === 1 ? 'registro' : 'registros'}
          </span>
        </div>

        <div className="flex flex-col gap-2.5">
          {SLOTS.map((slot) => {
            const items = dayMeals.filter((m) => m.tiempo_comida === slot.key);
            const slotKcal = Math.round(items.reduce((s, i) => s + i.calorias, 0));
            const isExpanded = expandedSlot === slot.key;
            const summaryText = items.length
              ? items.map((i) => i.nombre_alimento).join(', ')
              : 'Sin alimentos registrados';

            return (
              <div
                key={slot.key}
                className="w-full rounded-2xl bg-surface-container-low border border-outline-variant overflow-hidden transition-colors duration-100"
              >
                <div className="p-4 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (items.length === 0) {
                        onOpenAddMeal(slot.key, 'catalogo');
                      } else {
                        setExpandedSlot(isExpanded ? null : slot.key);
                      }
                    }}
                    className="flex-1 text-left flex flex-col gap-1 min-w-0"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`material-symbols-outlined text-[18px] ${slot.iconColor}`}
                        aria-hidden="true"
                      >
                        restaurant
                      </span>
                      <h3 className="font-title text-[15px] font-semibold text-on-surface">
                        {slot.label}
                      </h3>
                    </div>
                    <p className="font-body text-sm text-on-surface-variant truncate">
                      {summaryText}
                    </p>
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-[15px] font-semibold text-on-surface tabular-nums">
                      {slotKcal} kcal
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenAddMeal(slot.key, 'catalogo')}
                      aria-label={`Agregar a ${slot.label}`}
                      className="inline-flex items-center justify-center rounded-full bg-surface-container-high border border-outline-variant text-on-surface w-8 h-8 hover:border-primary-container hover:text-primary-container transition-colors duration-100"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        add
                      </span>
                    </button>
                  </div>
                </div>

                {/* Expanded item list for editing / deleting */}
                {isExpanded && items.length > 0 && (
                  <div className="border-t border-outline-variant bg-surface-container px-4 py-2 divide-y divide-outline-variant">
                    {items.map((item) => (
                      <div
                        key={item.id}
                        className="py-2.5 flex items-center justify-between gap-2"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMeal(item);
                            setEditGrams(String(item.cantidad_g));
                          }}
                          className="flex-1 text-left min-w-0"
                        >
                          <div className="text-sm font-semibold text-on-surface truncate">
                            {item.nombre_alimento}
                          </div>
                          <div className="font-mono text-[11px] text-on-surface-variant tabular-nums flex flex-wrap gap-x-2">
                            <span>{item.cantidad_g}g</span>
                            <span className="text-secondary">P {Math.round(item.proteina_g)}g</span>
                            <span className="text-primary-container">
                              C {Math.round(item.carbohidratos_g)}g
                            </span>
                            <span className="text-tertiary">G {Math.round(item.grasas_g)}g</span>
                          </div>
                        </button>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono text-xs font-semibold tabular-nums">
                            {Math.round(item.calorias)} kcal
                          </span>
                          <button
                            type="button"
                            onClick={() => void deleteMeal(item.id)}
                            aria-label={`Eliminar ${item.nombre_alimento}`}
                            className="p-1.5 rounded-full text-on-surface-variant hover:text-error hover:bg-error-container/30 transition-colors"
                          >
                            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                              delete
                            </span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};

interface MacroTileProps {
  label: string;
  consumed: number;
  target: number;
  barClass: string;
}

const MacroTile: React.FC<MacroTileProps> = ({ label, consumed, target, barClass }) => {
  const pct = Math.min(100, Math.round((consumed / Math.max(1, target)) * 100));
  return (
    <div className="rounded-xl bg-surface-container p-2.5 flex flex-col gap-1.5">
      <span className="font-body text-[11px] font-semibold tracking-[0.4px] text-on-surface-variant">
        {label}
      </span>
      <span className="font-mono text-[15px] leading-[20px] font-semibold text-on-surface tabular-nums">
        {Math.round(consumed)}g
      </span>
      <div className="w-full h-1.5 rounded-full bg-surface-container-highest overflow-hidden">
        <div
          className={`h-full rounded-full ${barClass} transition-all duration-300`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="font-mono text-[11px] font-medium text-on-surface-variant tabular-nums">
        meta {target}g
      </span>
    </div>
  );
};
