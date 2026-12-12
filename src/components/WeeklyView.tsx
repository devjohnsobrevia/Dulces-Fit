import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import {
  addDays,
  computeWeeklySummary,
  formatShortDateEs,
  getMondayOfWeek,
  toISODate,
} from '../utils/nutrition';

export const WeeklyView: React.FC = () => {
  const { meals, targets } = useApp();
  const [weekStart, setWeekStart] = useState<string>(() => getMondayOfWeek(toISODate()));
  const [macroMode, setMacroMode] = useState<'grams' | 'kcal'>('grams');

  const summary = useMemo(() => {
    if (!targets) return null;
    return computeWeeklySummary(meals, weekStart, targets);
  }, [meals, weekStart, targets]);

  if (!targets || !summary) return null;

  const macroChartData = summary.days.map((d) => ({
    labelShort: d.labelShort,
    Proteína: macroMode === 'grams' ? Math.round(d.proteinG) : Math.round(d.proteinG * 4),
    Carbos: macroMode === 'grams' ? Math.round(d.carbsG) : Math.round(d.carbsG * 4),
    Grasas: macroMode === 'grams' ? Math.round(d.fatG) : Math.round(d.fatG * 9),
  }));

  const pieData = [
    {
      name: 'Proteína',
      value: summary.macroSplitPct.protein,
      color: '#7BD0FF',
      target: targets.proteinPct,
    },
    {
      name: 'Carbos',
      value: summary.macroSplitPct.carbs,
      color: '#B8F227',
      target: targets.carbsPct,
    },
    {
      name: 'Grasas',
      value: summary.macroSplitPct.fat,
      color: '#FFB783',
      target: targets.fatPct,
    },
  ];

  const adherenceStyle =
    summary.adherenceLabel === 'En meta'
      ? 'bg-primary-container text-on-primary-container border-primary-container'
      : summary.adherenceLabel === 'Déficit extra'
        ? 'bg-surface-container-high text-secondary border-outline-variant'
        : summary.adherenceLabel === 'Superávit alto'
          ? 'bg-surface-container-high text-tertiary border-outline-variant'
          : 'bg-surface-container-high text-on-surface-variant border-outline-variant';

  return (
    <div className="flex flex-col gap-6">
      {/* Header Semana — DulceFit */}
      <header className="flex items-center justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <h1 className="font-headline text-[26px] leading-[32px] tracking-[-0.5px] font-bold">
            Semana
          </h1>
          <p className="font-mono text-xs text-on-surface-variant tabular-nums">
            {formatShortDateEs(summary.weekStart)} – {formatShortDateEs(summary.weekEnd)} ·{' '}
            {summary.loggedDaysCount}/7 días
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setWeekStart(addDays(weekStart, -7))}
            aria-label="Semana anterior"
            className="inline-flex items-center justify-center rounded-full bg-surface-container text-on-surface border border-outline-variant w-9 h-9 hover:bg-surface-container-high transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              chevron_left
            </span>
          </button>
          <button
            type="button"
            onClick={() => setWeekStart(addDays(weekStart, 7))}
            aria-label="Semana siguiente"
            className="inline-flex items-center justify-center rounded-full bg-surface-container text-on-surface border border-outline-variant w-9 h-9 hover:bg-surface-container-high transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              chevron_right
            </span>
          </button>
        </div>
      </header>

      {/* Balance Calórico Semanal Card */}
      <section className="rounded-2xl bg-surface-container-low border border-outline-variant p-4 flex flex-col gap-3.5">
        <header className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold tracking-[0.4px] uppercase text-on-surface-variant">
            Balance calórico semanal
          </span>
          <span
            className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${adherenceStyle}`}
          >
            {summary.adherenceLabel}
          </span>
        </header>

        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-surface-container p-3 flex flex-col gap-0.5">
            <span className="text-[11px] text-on-surface-variant">Ingesta acumulada</span>
            <span className="font-mono text-lg font-bold tabular-nums text-on-surface">
              {summary.totalCalories.toLocaleString('es-CL')} kcal
            </span>
            <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
              Prom: {summary.avgCaloriesLogged} /día
            </span>
          </div>

          <div className="rounded-xl bg-surface-container p-3 flex flex-col gap-0.5">
            <span className="text-[11px] text-on-surface-variant">
              Meta ({summary.loggedDaysCount}d reg.)
            </span>
            <span className="font-mono text-lg font-bold tabular-nums text-primary-container">
              {summary.loggedDaysTarget.toLocaleString('es-CL')} kcal
            </span>
            <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
              7d: {summary.weeklyTargetFull.toLocaleString('es-CL')}
            </span>
          </div>

          <div className="rounded-xl bg-surface-container p-3 flex flex-col gap-0.5">
            <span className="text-[11px] text-on-surface-variant">vs Mantenimiento</span>
            <span
              className={`font-mono text-base font-bold tabular-nums ${
                summary.balanceVsTdeeLogged <= 0 ? 'text-secondary' : 'text-tertiary'
              }`}
            >
              {summary.balanceVsTdeeLogged >= 0 ? '+' : ''}
              {summary.balanceVsTdeeLogged.toLocaleString('es-CL')} kcal
            </span>
            <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
              TDEE ({summary.loggedDaysCount}d): {summary.loggedDaysTdee.toLocaleString('es-CL')}
            </span>
          </div>

          <div className="rounded-xl bg-surface-container p-3 flex flex-col gap-0.5">
            <span className="text-[11px] text-on-surface-variant">Impacto teórico</span>
            <span className="font-mono text-base font-bold tabular-nums text-on-surface">
              {summary.theoreticalWeightDeltaKg >= 0 ? '+' : ''}
              {summary.theoreticalWeightDeltaKg} kg
            </span>
            <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
              Base 7.700 kcal/kg
            </span>
          </div>
        </div>
      </section>

      {/* Gráfico 1: Calorías diarias vs Meta y TDEE */}
      <section className="rounded-2xl bg-surface-container-low border border-outline-variant p-4">
        <div className="mb-3">
          <h2 className="font-headline text-lg font-semibold">Calorías por día vs Meta</h2>
          <p className="font-mono text-[11px] text-on-surface-variant tabular-nums">
            Lima: Meta ({targets.targetCalories}) · Ámbar: TDEE ({targets.tdee})
          </p>
        </div>

        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={summary.days} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(195,202,174,0.12)" />
              <XAxis dataKey="labelShort" tick={{ fontSize: 11, fill: '#C3CAAE' }} />
              <YAxis tick={{ fontSize: 10, fill: '#C3CAAE' }} />
              <Tooltip
                formatter={(val: number) => [`${val} kcal`, 'Consumido']}
                contentStyle={{
                  backgroundColor: '#1E2025',
                  borderColor: '#434934',
                  borderRadius: '12px',
                  color: '#E2E2E9',
                  fontSize: '12px',
                }}
              />
              <ReferenceLine
                y={targets.targetCalories}
                stroke="#B8F227"
                strokeDasharray="4 4"
                strokeWidth={2}
              />
              <ReferenceLine
                y={targets.tdee}
                stroke="#FFB783"
                strokeDasharray="3 3"
                strokeWidth={1.5}
              />
              <Bar dataKey="calories" fill="#7BD0FF" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Gráfico 2: Macros semanales apilados */}
      <section className="rounded-2xl bg-surface-container-low border border-outline-variant p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="font-headline text-lg font-semibold">Macros en la semana</h2>
            <p className="font-mono text-[11px] text-on-surface-variant tabular-nums">
              Prom/día: P {summary.avgProteinLogged}g · C {summary.avgCarbsLogged}g · G{' '}
              {summary.avgFatLogged}g
            </p>
          </div>
          <div className="flex rounded-full bg-surface-container border border-outline-variant p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setMacroMode('grams')}
              className={`px-3 py-1 rounded-full font-semibold transition-colors ${
                macroMode === 'grams'
                  ? 'bg-primary-container text-on-primary-container'
                  : 'text-on-surface-variant'
              }`}
            >
              g
            </button>
            <button
              type="button"
              onClick={() => setMacroMode('kcal')}
              className={`px-3 py-1 rounded-full font-semibold transition-colors ${
                macroMode === 'kcal'
                  ? 'bg-primary-container text-on-primary-container'
                  : 'text-on-surface-variant'
              }`}
            >
              kcal
            </button>
          </div>
        </div>

        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={macroChartData} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(195,202,174,0.12)" />
              <XAxis dataKey="labelShort" tick={{ fontSize: 11, fill: '#C3CAAE' }} />
              <YAxis tick={{ fontSize: 10, fill: '#C3CAAE' }} />
              <Tooltip
                formatter={(val: number, name: string) => [
                  `${val} ${macroMode === 'grams' ? 'g' : 'kcal'}`,
                  name,
                ]}
                contentStyle={{
                  backgroundColor: '#1E2025',
                  borderColor: '#434934',
                  borderRadius: '12px',
                  color: '#E2E2E9',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="Proteína" stackId="macros" fill="#7BD0FF" />
              <Bar dataKey="Carbos" stackId="macros" fill="#B8F227" />
              <Bar dataKey="Grasas" stackId="macros" fill="#FFB783" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Gráfico 3: Proporción % semanal */}
      <section className="rounded-2xl bg-surface-container-low border border-outline-variant p-4">
        <h2 className="font-headline text-lg font-semibold mb-0.5">Proporción semanal vs meta</h2>
        <p className="text-xs text-on-surface-variant mb-3">
          Distribución calórica real por macronutriente
        </p>

        {summary.totalCalories > 0 ? (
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
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex-1 space-y-2 text-xs">
              {pieData.map((row) => (
                <div
                  key={row.name}
                  className="rounded-xl bg-surface-container px-3 py-2 flex items-center justify-between"
                >
                  <span className="flex items-center gap-2 font-medium">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: row.color }}
                    />
                    <span>{row.name}</span>
                  </span>
                  <span className="font-mono tabular-nums">
                    <strong className="text-sm">{row.value}%</strong>{' '}
                    <span className="text-[11px] text-on-surface-variant">(meta {row.target}%)</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-xs text-center text-on-surface-variant py-4">
            Aún no hay comidas registradas en esta semana.
          </p>
        )}
      </section>
    </div>
  );
};
