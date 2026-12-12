import type {
  AuthSession,
  BackendMode,
  BootstrapData,
  CustomFood,
  MealEntry,
  MeasurementEntry,
  UserProfile,
  WorkoutRoutine,
  WorkoutSession,
} from '../types';
import { mockBackend } from './mockBackend';

const SESSION_STORAGE_KEY = 'macrotrack_session_v1';

/**
 * Backend centralizado del administrador: la URL del Google Apps Script
 * se define exclusivamente por variable de entorno (VITE_APPS_SCRIPT_URL)
 * en tiempo de compilación/despliegue, sin exponerse ni editarse en la app.
 */
function getConfiguredApiUrl(): string {
  const envUrl = import.meta.env.VITE_APPS_SCRIPT_URL as string | undefined;
  return envUrl ? envUrl.trim() : '';
}

export function getBackendMode(): BackendMode {
  return getConfiguredApiUrl() ? 'sheets' : 'demo';
}

export function loadStoredSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AuthSession) : null;
  } catch {
    return null;
  }
}

export function saveStoredSession(session: AuthSession | null): void {
  if (session) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } else {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  }
}

interface AppsScriptResponse<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

/**
 * Envía peticiones POST a Google Apps Script usando text/plain;charset=utf-8
 * para evitar errores CORS preflight (OPTIONS) en navegadores móviles y desktop.
 */
async function callAppsScript<T>(
  action: string,
  token: string | undefined,
  payload: unknown = {}
): Promise<T> {
  const url = getConfiguredApiUrl();
  if (!url) {
    throw new Error('Servicio de base de datos no configurado.');
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    redirect: 'follow',
    body: JSON.stringify({ action, token: token ?? '', payload }),
  });

  if (!response.ok) {
    throw new Error(`Error de red (${response.status}) al sincronizar datos.`);
  }

  const json = (await response.json()) as AppsScriptResponse<T>;
  if (!json.ok) {
    throw new Error(json.error || 'Error en el servidor.');
  }
  return json.data as T;
}

export const api = {
  async login(username: string, password: string): Promise<AuthSession> {
    if (getBackendMode() === 'demo') {
      return mockBackend.login(username, password);
    }
    return callAppsScript<AuthSession>('login', undefined, { username, password });
  },

  async logout(token: string): Promise<void> {
    if (getBackendMode() === 'demo') {
      return mockBackend.logout(token);
    }
    await callAppsScript<null>('logout', token, {});
  },

  async getBootstrap(token: string): Promise<BootstrapData> {
    if (getBackendMode() === 'demo') {
      return mockBackend.getBootstrap(token);
    }
    return callAppsScript<BootstrapData>('getBootstrap', token, {});
  },

  async updateProfile(token: string, patch: Partial<UserProfile>): Promise<UserProfile> {
    if (getBackendMode() === 'demo') {
      return mockBackend.updateProfile(token, patch);
    }
    return callAppsScript<UserProfile>('updateProfile', token, patch);
  },

  async addMeal(
    token: string,
    payload: Omit<MealEntry, 'id' | 'user_id'>
  ): Promise<MealEntry> {
    if (getBackendMode() === 'demo') {
      return mockBackend.addMeal(token, payload);
    }
    return callAppsScript<MealEntry>('addMeal', token, payload);
  },

  async updateMeal(
    token: string,
    id: string,
    patch: Partial<MealEntry>
  ): Promise<MealEntry> {
    if (getBackendMode() === 'demo') {
      return mockBackend.updateMeal(token, id, patch);
    }
    return callAppsScript<MealEntry>('updateMeal', token, { id, ...patch });
  },

  async deleteMeal(token: string, id: string): Promise<void> {
    if (getBackendMode() === 'demo') {
      return mockBackend.deleteMeal(token, id);
    }
    await callAppsScript<null>('deleteMeal', token, { id });
  },

  async addMeasurement(
    token: string,
    payload: { fecha: string; peso_kg: number; grasa_pct?: number | null; notas?: string }
  ): Promise<MeasurementEntry> {
    if (getBackendMode() === 'demo') {
      return mockBackend.addMeasurement(token, payload);
    }
    return callAppsScript<MeasurementEntry>('addMeasurement', token, payload);
  },

  async deleteMeasurement(token: string, id: string): Promise<void> {
    if (getBackendMode() === 'demo') {
      return mockBackend.deleteMeasurement(token, id);
    }
    await callAppsScript<null>('deleteMeasurement', token, { id });
  },

  async addCustomFood(
    token: string,
    payload: Omit<CustomFood, 'id' | 'user_id'>
  ): Promise<CustomFood> {
    if (getBackendMode() === 'demo') {
      return mockBackend.addCustomFood(token, payload);
    }
    return callAppsScript<CustomFood>('addCustomFood', token, payload);
  },

  async deleteCustomFood(token: string, id: string): Promise<void> {
    if (getBackendMode() === 'demo') {
      return mockBackend.deleteCustomFood(token, id);
    }
    await callAppsScript<null>('deleteCustomFood', token, { id });
  },

  async saveRoutine(
    token: string,
    payload: Omit<WorkoutRoutine, 'user_id' | 'id'> & { id?: string }
  ): Promise<WorkoutRoutine> {
    if (getBackendMode() === 'demo') {
      return mockBackend.saveRoutine(token, payload);
    }
    return callAppsScript<WorkoutRoutine>('saveRoutine', token, payload);
  },

  async deleteRoutine(token: string, id: string): Promise<void> {
    if (getBackendMode() === 'demo') {
      return mockBackend.deleteRoutine(token, id);
    }
    await callAppsScript<null>('deleteRoutine', token, { id });
  },

  async addWorkout(
    token: string,
    payload: Omit<WorkoutSession, 'id' | 'user_id'>
  ): Promise<WorkoutSession> {
    if (getBackendMode() === 'demo') {
      return mockBackend.addWorkout(token, payload);
    }
    return callAppsScript<WorkoutSession>('addWorkout', token, payload);
  },

  async deleteWorkout(token: string, id: string): Promise<void> {
    if (getBackendMode() === 'demo') {
      return mockBackend.deleteWorkout(token, id);
    }
    await callAppsScript<null>('deleteWorkout', token, { id });
  },
};
