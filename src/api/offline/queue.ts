import { ApiResponse } from "@/types/api.types";
import { AddSetPayload, Exercise, ExerciseSet, PatchSetPayload, SetKind, SupersetSet } from "@/types/exercise.types";
import { WorkoutDetail } from "@/types/workout.types";
import { Split } from "@/types/split.types";
import { WorkoutSessionPayload } from "@/types/session.types";
import { STORAGE_KEYS } from "@/utils/constants";
import { cachedEndpoints, getOfflineUser, readCache, removeCache, updateCachedEntries } from "@/api/offline/cache";
import { addPendingSession, buildPendingSession, isHistoryEndpoint, removeSession } from "@/api/offline/history";
import { readCheckedSets, writeCheckedSets } from "@/utils/storage.utils";

/**
 * File d'attente des modifications faites pendant une séance (localStorage, par utilisateur).
 * Elles sont appliquées tout de suite à l'écran et au cache, puis envoyées dans l'ordre
 * à l'API dès que le réseau le permet (voir `sync.ts`).
 *
 * Une série ajoutée reçoit un identifiant temporaire négatif, remplacé partout (file, cache,
 * séries cochées, écran) par celui de l'API une fois l'ajout envoyé (`remapSetId`).
 * Une séance validée aussi : elle s'affiche dans l'historique avant d'être envoyée (`history.ts`).
 */

export type OutboxOp =
    | {
          id: string;
          type: "patch-set";
          exerciseId: number;
          kind: SetKind;
          setId: number;
          payload: PatchSetPayload;
      }
    | {
          id: string;
          type: "add-set";
          exerciseId: number;
          kind: SetKind;
          tempId: number;
          payload: AddSetPayload & { client_id: string };
      }
    | {
          id: string;
          type: "delete-set";
          exerciseId: number;
          kind: SetKind;
          setId: number;
      }
    | {
          id: string;
          type: "patch-exercise";
          exerciseId: number;
          payload: { completed: boolean };
      }
    | {
          id: string;
          type: "create-session";
          workoutId: number;
          /** Identifiant affiché dans l'historique tant qu'elle n'est pas enregistrée. */
          tempId: number;
          payload: WorkoutSessionPayload & { client_id: string };
      }
    | {
          id: string;
          type: "delete-session";
          sessionId: number;
      }
    | {
          id: string;
          type: "activate-split";
          splitId: number;
          payload: { is_active: true };
      };

type NewOp = OutboxOp extends infer T ? (T extends OutboxOp ? Omit<T, "id"> : never) : never;

export interface OutboxRequest {
    endpoint: string;
    method: "PATCH" | "POST" | "DELETE";
    json?: unknown;
}

// --- Identifiants temporaires ---

const MAX_ID_MAPPINGS = 200;
let tempSeq = 0;

/** Identifiant négatif unique : jamais attribué par l'API. */
export const newTempId = () => -(Date.now() * 1000 + (tempSeq++ % 1000));

const idsKey = (userId: string) => `${STORAGE_KEYS.outboxIdsPrefix}${userId}`;

const readIdMap = (userId: string | null = getOfflineUser()): Record<string, number> => {
    if (!userId || typeof window === "undefined") return {};
    try {
        return JSON.parse(window.localStorage.getItem(idsKey(userId)) ?? "{}") as Record<string, number>;
    } catch {
        return {};
    }
};

/** Identifiant API d'une série ou d'une séance créée hors ligne (inchangé si inconnu ou déjà définitif). */
export const resolveTempId = (id: number): number => (id < 0 ? (readIdMap()[id] ?? id) : id);

/** L'opération vise une série dont l'ajout n'a jamais abouti : elle ne peut plus être envoyée. */
export const hasUnresolvedId = (op: OutboxOp) =>
    ((op.type === "patch-set" || op.type === "delete-set") && resolveTempId(op.setId) < 0) ||
    (op.type === "delete-session" && resolveTempId(op.sessionId) < 0);

export const toRequest = (op: OutboxOp): OutboxRequest => {
    switch (op.type) {
        case "patch-set":
            return {
                endpoint: `/exercises/${op.exerciseId}/${op.kind}/${resolveTempId(op.setId)}`,
                method: "PATCH",
                json: op.payload,
            };
        case "add-set":
            return { endpoint: `/exercises/${op.exerciseId}/${op.kind}`, method: "POST", json: op.payload };
        case "delete-set":
            return {
                endpoint: `/exercises/${op.exerciseId}/${op.kind}/${resolveTempId(op.setId)}`,
                method: "DELETE",
            };
        case "patch-exercise":
            return {
                endpoint: `/exercises/${op.exerciseId}`,
                method: "PATCH",
                json: op.payload,
            };
        case "create-session":
            return {
                endpoint: `/workouts/${op.workoutId}/sessions`,
                method: "POST",
                json: {
                    ...op.payload,
                    // Séries ajoutées hors ligne dont l'ajout a échoué : ignorées.
                    set_ids: op.payload.set_ids?.map(resolveTempId).filter((id) => id > 0),
                },
            };
        case "delete-session":
            return { endpoint: `/sessions/${resolveTempId(op.sessionId)}`, method: "DELETE" };
        case "activate-split":
            return { endpoint: `/splits/${op.splitId}`, method: "PATCH", json: op.payload };
    }
};

export const generateId = (): string => {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
    // Repli (contexte non sécurisé) : UUID v4 à partir de Math.random.
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
    });
};

const key = (userId: string) => `${STORAGE_KEYS.outboxPrefix}${userId}`;

export const readOutbox = (userId: string | null = getOfflineUser()): OutboxOp[] => {
    if (!userId || typeof window === "undefined") return [];
    try {
        return JSON.parse(window.localStorage.getItem(key(userId)) ?? "[]") as OutboxOp[];
    } catch {
        return [];
    }
};

const writeOutbox = (userId: string, ops: OutboxOp[]) => {
    if (ops.length === 0) window.localStorage.removeItem(key(userId));
    else window.localStorage.setItem(key(userId), JSON.stringify(ops));
};

export const pendingCount = () => readOutbox().length;

/**
 * Retire l'opération envoyée, sauf si elle a été fusionnée avec une modification plus récente pendant l'envoi.
 * `false` si elle n'était plus dans la file (annulée pendant l'envoi).
 */
export const removeOp = (id: string, sent?: OutboxOp): boolean => {
    const userId = getOfflineUser();
    if (!userId) return false;
    const ops = readOutbox(userId);
    const current = ops.find((op) => op.id === id);
    if (!current) return false;
    if (sent && JSON.stringify(current) !== JSON.stringify(sent)) return true;
    writeOutbox(
        userId,
        ops.filter((op) => op.id !== id),
    );
    return true;
};

/** Exercice supprimé : ses modifications en attente n'ont plus d'objet. */
export const discardExerciseOps = (exerciseId: number) => {
    const userId = getOfflineUser();
    if (!userId) return;
    writeOutbox(
        userId,
        readOutbox(userId).filter((op) => !("exerciseId" in op) || op.exerciseId !== exerciseId),
    );
};

export const clearOutbox = (userId: string | null = getOfflineUser()) => {
    if (!userId || typeof window === "undefined") return;
    window.localStorage.removeItem(key(userId));
    window.localStorage.removeItem(idsKey(userId));
};

// --- Application d'une modification à une réponse de l'API (cache ou réponse plus ancienne que la file) ---

const LIST_KEY: Record<SetKind, "sets" | "drop_sets" | "supersets"> = {
    sets: "sets",
    "drop-sets": "drop_sets",
    supersets: "supersets",
};

type SetRow = ExerciseSet & Partial<Pick<SupersetSet, "name">>;

const sameName = (a?: string, b?: string) => (a ?? "").toLowerCase() === (b ?? "").toLowerCase();

/** Même calcul que l'API : fin de liste (du superset concerné), valeurs absentes recopiées de la dernière série. */
const addRow = (exercise: Exercise, op: Extract<OutboxOp, { type: "add-set" }>): Exercise => {
    const listKey = LIST_KEY[op.kind];
    const list = (exercise[listKey] ?? []) as SetRow[];
    const { client_id, ...values } = op.payload;
    if (list.some((row) => row.id === op.tempId || (row.client_id && row.client_id === client_id))) return exercise;
    const scope = op.kind === "supersets" ? list.filter((row) => sameName(row.name, values.name)) : list;
    const last = scope.reduce<SetRow | undefined>(
        (max, row) => (!max || row.set_number > max.set_number ? row : max),
        undefined,
    );
    const now = new Date().toISOString();
    const row: SetRow = {
        id: op.tempId,
        exercise_id: exercise.id,
        set_number: (last?.set_number ?? 0) + 1,
        weight: values.weight ?? last?.weight ?? 0,
        reps: values.reps ?? last?.reps ?? 0,
        ...(op.kind === "sets" && { duration_seconds: values.duration_seconds ?? last?.duration_seconds ?? 0 }),
        ...(op.kind === "supersets" && { name: last?.name ?? values.name }),
        client_id,
        created_at: now,
        updated_at: now,
    };
    return {
        ...exercise,
        [listKey]: [...list, row],
        ...(op.kind === "drop-sets" && { drop_set_enabled: true }),
    };
};

/** Même calcul que l'API : les séries suivantes (du même superset) sont renumérotées. */
const deleteRow = (exercise: Exercise, op: Extract<OutboxOp, { type: "delete-set" }>): Exercise => {
    const listKey = LIST_KEY[op.kind];
    const list = (exercise[listKey] ?? []) as SetRow[];
    const removed = list.find((row) => row.id === op.setId);
    if (!removed) return exercise;
    const next = list
        .filter((row) => row.id !== op.setId)
        .map((row) =>
            row.set_number > removed.set_number && (op.kind !== "supersets" || row.name === removed.name)
                ? { ...row, set_number: row.set_number - 1 }
                : row,
        );
    return {
        ...exercise,
        [listKey]: next,
        ...(op.kind === "drop-sets" && next.length === 0 && { drop_set_enabled: false }),
    };
};

const applyToExercise = (exercise: Exercise, op: OutboxOp): Exercise => {
    if (!("exerciseId" in op) || exercise.id !== op.exerciseId) return exercise;
    if (op.type === "add-set") return addRow(exercise, op);
    if (op.type === "delete-set") return deleteRow(exercise, op);
    if (op.type === "patch-exercise" && exercise.id === op.exerciseId) return { ...exercise, ...op.payload };
    if (op.type === "patch-set" && exercise.id === op.exerciseId) {
        const listKey = LIST_KEY[op.kind];
        const list = exercise[listKey] as { id: number }[] | undefined;
        if (!list) return exercise;
        return {
            ...exercise,
            [listKey]: list.map((row) => (row.id === op.setId ? { ...row, ...op.payload } : row)),
        };
    }
    return exercise;
};

const EXERCISE_RE = /^\/exercises\/(\d+)$/;
const WORKOUT_RE = /^\/workouts\/(\d+)$/;

const affects = (op: OutboxOp, endpoint: string) => {
    if (op.type === "create-session" || op.type === "delete-session") return false;
    if (op.type === "activate-split") return endpoint === "/splits" || endpoint === "/workouts";
    const exercise = EXERCISE_RE.exec(endpoint);
    if (exercise) return Number(exercise[1]) === op.exerciseId;
    return WORKOUT_RE.test(endpoint);
};

/** Split activé : il passe en tête de liste, et `GET /workouts` renvoie ses séances (préchargées). */
const applySplit = (endpoint: string, response: ApiResponse<unknown>, splitId: number): unknown => {
    if (endpoint === "/workouts") return readCache(`/workouts?split_id=${splitId}`) ?? response;
    const splits = response.data as Split[];
    if (!Array.isArray(splits) || !splits.some((split) => split.id === splitId)) return response;
    const updated = splits.map((split) => ({ ...split, is_active: split.id === splitId }));
    return { ...response, data: [...updated.filter((s) => s.is_active), ...updated.filter((s) => !s.is_active)] };
};

/** Séance validée hors ligne, telle qu'elle apparaît dans l'historique. */
const pendingSession = (op: Extract<OutboxOp, { type: "create-session" }>) =>
    buildPendingSession({
        // Opérations enregistrées avant l'historique hors ligne : pas d'identifiant temporaire.
        tempId: op.tempId ?? -Date.parse(op.payload.performed_at),
        workoutId: op.workoutId,
        payload: { ...op.payload, set_ids: op.payload.set_ids?.map(resolveTempId) },
    });

/** Séance validée hors ligne et pas encore envoyée (`undefined` si inconnue ou déjà enregistrée). */
export const findPendingSession = (tempId: number) => {
    const op = readOutbox().find((o) => o.type === "create-session" && o.tempId === tempId);
    return op?.type === "create-session" ? pendingSession(op) : undefined;
};

const applyHistoryOp = (endpoint: string, body: unknown, op: OutboxOp): unknown => {
    if (op.type === "create-session") return addPendingSession(endpoint, body, pendingSession(op));
    if (op.type === "delete-session") {
        const id = resolveTempId(op.sessionId);
        const removed = removeSession(endpoint, body, id);
        return id === op.sessionId ? removed : removeSession(endpoint, removed, op.sessionId);
    }
    return body;
};

/** Applique `op` au corps `{ data }` d'une réponse `GET endpoint` (inchangé si non concerné). */
export const applyOp = (endpoint: string, body: unknown, op: OutboxOp): unknown => {
    if (isHistoryEndpoint(endpoint)) return applyHistoryOp(endpoint, body, op);
    if (!affects(op, endpoint) || !body || typeof body !== "object" || !("data" in body)) return body;
    const response = body as ApiResponse<unknown>;
    if (!response.data) return body;
    if (op.type === "activate-split") return applySplit(endpoint, response, op.splitId);
    if (EXERCISE_RE.test(endpoint)) {
        return {
            ...response,
            data: applyToExercise(response.data as Exercise, op),
        };
    }
    const workout = response.data as WorkoutDetail;
    if (!Array.isArray(workout.exercises)) return body;
    return {
        ...response,
        data: {
            ...workout,
            exercises: workout.exercises.map((e) => applyToExercise(e, op)),
        },
    };
};

/** Remplace l'identifiant d'une série dans un exercice (sans effet s'il n'y figure pas). */
export const replaceSetId = (exercise: Exercise, from: number, to: number): Exercise => {
    let changed = false;
    const swap = <T extends { id: number }>(rows: T[] | undefined) =>
        rows?.map((row) => {
            if (row.id !== from) return row;
            changed = true;
            return { ...row, id: to };
        });
    const next = {
        ...exercise,
        sets: swap(exercise.sets)!,
        drop_sets: swap(exercise.drop_sets)!,
        supersets: swap(exercise.supersets)!,
    };
    return changed ? next : exercise;
};

type RemapListener = (exerciseId: number, from: number, to: number) => void;
const remapListeners = new Set<RemapListener>();

/** Notifié quand une série ajoutée hors ligne reçoit son identifiant définitif (pour mettre l'écran à jour). */
export const onSetIdRemapped = (listener: RemapListener) => {
    remapListeners.add(listener);
    return () => {
        remapListeners.delete(listener);
    };
};

/** Retient l'identifiant API d'un élément créé hors ligne (pages encore ouvertes avec l'identifiant temporaire). */
export const rememberId = (tempId: number, realId: number) => {
    const userId = getOfflineUser();
    if (!userId) return;
    const map = { ...readIdMap(userId), [tempId]: realId };
    const entries = Object.entries(map).slice(-MAX_ID_MAPPINGS);
    window.localStorage.setItem(idsKey(userId), JSON.stringify(Object.fromEntries(entries)));
};

/** L'API a créé la série `tempId` sous l'identifiant `realId` : file, cache, séries cochées et écran suivent. */
export const remapSetId = (exerciseId: number, tempId: number, realId: number) => {
    const userId = getOfflineUser();
    if (!userId) return;
    rememberId(tempId, realId);

    writeOutbox(
        userId,
        readOutbox(userId).map((op) => {
            if ((op.type === "patch-set" || op.type === "delete-set") && op.setId === tempId) {
                return { ...op, setId: realId };
            }
            if (op.type === "create-session" && op.payload.set_ids?.includes(tempId)) {
                return {
                    ...op,
                    payload: { ...op.payload, set_ids: op.payload.set_ids.map((id) => (id === tempId ? realId : id)) },
                };
            }
            return op;
        }),
    );

    updateCachedEntries(
        (endpoint) => EXERCISE_RE.test(endpoint) || WORKOUT_RE.test(endpoint),
        (body) => {
            const response = body as ApiResponse<Exercise | WorkoutDetail> | undefined;
            const data = response?.data;
            if (!data) return body;
            if ("exercises" in data && Array.isArray(data.exercises)) {
                const exercises = data.exercises.map((e) => replaceSetId(e, tempId, realId));
                return exercises.some((e, i) => e !== data.exercises[i])
                    ? { ...response, data: { ...data, exercises } }
                    : body;
            }
            const exercise = replaceSetId(data as Exercise, tempId, realId);
            return exercise === data ? body : { ...response, data: exercise };
        },
    );

    const checked = readCheckedSets(exerciseId);
    if (checked.includes(tempId))
        writeCheckedSets(
            exerciseId,
            checked.map((id) => (id === tempId ? realId : id)),
        );

    remapListeners.forEach((listener) => listener(exerciseId, tempId, realId));
};

/**
 * Opération refusée par l'API : les copies en cache qu'elle avait modifiées sont oubliées,
 * la prochaine lecture repart des données du serveur (+ les autres modifications en attente).
 */
export const discardOp = (op: OutboxOp) => {
    for (const endpoint of cachedEndpoints((e) => affects(op, e))) removeCache(endpoint);
    if (op.type === "add-set") {
        const checked = readCheckedSets(op.exerciseId);
        if (checked.includes(op.tempId)) writeCheckedSets(op.exerciseId, checked.filter((id) => id !== op.tempId));
    }
};

/** Réponse de l'API + modifications encore en file (le serveur ne les a pas encore reçues). */
export const applyPending = (endpoint: string, body: unknown): unknown =>
    readOutbox().reduce((acc, op) => applyOp(endpoint, acc, op), body);

const MERGEABLE = new Set<OutboxOp["type"]>(["patch-set", "patch-exercise"]);

/** Ids définitifs dès que connus (une série affichée avec son id temporaire peut déjà être créée). */
const resolveIds = (op: OutboxOp): OutboxOp => {
    if (op.type === "patch-set" || op.type === "delete-set") return { ...op, setId: resolveTempId(op.setId) };
    if (op.type === "delete-session") return { ...op, sessionId: resolveTempId(op.sessionId) };
    if (op.type === "create-session" && op.payload.set_ids) {
        return { ...op, payload: { ...op.payload, set_ids: op.payload.set_ids.map(resolveTempId) } };
    }
    return op;
};

/** La série visée par `setId` (temporaire) : son ajout et ses modifications encore en file. */
const targetsTempSet = (op: OutboxOp, setId: number) =>
    (op.type === "add-set" && op.tempId === setId) ||
    ((op.type === "patch-set" || op.type === "delete-set") && op.setId === setId);

/**
 * Ajoute une modification à la file. Deux PATCH consécutifs sur la même ressource sont fusionnés
 * (seule la dernière valeur de chaque champ compte). Supprimer une série dont l'ajout n'est pas encore
 * parti annule simplement cet ajout. Le cache est mis à jour immédiatement.
 */
export const enqueue = (newOp: NewOp): OutboxOp | null => {
    const userId = getOfflineUser();
    if (!userId) return null;
    const op = resolveIds({ ...newOp, id: generateId() } as OutboxOp);
    let ops = readOutbox(userId);
    const last = ops[ops.length - 1];
    if (op.type === "delete-set" && op.setId < 0) {
        ops = ops.filter((o) => !targetsTempSet(o, op.setId));
    } else if (op.type === "delete-session" && op.sessionId < 0) {
        // Séance jamais envoyée : on annule simplement son enregistrement.
        ops = ops.filter((o) => !(o.type === "create-session" && o.tempId === op.sessionId));
    } else if (
        last &&
        last.type === op.type &&
        MERGEABLE.has(op.type) &&
        toRequest(last).endpoint === toRequest(op).endpoint
    ) {
        ops[ops.length - 1] = {
            ...last,
            payload: { ...(last as { payload: object }).payload, ...(op as { payload: object }).payload },
        } as OutboxOp;
    } else ops.push(op);
    writeOutbox(userId, ops);
    updateCachedEntries(
        (endpoint) => affects(op, endpoint),
        (data, endpoint) => applyOp(endpoint, data, op),
    );
    return op;
};
