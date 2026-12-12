import React from 'react';
import { useApp } from '../context/AppContext';

export type NavTab = 'hoy' | 'entreno' | 'semana' | 'progreso' | 'perfil';

interface LayoutProps {
  activeTab: NavTab;
  onChangeTab: (tab: NavTab) => void;
  onOpenAddMeal: () => void;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({
  activeTab,
  onChangeTab,
  onOpenAddMeal,
  children,
}) => {
  const { profile, syncing, refreshData, toast } = useApp();

  return (
    <div className="min-h-dvh bg-surface text-on-surface flex flex-col max-w-md mx-auto relative">
      {/* Compact Laboratory Top Bar — sin exposición de backend */}
      <div className="px-4 pt-safe pt-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined ms-fill text-[16px]" aria-hidden="true">
              bolt
            </span>
          </div>
          <span className="font-headline text-sm font-bold tracking-tight">DulceFit</span>
          <span className="inline-flex items-center rounded-full bg-surface-container-high border border-outline-variant px-2.5 py-0.5 font-body text-[11px] font-semibold text-on-surface-variant truncate">
            {profile?.nombre || 'Atleta'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {activeTab !== 'hoy' && activeTab !== 'entreno' && (
            <button
              type="button"
              onClick={onOpenAddMeal}
              aria-label="Registrar comida"
              className="inline-flex items-center justify-center rounded-full bg-primary-container text-on-primary-container w-9 h-9 transition-colors duration-100 hover:bg-primary active:scale-[0.96]"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                add
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void refreshData()}
            disabled={syncing}
            aria-label="Sincronizar datos"
            className="inline-flex items-center justify-center rounded-full bg-surface-container text-on-surface border border-outline-variant w-9 h-9 transition-colors duration-100 hover:bg-surface-container-high active:scale-[0.96]"
          >
            <span
              className={`material-symbols-outlined text-[18px] ${
                syncing ? 'animate-spin text-primary-container' : ''
              }`}
              aria-hidden="true"
            >
              sync
            </span>
          </button>
        </div>
      </div>

      {/* Floating Toast */}
      {toast && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 w-[90%] max-w-[400px] pointer-events-none">
          <div
            className={`px-4 py-2.5 rounded-full text-xs font-semibold border text-center ${
              toast.tone === 'error'
                ? 'bg-error-container border-error/50 text-on-error-container'
                : toast.tone === 'success'
                  ? 'bg-surface-container-high border-primary-container/60 text-primary-container'
                  : 'bg-surface-container-high border-outline-variant text-on-surface'
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 px-4 pt-3 pb-24">{children}</main>

      {/* Bottom Navigation Bar — 5 tabs DulceFit */}
      <nav
        aria-label="Navegación principal"
        className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-surface-container-low border-t border-outline-variant px-2 pt-2 pb-safe z-20"
      >
        <div role="tablist" aria-label="Secciones principales" className="grid grid-cols-5 gap-0.5">
          <NavButton
            active={activeTab === 'hoy'}
            onClick={() => onChangeTab('hoy')}
            icon="today"
            label="Hoy"
          />
          <NavButton
            active={activeTab === 'entreno'}
            onClick={() => onChangeTab('entreno')}
            icon="fitness_center"
            label="Entreno"
          />
          <NavButton
            active={activeTab === 'semana'}
            onClick={() => onChangeTab('semana')}
            icon="bar_chart"
            label="Semana"
          />
          <NavButton
            active={activeTab === 'progreso'}
            onClick={() => onChangeTab('progreso')}
            icon="monitoring"
            label="Progreso"
          />
          <NavButton
            active={activeTab === 'perfil'}
            onClick={() => onChangeTab('perfil')}
            icon="person"
            label="Perfil"
          />
        </div>
      </nav>
    </div>
  );
};

interface NavButtonProps {
  active: boolean;
  onClick: () => void;
  icon: string;
  label: string;
}

const NavButton: React.FC<NavButtonProps> = ({ active, onClick, icon, label }) => (
  <button
    role="tab"
    aria-selected={active}
    type="button"
    onClick={onClick}
    className={`flex flex-col items-center justify-center gap-1 py-1 px-1 transition-colors duration-100 ease-out ${
      active
        ? 'text-primary-container'
        : 'text-on-surface-variant hover:text-on-surface'
    }`}
  >
    <span
      className={`material-symbols-outlined text-[21px] ${active ? 'ms-fill' : ''}`}
      aria-hidden="true"
    >
      {icon}
    </span>
    <span className="font-body text-[10px] font-semibold tracking-[0.2px] leading-none">
      {label}
    </span>
  </button>
);
