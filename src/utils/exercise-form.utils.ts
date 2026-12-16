import {
  CreateExercisePayload,
  CreateSettingPayload,
  ExerciseType,
} from "@/types/exercise.types";
import {
  MAX_REPS,
  MAX_WEIGHT,
  parseDurationInput,
  parseIntStrict,
  parseWeight,
  sanitizeDurationInput,
} from "@/utils/format.utils";

/** Réglages machine proposés à la création (valeur entière de 0 à `MACHINE_SETTING_MAX`). */
export const MACHINE_SETTINGS = [
  "Réglage Poulie",
  "Réglage Banc",
  "Réglage Dossier",
  "Réglage Thoracique",
  "Réglage Assise",
] as const;

/** Cran maximum par réglage : les poulies réglables vont jusqu'à ~25 positions, les bancs/sièges ~12. */
export const MACHINE_SETTING_MAX: Record<
  (typeof MACHINE_SETTINGS)[number],
  number
> = {
  "Réglage Poulie": 30,
  "Réglage Banc": 12,
  "Réglage Dossier": 12,
  "Réglage Thoracique": 12,
  "Réglage Assise": 12,
};

export const GRIP_SETTING_NAME = "Réglage Prise";
export const MAX_SUPERSETS = 5;
export const MAX_SET_COUNT = 50;
/** Exercice en durée (cardio : 100 pompes en 100 séries…) ; limite de l'API. */
export const MAX_DURATION_SET_COUNT = 999;

export const maxSetCount = (type: ExerciseType): number =>
  type === "duration" ? MAX_DURATION_SET_COUNT : MAX_SET_COUNT;
/** Temps de repos : 60:00 maximum (limite de l'API). */
export const MAX_REST_SECONDS = 3600;

/** Saisie `m:ss` du temps de repos → secondes ; `null` si vide (pas de minuteur), message si invalide. */
export const parseRestInput = (
  raw: string,
):
  | { value: number | null; error?: undefined }
  | { value?: undefined; error: string } => {
  if (!raw.trim()) return { value: null };
  const seconds = parseDurationInput(raw);
  if (seconds === null || seconds < 1 || seconds > MAX_REST_SECONDS) {
    return { error: "Temps de repos invalide (0:01 à 60:00)" };
  }
  return { value: seconds };
};

export interface SupersetDraft {
  name: string;
  weight: string;
  reps: string;
  /** Édition : nom du superset existant côté API (absent = nouveau superset). */
  originalName?: string;
}

export interface MachineSettingDraft {
  enabled: boolean;
  value: number;
}

/** État du formulaire de création d'exercice (valeurs saisies, en texte). */
export interface ExerciseFormState {
  name: string;
  type: ExerciseType;
  /** Exercice choisi dans la bibliothèque : nom, type et réglages repris (réglages partagés, non envoyés). */
  libraryExerciseId: number | null;
  sets: string;
  weight: string;
  reps: string;
  /** Exercice `duration` : saisie `m:ss`. */
  duration: string;
  /** Temps de repos entre les séries, saisie `m:ss` (vide = pas de minuteur). */
  rest: string;
  dropEnabled: boolean;
  dropWeight: string;
  dropReps: string;
  supersets: SupersetDraft[];
  gripEnabled: boolean;
  grip: string;
  settings: Record<string, MachineSettingDraft>;
}

export const createEmptyExerciseForm = (): ExerciseFormState => ({
  name: "",
  type: "reps",
  libraryExerciseId: null,
  sets: "",
  weight: "",
  reps: "",
  duration: "",
  rest: "",
  dropEnabled: false,
  dropWeight: "",
  dropReps: "",
  supersets: [],
  gripEnabled: false,
  grip: "",
  settings: Object.fromEntries(
    MACHINE_SETTINGS.map((n) => [n, { enabled: false, value: 0 }]),
  ),
});

/** « Créer » est actif dès que nom, séries, poids et reps sont renseignés (durée : nom et séries, poids et durée optionnels). */
export const canSubmitExerciseForm = (form: ExerciseFormState): boolean => {
  if (form.name.trim() === "" || form.sets.trim() === "") return false;
  if (form.type === "duration") return true;
  return form.weight.trim() !== "" && form.reps.trim() !== "";
};

const parseWeightField = (raw: string, label: string): number | string => {
  const value = parseWeight(raw);
  if (value === null || value > MAX_WEIGHT)
    return `${label} : poids invalide (0 à 9999,99 kg)`;
  return value;
};

const parseRepsField = (raw: string, label: string): number | string => {
  const value = parseIntStrict(raw);
  if (value === null || value > MAX_REPS)
    return `${label} : nombre de reps invalide (0 à 1000)`;
  return value;
};

/** Valide la liste des supersets (≤ 5, champs remplis, noms uniques). `null` si valide. */
export const validateSupersets = (
  supersets: SupersetDraft[],
): string | null => {
  if (supersets.length > MAX_SUPERSETS)
    return `${MAX_SUPERSETS} supersets maximum`;
  for (const s of supersets) {
    if (!s.name.trim() || !s.weight.trim() || !s.reps.trim()) {
      return "Veuillez remplir tous les champs pour chaque superset";
    }
    const weight = parseWeight(s.weight);
    if (weight === null || weight > MAX_WEIGHT)
      return `${s.name.trim()} : poids invalide (0 à 9999,99 kg)`;
    const reps = parseIntStrict(s.reps);
    if (reps === null || reps > MAX_REPS)
      return `${s.name.trim()} : nombre de reps invalide (0 à 1000)`;
  }
  const names = supersets.map((s) => s.name.trim().toLowerCase());
  if (new Set(names).size !== names.length)
    return "Les noms de supersets doivent être uniques";
  return null;
};

const validateGrip = (form: ExerciseFormState): string | null => {
  if (!form.gripEnabled) return null;
  const grip = form.grip.trim();
  if (!grip) return "Veuillez renseigner le type de prise";
  if (grip.length > 255)
    return "Le type de prise doit faire 255 caractères maximum";
  return null;
};

/** Réglages machine cochés + prise (à valider avant avec `validateGrip`). */
const buildSettings = (
  form: ExerciseFormState,
): { settings?: CreateSettingPayload[] } => {
  if (form.libraryExerciseId !== null) return {};
  const settings: CreateSettingPayload[] = MACHINE_SETTINGS.filter(
    (n) => form.settings[n]?.enabled,
  ).map((n) => ({
    name: n,
    type: "int",
    int_value: form.settings[n].value,
  }));
  if (form.gripEnabled)
    settings.push({
      name: GRIP_SETTING_NAME,
      type: "string",
      string_value: form.grip.trim(),
    });
  return settings.length > 0 ? { settings } : {};
};

export type BuildExerciseResult =
  | { payload: CreateExercisePayload; error?: undefined }
  | { payload?: undefined; error: string };

/** Exercice de la bibliothèque (par id) ou nouvel exercice (nom + type). */
const buildIdentity = (form: ExerciseFormState, name: string) =>
  form.libraryExerciseId !== null
    ? { library_exercise_id: form.libraryExerciseId }
    : { name, type: form.type };

/**
 * Construit le corps de `POST /workouts/:id/exercises`.
 * L'API génère elle-même `sets.count` séries (et autant de drop sets / lignes de superset).
 */
export const buildExercisePayload = (
  form: ExerciseFormState,
): BuildExerciseResult => {
  const name = form.name.trim();
  if (!name) return { error: "Veuillez entrer un nom d'exercice" };
  if (name.length > 100)
    return { error: "Le nom de l'exercice doit faire 100 caractères maximum" };

  const count = parseIntStrict(form.sets);
  const maxCount = maxSetCount(form.type);
  if (count === null || count < 1 || count > maxCount) {
    return {
      error: `Le nombre de séries doit être compris entre 1 et ${maxCount}`,
    };
  }

  const rest = parseRestInput(form.rest);
  if (rest.error !== undefined) return { error: rest.error };
  const restField = rest.value !== null ? { rest_seconds: rest.value } : {};

  if (form.type === "duration") {
    const weight = form.weight.trim()
      ? parseWeightField(form.weight, "Exercice")
      : 0;
    if (typeof weight === "string") return { error: weight };
    const durationRaw = sanitizeDurationInput(form.duration);
    const duration = durationRaw ? parseDurationInput(durationRaw) : 0;
    if (duration === null) return { error: "Durée invalide (ex. 1:30)" };
    const gripError = validateGrip(form);
    if (gripError) return { error: gripError };
    return {
      payload: {
        ...buildIdentity(form, name),
        ...restField,
        sets: { count, weight, duration_seconds: duration },
        ...buildSettings(form),
      },
    };
  }

  const weight = parseWeightField(form.weight, "Exercice");
  if (typeof weight === "string") return { error: weight };
  const reps = parseRepsField(form.reps, "Exercice");
  if (typeof reps === "string") return { error: reps };

  const payload: CreateExercisePayload = {
    ...buildIdentity(form, name),
    ...restField,
    sets: { count, weight, reps },
  };

  if (form.dropEnabled) {
    if (!form.dropWeight.trim() || !form.dropReps.trim()) {
      return { error: "Veuillez renseigner le poids et les reps du dégressif" };
    }
    const dropWeight = parseWeightField(form.dropWeight, "Dégressif");
    if (typeof dropWeight === "string") return { error: dropWeight };
    const dropReps = parseRepsField(form.dropReps, "Dégressif");
    if (typeof dropReps === "string") return { error: dropReps };
    payload.drop_sets = { count, weight: dropWeight, reps: dropReps };
  }

  if (form.supersets.length > 0) {
    const supersetError = validateSupersets(form.supersets);
    if (supersetError) return { error: supersetError };
    payload.supersets = form.supersets.map((s) => ({
      name: s.name.trim(),
      weight: parseWeight(s.weight)!,
      reps: parseIntStrict(s.reps)!,
    }));
  }

  const gripError = validateGrip(form);
  if (gripError) return { error: gripError };
  return { payload: { ...payload, ...buildSettings(form) } };
};
