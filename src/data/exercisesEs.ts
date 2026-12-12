import type { MuscleGroup } from '../types';

export interface ExerciseCatalogItem {
  id: string;
  nombre: string;
  grupo: MuscleGroup;
  series_default: number;
  reps_default: string;
  descanso_default_seg: number;
}

export const MUSCLE_GROUPS: MuscleGroup[] = [
  'Pecho',
  'Espalda',
  'Piernas',
  'Hombros',
  'Brazos',
  'Core',
];

export const EXERCISES_ES: ExerciseCatalogItem[] = [
  // PECHO
  { id: 'ex-press-banca', nombre: 'Press banca plano con barra', grupo: 'Pecho', series_default: 4, reps_default: '8', descanso_default_seg: 120 },
  { id: 'ex-press-inclinado-manc', nombre: 'Press inclinado con mancuernas', grupo: 'Pecho', series_default: 4, reps_default: '10', descanso_default_seg: 90 },
  { id: 'ex-press-inclinado-barra', nombre: 'Press inclinado con barra', grupo: 'Pecho', series_default: 3, reps_default: '8', descanso_default_seg: 120 },
  { id: 'ex-aperturas-polea', nombre: 'Cruces en polea (cables)', grupo: 'Pecho', series_default: 3, reps_default: '12', descanso_default_seg: 60 },
  { id: 'ex-aperturas-maquina', nombre: 'Peck deck / Aperturas en máquina', grupo: 'Pecho', series_default: 3, reps_default: '12', descanso_default_seg: 60 },
  { id: 'ex-fondos-pecho', nombre: 'Fondos en paralelas', grupo: 'Pecho', series_default: 3, reps_default: '10', descanso_default_seg: 90 },
  { id: 'ex-flexiones', nombre: 'Flexiones de pecho', grupo: 'Pecho', series_default: 3, reps_default: '15', descanso_default_seg: 60 },

  // ESPALDA
  { id: 'ex-dominadas', nombre: 'Dominadas pronas / lastradas', grupo: 'Espalda', series_default: 4, reps_default: '8', descanso_default_seg: 120 },
  { id: 'ex-jalon-pecho', nombre: 'Jalón al pecho en polea', grupo: 'Espalda', series_default: 4, reps_default: '10', descanso_default_seg: 90 },
  { id: 'ex-remo-barra', nombre: 'Remo con barra', grupo: 'Espalda', series_default: 4, reps_default: '8', descanso_default_seg: 120 },
  { id: 'ex-remo-mancuerna', nombre: 'Remo a una mano con mancuerna', grupo: 'Espalda', series_default: 3, reps_default: '10', descanso_default_seg: 90 },
  { id: 'ex-remo-polea', nombre: 'Remo sentado en polea baja', grupo: 'Espalda', series_default: 3, reps_default: '12', descanso_default_seg: 75 },
  { id: 'ex-pullover-polea', nombre: 'Pull-over en polea alta', grupo: 'Espalda', series_default: 3, reps_default: '12', descanso_default_seg: 60 },
  { id: 'ex-facepull', nombre: 'Face pull en polea', grupo: 'Espalda', series_default: 3, reps_default: '15', descanso_default_seg: 60 },

  // PIERNAS
  { id: 'ex-sentadilla-libre', nombre: 'Sentadilla libre con barra', grupo: 'Piernas', series_default: 4, reps_default: '6', descanso_default_seg: 150 },
  { id: 'ex-prensa', nombre: 'Prensa de piernas 45°', grupo: 'Piernas', series_default: 4, reps_default: '10', descanso_default_seg: 120 },
  { id: 'ex-peso-muerto-rumano', nombre: 'Peso muerto rumano (RDL)', grupo: 'Piernas', series_default: 4, reps_default: '8', descanso_default_seg: 120 },
  { id: 'ex-sentadilla-bulgara', nombre: 'Zancada / Sentadilla búlgara', grupo: 'Piernas', series_default: 3, reps_default: '10', descanso_default_seg: 90 },
  { id: 'ex-hip-thrust', nombre: 'Hip thrust con barra', grupo: 'Piernas', series_default: 4, reps_default: '10', descanso_default_seg: 90 },
  { id: 'ex-ext-cuadriceps', nombre: 'Extensión de cuádriceps en máquina', grupo: 'Piernas', series_default: 3, reps_default: '12', descanso_default_seg: 60 },
  { id: 'ex-curl-femoral', nombre: 'Curl femoral tumbado / sentado', grupo: 'Piernas', series_default: 3, reps_default: '12', descanso_default_seg: 60 },
  { id: 'ex-gemelos', nombre: 'Elevación de talones (gemelos)', grupo: 'Piernas', series_default: 4, reps_default: '15', descanso_default_seg: 45 },

  // HOMBROS
  { id: 'ex-press-militar', nombre: 'Press militar con barra', grupo: 'Hombros', series_default: 4, reps_default: '8', descanso_default_seg: 120 },
  { id: 'ex-press-hombro-manc', nombre: 'Press de hombros con mancuernas', grupo: 'Hombros', series_default: 3, reps_default: '10', descanso_default_seg: 90 },
  { id: 'ex-elevaciones-lat', nombre: 'Elevaciones laterales con mancuernas', grupo: 'Hombros', series_default: 4, reps_default: '15', descanso_default_seg: 60 },
  { id: 'ex-elevaciones-lat-polea', nombre: 'Elevaciones laterales en polea', grupo: 'Hombros', series_default: 3, reps_default: '15', descanso_default_seg: 60 },
  { id: 'ex-pajaros', nombre: 'Pájaros / Deltoide posterior en máquina', grupo: 'Hombros', series_default: 3, reps_default: '15', descanso_default_seg: 60 },

  // BRAZOS
  { id: 'ex-curl-barra', nombre: 'Curl de bíceps con barra Z', grupo: 'Brazos', series_default: 3, reps_default: '10', descanso_default_seg: 60 },
  { id: 'ex-curl-inclinado', nombre: 'Curl inclinado con mancuernas', grupo: 'Brazos', series_default: 3, reps_default: '12', descanso_default_seg: 60 },
  { id: 'ex-curl-martillo', nombre: 'Curl martillo con mancuernas', grupo: 'Brazos', series_default: 3, reps_default: '12', descanso_default_seg: 60 },
  { id: 'ex-ext-triceps-polea', nombre: 'Extensión de tríceps en polea (cuerda)', grupo: 'Brazos', series_default: 3, reps_default: '12', descanso_default_seg: 60 },
  { id: 'ex-press-frances', nombre: 'Press francés con barra Z', grupo: 'Brazos', series_default: 3, reps_default: '10', descanso_default_seg: 75 },
  { id: 'ex-ext-triceps-katana', nombre: 'Extensión de tríceps sobre cabeza en polea', grupo: 'Brazos', series_default: 3, reps_default: '12', descanso_default_seg: 60 },

  // CORE
  { id: 'ex-crunch-polea', nombre: 'Crunch abdominal en polea alta', grupo: 'Core', series_default: 3, reps_default: '15', descanso_default_seg: 60 },
  { id: 'ex-elevacion-piernas', nombre: 'Elevación de piernas colgado', grupo: 'Core', series_default: 3, reps_default: '12', descanso_default_seg: 60 },
  { id: 'ex-plancha', nombre: 'Plancha abdominal isométrica', grupo: 'Core', series_default: 3, reps_default: '45s', descanso_default_seg: 45 },
  { id: 'ex-rueda-ab', nombre: 'Rueda abdominal (Ab wheel)', grupo: 'Core', series_default: 3, reps_default: '12', descanso_default_seg: 60 },
];

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function searchExercises(
  query: string,
  group?: MuscleGroup | 'Todos'
): ExerciseCatalogItem[] {
  const q = normalize(query);
  return EXERCISES_ES.filter((item) => {
    if (group && group !== 'Todos' && item.grupo !== group) return false;
    if (!q) return true;
    return normalize(item.nombre).includes(q) || normalize(item.grupo).includes(q);
  });
}
