# MacroTrack — Control de Macros, Balance Semanal y Composición Corporal

Aplicación web **mobile-first** (PWA instalable en iOS y Android) pensada para un grupo privado de **máximo 6 amigos**, con respaldo en **Google Sheets** mediante **Google Apps Script** y un **Modo Demo local** listo para probar al instante.

## Funcionalidades principales
- **Registro diario de comidas y macros:** anillo calórico, barras de Proteínas / Carbohidratos / Grasas, gráfico de torta diario y registro por tiempos de comida (`Desayuno`, `Almuerzo`, `Cena`, `Snacks`).
- **3 fuentes de alimentos + ingreso manual:**
  - Catálogo precargado en español (carnes, pescados, huevos, arroz, pan, palta, frutas, lácteos, etc. con porciones reales).
  - Búsqueda en vivo en **Open Food Facts**.
  - **Mis comidas guardadas** para recetas o batidos frecuentes.
- **Control semanal de ingesta vs necesidad energética:**
  - Balance semanal acumulado frente a tu **Meta** y tu **TDEE (mantenimiento)** + impacto teórico semanal.
  - Gráficos semanales de calorías diarias vs líneas de Meta y TDEE, macros apilados (`g` / `kcal`) y distribución `%`.
- **Evolución de Peso y % de Grasa Corporal:**
  - Registro histórico de peso, % grasa y cálculo automático de **Masa Magra** y **Masa Grasa**.
  - Gráfico dual de tendencia (**Peso + % Grasa**) y gráfico apilado de recomposición corporal.
- **Cálculo científico transparente:**
  - **BMR:** Katch-McArdle (cuando hay `% de grasa`) o Mifflin-St Jeor.
  - **TDEE:** multiplicadores estándar de actividad (`1.2` a `1.9`).
  - **Objetivos:** *Bajar de peso* (`-10%` a `-20%`), *Recomposición corporal* (`0%` a `-10%`) y *Aumentar masa muscular* (`+5%` a `+15%`), con rangos de proteína y grasas alineados a guías **ISSN / Helms / Barakat**.
- **Privacidad total (máx. 6 amigos):** acceso cerrado por usuario + contraseña (hash SHA-256 con salt en Google Sheets) y aislamiento estricto por usuario.

## Desarrollo local
```bash
npm install
npm run dev
```

Pruebas y compilación:
```bash
npm test
npm run build
```

## Conectar tu Google Sheet
Sigue la guía paso a paso en [SETUP_GOOGLE_SHEETS.md](./SETUP_GOOGLE_SHEETS.md).
