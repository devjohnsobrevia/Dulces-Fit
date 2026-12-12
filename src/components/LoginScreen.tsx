import React, { useState } from 'react';
import { useApp } from '../context/AppContext';

export const LoginScreen: React.FC = () => {
  const { login, mode } = useApp();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!username.trim() || !password) {
      setError('Ingresa tu usuario y contraseña/PIN.');
      return;
    }
    setSubmitting(true);
    try {
      await login(username.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar sesión.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoQuickLogin = async (demoUser: string) => {
    setError(null);
    setSubmitting(true);
    try {
      await login(demoUser, '1234');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error iniciando demo.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-surface text-on-surface flex flex-col justify-center max-w-md mx-auto px-4 py-8 gap-6">
      {/* Brand Header — DulceFit Stitch */}
      <header className="flex flex-col items-start gap-2">
        <div className="flex items-center justify-between w-full">
          <div className="w-11 h-11 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center">
            <span className="material-symbols-outlined ms-fill text-[24px]" aria-hidden="true">
              bolt
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-high text-on-surface border border-outline-variant px-3 py-1 font-mono text-[11px] font-medium">
            <span className="w-2 h-2 rounded-full bg-primary-container" />
            Grupo privado · Máx. 6
          </span>
        </div>

        <div className="flex flex-col gap-1 mt-1">
          <h1 className="font-headline text-[32px] leading-[36px] tracking-[-0.75px] font-bold text-on-surface">
            DulceFit
          </h1>
          <p className="font-body text-sm text-on-surface-variant text-pretty">
            Control de macros, fuerza y composición corporal sin distracciones.
          </p>
        </div>
      </header>

      {/* Centered Auth Card — card-elevated */}
      <main className="w-full rounded-2xl bg-surface-container-low border border-outline-variant p-6 flex flex-col gap-5">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="login-username" className="font-body text-sm font-semibold text-on-surface">
              Usuario
            </label>
            <input
              id="login-username"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="tu usuario"
              className="w-full rounded-xl bg-surface-container border border-outline-variant text-on-surface placeholder:text-on-surface-variant/60 px-4 py-2.5 min-h-[44px] text-sm focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="login-password" className="font-body text-sm font-semibold text-on-surface">
                Contraseña o PIN
              </label>
              <span className="font-mono text-[11px] text-on-surface-variant">Acceso privado</span>
            </div>
            <div className="relative flex items-center">
              <input
                id="login-password"
                type={showPass ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                className="w-full rounded-xl bg-surface-container border border-outline-variant text-on-surface placeholder:text-on-surface-variant/60 pl-4 pr-12 py-2.5 min-h-[44px] text-sm focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                aria-label={showPass ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                className="absolute right-2 inline-flex items-center justify-center w-8 h-8 rounded-full text-on-surface-variant hover:text-on-surface transition-colors duration-100 ease-out"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  {showPass ? 'visibility_off' : 'visibility'}
                </span>
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-error-container/40 border border-error/40 text-error text-xs px-3.5 py-2.5">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full mt-1 inline-flex items-center justify-center rounded-full bg-primary-container text-on-primary-container px-6 py-2.5 min-h-[44px] text-sm font-semibold transition-colors duration-100 ease-out hover:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container active:scale-[0.98] disabled:opacity-60"
          >
            {submitting ? 'Ingresando...' : 'Iniciar sesión'}
          </button>
        </form>

        {/* Acceso rápido de prueba únicamente cuando no hay VITE_APPS_SCRIPT_URL configurado */}
        {mode === 'demo' && (
          <>
            <div className="flex items-center gap-2">
              <span className="flex-1 h-px bg-outline-variant" />
              <span className="text-[11px] font-semibold text-on-surface-variant">
                acceso de prueba local (PIN 1234)
              </span>
              <span className="flex-1 h-px bg-outline-variant" />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleDemoQuickLogin('demo')}
                className="inline-flex flex-col items-center justify-center rounded-full bg-surface-container-high text-on-surface border border-outline-variant px-4 py-2 min-h-[44px] transition-colors duration-100 ease-out hover:bg-surface-container-highest active:scale-[0.98]"
              >
                <span className="text-xs font-semibold">Martín (demo)</span>
                <span className="font-mono text-[10px] text-on-surface-variant">Recomposición</span>
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleDemoQuickLogin('amigo2')}
                className="inline-flex flex-col items-center justify-center rounded-full bg-surface-container-high text-on-surface border border-outline-variant px-4 py-2 min-h-[44px] transition-colors duration-100 ease-out hover:bg-surface-container-highest active:scale-[0.98]"
              >
                <span className="text-xs font-semibold">Camila (amigo2)</span>
                <span className="font-mono text-[10px] text-on-surface-variant">Definición</span>
              </button>
            </div>
          </>
        )}
      </main>

      <footer className="text-center">
        <span className="text-[11px] text-on-surface-variant">
          Acceso privado solo para miembros autorizados
        </span>
      </footer>
    </div>
  );
};
