import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { FOOD_CATEGORIES, searchLocalFoods } from '../data/foodsEs';
import { searchOpenFoodFacts } from '../services/openFoodFacts';
import type { CatalogFood, MealSlot } from '../types';
import type { MealModalTab } from './TodayView';

interface AddMealModalProps {
  isOpen: boolean;
  fecha: string;
  initialSlot: MealSlot;
  initialTab?: MealModalTab;
  onClose: () => void;
}

interface SelectedFoodItem {
  food: CatalogFood;
  grams: number;
}

const SLOT_OPTIONS: { key: MealSlot; label: string }[] = [
  { key: 'desayuno', label: 'Desayuno' },
  { key: 'almuerzo', label: 'Almuerzo' },
  { key: 'cena', label: 'Cena' },
  { key: 'snack', label: 'Snack' },
];

export const AddMealModal: React.FC<AddMealModalProps> = ({
  isOpen,
  fecha,
  initialSlot,
  initialTab = 'catalogo',
  onClose,
}) => {
  const { meals, targets, addMeal, customFoods, addCustomFood, deleteCustomFood } = useApp();

  const [slot, setSlot] = useState<MealSlot>(initialSlot);
  const [tab, setTab] = useState<MealModalTab>(initialTab);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CatalogFood['categoria'] | 'Todas'>('Todas');
  const [selectedMap, setSelectedMap] = useState<Record<string, SelectedFoodItem>>({});
  const [saving, setSaving] = useState(false);

  // Internet (Open Food Facts)
  const [offResults, setOffResults] = useState<CatalogFood[]>([]);
  const [offLoading, setOffLoading] = useState(false);
  const [offError, setOffError] = useState<string | null>(null);

  // Manual / Mis comidas
  const [manualName, setManualName] = useState('');
  const [manualGrams, setManualGrams] = useState('100');
  const [manualProt, setManualProt] = useState('');
  const [manualCarbs, setManualCarbs] = useState('');
  const [manualFat, setManualFat] = useState('');
  const [manualKcal, setManualKcal] = useState('');
  const [saveToCustom, setSaveToCustom] = useState(false);

  React.useEffect(() => {
    if (isOpen) {
      setSlot(initialSlot);
      setTab(initialTab);
      setSelectedMap({});
    }
  }, [isOpen, initialSlot, initialTab]);

  const consumedToday = useMemo(
    () =>
      meals
        .filter((m) => m.fecha === fecha)
        .reduce((s, m) => s + (Number(m.calorias) || 0), 0),
    [meals, fecha]
  );

  const localResults = useMemo(
    () => searchLocalFoods(query, category),
    [query, category]
  );

  const customAsCatalog: CatalogFood[] = useMemo(
    () =>
      customFoods.map((cf) => ({
        id: cf.id,
        nombre: cf.nombre,
        categoria: 'Platos y Snacks',
        calorias_100g: cf.calorias_100g,
        proteina_100g: cf.proteina_100g,
        carbs_100g: cf.carbs_100g,
        grasas_100g: cf.grasas_100g,
        fibra_100g: cf.fibra_100g ?? 0,
        fuente: 'personalizado',
        porciones: [
          { label: `Porción (${cf.porcion_default_g}g)`, grams: cf.porcion_default_g },
          { label: '100 g', grams: 100 },
        ],
      })),
    [customFoods]
  );

  const selectedItems = useMemo(() => Object.values(selectedMap), [selectedMap]);

  const selectionTotals = useMemo(() => {
    return selectedItems.reduce(
      (acc, { food, grams }) => {
        const f = grams / 100;
        return {
          kcal: acc.kcal + Math.round(food.calorias_100g * f),
          protein: acc.protein + food.proteina_100g * f,
          carbs: acc.carbs + food.carbs_100g * f,
          fat: acc.fat + food.grasas_100g * f,
        };
      },
      { kcal: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }, [selectedItems]);

  if (!isOpen) return null;

  const slotLabel = SLOT_OPTIONS.find((s) => s.key === slot)?.label ?? 'Almuerzo';
  const remainingAfterSave =
    (targets?.targetCalories ?? 2200) - Math.round(consumedToday) - selectionTotals.kcal;

  const toggleSelectFood = (food: CatalogFood) => {
    setSelectedMap((prev) => {
      if (prev[food.id]) {
        const copy = { ...prev };
        delete copy[food.id];
        return copy;
      }
      return {
        ...prev,
        [food.id]: {
          food,
          grams: food.porciones[0]?.grams ?? 100,
        },
      };
    });
  };

  const updateSelectedGrams = (foodId: string, grams: number) => {
    setSelectedMap((prev) => {
      const existing = prev[foodId];
      if (!existing) return prev;
      return {
        ...prev,
        [foodId]: { ...existing, grams: Math.max(1, grams) },
      };
    });
  };

  const handleOpenFoodSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim().length < 2) {
      setOffError('Escribe al menos 2 letras para buscar en Open Food Facts.');
      return;
    }
    setOffLoading(true);
    setOffError(null);
    try {
      const items = await searchOpenFoodFacts(query);
      setOffResults(items);
      if (!items.length) {
        setOffError('No encontramos productos con macros válidos para esa búsqueda.');
      }
    } catch (err) {
      setOffError(
        err instanceof Error ? err.message : 'Error consultando base de alimentos online.'
      );
    } finally {
      setOffLoading(false);
    }
  };

  const handleSaveSelected = async () => {
    if (!selectedItems.length) return;
    setSaving(true);
    try {
      for (const { food, grams } of selectedItems) {
        const factor = grams / 100;
        await addMeal({
          fecha,
          tiempo_comida: slot,
          nombre_alimento: food.nombre,
          cantidad_g: Math.round(grams),
          calorias: Math.round(food.calorias_100g * factor),
          proteina_g: Math.round(food.proteina_100g * factor * 10) / 10,
          carbohidratos_g: Math.round(food.carbs_100g * factor * 10) / 10,
          grasas_g: Math.round(food.grasas_100g * factor * 10) / 10,
          fibra_g: Math.round(food.fibra_100g * factor * 10) / 10,
          fuente: food.fuente,
        });
      }
      setSelectedMap({});
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const pNum = Number(manualProt) || 0;
  const cNum = Number(manualCarbs) || 0;
  const fNum = Number(manualFat) || 0;
  const autoKcal = Math.round(pNum * 4 + cNum * 4 + fNum * 9);
  const effectiveKcal = manualKcal !== '' ? Number(manualKcal) || 0 : autoKcal;

  const handleConfirmManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualName.trim()) return;
    const g = Math.max(1, Number(manualGrams) || 100);
    setSaving(true);
    try {
      if (saveToCustom) {
        const factor100 = 100 / g;
        await addCustomFood({
          nombre: manualName.trim(),
          porcion_default_g: g,
          calorias_100g: Math.round(effectiveKcal * factor100),
          proteina_100g: Math.round(pNum * factor100 * 10) / 10,
          carbs_100g: Math.round(cNum * factor100 * 10) / 10,
          grasas_100g: Math.round(fNum * factor100 * 10) / 10,
          fibra_100g: 0,
        });
      }
      await addMeal({
        fecha,
        tiempo_comida: slot,
        nombre_alimento: manualName.trim(),
        cantidad_g: g,
        calorias: Math.round(effectiveKcal),
        proteina_g: Math.round(pNum * 10) / 10,
        carbohidratos_g: Math.round(cNum * 10) / 10,
        grasas_g: Math.round(fNum * 10) / 10,
        fibra_g: 0,
        fuente: 'manual',
      });
      setManualName('');
      setManualProt('');
      setManualCarbs('');
      setManualFat('');
      setManualKcal('');
      setSaveToCustom(false);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-surface text-on-surface flex flex-col max-w-md mx-auto">
      {/* Contextual Header — Stitch registro_de_comidas */}
      <header className="px-4 pt-safe pt-5 pb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            aria-label="Volver al resumen"
            className="inline-flex items-center justify-center rounded-full bg-surface-container text-on-surface border border-outline-variant w-10 h-10 transition-colors duration-100 hover:bg-surface-container-high"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              arrow_back
            </span>
          </button>
          <h1 className="font-headline text-[24px] leading-[30px] tracking-[-0.5px] font-bold">
            Registrar comida
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setTab(tab === 'manual' ? 'catalogo' : 'manual')}
          aria-label="Ingreso manual rápido"
          className={`inline-flex items-center justify-center rounded-full border w-10 h-10 transition-colors duration-100 ${
            tab === 'manual'
              ? 'bg-primary-container text-on-primary-container border-primary-container'
              : 'bg-surface-container text-on-surface border-outline-variant hover:bg-surface-container-high'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            edit_note
          </span>
        </button>
      </header>

      {/* Main Scrollable Content */}
      <div className="flex-1 overflow-y-auto px-4 pb-28 flex flex-col gap-5">
        {/* 4-Column Meal Selector Pill Tabs */}
        <div
          role="tablist"
          aria-label="Tipo de comida"
          className="grid grid-cols-4 gap-1 p-1 rounded-full bg-surface-container-low border border-outline-variant"
        >
          {SLOT_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              role="tab"
              aria-selected={slot === opt.key}
              type="button"
              onClick={() => setSlot(opt.key)}
              className={`rounded-full py-2 px-1 text-center text-[11px] font-semibold transition-colors duration-100 ${
                slot === opt.key
                  ? 'bg-primary-container text-on-primary-container'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Source Selector Sub-tabs */}
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <SourceChip
            active={tab === 'catalogo'}
            onClick={() => setTab('catalogo')}
            icon="restaurant_menu"
            label="Alimentos"
          />
          <SourceChip
            active={tab === 'internet'}
            onClick={() => setTab('internet')}
            icon="travel_explore"
            label="Internet"
          />
          <SourceChip
            active={tab === 'mis_comidas'}
            onClick={() => setTab('mis_comidas')}
            icon="bookmark"
            label="Guardados"
          />
          <SourceChip
            active={tab === 'manual'}
            onClick={() => setTab('manual')}
            icon="tune"
            label="Manual"
          />
        </div>

        {/* Live Macro Impact Card — Exact Stitch Layout */}
        {tab !== 'manual' && (
          <section
            aria-label="Impacto en macronutrientes"
            className="w-full rounded-2xl bg-surface-container-low border border-outline-variant p-4 flex flex-col gap-3"
          >
            <header className="flex items-baseline justify-between gap-2">
              <div className="flex flex-col gap-0.5">
                <span className="text-[11px] font-semibold tracking-[0.4px] text-on-surface-variant uppercase">
                  Selección actual
                </span>
                <div className="flex items-baseline gap-1">
                  <span className="font-mono text-[28px] leading-[32px] tracking-[-0.5px] font-bold text-primary-container tabular-nums">
                    +{selectionTotals.kcal}
                  </span>
                  <span className="text-sm text-on-surface-variant">kcal</span>
                </div>
              </div>
              <div className="text-right flex flex-col gap-0.5">
                <span className="text-[11px] font-semibold text-on-surface-variant">
                  Restante tras guardar
                </span>
                <span
                  className={`font-mono text-xs font-medium tabular-nums ${
                    remainingAfterSave >= 0 ? 'text-on-surface' : 'text-error'
                  }`}
                >
                  {remainingAfterSave} kcal
                </span>
              </div>
            </header>

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-surface-container p-2.5 flex flex-col gap-0.5">
                <span className="text-[11px] font-semibold text-on-surface-variant">Proteína</span>
                <span className="font-mono text-[15px] font-semibold text-secondary tabular-nums">
                  +{Math.round(selectionTotals.protein)}g
                </span>
              </div>
              <div className="rounded-xl bg-surface-container p-2.5 flex flex-col gap-0.5">
                <span className="text-[11px] font-semibold text-on-surface-variant">Carbos</span>
                <span className="font-mono text-[15px] font-semibold text-primary-container tabular-nums">
                  +{Math.round(selectionTotals.carbs)}g
                </span>
              </div>
              <div className="rounded-xl bg-surface-container p-2.5 flex flex-col gap-0.5">
                <span className="text-[11px] font-semibold text-on-surface-variant">Grasas</span>
                <span className="font-mono text-[15px] font-semibold text-tertiary tabular-nums">
                  +{Math.round(selectionTotals.fat)}g
                </span>
              </div>
            </div>
          </section>
        )}

        {/* Tab Views */}
        {tab === 'catalogo' && (
          <div className="flex flex-col gap-3">
            <div className="relative flex items-center">
              <span
                className="material-symbols-outlined text-[20px] text-on-surface-variant absolute left-4 pointer-events-none"
                aria-hidden="true"
              >
                search
              </span>
              <input
                type="search"
                aria-label="Buscar alimento"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar pollo, arroz, palta, huevo..."
                className="w-full rounded-full bg-surface-container-low border border-outline-variant text-on-surface placeholder:text-on-surface-variant/60 pl-11 pr-4 py-2.5 min-h-[44px] text-sm focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container"
              />
            </div>

            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {(['Todas', ...FOOD_CATEGORIES] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-semibold shrink-0 transition-colors duration-100 ${
                    category === cat
                      ? 'bg-secondary text-on-secondary'
                      : 'bg-surface-container-low border border-outline-variant text-on-surface-variant'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <SelectableFoodList
              foods={localResults}
              selectedMap={selectedMap}
              onToggle={toggleSelectFood}
              onChangeGrams={updateSelectedGrams}
            />
          </div>
        )}

        {tab === 'internet' && (
          <div className="flex flex-col gap-3">
            <form onSubmit={handleOpenFoodSearch} className="flex gap-2">
              <div className="relative flex-1 flex items-center">
                <span
                  className="material-symbols-outlined text-[20px] text-on-surface-variant absolute left-4 pointer-events-none"
                  aria-hidden="true"
                >
                  search
                </span>
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Marca o producto en Open Food Facts..."
                  className="w-full rounded-full bg-surface-container-low border border-outline-variant text-on-surface placeholder:text-on-surface-variant/60 pl-11 pr-4 py-2.5 min-h-[44px] text-sm focus:outline-none focus:border-primary-container"
                />
              </div>
              <button
                type="submit"
                disabled={offLoading}
                className="rounded-full bg-secondary-container text-on-secondary-container px-5 min-h-[44px] text-xs font-semibold shrink-0"
              >
                {offLoading ? '...' : 'Buscar'}
              </button>
            </form>
            <p className="text-[11px] text-on-surface-variant">
              Consulta directa gratuita en <strong>Open Food Facts</strong>.
            </p>
            {offError && (
              <div className="rounded-xl bg-error-container/40 border border-error/40 text-error text-xs p-3">
                {offError}
              </div>
            )}
            <SelectableFoodList
              foods={offResults}
              selectedMap={selectedMap}
              onToggle={toggleSelectFood}
              onChangeGrams={updateSelectedGrams}
            />
          </div>
        )}

        {tab === 'mis_comidas' && (
          <div className="flex flex-col gap-3">
            {customAsCatalog.length === 0 ? (
              <div className="rounded-2xl bg-surface-container-low border border-outline-variant p-5 text-center space-y-2">
                <p className="text-sm font-semibold">Aún no tienes comidas guardadas</p>
                <p className="text-xs text-on-surface-variant">
                  Usa la pestaña <strong>Manual</strong> y marca &ldquo;Guardar en Mis comidas&rdquo;
                  para reutilizar tus batidos o platos frecuentes en 1 toque.
                </p>
              </div>
            ) : (
              <SelectableFoodList
                foods={customAsCatalog}
                selectedMap={selectedMap}
                onToggle={toggleSelectFood}
                onChangeGrams={updateSelectedGrams}
                onDeleteCustom={(id) => void deleteCustomFood(id)}
              />
            )}
          </div>
        )}

        {tab === 'manual' && (
          <form onSubmit={handleConfirmManual} className="rounded-2xl bg-surface-container-low border border-outline-variant p-4 flex flex-col gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Nombre de la comida
              </label>
              <input
                type="text"
                required
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                placeholder="Ej: Almuerzo casero, Pizza 2 trozos..."
                className="w-full rounded-xl bg-surface-container border border-outline-variant px-3.5 py-2.5 min-h-[44px] text-sm focus:outline-none focus:border-primary-container"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-secondary mb-1">
                  Proteína (g)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={manualProt}
                  onChange={(e) => setManualProt(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-xl bg-surface-container border border-outline-variant px-3.5 py-2.5 min-h-[44px] font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-primary-container mb-1">
                  Carbohidratos (g)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={manualCarbs}
                  onChange={(e) => setManualCarbs(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-xl bg-surface-container border border-outline-variant px-3.5 py-2.5 min-h-[44px] font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-tertiary mb-1">
                  Grasas (g)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={manualFat}
                  onChange={(e) => setManualFat(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-xl bg-surface-container border border-outline-variant px-3.5 py-2.5 min-h-[44px] font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                  Porción (g)
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={manualGrams}
                  onChange={(e) => setManualGrams(e.target.value)}
                  className="w-full rounded-xl bg-surface-container border border-outline-variant px-3.5 py-2.5 min-h-[44px] font-mono text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Calorías totales (auto: <span className="font-mono text-primary-container">{autoKcal} kcal</span>)
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={manualKcal}
                onChange={(e) => setManualKcal(e.target.value)}
                placeholder={`${autoKcal} kcal calculadas (4P + 4C + 9G)`}
                className="w-full rounded-xl bg-surface-container border border-outline-variant px-3.5 py-2.5 min-h-[44px] font-mono text-sm"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-on-surface-variant pt-1">
              <input
                type="checkbox"
                checked={saveToCustom}
                onChange={(e) => setSaveToCustom(e.target.checked)}
                className="rounded accent-primary-container"
              />
              <span>Guardar también en &ldquo;Guardados&rdquo; para uso rápido</span>
            </label>

            <button
              type="submit"
              disabled={saving || !manualName.trim()}
              className="w-full rounded-full bg-primary-container text-on-primary-container py-3 min-h-[44px] text-sm font-semibold hover:bg-primary transition-colors duration-100 disabled:opacity-50"
            >
              {saving ? 'Guardando...' : `Guardar en ${slotLabel} (${effectiveKcal} kcal)`}
            </button>
          </form>
        )}
      </div>

      {/* Sticky Bottom Action Bar — Exact Stitch */}
      {tab !== 'manual' && (
        <footer className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-surface-container-low border-t border-outline-variant px-4 py-3 pb-safe flex items-center justify-between gap-4 z-20">
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] font-semibold text-on-surface-variant">
              {selectedItems.length} {selectedItems.length === 1 ? 'alimento' : 'alimentos'}
            </span>
            <span className="font-mono text-[15px] font-semibold text-on-surface tabular-nums">
              {selectionTotals.kcal} kcal
            </span>
          </div>

          <button
            type="button"
            disabled={saving || selectedItems.length === 0}
            onClick={() => void handleSaveSelected()}
            className="inline-flex items-center justify-center rounded-full bg-primary-container text-on-primary-container px-6 py-2.5 min-h-[44px] text-sm font-semibold transition-colors duration-100 hover:bg-primary active:scale-[0.98] disabled:opacity-45"
          >
            {saving ? 'Guardando...' : `Guardar en ${slotLabel}`}
          </button>
        </footer>
      )}
    </div>
  );
};

const SourceChip: React.FC<{
  active: boolean;
  onClick: () => void;
  icon: string;
  label: string;
}> = ({ active, onClick, icon, label }) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs font-semibold border shrink-0 transition-colors duration-100 ${
      active
        ? 'bg-surface-container-high border-primary-container text-primary-container'
        : 'bg-surface-container-low border-outline-variant text-on-surface-variant hover:text-on-surface'
    }`}
  >
    <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
      {icon}
    </span>
    <span>{label}</span>
  </button>
);

const SelectableFoodList: React.FC<{
  foods: CatalogFood[];
  selectedMap: Record<string, SelectedFoodItem>;
  onToggle: (food: CatalogFood) => void;
  onChangeGrams: (foodId: string, grams: number) => void;
  onDeleteCustom?: (id: string) => void;
}> = ({ foods, selectedMap, onToggle, onChangeGrams, onDeleteCustom }) => {
  if (!foods.length) {
    return (
      <p className="text-xs text-center text-on-surface-variant py-6">
        No se encontraron alimentos. Prueba con otra palabra o usa &ldquo;Manual&rdquo;.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {foods.map((food) => {
        const selected = selectedMap[food.id];
        const grams = selected?.grams ?? food.porciones[0]?.grams ?? 100;
        const factor = grams / 100;
        const kcal = Math.round(food.calorias_100g * factor);
        const p = Math.round(food.proteina_100g * factor);
        const c = Math.round(food.carbs_100g * factor);
        const g = Math.round(food.grasas_100g * factor);

        return (
          <div
            key={food.id}
            className={`w-full rounded-2xl border p-4 transition-colors duration-100 ${
              selected
                ? 'bg-surface-container border-primary-container'
                : 'bg-surface-container-low border-outline-variant hover:bg-surface-container'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => onToggle(food)}
                className="flex-1 text-left flex flex-col gap-1 min-w-0"
              >
                <h3 className="font-title text-[15px] font-semibold text-on-surface truncate">
                  {food.nombre}
                </h3>
                <p className="font-mono text-xs text-on-surface-variant tabular-nums">
                  {grams}g · P{p} · C{c} · G{g}
                </p>
              </button>

              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono text-[15px] font-semibold text-on-surface tabular-nums">
                  {kcal} kcal
                </span>
                {onDeleteCustom && !selected && (
                  <button
                    type="button"
                    onClick={() => onDeleteCustom(food.id)}
                    aria-label="Eliminar guardado"
                    className="p-1.5 text-on-surface-variant hover:text-error"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      delete
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onToggle(food)}
                  aria-pressed={Boolean(selected)}
                  aria-label={selected ? `Quitar ${food.nombre}` : `Seleccionar ${food.nombre}`}
                  className={`inline-flex items-center justify-center rounded-full w-8 h-8 transition-colors duration-100 ${
                    selected
                      ? 'bg-primary-container text-on-primary-container'
                      : 'bg-surface-container-high text-on-surface border border-outline-variant'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {selected ? 'check' : 'add'}
                  </span>
                </button>
              </div>
            </div>

            {/* Inline portion & gram editor when selected */}
            {selected && (
              <div className="mt-3 pt-3 border-t border-outline-variant flex flex-wrap items-center gap-1.5">
                {food.porciones.map((por) => (
                  <button
                    key={por.label}
                    type="button"
                    onClick={() => onChangeGrams(food.id, por.grams)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                      grams === por.grams
                        ? 'bg-primary-container text-on-primary-container border-primary-container'
                        : 'bg-surface-container-low text-on-surface-variant border-outline-variant'
                    }`}
                  >
                    {por.label}
                  </button>
                ))}
                <div className="ml-auto flex items-center gap-1">
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={grams}
                    onChange={(e) => onChangeGrams(food.id, Number(e.target.value) || 1)}
                    aria-label="Gramos"
                    className="w-16 rounded-lg bg-surface-container-low border border-outline-variant px-2 py-1 text-right font-mono text-xs tabular-nums focus:outline-none focus:border-primary-container"
                  />
                  <span className="font-mono text-xs text-on-surface-variant">g</span>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
