import { ExerciseType } from "@/types/exercise.types";

export interface WorkoutSessionPayload {
    duration_seconds: number;
    total_weight: number;
    volume: number;
    difficulty: number | null;
    notes?: string | null;
    performed_at: string;
    /** Séries principales cochées : l'API les copie dans l'historique (avec dégressifs et supersets). */
    set_ids?: number[];
    /** UUID généré par l'app : rejouer l'envoi (hors ligne) ne crée jamais de doublon. */
    client_id?: string;
}

export type SessionSetKind = "set" | "drop_set" | "superset";

/** Copie figée d'une série réalisée lors d'une séance. */
export interface SessionSet {
    id: number;
    /** `null` si l'exercice a été supprimé depuis. */
    exercise_id: number | null;
    /** Exercice de la bibliothèque (`null` s'il a été supprimé de la bibliothèque). */
    library_exercise_id: number | null;
    exercise_name: string;
    exercise_type: ExerciseType;
    kind: SessionSetKind;
    superset_name: string | null;
    set_number: number;
    weight: number;
    reps: number;
    duration_seconds: number;
}

/** Réponse de `GET /exercises/:id/last-performance` (`null` si jamais réalisé). */
export interface LastPerformance {
    id: number;
    performed_at: string;
    difficulty: number | null;
    notes: string | null;
    sets: SessionSet[];
}

export interface WorkoutSessionRecord {
    id: number;
    workout_id: number;
    user_id: string;
    duration_seconds: number;
    total_weight: number;
    volume: number;
    difficulty: number | null;
    notes: string | null;
    performed_at: string;
    created_at: string;
    /** UUID fourni à l'enregistrement (hors ligne). */
    client_id?: string | null;
    workout: { id: number; name: string };
    sets: SessionSet[];
}

/** Séance en cours côté client (persistée en localStorage). */
export interface ActiveSession {
    workoutId: number;
    /** Timestamp (ms) du démarrage. */
    startedAt: number;
    /** Timestamp (ms) de l'appui sur « Terminer » : fige le chrono pendant le récapitulatif. */
    endedAt: number | null;
}

/** Réponse paginée de `GET /sessions`. */
export interface SessionList {
    items: WorkoutSessionRecord[];
    total: number;
    limit: number;
    offset: number;
}

export interface SessionQuery {
    workout_id?: number;
    /** `YYYY-MM-DD` ou datetime ISO (inclus). */
    from?: string;
    to?: string;
    limit?: number;
    offset?: number;
}

/** Séance où un exercice a été réalisé (`GET /exercises/:id/history`) : seules ses séries sont présentes. */
export interface ExerciseHistoryEntry {
    id: number;
    performed_at: string;
    difficulty: number | null;
    notes: string | null;
    workout: { id: number; name: string };
    sets: SessionSet[];
}

export interface ExerciseHistoryList {
    items: ExerciseHistoryEntry[];
    total: number;
    limit: number;
    offset: number;
}

/** Exercice de la bibliothèque présent dans l'historique (`GET /sessions/exercises`). */
export interface PerformedExercise {
    /** Une de ses utilisations. */
    exercise_id: number;
    library_exercise_id: number;
    exercise_name: string;
    exercise_type: ExerciseType;
    last_performed_at: string;
}
