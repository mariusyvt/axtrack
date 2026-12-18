import { ExerciseType } from "@/types/exercise.types";
import { SessionSet } from "@/types/session.types";
import { formatSetDuration, formatWeight } from "@/utils/format.utils";

const MONTHS = [
    "Janvier",
    "Février",
    "Mars",
    "Avril",
    "Mai",
    "Juin",
    "Juillet",
    "Août",
    "Septembre",
    "Octobre",
    "Novembre",
    "Décembre",
];

/** 1er du mois 00:00 (heure locale). */
/** Lien vers le détail d'une séance (adresse unique, disponible hors ligne). */
export const sessionHref = (id: number) => `/history/session?id=${id}`;

export const getMonthStart = (now: Date = new Date()): Date => new Date(now.getFullYear(), now.getMonth(), 1);

export interface MonthGroup<T> {
    key: string;
    label: string;
    items: T[];
}

/** Regroupe des éléments déjà triés par date décroissante par mois (« Décembre 2026 »). */
export const groupByMonth = <T extends { performed_at: string }>(items: T[]): MonthGroup<T>[] => {
    const groups: MonthGroup<T>[] = [];
    for (const item of items) {
        const d = new Date(item.performed_at);
        const key = `${d.getFullYear()}-${d.getMonth()}`;
        const last = groups.at(-1);
        if (last?.key === key) last.items.push(item);
        else groups.push({ key, label: `${MONTHS[d.getMonth()]} ${d.getFullYear()}`, items: [item] });
    }
    return groups;
};

export interface ExerciseSets {
    key: string;
    exerciseId: number | null;
    /** Exercice de la bibliothèque : clé de l'onglet « Exercices » de l'historique. */
    libraryExerciseId: number | null;
    name: string;
    type: ExerciseType;
    sets: SessionSet[];
}

/** Regroupe les séries d'une séance par exercice, dans l'ordre reçu de l'API. */
export const groupSetsByExercise = (sets: SessionSet[]): ExerciseSets[] => {
    const groups = new Map<string, ExerciseSets>();
    for (const set of sets) {
        const key = set.exercise_id !== null ? `id:${set.exercise_id}` : `name:${set.exercise_name}`;
        const group = groups.get(key);
        if (group) group.sets.push(set);
        else
            groups.set(key, {
                key,
                exerciseId: set.exercise_id,
                libraryExerciseId: set.library_exercise_id,
                name: set.exercise_name,
                type: set.exercise_type,
                sets: [set],
            });
    }
    return [...groups.values()];
};

export interface SetValue {
    value: string;
    unit: string;
}

/** Valeurs d'une série réalisée, affichées séparément : « 60 kg » « 10 reps », ou « 1:30 » (série en durée). */
export const getSetValues = (set: SessionSet): SetValue[] => {
    const values: SetValue[] = [];
    if (set.weight > 0) values.push({ value: formatWeight(set.weight), unit: "kg" });
    if (set.kind === "set" && set.exercise_type === "duration") {
        values.push({ value: formatSetDuration(set.duration_seconds), unit: "" });
    } else {
        values.push({ value: String(set.reps), unit: set.reps > 1 ? "reps" : "rep" });
    }
    return values;
};

export interface SetsSummary {
    sets: number;
    reps: number;
    /** Somme poids × reps (séries principales et dégressifs, hors supersets). */
    volume: number;
}

/** Résumé d'un exercice dans une séance. */
export const summarizeSets = (sets: SessionSet[]): SetsSummary =>
    sets.reduce<SetsSummary>(
        (acc, set) => {
            if (set.kind === "superset") return acc;
            if (set.kind === "set") acc.sets += 1;
            acc.reps += set.reps;
            acc.volume += set.weight * set.reps;
            return acc;
        },
        { sets: 0, reps: 0, volume: 0 }
    );

export type ProgressMetric = "weight" | "reps" | "duration";

export interface ProgressPoint {
    sessionId: number;
    date: string;
    value: number;
}

export interface Progression {
    metric: ProgressMetric;
    /** Ordre chronologique (plus ancienne en premier). */
    points: ProgressPoint[];
    record: ProgressPoint | null;
}

/**
 * Courbe d'un exercice : meilleure série principale de chaque séance.
 * Durée pour un exercice en durée, sinon poids max (ou reps max si toujours au poids du corps).
 */
export const buildProgression = (
    entries: { id: number; performed_at: string; sets: SessionSet[] }[],
    type: ExerciseType
): Progression => {
    const mainSets = entries.flatMap((e) => e.sets.filter((s) => s.kind === "set"));
    const metric: ProgressMetric =
        type === "duration" ? "duration" : mainSets.some((s) => s.weight > 0) ? "weight" : "reps";
    const valueOf = (s: SessionSet) =>
        metric === "duration" ? s.duration_seconds : metric === "weight" ? Number(s.weight) : s.reps;

    const points = entries
        .map((e) => {
            const values = e.sets.filter((s) => s.kind === "set").map(valueOf);
            return values.length ? { sessionId: e.id, date: e.performed_at, value: Math.max(...values) } : null;
        })
        .filter((p): p is ProgressPoint => p !== null)
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime() || a.sessionId - b.sessionId);

    // À valeur égale, le record retenu est le premier atteint.
    const record = points.reduce<ProgressPoint | null>((best, p) => (!best || p.value > best.value ? p : best), null);
    return { metric, points, record };
};

export const formatMetric = (value: number, metric: ProgressMetric): string =>
    metric === "duration" ? formatSetDuration(value) : metric === "weight" ? `${formatWeight(value)} kg` : `${value} reps`;
