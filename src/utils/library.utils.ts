import { Exercise, LibraryExercise, LibraryExerciseUsage } from "@/types/exercise.types";
import { createEmptyExerciseForm, ExerciseFormState } from "@/utils/exercise-form.utils";
import { exerciseToForm } from "@/utils/exercise-edit.utils";

/** Texte comparable : sans accents, casse ni espaces superflus (comme la clé de nom de l'API). */
export const normalizeSearch = (s: string) =>
    s
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim();

export const MAX_LIBRARY_SUGGESTIONS = 5;

/** Exercices de la bibliothèque dont le nom contient la saisie ; ceux qui commencent par elle d'abord. */
export const filterLibrarySuggestions = (library: LibraryExercise[], query: string, limit = MAX_LIBRARY_SUGGESTIONS): LibraryExercise[] => {
    const q = normalizeSearch(query);
    if (!q) return [];
    const matches = library.filter((e) => normalizeSearch(e.name).includes(q));
    const starts = matches.filter((e) => normalizeSearch(e.name).startsWith(q));
    const others = matches.filter((e) => !normalizeSearch(e.name).startsWith(q));
    return [...starts, ...others].slice(0, limit);
};

/** Libellé d'une utilisation : « Jambes · PPL ». */
export const formatUsage = (usage: LibraryExerciseUsage) => `${usage.workout.name} · ${usage.workout.split.name}`;

/** « Lower, Jambes » (séances distinctes, sans `excludeExerciseId`). */
export const formatUsageList = (usages: LibraryExerciseUsage[], excludeExerciseId?: number) =>
    [...new Set(usages.filter((u) => u.exercise_id !== excludeExerciseId).map((u) => u.workout.name))].join(", ");

/** Utilisation proposée par défaut pour pré-remplir : la plus récente (dernière de la liste). */
export const defaultUsage = (library: LibraryExercise): LibraryExerciseUsage | null => library.usages.at(-1) ?? null;

/** Formulaire relié à l'exercice de la bibliothèque, séries vides (aucune utilisation à recopier). */
export const selectLibraryExercise = (form: ExerciseFormState, library: LibraryExercise): ExerciseFormState => ({
    ...createEmptyExerciseForm(),
    rest: form.rest,
    name: library.name,
    type: library.type,
    libraryExerciseId: library.id,
});

/**
 * Pré-remplit séries, repos et techniques depuis une utilisation existante :
 * simple copie, modifier le nouvel exercice ne change pas l'autre séance.
 */
export const prefillFromUsage = (form: ExerciseFormState, source: Exercise): ExerciseFormState => {
    const copy = exerciseToForm(source);
    return {
        ...copy,
        name: form.name,
        type: form.type,
        libraryExerciseId: form.libraryExerciseId,
        // Réglages partagés : non envoyés à la création.
        gripEnabled: false,
        grip: "",
        settings: createEmptyExerciseForm().settings,
        supersets: copy.supersets.map(({ name, weight, reps }) => ({ name, weight, reps })),
    };
};

/** Formulaire détaché de la bibliothèque (nouvel exercice) en gardant le nom saisi. */
export const unlinkLibraryExercise = (form: ExerciseFormState): ExerciseFormState => ({ ...form, libraryExerciseId: null });
