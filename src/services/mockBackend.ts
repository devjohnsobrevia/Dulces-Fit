import type {
  AuthSession,
  BootstrapData,
  CustomFood,
  MealEntry,
  MeasurementEntry,
  UserProfile,
  WorkoutRoutine,
  WorkoutSession,
} from '../types';
import { addDays, calcBodyComposition, toISODate } from '../utils/nutrition';

const STORAGE_KEY = 'macrotrack_demo_db_v2';

interface DemoUserRecord {
  profile: UserProfile;
  pin: string;
}

interface DemoDatabase {
  users: DemoUserRecord[];
  sessions: Record<string, string>; // token -> user_id
  meals: MealEntry[];
  measurements: MeasurementEntry[];
  customFoods: CustomFood[];
  routines: WorkoutRoutine[];
  workouts: WorkoutSession[];
}

function buildSeedDatabase(): DemoDatabase {
  const today = toISODate();

  const u1: DemoUserRecord = {
    pin: '1234',
    profile: {
      user_id: 'demo-user-1',
      username: 'demo',
      nombre: 'Martín',
      sexo: 'male',
      edad: 29,
      altura_cm: 176,
      nivel_actividad: 'moderado',
      objetivo: 'recomposicion',
      intensidad_objetivo: 'moderado',
      formula_bmr: 'auto',
      peso_inicial_kg: 82.4,
      grasa_inicial_pct: 21.5,
    },
  };

  const u2: DemoUserRecord = {
    pin: '1234',
    profile: {
      user_id: 'demo-user-2',
      username: 'amigo2',
      nombre: 'Camila',
      sexo: 'female',
      edad: 27,
      altura_cm: 165,
      nivel_actividad: 'ligero',
      objetivo: 'bajar_peso',
      intensidad_objetivo: 'moderado',
      formula_bmr: 'auto',
      peso_inicial_kg: 66.0,
      grasa_inicial_pct: 27.0,
    },
  };

  const measurements: MeasurementEntry[] = [
    { fecha: addDays(today, -28), peso_kg: 82.4, grasa_pct: 21.5, notas: 'Inicio del mes' },
    { fecha: addDays(today, -21), peso_kg: 81.9, grasa_pct: 20.9, notas: 'Buena adherencia' },
    { fecha: addDays(today, -14), peso_kg: 81.6, grasa_pct: 20.3, notas: 'Subiendo pesos en gym' },
    { fecha: addDays(today, -7), peso_kg: 81.2, grasa_pct: 19.8, notas: 'Menos cintura' },
    { fecha: today, peso_kg: 80.9, grasa_pct: 19.3, notas: 'Control en ayunas' },
  ].map((m, idx) => {
    const comp = calcBodyComposition(m.peso_kg, m.grasa_pct);
    return {
      id: `meas-u1-${idx + 1}`,
      user_id: 'demo-user-1',
      fecha: m.fecha,
      peso_kg: m.peso_kg,
      grasa_pct: m.grasa_pct,
      masa_magra_kg: comp.leanMassKg,
      masa_grasa_kg: comp.fatMassKg,
      notas: m.notas,
    };
  });

  // Mediciones privadas del segundo usuario (nunca visibles para demo)
  const u2Comp1 = calcBodyComposition(66.0, 27.0);
  const u2Comp2 = calcBodyComposition(64.8, 25.8);
  measurements.push(
    {
      id: 'meas-u2-1',
      user_id: 'demo-user-2',
      fecha: addDays(today, -14),
      peso_kg: 66.0,
      grasa_pct: 27.0,
      masa_magra_kg: u2Comp1.leanMassKg,
      masa_grasa_kg: u2Comp1.fatMassKg,
      notas: 'Inicio',
    },
    {
      id: 'meas-u2-2',
      user_id: 'demo-user-2',
      fecha: today,
      peso_kg: 64.8,
      grasa_pct: 25.8,
      masa_magra_kg: u2Comp2.leanMassKg,
      masa_grasa_kg: u2Comp2.fatMassKg,
      notas: 'Avance privado',
    }
  );

  // 10 días de comidas realistas para usuario demo
  const meals: MealEntry[] = [];
  const sampleDays = [
    { offset: 0, factor: 1.0 },
    { offset: -1, factor: 0.96 },
    { offset: -2, factor: 1.05 },
    { offset: -3, factor: 0.92 },
    { offset: -4, factor: 1.12 },
    { offset: -5, factor: 0.98 },
    { offset: -6, factor: 1.02 },
    { offset: -7, factor: 0.95 },
    { offset: -8, factor: 1.01 },
    { offset: -9, factor: 0.9 },
  ];

  let mealSeq = 1;
  for (const { offset, factor } of sampleDays) {
    const fecha = addDays(today, offset);
    const entries: Omit<MealEntry, 'id' | 'user_id' | 'fecha'>[] = [
      {
        tiempo_comida: 'desayuno',
        nombre_alimento: 'Huevos revueltos + Avena con plátano',
        cantidad_g: Math.round(280 * factor),
        calorias: Math.round(540 * factor),
        proteina_g: Math.round(34 * factor),
        carbohidratos_g: Math.round(58 * factor),
        grasas_g: Math.round(18 * factor),
        fibra_g: 7,
        fuente: 'catalogo',
      },
      {
        tiempo_comida: 'almuerzo',
        nombre_alimento: 'Pechuga de pollo con arroz y palta',
        cantidad_g: Math.round(420 * factor),
        calorias: Math.round(780 * factor),
        proteina_g: Math.round(58 * factor),
        carbohidratos_g: Math.round(78 * factor),
        grasas_g: Math.round(23 * factor),
        fibra_g: 6,
        fuente: 'catalogo',
      },
      {
        tiempo_comida: 'snack',
        nombre_alimento: 'Yogur griego + Whey Protein',
        cantidad_g: 230,
        calorias: 263,
        proteina_g: 43,
        carbohidratos_g: 10,
        grasas_g: 5,
        fibra_g: 0,
        fuente: 'personalizado',
      },
      {
        tiempo_comida: 'cena',
        nombre_alimento: 'Salmón con papas al horno y brócoli',
        cantidad_g: Math.round(430 * factor),
        calorias: Math.round(710 * factor),
        proteina_g: Math.round(44 * factor),
        carbohidratos_g: Math.round(64 * factor),
        grasas_g: Math.round(27 * factor),
        fibra_g: 8,
        fuente: 'catalogo',
      },
    ];

    // Hoy dejamos la cena pendiente si es hoy, para que el usuario vea el remanente del día
    const list = offset === 0 ? entries.slice(0, 3) : entries;
    for (const item of list) {
      meals.push({
        id: `meal-u1-${mealSeq++}`,
        user_id: 'demo-user-1',
        fecha,
        ...item,
      });
    }
  }

  // Comida privada del usuario 2
  meals.push({
    id: 'meal-u2-1',
    user_id: 'demo-user-2',
    fecha: today,
    tiempo_comida: 'desayuno',
    nombre_alimento: 'Yogur High Protein + Frutillas',
    cantidad_g: 250,
    calorias: 155,
    proteina_g: 18,
    carbohidratos_g: 17,
    grasas_g: 1.2,
    fibra_g: 3,
    fuente: 'catalogo',
  });

  const customFoods: CustomFood[] = [
    {
      id: 'cf-u1-1',
      user_id: 'demo-user-1',
      nombre: 'Batido Post-Entreno (Whey + Plátano + Leche)',
      porcion_default_g: 350,
      calorias_100g: 98,
      proteina_100g: 9.2,
      carbs_100g: 11.4,
      grasas_100g: 1.5,
      fibra_100g: 0.9,
    },
  ];

  const routines: WorkoutRoutine[] = [
    {
      id: 'rout-u1-1',
      user_id: 'demo-user-1',
      nombre: 'Empuje superior',
      enfoque: 'Pecho · Hombros · Tríceps',
      duracion_est_min: 45,
      ejercicios: [
        {
          id: 're-1',
          nombre: 'Press banca plano con barra',
          grupo: 'Pecho',
          series_objetivo: 4,
          reps_objetivo: '8',
          peso_objetivo_kg: 80,
          descanso_seg: 120,
        },
        {
          id: 're-2',
          nombre: 'Press militar con barra',
          grupo: 'Hombros',
          series_objetivo: 3,
          reps_objetivo: '10',
          peso_objetivo_kg: 50,
          descanso_seg: 90,
        },
        {
          id: 're-3',
          nombre: 'Fondos en paralelas',
          grupo: 'Pecho',
          series_objetivo: 3,
          reps_objetivo: '12',
          peso_objetivo_kg: 10,
          descanso_seg: 90,
        },
        {
          id: 're-4',
          nombre: 'Elevaciones laterales con mancuernas',
          grupo: 'Hombros',
          series_objetivo: 4,
          reps_objetivo: '15',
          peso_objetivo_kg: 12,
          descanso_seg: 60,
        },
        {
          id: 're-5',
          nombre: 'Extensión de tríceps en polea (cuerda)',
          grupo: 'Brazos',
          series_objetivo: 3,
          reps_objetivo: '12',
          peso_objetivo_kg: 25,
          descanso_seg: 60,
        },
      ],
    },
    {
      id: 'rout-u1-2',
      user_id: 'demo-user-1',
      nombre: 'Tirón y espalda',
      enfoque: 'Espalda · Bíceps · Deltoide post.',
      duracion_est_min: 50,
      ejercicios: [
        {
          id: 're-6',
          nombre: 'Dominadas pronas / lastradas',
          grupo: 'Espalda',
          series_objetivo: 4,
          reps_objetivo: '8',
          peso_objetivo_kg: 10,
          descanso_seg: 120,
        },
        {
          id: 're-7',
          nombre: 'Remo con barra',
          grupo: 'Espalda',
          series_objetivo: 4,
          reps_objetivo: '8',
          peso_objetivo_kg: 75,
          descanso_seg: 90,
        },
        {
          id: 're-8',
          nombre: 'Jalón al pecho en polea',
          grupo: 'Espalda',
          series_objetivo: 3,
          reps_objetivo: '10',
          peso_objetivo_kg: 60,
          descanso_seg: 75,
        },
        {
          id: 're-9',
          nombre: 'Curl de bíceps con barra Z',
          grupo: 'Brazos',
          series_objetivo: 3,
          reps_objetivo: '10',
          peso_objetivo_kg: 32,
          descanso_seg: 60,
        },
      ],
    },
    {
      id: 'rout-u1-3',
      user_id: 'demo-user-1',
      nombre: 'Pierna y core',
      enfoque: 'Cuádriceps · Femoral · Abdomen',
      duracion_est_min: 55,
      ejercicios: [
        {
          id: 're-10',
          nombre: 'Sentadilla libre con barra',
          grupo: 'Piernas',
          series_objetivo: 4,
          reps_objetivo: '6',
          peso_objetivo_kg: 100,
          descanso_seg: 150,
        },
        {
          id: 're-11',
          nombre: 'Peso muerto rumano (RDL)',
          grupo: 'Piernas',
          series_objetivo: 4,
          reps_objetivo: '8',
          peso_objetivo_kg: 90,
          descanso_seg: 120,
        },
        {
          id: 're-12',
          nombre: 'Prensa de piernas 45°',
          grupo: 'Piernas',
          series_objetivo: 3,
          reps_objetivo: '10',
          peso_objetivo_kg: 160,
          descanso_seg: 90,
        },
      ],
    },
    {
      id: 'rout-u2-1',
      user_id: 'demo-user-2',
      nombre: 'Full Body Fuerza',
      enfoque: 'Cuerpo completo',
      duracion_est_min: 45,
      ejercicios: [
        {
          id: 're-20',
          nombre: 'Hip thrust con barra',
          grupo: 'Piernas',
          series_objetivo: 4,
          reps_objetivo: '10',
          peso_objetivo_kg: 70,
          descanso_seg: 90,
        },
      ],
    },
  ];

  const workouts: WorkoutSession[] = [
    {
      id: 'wo-u1-1',
      user_id: 'demo-user-1',
      fecha: addDays(today, -2),
      nombre_rutina: 'Pierna y core',
      routine_id: 'rout-u1-3',
      duracion_min: 54,
      volumen_total_kg: 10080,
      ejercicios: [
        {
          id: 'e-1',
          nombre: 'Sentadilla libre con barra',
          grupo: 'Piernas',
          series: [
            { reps: 6, peso_kg: 100, completada: true },
            { reps: 6, peso_kg: 100, completada: true },
            { reps: 6, peso_kg: 100, completada: true },
            { reps: 6, peso_kg: 100, completada: true },
          ],
        },
        {
          id: 'e-2',
          nombre: 'Peso muerto rumano (RDL)',
          grupo: 'Piernas',
          series: [
            { reps: 8, peso_kg: 90, completada: true },
            { reps: 8, peso_kg: 90, completada: true },
            { reps: 8, peso_kg: 90, completada: true },
            { reps: 8, peso_kg: 90, completada: true },
          ],
        },
        {
          id: 'e-3',
          nombre: 'Prensa de piernas 45°',
          grupo: 'Piernas',
          series: [
            { reps: 10, peso_kg: 160, completada: true },
            { reps: 10, peso_kg: 160, completada: true },
            { reps: 10, peso_kg: 160, completada: true },
          ],
        },
      ],
      notas: 'Buena profundidad en sentadilla',
    },
    {
      id: 'wo-u1-2',
      user_id: 'demo-user-1',
      fecha: addDays(today, -4),
      nombre_rutina: 'Tirón y espalda',
      routine_id: 'rout-u1-2',
      duracion_min: 48,
      volumen_total_kg: 5280,
      ejercicios: [
        {
          id: 'e-4',
          nombre: 'Remo con barra',
          grupo: 'Espalda',
          series: [
            { reps: 8, peso_kg: 75, completada: true },
            { reps: 8, peso_kg: 75, completada: true },
            { reps: 8, peso_kg: 75, completada: true },
            { reps: 8, peso_kg: 75, completada: true },
          ],
        },
        {
          id: 'e-5',
          nombre: 'Jalón al pecho en polea',
          grupo: 'Espalda',
          series: [
            { reps: 10, peso_kg: 60, completada: true },
            { reps: 10, peso_kg: 60, completada: true },
            { reps: 10, peso_kg: 60, completada: true },
          ],
        },
      ],
    },
    {
      id: 'wo-u1-3',
      user_id: 'demo-user-1',
      fecha: addDays(today, -6),
      nombre_rutina: 'Empuje superior',
      routine_id: 'rout-u1-1',
      duracion_min: 45,
      volumen_total_kg: 5180,
      ejercicios: [
        {
          id: 'e-6',
          nombre: 'Press banca plano con barra',
          grupo: 'Pecho',
          series: [
            { reps: 8, peso_kg: 80, completada: true },
            { reps: 8, peso_kg: 80, completada: true },
            { reps: 8, peso_kg: 80, completada: true },
            { reps: 8, peso_kg: 80, completada: true },
          ],
        },
        {
          id: 'e-7',
          nombre: 'Press militar con barra',
          grupo: 'Hombros',
          series: [
            { reps: 10, peso_kg: 50, completada: true },
            { reps: 10, peso_kg: 50, completada: true },
            { reps: 10, peso_kg: 50, completada: true },
          ],
        },
      ],
    },
    {
      id: 'wo-u2-1',
      user_id: 'demo-user-2',
      fecha: addDays(today, -1),
      nombre_rutina: 'Full Body Fuerza',
      routine_id: 'rout-u2-1',
      duracion_min: 42,
      volumen_total_kg: 2800,
      ejercicios: [
        {
          id: 'e-20',
          nombre: 'Hip thrust con barra',
          grupo: 'Piernas',
          series: [
            { reps: 10, peso_kg: 70, completada: true },
            { reps: 10, peso_kg: 70, completada: true },
            { reps: 10, peso_kg: 70, completada: true },
            { reps: 10, peso_kg: 70, completada: true },
          ],
        },
      ],
    },
  ];

  return {
    users: [u1, u2],
    sessions: {},
    meals,
    measurements,
    customFoods,
    routines,
    workouts,
  };
}

function loadDb(): DemoDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as DemoDatabase;
    }
  } catch {
    // ignore corrupted storage
  }
  const seeded = buildSeedDatabase();
  saveDb(seeded);
  return seeded;
}

function saveDb(db: DemoDatabase): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

function requireUser(db: DemoDatabase, token: string): DemoUserRecord {
  const userId = db.sessions[token];
  const user = db.users.find((u) => u.profile.user_id === userId);
  if (!user) {
    throw new Error('Sesión expirada. Vuelve a iniciar sesión.');
  }
  return user;
}

export const mockBackend = {
  resetDemo(): void {
    localStorage.removeItem(STORAGE_KEY);
  },

  async login(username: string, password: string): Promise<AuthSession> {
    const db = loadDb();
    const normalized = username.trim().toLowerCase();
    const user = db.users.find(
      (u) => u.profile.username.toLowerCase() === normalized && u.pin === password
    );
    if (!user) {
      throw new Error('Usuario o contraseña incorrectos.');
    }
    const token = `demo-tok-${crypto.randomUUID()}`;
    db.sessions[token] = user.profile.user_id;
    saveDb(db);
    return {
      token,
      user_id: user.profile.user_id,
      username: user.profile.username,
      nombre: user.profile.nombre,
    };
  },

  async logout(token: string): Promise<void> {
    const db = loadDb();
    delete db.sessions[token];
    saveDb(db);
  },

  async getBootstrap(token: string): Promise<BootstrapData> {
    const db = loadDb();
    const user = requireUser(db, token);
    const uid = user.profile.user_id;
    return {
      profile: { ...user.profile },
      meals: db.meals.filter((m) => m.user_id === uid),
      measurements: db.measurements
        .filter((m) => m.user_id === uid)
        .sort((a, b) => a.fecha.localeCompare(b.fecha)),
      customFoods: db.customFoods.filter((f) => f.user_id === uid),
      routines: (db.routines ?? []).filter((r) => r.user_id === uid),
      workouts: (db.workouts ?? [])
        .filter((w) => w.user_id === uid)
        .sort((a, b) => b.fecha.localeCompare(a.fecha)),
    };
  },

  async updateProfile(token: string, patch: Partial<UserProfile>): Promise<UserProfile> {
    const db = loadDb();
    const user = requireUser(db, token);
    const updated: UserProfile = {
      ...user.profile,
      ...patch,
      user_id: user.profile.user_id,
      username: user.profile.username,
    };
    user.profile = updated;
    saveDb(db);
    return { ...updated };
  },

  async addMeal(
    token: string,
    payload: Omit<MealEntry, 'id' | 'user_id'>
  ): Promise<MealEntry> {
    const db = loadDb();
    const user = requireUser(db, token);
    const entry: MealEntry = {
      ...payload,
      id: `meal-${crypto.randomUUID().slice(0, 8)}`,
      user_id: user.profile.user_id,
      created_at: new Date().toISOString(),
    };
    db.meals.push(entry);
    saveDb(db);
    return entry;
  },

  async updateMeal(
    token: string,
    id: string,
    patch: Partial<MealEntry>
  ): Promise<MealEntry> {
    const db = loadDb();
    const user = requireUser(db, token);
    const idx = db.meals.findIndex(
      (m) => m.id === id && m.user_id === user.profile.user_id
    );
    if (idx === -1) throw new Error('Registro no encontrado.');
    db.meals[idx] = { ...db.meals[idx], ...patch, user_id: user.profile.user_id };
    saveDb(db);
    return db.meals[idx];
  },

  async deleteMeal(token: string, id: string): Promise<void> {
    const db = loadDb();
    const user = requireUser(db, token);
    const before = db.meals.length;
    db.meals = db.meals.filter(
      (m) => !(m.id === id && m.user_id === user.profile.user_id)
    );
    if (db.meals.length === before) throw new Error('Registro no encontrado.');
    saveDb(db);
  },

  async addMeasurement(
    token: string,
    payload: { fecha: string; peso_kg: number; grasa_pct?: number | null; notas?: string }
  ): Promise<MeasurementEntry> {
    const db = loadDb();
    const user = requireUser(db, token);
    const comp = calcBodyComposition(payload.peso_kg, payload.grasa_pct);
    const entry: MeasurementEntry = {
      id: `meas-${crypto.randomUUID().slice(0, 8)}`,
      user_id: user.profile.user_id,
      fecha: payload.fecha,
      peso_kg: payload.peso_kg,
      grasa_pct: payload.grasa_pct ?? null,
      masa_magra_kg: comp.leanMassKg,
      masa_grasa_kg: comp.fatMassKg,
      notas: payload.notas || '',
      created_at: new Date().toISOString(),
    };
    db.measurements.push(entry);
    saveDb(db);
    return entry;
  },

  async deleteMeasurement(token: string, id: string): Promise<void> {
    const db = loadDb();
    const user = requireUser(db, token);
    db.measurements = db.measurements.filter(
      (m) => !(m.id === id && m.user_id === user.profile.user_id)
    );
    saveDb(db);
  },

  async addCustomFood(
    token: string,
    payload: Omit<CustomFood, 'id' | 'user_id'>
  ): Promise<CustomFood> {
    const db = loadDb();
    const user = requireUser(db, token);
    const entry: CustomFood = {
      ...payload,
      id: `cf-${crypto.randomUUID().slice(0, 8)}`,
      user_id: user.profile.user_id,
    };
    db.customFoods.push(entry);
    saveDb(db);
    return entry;
  },

  async deleteCustomFood(token: string, id: string): Promise<void> {
    const db = loadDb();
    const user = requireUser(db, token);
    db.customFoods = db.customFoods.filter(
      (f) => !(f.id === id && f.user_id === user.profile.user_id)
    );
    saveDb(db);
  },

  async saveRoutine(
    token: string,
    payload: Omit<WorkoutRoutine, 'user_id' | 'id'> & { id?: string }
  ): Promise<WorkoutRoutine> {
    const db = loadDb();
    const user = requireUser(db, token);
    db.routines = db.routines ?? [];
    if (payload.id) {
      const idx = db.routines.findIndex(
        (r) => r.id === payload.id && r.user_id === user.profile.user_id
      );
      if (idx === -1) throw new Error('Rutina no encontrada.');
      db.routines[idx] = {
        ...db.routines[idx],
        ...payload,
        id: payload.id,
        user_id: user.profile.user_id,
      };
      saveDb(db);
      return db.routines[idx];
    }
    const created: WorkoutRoutine = {
      ...payload,
      id: `rout-${crypto.randomUUID().slice(0, 8)}`,
      user_id: user.profile.user_id,
      created_at: new Date().toISOString(),
    };
    db.routines.push(created);
    saveDb(db);
    return created;
  },

  async deleteRoutine(token: string, id: string): Promise<void> {
    const db = loadDb();
    const user = requireUser(db, token);
    const before = (db.routines ?? []).length;
    db.routines = (db.routines ?? []).filter(
      (r) => !(r.id === id && r.user_id === user.profile.user_id)
    );
    if (db.routines.length === before) throw new Error('Rutina no encontrada.');
    saveDb(db);
  },

  async addWorkout(
    token: string,
    payload: Omit<WorkoutSession, 'id' | 'user_id'>
  ): Promise<WorkoutSession> {
    const db = loadDb();
    const user = requireUser(db, token);
    db.workouts = db.workouts ?? [];
    const created: WorkoutSession = {
      ...payload,
      id: `wo-${crypto.randomUUID().slice(0, 8)}`,
      user_id: user.profile.user_id,
      created_at: new Date().toISOString(),
    };
    db.workouts.push(created);
    saveDb(db);
    return created;
  },

  async deleteWorkout(token: string, id: string): Promise<void> {
    const db = loadDb();
    const user = requireUser(db, token);
    const before = (db.workouts ?? []).length;
    db.workouts = (db.workouts ?? []).filter(
      (w) => !(w.id === id && w.user_id === user.profile.user_id)
    );
    if (db.workouts.length === before) throw new Error('Entrenamiento no encontrado.');
    saveDb(db);
  },
};
