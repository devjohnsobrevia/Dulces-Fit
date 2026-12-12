import type { CatalogFood } from '../types';

interface OpenFoodFactsProduct {
  code?: string;
  product_name?: string;
  product_name_es?: string;
  brands?: string;
  serving_size?: string;
  nutriments?: {
    'energy-kcal_100g'?: number;
    'energy-kcal'?: number;
    proteins_100g?: number;
    carbohydrates_100g?: number;
    fat_100g?: number;
    fiber_100g?: number;
  };
}

function parseServingGrams(serving?: string): number | null {
  if (!serving) return null;
  const match = serving.match(/(\d+(?:[.,]\d+)?)\s*(g|ml)/i);
  if (!match) return null;
  const num = parseFloat(match[1].replace(',', '.'));
  return Number.isFinite(num) && num > 0 && num <= 1000 ? Math.round(num) : null;
}

/**
 * Busca alimentos reales en Open Food Facts (API pública gratuita sin API key).
 */
export async function searchOpenFoodFacts(
  query: string,
  signal?: AbortSignal
): Promise<CatalogFood[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const url =
    'https://world.openfoodfacts.org/cgi/search.pl?' +
    new URLSearchParams({
      search_terms: trimmed,
      search_simple: '1',
      action: 'process',
      json: '1',
      page_size: '16',
      fields: 'code,product_name,product_name_es,brands,nutriments,serving_size',
    }).toString();

  const res = await fetch(url, { signal });
  if (!res.ok) {
    throw new Error('No se pudo consultar Open Food Facts en este momento.');
  }

  const data = (await res.json()) as { products?: OpenFoodFactsProduct[] };
  const products = data.products ?? [];

  const results: CatalogFood[] = [];
  for (const p of products) {
    const name = (p.product_name_es || p.product_name || '').trim();
    const n = p.nutriments;
    if (!name || !n) continue;

    const prot = Number(n.proteins_100g ?? NaN);
    const carbs = Number(n.carbohydrates_100g ?? NaN);
    const fat = Number(n.fat_100g ?? NaN);
    const kcal =
      Number(n['energy-kcal_100g'] ?? NaN) ||
      (Number.isFinite(prot) && Number.isFinite(carbs) && Number.isFinite(fat)
        ? Math.round(prot * 4 + carbs * 4 + fat * 9)
        : NaN);

    if (!Number.isFinite(kcal) || kcal <= 0) continue;

    const servingG = parseServingGrams(p.serving_size);
    const portions = [{ label: '100 g', grams: 100 }];
    if (servingG && servingG !== 100) {
      portions.unshift({ label: `1 porción (${servingG}g)`, grams: servingG });
    }

    results.push({
      id: `off-${p.code || name}`,
      nombre: p.brands ? `${name} (${p.brands.split(',')[0].trim()})` : name,
      marca: p.brands,
      categoria: 'Platos y Snacks',
      calorias_100g: Math.round(kcal),
      proteina_100g: Math.round((Number.isFinite(prot) ? prot : 0) * 10) / 10,
      carbs_100g: Math.round((Number.isFinite(carbs) ? carbs : 0) * 10) / 10,
      grasas_100g: Math.round((Number.isFinite(fat) ? fat : 0) * 10) / 10,
      fibra_100g: Math.round((Number(n.fiber_100g) || 0) * 10) / 10,
      porciones: portions,
      fuente: 'openfoodfacts',
    });
  }

  return results;
}
