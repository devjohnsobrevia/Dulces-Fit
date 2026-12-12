import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  api,
  getBackendMode,
  loadStoredSession,
  saveStoredSession,
} from '../services/api';
import type {
  AuthSession,
  BackendMode,
  CustomFood,
  MealEntry,
  MeasurementEntry,
  NutritionTargets,
  UserProfile,
  WorkoutRoutine,
  WorkoutSession,
} from '../types';
import { calcNutritionTargets, getLatestMeasurement } from '../utils/nutrition';

export type ThemeMode = 'dark' | 'light';

interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'error' | 'info';
}

interface AppContextValue {
  session: AuthSession | null;
  mode: BackendMode;
  profile: UserProfile | null;
  meals: MealEntry[];
  measurements: MeasurementEntry[];
  customFoods: CustomFood[];
  routines: WorkoutRoutine[];
  workouts: WorkoutSession[];
  targets: NutritionTargets | null;
  latestMeasurement: MeasurementEntry | null;
  loading: boolean;
  syncing: boolean;
  theme: ThemeMode;
  toast: ToastMessage | null;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  toggleTheme: () => void;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshData: () => Promise<void>;
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  addMeal: (payload: Omit<MealEntry, 'id' | 'user_id'>) => Promise<void>;
  updateMeal: (id: string, patch: Partial<MealEntry>) => Promise<void>;
  deleteMeal: (id: string) => Promise<void>;
  addMeasurement: (payload: {
    fecha: string;
    peso_kg: number;
    grasa_pct?: number | null;
    notas?: string;
  }) => Promise<void>;
  deleteMeasurement: (id: string) => Promise<void>;
  addCustomFood: (payload: Omit<CustomFood, 'id' | 'user_id'>) => Promise<CustomFood>;
  deleteCustomFood: (id: string) => Promise<void>;
  saveRoutine: (
    payload: Omit<WorkoutRoutine, 'user_id' | 'id'> & { id?: string }
  ) => Promise<WorkoutRoutine>;
  deleteRoutine: (id: string) => Promise<void>;
  addWorkout: (payload: Omit<WorkoutSession, 'id' | 'user_id'>) => Promise<WorkoutSession>;
  deleteWorkout: (id: string) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

const THEME_KEY = 'macrotrack_theme';

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const mode = getBackendMode();
  const [session, setSession] = useState<AuthSession | null>(() => loadStoredSession());
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [meals, setMeals] = useState<MealEntry[]>([]);
  const [measurements, setMeasurements] = useState<MeasurementEntry[]>([]);
  const [customFoods, setCustomFoods] = useState<CustomFood[]>([]);
  const [routines, setRoutines] = useState<WorkoutRoutine[]>([]);
  const [workouts, setWorkouts] = useState<WorkoutSession[]>([]);
  const [loading, setLoading] = useState<boolean>(Boolean(loadStoredSession()));
  const [syncing, setSyncing] = useState<boolean>(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'light' ? 'light' : 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.add('light');
    } else {
      root.classList.remove('light');
    }
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const showToast = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'info') => {
      const id = Date.now();
      setToast({ id, text, tone });
      window.setTimeout(() => {
        setToast((curr) => (curr?.id === id ? null : curr));
      }, 3200);
    },
    []
  );

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const loadBootstrap = useCallback(
    async (activeSession: AuthSession) => {
      setLoading(true);
      try {
        const data = await api.getBootstrap(activeSession.token);
        setProfile(data.profile);
        setMeals(data.meals);
        setMeasurements(data.measurements);
        setCustomFoods(data.customFoods);
        setRoutines(data.routines ?? []);
        setWorkouts(data.workouts ?? []);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Error cargando tus datos';
        showToast(msg, 'error');
        saveStoredSession(null);
        setSession(null);
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    if (session) {
      void loadBootstrap(session);
    } else {
      setLoading(false);
    }
  }, [session, loadBootstrap]);

  const login = useCallback(
    async (username: string, password: string) => {
      const newSession = await api.login(username, password);
      saveStoredSession(newSession);
      setSession(newSession);
      showToast(`¡Hola, ${newSession.nombre}!`, 'success');
    },
    [showToast]
  );

  const logout = useCallback(async () => {
    if (session) {
      try {
        await api.logout(session.token);
      } catch {
        // Ignorar errores de red al cerrar sesión
      }
    }
    saveStoredSession(null);
    setSession(null);
    setProfile(null);
    setMeals([]);
    setMeasurements([]);
    setCustomFoods([]);
    setRoutines([]);
    setWorkouts([]);
  }, [session]);

  const refreshData = useCallback(async () => {
    if (!session) return;
    setSyncing(true);
    try {
      const data = await api.getBootstrap(session.token);
      setProfile(data.profile);
      setMeals(data.meals);
      setMeasurements(data.measurements);
      setCustomFoods(data.customFoods);
      setRoutines(data.routines ?? []);
      setWorkouts(data.workouts ?? []);
      showToast('Datos sincronizados', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al sincronizar', 'error');
    } finally {
      setSyncing(false);
    }
  }, [session, showToast]);

  const updateProfile = useCallback(
    async (patch: Partial<UserProfile>) => {
      if (!session || !profile) return;
      const previous = profile;
      setProfile({ ...profile, ...patch });
      setSyncing(true);
      try {
        const saved = await api.updateProfile(session.token, patch);
        setProfile(saved);
        showToast('Perfil y metas actualizados', 'success');
      } catch (err) {
        setProfile(previous);
        showToast(err instanceof Error ? err.message : 'Error al guardar perfil', 'error');
        throw err;
      } finally {
        setSyncing(false);
      }
    },
    [session, profile, showToast]
  );

  const addMeal = useCallback(
    async (payload: Omit<MealEntry, 'id' | 'user_id'>) => {
      if (!session) return;
      const tempId = `temp-${Date.now()}`;
      const optimistic: MealEntry = {
        ...payload,
        id: tempId,
        user_id: session.user_id,
      };
      setMeals((prev) => [...prev, optimistic]);
      setSyncing(true);
      try {
        const created = await api.addMeal(session.token, payload);
        setMeals((prev) => prev.map((m) => (m.id === tempId ? created : m)));
        showToast('Comida registrada', 'success');
      } catch (err) {
        setMeals((prev) => prev.filter((m) => m.id !== tempId));
        showToast(err instanceof Error ? err.message : 'Error al guardar comida', 'error');
        throw err;
      } finally {
        setSyncing(false);
      }
    },
    [session, showToast]
  );

  const updateMeal = useCallback(
    async (id: string, patch: Partial<MealEntry>) => {
      if (!session) return;
      const prevMeals = meals;
      setMeals((curr) => curr.map((m) => (m.id === id ? { ...m, ...patch } : m)));
      setSyncing(true);
      try {
        const updated = await api.updateMeal(session.token, id, patch);
        setMeals((curr) => curr.map((m) => (m.id === id ? updated : m)));
        showToast('Comida actualizada', 'success');
      } catch (err) {
        setMeals(prevMeals);
        showToast(err instanceof Error ? err.message : 'Error al actualizar comida', 'error');
      } finally {
        setSyncing(false);
      }
    },
    [session, meals, showToast]
  );

  const deleteMeal = useCallback(
    async (id: string) => {
      if (!session) return;
      const prevMeals = meals;
      setMeals((curr) => curr.filter((m) => m.id !== id));
      setSyncing(true);
      try {
        await api.deleteMeal(session.token, id);
        showToast('Registro eliminado', 'info');
      } catch (err) {
        setMeals(prevMeals);
        showToast(err instanceof Error ? err.message : 'Error al eliminar comida', 'error');
      } finally {
        setSyncing(false);
      }
    },
    [session, meals, showToast]
  );

  const addMeasurement = useCallback(
    async (payload: {
      fecha: string;
      peso_kg: number;
      grasa_pct?: number | null;
      notas?: string;
    }) => {
      if (!session) return;
      setSyncing(true);
      try {
        const created = await api.addMeasurement(session.token, payload);
        setMeasurements((prev) =>
          [...prev, created].sort((a, b) => a.fecha.localeCompare(b.fecha))
        );
        showToast('Medición guardada', 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Error al guardar medición', 'error');
        throw err;
      } finally {
        setSyncing(false);
      }
    },
    [session, showToast]
  );

  const deleteMeasurement = useCallback(
    async (id: string) => {
      if (!session) return;
      const prev = measurements;
      setMeasurements((curr) => curr.filter((m) => m.id !== id));
      setSyncing(true);
      try {
        await api.deleteMeasurement(session.token, id);
        showToast('Medición eliminada', 'info');
      } catch (err) {
        setMeasurements(prev);
        showToast(err instanceof Error ? err.message : 'Error al eliminar medición', 'error');
      } finally {
        setSyncing(false);
      }
    },
    [session, measurements, showToast]
  );

  const addCustomFood = useCallback(
    async (payload: Omit<CustomFood, 'id' | 'user_id'>): Promise<CustomFood> => {
      if (!session) throw new Error('Sin sesión');
      setSyncing(true);
      try {
        const created = await api.addCustomFood(session.token, payload);
        setCustomFoods((prev) => [...prev, created]);
        showToast('Alimento guardado', 'success');
        return created;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Error al guardar alimento', 'error');
        throw err;
      } finally {
        setSyncing(false);
      }
    },
    [session, showToast]
  );

  const deleteCustomFood = useCallback(
    async (id: string) => {
      if (!session) return;
      const prev = customFoods;
      setCustomFoods((curr) => curr.filter((f) => f.id !== id));
      setSyncing(true);
      try {
        await api.deleteCustomFood(session.token, id);
        showToast('Alimento eliminado', 'info');
      } catch (err) {
        setCustomFoods(prev);
        showToast(err instanceof Error ? err.message : 'Error al eliminar alimento', 'error');
      } finally {
        setSyncing(false);
      }
    },
    [session, customFoods, showToast]
  );

  const saveRoutine = useCallback(
    async (
      payload: Omit<WorkoutRoutine, 'user_id' | 'id'> & { id?: string }
    ): Promise<WorkoutRoutine> => {
      if (!session) throw new Error('Sin sesión');
      setSyncing(true);
      try {
        const saved = await api.saveRoutine(session.token, payload);
        setRoutines((prev) => {
          const exists = prev.some((r) => r.id === saved.id);
          return exists ? prev.map((r) => (r.id === saved.id ? saved : r)) : [...prev, saved];
        });
        showToast('Rutina guardada', 'success');
        return saved;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Error al guardar rutina', 'error');
        throw err;
      } finally {
        setSyncing(false);
      }
    },
    [session, showToast]
  );

  const deleteRoutine = useCallback(
    async (id: string) => {
      if (!session) return;
      const prev = routines;
      setRoutines((curr) => curr.filter((r) => r.id !== id));
      setSyncing(true);
      try {
        await api.deleteRoutine(session.token, id);
        showToast('Rutina eliminada', 'info');
      } catch (err) {
        setRoutines(prev);
        showToast(err instanceof Error ? err.message : 'Error al eliminar rutina', 'error');
      } finally {
        setSyncing(false);
      }
    },
    [session, routines, showToast]
  );

  const addWorkout = useCallback(
    async (payload: Omit<WorkoutSession, 'id' | 'user_id'>): Promise<WorkoutSession> => {
      if (!session) throw new Error('Sin sesión');
      setSyncing(true);
      try {
        const created = await api.addWorkout(session.token, payload);
        setWorkouts((prev) =>
          [...prev, created].sort((a, b) => b.fecha.localeCompare(a.fecha))
        );
        showToast('Entrenamiento guardado', 'success');
        return created;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Error al guardar entrenamiento', 'error');
        throw err;
      } finally {
        setSyncing(false);
      }
    },
    [session, showToast]
  );

  const deleteWorkout = useCallback(
    async (id: string) => {
      if (!session) return;
      const prev = workouts;
      setWorkouts((curr) => curr.filter((w) => w.id !== id));
      setSyncing(true);
      try {
        await api.deleteWorkout(session.token, id);
        showToast('Entrenamiento eliminado', 'info');
      } catch (err) {
        setWorkouts(prev);
        showToast(err instanceof Error ? err.message : 'Error al eliminar entrenamiento', 'error');
      } finally {
        setSyncing(false);
      }
    },
    [session, workouts, showToast]
  );

  const latestMeasurement = useMemo(
    () => getLatestMeasurement(measurements),
    [measurements]
  );

  const targets = useMemo(() => {
    if (!profile) return null;
    return calcNutritionTargets(
      profile,
      latestMeasurement?.peso_kg,
      latestMeasurement?.grasa_pct
    );
  }, [profile, latestMeasurement]);

  const value: AppContextValue = {
    session,
    mode,
    profile,
    meals,
    measurements,
    customFoods,
    routines,
    workouts,
    targets,
    latestMeasurement,
    loading,
    syncing,
    theme,
    toast,
    showToast,
    toggleTheme,
    login,
    logout,
    refreshData,
    updateProfile,
    addMeal,
    updateMeal,
    deleteMeal,
    addMeasurement,
    deleteMeasurement,
    addCustomFood,
    deleteCustomFood,
    saveRoutine,
    deleteRoutine,
    addWorkout,
    deleteWorkout,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp debe usarse dentro de AppProvider');
  return ctx;
}
