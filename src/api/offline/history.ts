import { ApiResponse } from "@/types/api.types";
import { Exercise } from "@/types/exercise.types";
import { WorkoutDetail } from "@/types/workout.types";
import {
    ExerciseHistoryEntry,
    ExerciseHistoryList,
    LastPerformance,
    PerformedExercise,
    SessionList,
    SessionSet,
    WorkoutSessionPayload,
    WorkoutSessionRecord,
} from "@/types/session.types";
import { cachedEndpoints, getOfflineUser, readCache } from "@/api/offline/cache";

/**
 * Historique hors ligne.
 * - Toute vue de l'historique (filtre, stats du mois, détail, progression d'un exercice…) est recalculée
 *   à partir des séances déjà en cache (listes `GET /sessions`, préchargées en ligne).
 * - Une séance validée ou supprimée sans réseau y apparaît tout de suite, avant même d'être envoyée.
 */

const LIST_RE = /^\/sessions(\?.*)?$/;
const DETAIL_RE = /^\/sessions\/(-?\d+)$/;
const PERFORMED = "/sessions/exercises";
const LIBRARY_HISTORY_RE = /^\/library\/exercises\/(\d+)\/history(\?.*)?$/;
const LIBRARY_LAST_RE = /^\/library\/exercises\/(\d+)\/last-performance$/;
const EXERCISE_LAST_RE = /^\/exercises\/(\d+)\/last-performance$/;

export const isHistoryEndpoint = (endpoint: string) =>
    LIST_RE.test(endpoint) ||
    DETAIL_RE.test(endpoint) ||
    endpoint === PERFORMED ||
    LIBRARY_HISTORY_RE.test(endpoint) ||
    LIBRARY_LAST_RE.test(endpoint) ||
    EXERCISE_LAST_RE.test(endpoint);

const ok = <T>(data: T): ApiResponse<T> => ({ status: "success", message: "", data });

const query = (endpoint: string) => new URLSearchParams(endpoint.split("?")[1] ?? "");

const num = (value: string | null, fallback: number) => {
    const n = Number(value);
    return value !== null && Number.isFinite(n) ? n : fallback;
};

/** Même ordre que l'API : plus récentes en premier, `id` pour départager. */
const byDateDesc = (a: { performed_at: string; id: number }, b: { performed_at: string; id: number }) =>
    Date.parse(b.performed_at) - Date.parse(a.performed_at) || b.id - a.id;

const time = (date: string | Date) => new Date(date).getTime();

// --- Séance validée hors ligne, telle que l'API l'enregistrera ---

export interface PendingSession {
    tempId: number;
    workoutId: number;
    payload: WorkoutSessionPayload & { client_id: string };
}

const KIND_ORDER = { set: 0, drop_set: 1, superset: 2 } as const;

/** Même copie que l'API : séries cochées, avec leurs dégressifs et supersets de même numéro. */
const buildSessionSets = (workout: WorkoutDetail | undefined, setIds: number[]): SessionSet[] => {
    if (!workout || setIds.length === 0) return [];
    const ids = new Set(setIds);
    const rows: (Omit<SessionSet, "id"> & { position: number })[] = [];
    workout.exercises.forEach((exercise: Exercise) => {
        for (const set of exercise.sets ?? []) {
            if (!ids.has(set.id)) continue;
            const base = {
                exercise_id: exercise.id,
                library_exercise_id: exercise.library_exercise_id,
                exercise_name: exercise.name,
                exercise_type: exercise.type,
                set_number: set.set_number,
                position: exercise.position,
            };
            rows.push({
                ...base,
                kind: "set",
                superset_name: null,
                weight: set.weight,
                reps: set.reps,
                duration_seconds: set.duration_seconds ?? 0,
            });
            if (exercise.drop_set_enabled) {
                for (const d of exercise.drop_sets ?? []) {
                    if (d.set_number !== set.set_number) continue;
                    rows.push({
                        ...base,
                        kind: "drop_set",
                        superset_name: null,
                        weight: d.weight,
                        reps: d.reps,
                        duration_seconds: 0,
                    });
                }
            }
            [...(exercise.supersets ?? [])]
                .filter((s) => s.set_number === set.set_number)
                .sort((a, b) => a.name.localeCompare(b.name))
                .forEach((s) =>
                    rows.push({
                        ...base,
                        kind: "superset",
                        superset_name: s.name,
                        weight: s.weight,
                        reps: s.reps,
                        duration_seconds: 0,
                    }),
                );
        }
    });
    rows.sort(
        (a, b) =>
            a.position - b.position ||
            (a.exercise_id ?? 0) - (b.exercise_id ?? 0) ||
            a.set_number - b.set_number ||
            KIND_ORDER[a.kind] - KIND_ORDER[b.kind],
    );
    return rows.map((row, i) => ({
        id: -(i + 1),
        exercise_id: row.exercise_id,
        library_exercise_id: row.library_exercise_id,
        exercise_name: row.exercise_name,
        exercise_type: row.exercise_type,
        kind: row.kind,
        set_number: row.set_number,
        superset_name: row.superset_name,
        weight: row.weight,
        reps: row.reps,
        duration_seconds: row.duration_seconds,
    }));
};

export const buildPendingSession = ({ tempId, workoutId, payload }: PendingSession): WorkoutSessionRecord => {
    const workout = readCache<ApiResponse<WorkoutDetail>>(`/workouts/${workoutId}`)?.data;
    return {
        id: tempId,
        workout_id: workoutId,
        user_id: getOfflineUser() ?? "",
        duration_seconds: payload.duration_seconds,
        total_weight: payload.total_weight,
        volume: payload.volume,
        difficulty: payload.difficulty ?? null,
        notes: payload.notes ?? null,
        performed_at: payload.performed_at,
        created_at: payload.performed_at,
        client_id: payload.client_id,
        workout: { id: workoutId, name: workout?.name ?? "" },
        sets: buildSessionSets(workout, payload.set_ids ?? []),
    };
};

// --- Lecture hors ligne : recalculée à partir des séances en cache ---

/** Toutes les séances présentes dans les listes en cache (sans doublon). */
const cachedSessions = (): WorkoutSessionRecord[] => {
    const byId = new Map<number, WorkoutSessionRecord>();
    for (const endpoint of cachedEndpoints((e) => LIST_RE.test(e))) {
        const items = readCache<ApiResponse<SessionList>>(endpoint)?.data?.items;
        if (Array.isArray(items)) for (const s of items) if (!byId.has(s.id)) byId.set(s.id, s);
    }
    return [...byId.values()].sort(byDateDesc);
};

const matchesFilter = (session: WorkoutSessionRecord, q: URLSearchParams) => {
    const workoutId = q.get("workout_id");
    if (workoutId && session.workout_id !== Number(workoutId)) return false;
    const from = q.get("from");
    if (from && time(session.performed_at) < time(from)) return false;
    const to = q.get("to");
    if (to && time(session.performed_at) > time(to)) return false;
    return true;
};

const paginate = <T>(items: T[], q: URLSearchParams) => {
    const limit = num(q.get("limit"), 20);
    const offset = num(q.get("offset"), 0);
    return { items: items.slice(offset, offset + limit), total: items.length, limit, offset };
};

const toHistoryEntry = (session: WorkoutSessionRecord, libraryId: number): ExerciseHistoryEntry => ({
    id: session.id,
    performed_at: session.performed_at,
    difficulty: session.difficulty,
    notes: session.notes,
    workout: session.workout,
    sets: session.sets.filter((s) => s.library_exercise_id === libraryId),
});

const toLastPerformance = (session: WorkoutSessionRecord, libraryId: number): LastPerformance => ({
    id: session.id,
    performed_at: session.performed_at,
    difficulty: session.difficulty,
    notes: session.notes,
    sets: session.sets.filter((s) => s.library_exercise_id === libraryId),
});

const hasLibrary = (session: WorkoutSessionRecord, libraryId: number) =>
    session.sets.some((s) => s.library_exercise_id === libraryId);

const lastPerformance = (endpoint: string, libraryId: number): ApiResponse<LastPerformance | null> => {
    const found = cachedSessions().find((s) => hasLibrary(s, libraryId));
    const cached = readCache<ApiResponse<LastPerformance | null>>(endpoint)?.data ?? null;
    const derived = found ? toLastPerformance(found, libraryId) : null;
    if (!derived) return ok(cached);
    if (!cached) return ok(derived);
    return ok(byDateDesc(derived, cached) <= 0 ? derived : cached);
};

/**
 * Réponse reconstituée sans réseau (`undefined` si l'endpoint n'est pas une vue de l'historique).
 * Les réponses déjà en cache complètent les séances connues (exercices réalisés il y a longtemps).
 */
export const deriveHistory = (endpoint: string): unknown => {
    if (LIST_RE.test(endpoint)) {
        const q = query(endpoint);
        return ok(
            paginate(
                cachedSessions().filter((s) => matchesFilter(s, q)),
                q,
            ),
        );
    }

    const detail = DETAIL_RE.exec(endpoint);
    if (detail) {
        const found = cachedSessions().find((s) => s.id === Number(detail[1]));
        return found ? ok(found) : readCache(endpoint);
    }

    if (endpoint === PERFORMED) {
        const cached = readCache<ApiResponse<PerformedExercise[]>>(endpoint)?.data ?? [];
        const byLibrary = new Map(cached.map((e) => [e.library_exercise_id, e]));
        for (const session of cachedSessions()) {
            for (const set of session.sets) {
                if (set.library_exercise_id === null || set.exercise_id === null) continue;
                const known = byLibrary.get(set.library_exercise_id);
                if (known && time(known.last_performed_at) >= time(session.performed_at)) continue;
                byLibrary.set(set.library_exercise_id, {
                    exercise_id: known?.exercise_id ?? set.exercise_id,
                    library_exercise_id: set.library_exercise_id,
                    exercise_name: known?.exercise_name ?? set.exercise_name,
                    exercise_type: known?.exercise_type ?? set.exercise_type,
                    last_performed_at: session.performed_at,
                });
            }
        }
        return ok([...byLibrary.values()].sort((a, b) => time(b.last_performed_at) - time(a.last_performed_at)));
    }

    const libraryHistory = LIBRARY_HISTORY_RE.exec(endpoint);
    if (libraryHistory) {
        const libraryId = Number(libraryHistory[1]);
        const byId = new Map<number, ExerciseHistoryEntry>();
        for (const e of cachedEndpoints((e) => e.startsWith(`/library/exercises/${libraryId}/history`))) {
            const items = readCache<ApiResponse<ExerciseHistoryList>>(e)?.data?.items;
            if (Array.isArray(items)) for (const entry of items) byId.set(entry.id, entry);
        }
        for (const session of cachedSessions()) {
            if (hasLibrary(session, libraryId)) byId.set(session.id, toHistoryEntry(session, libraryId));
        }
        return ok(paginate([...byId.values()].sort(byDateDesc), query(endpoint)));
    }

    const libraryLast = LIBRARY_LAST_RE.exec(endpoint);
    if (libraryLast) return lastPerformance(endpoint, Number(libraryLast[1]));

    const exerciseLast = EXERCISE_LAST_RE.exec(endpoint);
    if (exerciseLast) {
        const exercise = readCache<ApiResponse<Exercise>>(`/exercises/${exerciseLast[1]}`)?.data;
        if (!exercise) return readCache(endpoint);
        return lastPerformance(endpoint, exercise.library_exercise_id);
    }

    return undefined;
};

// --- Séances validées / supprimées en attente d'envoi, appliquées aux réponses ---

const sameSession = (a: { id: number; client_id?: string | null }, b: WorkoutSessionRecord) =>
    a.id === b.id || (!!a.client_id && a.client_id === b.client_id);

/** Insère `item` (le plus récent) en tête de la première page ; le total compte une séance de plus. */
const insertInPage = <T extends { id: number; performed_at: string }>(
    page: { items: T[]; total: number; limit: number; offset: number },
    item: T,
) => {
    const limit = page.limit || page.items.length + 1;
    const items = page.offset > 0 ? page.items : [...page.items, item].sort(byDateDesc).slice(0, limit);
    return { ...page, items, total: page.total + 1 };
};

export const addPendingSession = (endpoint: string, body: unknown, session: WorkoutSessionRecord): unknown => {
    const data = (body as ApiResponse<unknown> | undefined)?.data;

    if (LIST_RE.test(endpoint)) {
        const page = data as SessionList | undefined;
        if (!page || !Array.isArray(page.items) || !matchesFilter(session, query(endpoint))) return body;
        if (page.items.some((s) => sameSession(s, session))) return body;
        return { ...(body as object), data: insertInPage(page, session) };
    }

    const libraryIds = new Set(
        session.sets.flatMap((s) => (s.library_exercise_id === null ? [] : [s.library_exercise_id])),
    );

    if (endpoint === PERFORMED) {
        const list = (data as PerformedExercise[] | undefined) ?? [];
        if (!Array.isArray(list) || libraryIds.size === 0) return body;
        const performed = new Map(list.map((e) => [e.library_exercise_id, e]));
        for (const set of session.sets) {
            if (set.library_exercise_id === null || set.exercise_id === null) continue;
            const known = performed.get(set.library_exercise_id);
            if (known && time(known.last_performed_at) >= time(session.performed_at)) continue;
            performed.set(set.library_exercise_id, {
                exercise_id: known?.exercise_id ?? set.exercise_id,
                library_exercise_id: set.library_exercise_id,
                exercise_name: known?.exercise_name ?? set.exercise_name,
                exercise_type: known?.exercise_type ?? set.exercise_type,
                last_performed_at: session.performed_at,
            });
        }
        const next = [...performed.values()].sort((a, b) => time(b.last_performed_at) - time(a.last_performed_at));
        return { ...(body as object), data: next };
    }

    const libraryHistory = LIBRARY_HISTORY_RE.exec(endpoint);
    if (libraryHistory) {
        const libraryId = Number(libraryHistory[1]);
        const page = data as ExerciseHistoryList | undefined;
        if (!page || !Array.isArray(page.items) || !libraryIds.has(libraryId)) return body;
        if (page.items.some((e) => e.id === session.id)) return body;
        return { ...(body as object), data: insertInPage(page, toHistoryEntry(session, libraryId)) };
    }

    const libraryLast = LIBRARY_LAST_RE.exec(endpoint);
    const exerciseLast = EXERCISE_LAST_RE.exec(endpoint);
    if (libraryLast || exerciseLast) {
        const libraryId = libraryLast
            ? Number(libraryLast[1])
            : readCache<ApiResponse<Exercise>>(`/exercises/${exerciseLast![1]}`)?.data?.library_exercise_id;
        if (libraryId === undefined || !libraryIds.has(libraryId)) return body;
        return { ...((body as object) ?? ok(null)), data: toLastPerformance(session, libraryId) };
    }

    return body;
};

export const removeSession = (endpoint: string, body: unknown, sessionId: number): unknown => {
    const data = (body as ApiResponse<unknown> | undefined)?.data;
    if (!LIST_RE.test(endpoint) && !LIBRARY_HISTORY_RE.test(endpoint)) return body;
    const page = data as { items: { id: number }[]; total: number } | undefined;
    if (!page || !Array.isArray(page.items) || !page.items.some((s) => s.id === sessionId)) return body;
    return {
        ...(body as object),
        data: { ...page, items: page.items.filter((s) => s.id !== sessionId), total: Math.max(0, page.total - 1) },
    };
};
