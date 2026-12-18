interface Timestamps {
    created_at: string;
    updated_at: string;
}

/** Série de travail ou drop set. */
export interface ExerciseSet extends Timestamps {
    id: number;
    exercise_id: number;
    set_number: number;
    weight: number;
    reps: number;
    /** Séries de travail d'un exercice `duration` (secondes). */
    duration_seconds?: number;
    /** UUID fourni à l'ajout hors ligne (anti-doublon). */
    client_id?: string | null;
}

export type DropSet = ExerciseSet;

export interface SupersetSet extends ExerciseSet {
    name: string;
}

export type SettingType = "int" | "string";

/** Réglage machine : partagé par toutes les utilisations d'un exercice de la bibliothèque. */
export interface ExerciseSetting extends Timestamps {
    id: number;
    library_exercise_id: number;
    name: string;
    type: SettingType;
    int_value: number | null;
    string_value: string | null;
    enabled: boolean;
}

/** `reps` : poids × répétitions ; `duration` : poids (optionnel) × durée (planche, cardio). */
export type ExerciseType = "reps" | "duration";

/** Exercice d'une séance : une utilisation d'un exercice de la bibliothèque (nom, réglages et historique partagés). */
export interface Exercise extends Timestamps {
    id: number;
    workout_id: number;
    library_exercise_id: number;
    name: string;
    type: ExerciseType;
    position: number;
    drop_set_enabled: boolean;
    completed: boolean;
    /** Temps de repos entre les séries (secondes) ; `null` = pas de minuteur. */
    rest_seconds: number | null;
    sets: ExerciseSet[];
    drop_sets: DropSet[];
    supersets: SupersetSet[];
    settings: ExerciseSetting[];
}

export interface SetBlock {
    count: number;
    weight: number;
    reps: number;
}

/** Séries de travail à la création : `reps` ou `duration_seconds` selon le type. */
export interface WorkingSetBlock {
    count: number;
    weight: number;
    reps?: number;
    duration_seconds?: number;
}

export interface SupersetBlock {
    name: string;
    weight: number;
    reps: number;
}

export type CreateSettingPayload =
    | { name: string; type: "int"; int_value: number }
    | { name: string; type: "string"; string_value: string };

interface CreateExerciseBlocks {
    rest_seconds?: number;
    /** Absent : séries, dégressifs, supersets (et repos) recopiés de la dernière utilisation. */
    sets?: WorkingSetBlock;
    drop_sets?: SetBlock;
    supersets?: SupersetBlock[];
    /** Ajoutés aux réglages partagés (ceux qui existent déjà sous ce nom sont ignorés). */
    settings?: CreateSettingPayload[];
}

/**
 * Corps de `POST /workouts/:id/exercises` (création complète en une transaction) :
 * par nom (relié à l'exercice de la bibliothèque du même nom et type s'il existe) ou par `library_exercise_id`.
 */
export type CreateExercisePayload = CreateExerciseBlocks &
    ({ name: string; type: ExerciseType; library_exercise_id?: never } | { library_exercise_id: number; name?: never; type?: never });

/** Séance qui utilise un exercice de la bibliothèque. */
export interface LibraryExerciseUsage {
    exercise_id: number;
    workout: { id: number; name: string; split: { id: number; name: string } };
}

/** Exercice de la bibliothèque (`GET /library/exercises`). */
export interface LibraryExercise extends Timestamps {
    id: number;
    name: string;
    type: ExerciseType;
    usages: LibraryExerciseUsage[];
    last_performed_at: string | null;
}

/** `GET /library/exercises/:id` : avec les réglages partagés. */
export interface LibraryExerciseDetail extends LibraryExercise {
    settings: ExerciseSetting[];
}

export interface PatchExercisePayload {
    name?: string;
    position?: number;
    drop_set_enabled?: boolean;
    completed?: boolean;
    /** `null` retire le temps de repos. */
    rest_seconds?: number | null;
}

export interface PatchSetPayload {
    weight?: number;
    reps?: number;
    /** Séries de travail uniquement. */
    duration_seconds?: number;
    /** Supersets uniquement : renomme toutes les séries du superset. */
    name?: string;
}

/** Type de ligne éditable dans le détail d'un exercice. */
export type SetKind = "sets" | "drop-sets" | "supersets";

/** Corps de `POST /exercises/:id/{sets,drop-sets,supersets}` (champs absents = recopiés de la dernière série). */
export interface AddSetPayload {
    weight?: number;
    reps?: number;
    duration_seconds?: number;
    /** Supersets uniquement. */
    name?: string;
}

export interface PatchSettingPayload {
    enabled?: boolean;
    int_value?: number;
    string_value?: string;
}
