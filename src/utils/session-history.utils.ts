import { Exercise } from "@/types/exercise.types";
import { readCheckedSets } from "@/utils/storage.utils";

/** Identifiants des séries principales cochées sur les exercices de la séance (ignore les séries supprimées). */
export const collectCheckedSetIds = (exercises: Exercise[]): number[] =>
    exercises.flatMap((exercise) => {
        const ids = new Set(exercise.sets.map((s) => s.id));
        return readCheckedSets(exercise.id).filter((id) => ids.has(id));
    });
