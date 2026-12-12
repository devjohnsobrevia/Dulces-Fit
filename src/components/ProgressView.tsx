import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { addDays, formatShortDateEs, toISODate } from '../utils/nutrition';

export const ProgressView: React.FC = () => {
  const { measurements, workouts, profile, addMeasurement, deleteMeasurement } = useApp();
  const [range, setRange] = useState<'30d' | '90d' | 'all'>('all');
  const [showForm, setShowForm] = useState(false);

  const [fecha, setFecha] = useState(() => toISODate());
  const [peso, setPeso] = useState('');
  const [grasa, setGrasa] = useState('');
  const [notas, setNotas] = useState('');
  const [saving, setSaving] = useState(false);

  const sorted = useMemo(
    () => [...measurements].sort((a, b) => a.fecha.localeCompare(b.fecha)),
    [measurements]
  );

  const filtered = useMemo(() => {
    if (range === 'all') return sorted;
    const cutoff = addDays(toISODate(), range === '30d' ? -30 : -90);
    return sorted.filter((m) => m.fecha >= cutoff);
  }, [sorted, range]);

  const first = filtered[0] ?? sorted[0] ?? null;
  const latest = sorted[sorted.length - 1] ?? null;

  const currentWeight = latest?.peso_kg ?? profile?.peso_inicial_kg ?? 0;
  const weightDelta =
    first && latest ? Math.round((latest.peso_kg - first.peso_kg) * 10) / 10 : 0;

  const currentFat = latest?.grasa_pct ?? profile?.grasa_inicial_pct ?? null;
  const fatDelta =
    first?.grasa_pct != null && latest?.grasa_pct != null
      ? Math.round((latest.grasa_pct - first.grasa_pct) * 10) / 10
      : null;

  const chartData = useMemo(
    () =>
      filtered.map((m) => ({
        fechaLabel: formatShortDateEs(m.fecha),
        peso: m.peso_kg,
        grasa: m.grasa_pct ?? undefined,
        magra: m.masa_magra_kg ?? undefined,
        masaGrasa: m.masa_grasa_kg ?? undefined,
      })),
    [filtered]
  );

  const hasCompositionData = chartData.some((d) => d.magra != null && d.masaGrasa != null);

  const workoutVolumeData = useMemo(
    () =>
      [...workouts]
        .sort((a, b) => a.fecha.localeCompare(b.fecha))
        .slice(-10)
        .map((w) => ({
          fechaLabel: formatShortDateEs(w.fecha),
          volumen: w.volumen_total_kg,
          rutina: w.nombre_rutina,
        })),
    [workouts]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const w = Number(peso);
    if (!Number.isFinite(w) || w <= 20 || w > 350) return;
    const g = grasa.trim() === '' ? null : Number(grasa);
    if (g != null && (!Number.isFinite(g) || g < 3 || g > 65)) return;

    setSaving(true);
    try {
      await addMeasurement({
        fecha,
        peso_kg: Math.round(w * 10) / 10,
        grasa_pct: g != null ? Math.round(g * 10) / 10 : null,
        notas: notas.trim(),
      });
      setPeso('');
      setGrasa('');
      setNotas('');
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header Progreso */}
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-headline text-[26px] leading-[32px] tracking-[-0.5px] font-bold">
            Progreso
          </h1>
          <p className="text-xs text-on-surface-variant">
            Peso, % de grasa y recomposición corporal
          </p>
        </div>

        <div className="flex gap-1 rounded-full bg-surface-container-low border border-outline-variant p-1 text-[11px]">
          {(
            [
              { k: '30d', l: '30D' },
              { k: '90d', l: '90D' },
              { k: 'all', l: 'Todo' },
            ] as const
          ).map((r) => (
            <button
              key={r.k}
              type="button"
              onClick={() => setRange(r.k)}
              className={`px-3 py-1 rounded-full font-semibold transition-colors ${
                range === r.k
                  ? 'bg-primary-container text-on-primary-container'
                  : 'text-on-surface-variant'
              }`}
            >
              {r.l}
            </button>
          ))}
        </div>
      </header>

      {/* Primary Action Pill */}
      <button
        type="button"
        onClick={() => setShowForm((v) => !v)}
        className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-primary-container text-on-primary-container px-5 py-3 min-h-[44px] text-sm font-semibold transition-colors duration-100 hover:bg-primary active:scale-[0.98]"
      >
        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
          {showForm ? 'close' : 'add'}
        </span>
        <span>{showForm ? 'Cerrar formulario' : 'Registrar peso y % de grasa'}</span>
      </button>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-surface-container-low border border-outline-variant p-4 flex flex-col gap-3"
        >
          <h2 className="font-headline text-lg font-semibold">Nueva medición corporal</h2>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Fecha
              </label>
              <input
                type="date"
                required
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="w-full rounded-xl bg-surface-container border border-outline-variant px-3 py-2.5 min-h-[44px] font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Peso (kg)
              </label>
              <input
                type="number"
                required
                min="25"
                max="300"
                step="0.1"
                value={peso}
                onChange={(e) => setPeso(e.target.value)}
                placeholder="79.4"
                className="w-full rounded-xl bg-surface-container border border-outline-variant px-3 py-2.5 min-h-[44px] font-mono text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                % Grasa (opcional)
              </label>
              <input
                type="number"
                min="3"
                max="65"
                step="0.1"
                value={grasa}
                onChange={(e) => setGrasa(e.target.value)}
                placeholder="18.5"
                className="w-full rounded-xl bg-surface-container border border-outline-variant px-3 py-2.5 min-h-[44px] font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Nota
              </label>
              <input
                type="text"
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                placeholder="En ayunas..."
                className="w-full rounded-xl bg-surface-container border border-outline-variant px-3 py-2.5 min-h-[44px] text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-full bg-secondary-container text-on-secondary-container py-3 min-h-[44px] text-sm font-semibold hover:bg-secondary transition-colors"
          >
            {saving ? 'Guardando...' : 'Guardar medición'}
          </button>
        </form>
      )}

      {/* 4 Tonal KPI Cards */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl bg-surface-container-low border border-outline-variant p-3.5 flex flex-col gap-1">
          <span className="text-[11px] font-semibold uppercase tracking-[0.4px] text-on-surface-variant">
            Peso actual
          </span>
          <span className="font-mono text-xl font-bold tabular-nums text-on-surface">
            {currentWeight} kg
          </span>
          <span
            className={`font-mono text-[11px] font-medium tabular-nums ${
              weightDelta <= 0 ? 'text-primary-container' : 'text-tertiary'
            }`}
          >
            {weightDelta >= 0 ? '+' : ''}
            {weightDelta} kg en período
          </span>
        </div>

        <div className="rounded-2xl bg-surface-container-low border border-outline-variant p-3.5 flex flex-col gap-1">
          <span className="text-[11px] font-semibold uppercase tracking-[0.4px] text-on-surface-variant">
            % Grasa corporal
          </span>
          <span className="font-mono text-xl font-bold tabular-nums text-tertiary">
            {currentFat != null ? `${currentFat}%` : '—'}
          </span>
          <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
            {fatDelta != null
              ? `${fatDelta >= 0 ? '+' : ''}${fatDelta}% en período`
              : 'Activa Katch-McArdle'}
          </span>
        </div>

        <div className="rounded-2xl bg-surface-container-low border border-outline-variant p-3.5 flex flex-col gap-1">
          <span className="text-[11px] font-semibold uppercase tracking-[0.4px] text-on-surface-variant">
            Masa magra
          </span>
          <span className="font-mono text-lg font-bold tabular-nums text-primary-container">
            {latest?.masa_magra_kg != null ? `${latest.masa_magra_kg} kg` : '—'}
          </span>
        </div>

        <div className="rounded-2xl bg-surface-container-low border border-outline-variant p-3.5 flex flex-col gap-1">
          <span className="text-[11px] font-semibold uppercase tracking-[0.4px] text-on-surface-variant">
            Masa grasa
          </span>
          <span className="font-mono text-lg font-bold tabular-nums text-error">
            {latest?.masa_grasa_kg != null ? `${latest.masa_grasa_kg} kg` : '—'}
          </span>
        </div>
      </div>

      {/* Gráfico 4: Peso y % Grasa */}
      <section className="rounded-2xl bg-surface-container-low border border-outline-variant p-4">
        <h2 className="font-headline text-lg font-semibold mb-0.5">Tendencia: Peso y % Grasa</h2>
        <p className="font-mono text-[11px] text-on-surface-variant mb-3">
          Cian: Peso (kg) · Ámbar: Grasa (%)
        </p>

        {chartData.length > 0 ? (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 8, right: 0, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(195,202,174,0.12)" />
                <XAxis dataKey="fechaLabel" tick={{ fontSize: 10, fill: '#C3CAAE' }} />
                <YAxis
                  yAxisId="left"
                  domain={['dataMin - 2', 'dataMax + 2']}
                  tick={{ fontSize: 10, fill: '#7BD0FF' }}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={['dataMin - 2', 'dataMax + 2']}
                  tick={{ fontSize: 10, fill: '#FFB783' }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1E2025',
                    borderColor: '#434934',
                    borderRadius: '12px',
                    color: '#E2E2E9',
                    fontSize: '12px',
                  }}
                />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="peso"
                  name="Peso (kg)"
                  stroke="#7BD0FF"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#7BD0FF' }}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="grasa"
                  name="Grasa (%)"
                  stroke="#FFB783"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#FFB783' }}
                  connectNulls
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="text-xs text-center text-on-surface-variant py-6">
            Registra al menos una medición para ver tus gráficos.
          </p>
        )}
      </section>

      {/* Gráfico 5: Recomposición Masa Magra vs Masa Grasa */}
      {hasCompositionData && (
        <section className="rounded-2xl bg-surface-container-low border border-outline-variant p-4">
          <h2 className="font-headline text-lg font-semibold mb-0.5">
            Recomposición corporal
          </h2>
          <p className="font-mono text-[11px] text-on-surface-variant mb-3">
            Lima: Masa magra (kg) · Coral: Masa grasa (kg)
          </p>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(195,202,174,0.12)" />
                <XAxis dataKey="fechaLabel" tick={{ fontSize: 10, fill: '#C3CAAE' }} />
                <YAxis tick={{ fontSize: 10, fill: '#C3CAAE' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1E2025',
                    borderColor: '#434934',
                    borderRadius: '12px',
                    color: '#E2E2E9',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="magra"
                  name="Masa magra (kg)"
                  stackId="comp"
                  stroke="#B8F227"
                  fill="#B8F227"
                  fillOpacity={0.28}
                />
                <Area
                  type="monotone"
                  dataKey="masaGrasa"
                  name="Masa grasa (kg)"
                  stackId="comp"
                  stroke="#FFB3AD"
                  fill="#FFB3AD"
                  fillOpacity={0.28}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* Gráfico 6: Volumen de entrenamiento (kg) */}
      {workoutVolumeData.length > 0 && (
        <section className="rounded-2xl bg-surface-container-low border border-outline-variant p-4">
          <h2 className="font-headline text-lg font-semibold mb-0.5">
            Volumen de entrenamiento
          </h2>
          <p className="font-mono text-[11px] text-on-surface-variant mb-3">
            Tonelaje total movido por sesión (kg)
          </p>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={workoutVolumeData}
                margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(195,202,174,0.12)" />
                <XAxis dataKey="fechaLabel" tick={{ fontSize: 10, fill: '#C3CAAE' }} />
                <YAxis tick={{ fontSize: 10, fill: '#C3CAAE' }} />
                <Tooltip
                  formatter={(val: number) => [`${val.toLocaleString('es-CL')} kg`, 'Volumen']}
                  contentStyle={{
                    backgroundColor: '#1E2025',
                    borderColor: '#434934',
                    borderRadius: '12px',
                    color: '#E2E2E9',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="volumen" fill="#B8F227" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* Historial de mediciones */}
      <section className="flex flex-col gap-2.5">
        <h2 className="font-headline text-xl font-semibold">Historial de mediciones</h2>
        <div className="rounded-2xl bg-surface-container-low border border-outline-variant divide-y divide-outline-variant">
          {sorted.length === 0 ? (
            <p className="p-4 text-xs text-on-surface-variant">No tienes registros aún.</p>
          ) : (
            [...sorted].reverse().map((m) => (
              <div key={m.id} className="p-4 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-mono text-sm font-semibold tabular-nums text-on-surface">
                    {formatShortDateEs(m.fecha)} · {m.peso_kg} kg
                    {m.grasa_pct != null ? ` · ${m.grasa_pct}%` : ''}
                  </div>
                  <div className="text-xs text-on-surface-variant truncate mt-0.5">
                    {m.masa_magra_kg != null
                      ? `Magra ${m.masa_magra_kg}kg · Grasa ${m.masa_grasa_kg}kg`
                      : 'Sin % de grasa'}
                    {m.notas ? ` — ${m.notas}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void deleteMeasurement(m.id)}
                  aria-label="Eliminar medición"
                  className="p-2 rounded-full text-on-surface-variant hover:text-error shrink-0"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    delete
                  </span>
                </button>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};
