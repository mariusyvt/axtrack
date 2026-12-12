import { Exercise, ExerciseType, SetKind } from "@/types/exercise.types";
import { SessionSet, SessionSetKind } from "@/types/session.types";
import { formatSetDuration, formatWeight } from "@/utils/format.utils";
import { readCheckedSets } from "@/utils/storage.utils";

const KIND_FROM_SET_KIND: Record<SetKind, SessionSetKind> = {
    sets: "set",
    "drop-sets": "drop_set",
    supersets: "superset",
};

export const previousSetKey = (kind: SessionSetKind, setNumber: number, supersetName?: string | null) =>
    `${kind}:${setNumber}:${kind === "superset" ? (supersetName ?? "") : ""}`;

/** Index des séries d'une séance passée par type, numéro et nom de superset. */
export const indexPreviousSets = (sets: SessionSet[]): Map<string, SessionSet> =>
    new Map(sets.map((s) => [previousSetKey(s.kind, s.set_number, s.superset_name), s]));

export const findPreviousSet = (
    index: Map<string, SessionSet>,
    kind: SetKind,
    setNumber: number,
    supersetName?: string
): SessionSet | undefined => index.get(previousSetKey(KIND_FROM_SET_KIND[kind], setNumber, supersetName));

export interface PreviousValues {
    weight: string;
    value: string;
}

/** Valeurs affichées sous une série : poids et reps (ou durée pour un exercice `duration`). */
export const formatPreviousSet = (set: SessionSet, type: ExerciseType, main: boolean): PreviousValues => ({
    weight: set.weight > 0 ? `${formatWeight(set.weight)} kg` : "–",
    value: main && type === "duration" ? formatSetDuration(set.duration_seconds) : `${set.reps} reps`,
});

/** Identifiants des séries principales cochées sur les exercices de la séance (ignore les séries supprimées). */
export const collectCheckedSetIds = (exercises: Exercise[]): number[] =>
    exercises.flatMap((exercise) => {
        const ids = new Set(exercise.sets.map((s) => s.id));
        return readCheckedSets(exercise.id).filter((id) => ids.has(id));
    });
