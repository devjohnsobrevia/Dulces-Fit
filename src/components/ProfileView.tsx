import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import type {
  ActivityLevel,
  BmrFormula,
  GoalIntensity,
  GoalType,
  Sex,
} from '../types';
import { ACTIVITY_MULTIPLIERS, calcLoggingStreak, toISODate } from '../utils/nutrition';

const PHASE_TABS: { key: GoalType; shortLabel: string }[] = [
  { key: 'bajar_peso', shortLabel: 'Definición' },
  { key: 'recomposicion', shortLabel: 'Recomposición' },
  { key: 'aumentar_masa', shortLabel: 'Volumen' },
];

export const ProfileView: React.FC = () => {
  const {
    profile,
    targets,
    meals,
    latestMeasurement,
    theme,
    toggleTheme,
    updateProfile,
    logout,
  } = useApp();

  const [nombre, setNombre] = useState(profile?.nombre ?? '');
  const [sexo, setSexo] = useState<Sex>(profile?.sexo ?? 'male');
  const [edad, setEdad] = useState(String(profile?.edad ?? 28));
  const [altura, setAltura] = useState(String(profile?.altura_cm ?? 175));
  const [actividad, setActividad] = useState<ActivityLevel>(
    profile?.nivel_actividad ?? 'moderado'
  );
  const [objetivo, setObjetivo] = useState<GoalType>(
    profile?.objetivo ?? 'recomposicion'
  );
  const [intensidad, setIntensidad] = useState<GoalIntensity>(
    profile?.intensidad_objetivo ?? 'moderado'
  );
  const [formula, setFormula] = useState<BmrFormula>(profile?.formula_bmr ?? 'auto');
  const [pesoInicial, setPesoInicial] = useState(String(profile?.peso_inicial_kg ?? 75));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setNombre(profile.nombre);
    setSexo(profile.sexo);
    setEdad(String(profile.edad));
    setAltura(String(profile.altura_cm));
    setActividad(profile.nivel_actividad);
    setObjetivo(profile.objetivo);
    setIntensidad(profile.intensidad_objetivo);
    setFormula(profile.formula_bmr);
    setPesoInicial(String(profile.peso_inicial_kg));
  }, [profile]);

  const streak = useMemo(() => calcLoggingStreak(meals, toISODate()), [meals]);

  if (!profile || !targets) return null;

  const initials = (profile.nombre || profile.username || 'DF')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile({
        nombre: nombre.trim() || profile.nombre,
        sexo,
        edad: Math.max(14, Math.min(95, Number(edad) || 28)),
        altura_cm: Math.max(120, Math.min(230, Number(altura) || 172)),
        nivel_actividad: actividad,
        objetivo,
        intensidad_objetivo: intensidad,
        formula_bmr: formula,
        peso_inicial_kg: Math.max(30, Math.min(280, Number(pesoInicial) || 75)),
      });
    } finally {
      setSaving(false);
    }
  };

  const currentWeightDisplay = latestMeasurement?.peso_kg ?? profile.peso_inicial_kg;
  const currentFatDisplay = latestMeasurement?.grasa_pct ?? profile.grasa_inicial_pct;

  return (
    <form onSubmit={handleSaveProfile} className="flex flex-col gap-6">
      {/* Header */}
      <header>
        <h1 className="font-headline text-[26px] leading-[32px] tracking-[-0.5px] font-bold">
          Perfil y objetivos
        </h1>
      </header>

      {/* Identity Block — Exact Stitch */}
      <section
        aria-label="Perfil de usuario"
        className="w-full rounded-2xl bg-surface-container-low border border-outline-variant p-4 flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
            <span className="font-headline text-lg font-bold">{initials}</span>
          </div>
          <div className="flex flex-col gap-0.5 min-w-0">
            <h2 className="font-title text-lg font-semibold text-on-surface truncate">
              {profile.nombre}
            </h2>
            <p className="font-mono text-xs text-on-surface-variant tabular-nums truncate">
              {currentWeightDisplay} kg · {profile.altura_cm} cm
              {currentFatDisplay != null ? ` · ${currentFatDisplay}% grasa` : ''}
            </p>
          </div>
        </div>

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
      </section>

      {/* Goal Phase Selector — Stitch 3-pill horizontal tabs */}
      <section aria-label="Fase de objetivo" className="flex flex-col gap-2.5">
        <h2 className="font-headline text-xl font-semibold">Fase actual</h2>
        <div
          role="tablist"
          aria-label="Objetivo principal"
          className="grid grid-cols-3 gap-1 p-1 rounded-full bg-surface-container-low border border-outline-variant"
        >
          {PHASE_TABS.map((phase) => (
            <button
              key={phase.key}
              role="tab"
              aria-selected={objetivo === phase.key}
              type="button"
              onClick={() => setObjetivo(phase.key)}
              className={`rounded-full py-2 px-2 text-center text-xs font-semibold transition-colors duration-100 ${
                objetivo === phase.key
                  ? 'bg-primary-container text-on-primary-container'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {phase.shortLabel}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {(['conservador', 'moderado', 'agresivo'] as GoalIntensity[]).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setIntensidad(lvl)}
              className={`py-2 rounded-full text-xs font-semibold capitalize border transition-colors duration-100 ${
                intensidad === lvl
                  ? 'bg-surface-container-high border-secondary text-secondary'
                  : 'bg-surface-container-low border-outline-variant text-on-surface-variant'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </section>

      {/* Daily Macro & Calorie Targets Card */}
      <section
        aria-label="Objetivos diarios"
        className="w-full rounded-2xl bg-surface-container-low border border-outline-variant p-4 flex flex-col gap-4"
      >
        <header className="flex items-start justify-between gap-2">
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] font-semibold tracking-[0.4px] text-on-surface-variant uppercase">
              Meta calórica diaria
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono text-[28px] leading-[32px] tracking-[-0.5px] font-bold text-primary-container tabular-nums">
                {targets.targetCalories.toLocaleString('es-CL')}
              </span>
              <span className="text-sm text-on-surface-variant">kcal</span>
            </div>
          </div>

          <div className="text-right flex flex-col gap-0.5">
            <span className="rounded-full bg-surface-container-high border border-outline-variant px-2.5 py-0.5 font-mono text-[10px] text-on-surface-variant">
              {targets.formulaUsed === 'katch_mcardle' ? 'Katch-McArdle' : 'Mifflin-St Jeor'}
            </span>
            <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
              BMR {targets.bmr} · TDEE {targets.tdee}
            </span>
          </div>
        </header>

        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-surface-container p-2.5 flex flex-col gap-0.5">
            <span className="text-[11px] font-semibold text-on-surface-variant">Proteína</span>
            <span className="font-mono text-[15px] font-semibold text-secondary tabular-nums">
              {targets.proteinG}g
            </span>
            <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
              {targets.proteinPct}% · {targets.proteinPerKg}g/kg
            </span>
          </div>
          <div className="rounded-xl bg-surface-container p-2.5 flex flex-col gap-0.5">
            <span className="text-[11px] font-semibold text-on-surface-variant">Carbos</span>
            <span className="font-mono text-[15px] font-semibold text-primary-container tabular-nums">
              {targets.carbsG}g
            </span>
            <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
              {targets.carbsPct}% · {targets.carbsPerKg}g/kg
            </span>
          </div>
          <div className="rounded-xl bg-surface-container p-2.5 flex flex-col gap-0.5">
            <span className="text-[11px] font-semibold text-on-surface-variant">Grasas</span>
            <span className="font-mono text-[15px] font-semibold text-tertiary tabular-nums">
              {targets.fatG}g
            </span>
            <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
              {targets.fatPct}% · {targets.fatPerKg}g/kg
            </span>
          </div>
        </div>

        <p className="text-xs text-on-surface-variant leading-relaxed">
          Criterio científico <strong>ISSN / Helms</strong>. Meta semanal:{' '}
          <strong className="font-mono text-on-surface">
            {targets.weeklyTargetCalories.toLocaleString('es-CL')} kcal
          </strong>{' '}
          ({targets.expectedWeeklyWeightDeltaKg >= 0 ? '+' : ''}
          {targets.expectedWeeklyWeightDeltaKg} kg/sem). Sugerencia proteica: ~
          {targets.proteinPerMealHintG}g por comida.
        </p>

        {targets.safetyFloorApplied && (
          <div className="text-xs text-tertiary bg-surface-container border border-tertiary/40 rounded-xl p-2.5">
            Piso calórico mínimo de seguridad aplicado ({targets.targetCalories} kcal).
          </div>
        )}
      </section>

      {/* Biometría & Fórmula */}
      <section aria-label="Datos biométricos" className="flex flex-col gap-2.5">
        <h2 className="font-headline text-xl font-semibold">Biometría y fórmula</h2>

        <div className="rounded-2xl bg-surface-container-low border border-outline-variant p-4 flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Nombre
              </label>
              <input
                type="text"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className="w-full rounded-xl bg-surface-container border border-outline-variant px-3 py-2.5 min-h-[44px] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Sexo
              </label>
              <select
                value={sexo}
                onChange={(e) => setSexo(e.target.value as Sex)}
                className="w-full rounded-xl bg-surface-container border border-outline-variant px-3 py-2.5 min-h-[44px] text-sm"
              >
                <option value="male">Masculino</option>
                <option value="female">Femenino</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Edad
              </label>
              <input
                type="number"
                min="14"
                max="95"
                value={edad}
                onChange={(e) => setEdad(e.target.value)}
                className="w-full rounded-xl bg-surface-container border border-outline-variant px-3 py-2.5 min-h-[44px] font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Altura (cm)
              </label>
              <input
                type="number"
                min="120"
                max="230"
                value={altura}
                onChange={(e) => setAltura(e.target.value)}
                className="w-full rounded-xl bg-surface-container border border-outline-variant px-3 py-2.5 min-h-[44px] font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Peso base
              </label>
              <input
                type="number"
                min="30"
                max="280"
                step="0.1"
                value={pesoInicial}
                onChange={(e) => setPesoInicial(e.target.value)}
                className="w-full rounded-xl bg-surface-container border border-outline-variant px-3 py-2.5 min-h-[44px] font-mono text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-on-surface-variant mb-1">
              Nivel de actividad semanal
            </label>
            <select
              value={actividad}
              onChange={(e) => setActividad(e.target.value as ActivityLevel)}
              className="w-full rounded-xl bg-surface-container border border-outline-variant px-3 py-2.5 min-h-[44px] text-sm"
            >
              {Object.entries(ACTIVITY_MULTIPLIERS).map(([key, info]) => (
                <option key={key} value={key}>
                  {info.label} — {info.desc}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-on-surface-variant mb-1">
              Fórmula BMR
            </label>
            <select
              value={formula}
              onChange={(e) => setFormula(e.target.value as BmrFormula)}
              className="w-full rounded-xl bg-surface-container border border-outline-variant px-3 py-2.5 min-h-[44px] text-sm"
            >
              <option value="auto">Automática (Katch-McArdle si hay % grasa)</option>
              <option value="katch_mcardle">Katch-McArdle (Masa magra)</option>
              <option value="mifflin_st_jeor">Mifflin-St Jeor (Peso, altura, edad)</option>
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-full bg-primary-container text-on-primary-container px-6 py-3 min-h-[44px] text-sm font-semibold transition-colors duration-100 hover:bg-primary active:scale-[0.98]"
        >
          {saving ? 'Guardando...' : 'Guardar objetivos'}
        </button>
      </section>

      {/* Preferencias y Cuenta (sin exposición de backend) */}
      <section aria-label="Preferencias y cuenta" className="flex flex-col gap-2.5">
        <h2 className="font-headline text-xl font-semibold">Preferencias y cuenta</h2>

        <div className="rounded-2xl bg-surface-container-low border border-outline-variant divide-y divide-outline-variant">
          <div className="p-4 flex items-center justify-between gap-4">
            <div className="flex flex-col gap-0.5">
              <span className="font-title text-[15px] font-semibold">Tema oscuro laboratorio</span>
              <span className="text-xs text-on-surface-variant">
                {theme === 'dark' ? 'Activado (recomendado DulceFit)' : 'Modo claro activo'}
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={theme === 'dark'}
              aria-label="Cambiar tema oscuro o claro"
              onClick={toggleTheme}
              className={`w-12 h-7 rounded-full p-1 flex items-center transition-colors duration-100 shrink-0 ${
                theme === 'dark'
                  ? 'bg-primary-container justify-end'
                  : 'bg-surface-container-highest border border-outline-variant justify-start'
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full ${
                  theme === 'dark' ? 'bg-on-primary-container' : 'bg-on-surface-variant'
                }`}
              />
            </button>
          </div>

          <div className="p-4 flex items-center justify-between gap-4">
            <div className="flex flex-col gap-0.5">
              <span className="font-title text-[15px] font-semibold">Unidades</span>
              <span className="text-xs text-on-surface-variant">Peso, volumen y energía</span>
            </div>
            <span className="font-mono text-xs text-on-surface tabular-nums">kg · kcal</span>
          </div>

          <div className="p-4">
            <button
              type="button"
              onClick={() => void logout()}
              className="w-full rounded-full bg-error-container/60 border border-error/40 text-error py-2.5 min-h-[44px] text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-error-container transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                logout
              </span>
              <span>Cerrar sesión</span>
            </button>
          </div>
        </div>
      </section>
    </form>
  );
};
