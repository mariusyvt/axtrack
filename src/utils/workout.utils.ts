import { DropSet, Exercise, ExerciseSet, SupersetSet } from "@/types/exercise.types";
import { readCheckedSets } from "@/utils/storage.utils";

/** Exercice terminé pendant la séance en cours : toutes ses séries sont cochées (état local à l'appareil). */
export const isExerciseCompleted = (exercise: Pick<Exercise, "id" | "sets">): boolean => {
    if (exercise.sets.length === 0) return false;
    const checked = new Set(readCheckedSets(exercise.id));
    return exercise.sets.every((s) => checked.has(s.id));
};

export interface WorkoutTotals {
    /** Σ (poids × reps) en kg, arrondi à 2 décimales. */
    totalWeight: number;
    /** Σ reps. */
    volume: number;
}

/** Totaux d'une séance sur les séries, drop sets et supersets de tous ses exercices. */
export const computeWorkoutTotals = (exercises: Exercise[]): WorkoutTotals => {
    let totalWeight = 0;
    let volume = 0;

    for (const exercise of exercises) {
        const rows: { weight: number; reps: number }[] = [
            ...exercise.sets,
            ...exercise.drop_sets,
            ...exercise.supersets,
        ];
        for (const row of rows) {
            totalWeight += Number(row.weight) * row.reps;
            volume += row.reps;
        }
    }

    return { totalWeight: Math.round(totalWeight * 100) / 100, volume };
};

export interface SetGroup {
    setNumber: number;
    set: ExerciseSet;
    dropSet: DropSet | null;
    supersets: SupersetSet[];
}

/** Regroupe série principale, drop set et lignes de supersets par `set_number`. */
export const groupSetsByNumber = (exercise: Pick<Exercise, "sets" | "drop_sets" | "supersets">): SetGroup[] =>
    [...exercise.sets]
        .sort((a, b) => a.set_number - b.set_number)
        .map((set) => ({
            setNumber: set.set_number,
            set,
            dropSet: exercise.drop_sets.find((d) => d.set_number === set.set_number) ?? null,
            supersets: exercise.supersets
                .filter((s) => s.set_number === set.set_number)
                .sort((a, b) => a.name.localeCompare(b.name)),
        }));

/** Noms distincts des supersets d'un exercice (triés). */
export const getSupersetNames = (exercise: Pick<Exercise, "supersets">): string[] =>
    [...new Set(exercise.supersets.map((s) => s.name))].sort((a, b) => a.localeCompare(b));

/** Index de la série active : première non cochée (−1 si toutes le sont). */
export const getActiveIndex = (groups: SetGroup[], checked: Set<number>): number =>
    groups.findIndex((g) => !checked.has(g.set.id));
