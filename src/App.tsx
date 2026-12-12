import React, { useCallback, useState } from 'react';
import { AddMealModal } from './components/AddMealModal';
import { Layout, type NavTab } from './components/Layout';
import { LoginScreen } from './components/LoginScreen';
import { ProfileView } from './components/ProfileView';
import { ProgressView } from './components/ProgressView';
import { TodayView, type MealModalTab } from './components/TodayView';
import { WeeklyView } from './components/WeeklyView';
import { WorkoutView } from './components/WorkoutView';
import { AppProvider, useApp } from './context/AppContext';
import type { MealSlot } from './types';
import { toISODate } from './utils/nutrition';

const AppShell: React.FC = () => {
  const { session, loading } = useApp();
  const [activeTab, setActiveTab] = useState<NavTab>('hoy');
  const [selectedDate, setSelectedDate] = useState<string>(() => toISODate());
  const [mealModalOpen, setMealModalOpen] = useState(false);
  const [mealModalSlot, setMealModalSlot] = useState<MealSlot>('almuerzo');
  const [mealModalTab, setMealModalTab] = useState<MealModalTab>('catalogo');
  const [pendingRoutineId, setPendingRoutineId] = useState<string | null>(null);

  const handleOpenAddMeal = (slot?: MealSlot, initialTab: MealModalTab = 'catalogo') => {
    if (slot) {
      setMealModalSlot(slot);
    } else {
      const hour = new Date().getHours();
      setMealModalSlot(
        hour < 11 ? 'desayuno' : hour < 16 ? 'almuerzo' : hour < 20 ? 'snack' : 'cena'
      );
    }
    setMealModalTab(initialTab);
    setMealModalOpen(true);
  };

  const handleStartRoutine = useCallback((routineId?: string) => {
    setPendingRoutineId(routineId ?? null);
    setActiveTab('entreno');
  }, []);

  const handleConsumedPendingRoutine = useCallback(() => {
    setPendingRoutineId(null);
  }, []);

  if (loading) {
    return (
      <div className="min-h-dvh bg-surface flex flex-col items-center justify-center gap-3 text-sm text-on-surface-variant">
        <div className="w-10 h-10 rounded-full border-4 border-primary-container/25 border-t-primary-container animate-spin" />
        <span className="font-mono text-xs">Cargando DulceFit...</span>
      </div>
    );
  }

  if (!session) {
    return <LoginScreen />;
  }

  return (
    <>
      <Layout
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        onOpenAddMeal={() => handleOpenAddMeal()}
      >
        {activeTab === 'hoy' && (
          <TodayView
            selectedDate={selectedDate}
            onChangeDate={setSelectedDate}
            onOpenAddMeal={handleOpenAddMeal}
            onStartRoutine={handleStartRoutine}
          />
        )}
        {activeTab === 'entreno' && (
          <WorkoutView
            pendingRoutineId={pendingRoutineId}
            onConsumedPendingRoutine={handleConsumedPendingRoutine}
          />
        )}
        {activeTab === 'semana' && <WeeklyView />}
        {activeTab === 'progreso' && <ProgressView />}
        {activeTab === 'perfil' && <ProfileView />}
      </Layout>

      <AddMealModal
        isOpen={mealModalOpen}
        fecha={selectedDate}
        initialSlot={mealModalSlot}
        initialTab={mealModalTab}
        onClose={() => setMealModalOpen(false)}
      />
    </>
  );
};

export function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}

export default App;
