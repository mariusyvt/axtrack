import { ExerciseType } from "@/types/exercise.types";
import { buildExercisePayload, canSubmitExerciseForm, createEmptyExerciseForm, ExerciseFormState } from "@/utils/exercise-form.utils";

export type ExerciseStep = "identity" | "sets" | "techniques" | "settings";

export const EXERCISE_STEP_META: Record<ExerciseStep, { title: string; hint: string; optional: boolean }> = {
    identity: { title: "L'exercice", hint: "Son nom et sa façon de compter les séries.", optional: false },
    sets: { title: "Séries", hint: "Les valeurs de départ de chaque série et le repos entre elles.", optional: false },
    techniques: { title: "Techniques", hint: "Dégressif ou supersets enchaînés après chaque série.", optional: true },
    settings: { title: "Réglages", hint: "Prise et réglages de la machine à retenir.", optional: true },
};

/**
 * Étapes de création ; pas de techniques pour un exercice en durée,
 * ni de réglages pour un exercice de la bibliothèque (déjà partagés, modifiables depuis l'exercice).
 */
export const getExerciseSteps = (type: ExerciseType, fromLibrary = false): ExerciseStep[] => {
    const steps: ExerciseStep[] = type === "duration" ? ["identity", "sets", "settings"] : ["identity", "sets", "techniques", "settings"];
    return fromLibrary ? steps.filter((s) => s !== "settings") : steps;
};

/** Champs remis à zéro quand on passe une étape facultative. */
export const skipExerciseStep = (step: ExerciseStep): Partial<ExerciseFormState> => {
    const empty = createEmptyExerciseForm();
    switch (step) {
        case "techniques":
            return { dropEnabled: false, dropWeight: "", dropReps: "", supersets: [] };
        case "settings":
            return { gripEnabled: false, grip: "", settings: empty.settings };
        default:
            return {};
    }
};

/** Bouton « Suivant » actif : champs obligatoires de l'étape remplis. */
export const canContinueExerciseStep = (step: ExerciseStep, form: ExerciseFormState): boolean => {
    if (step === "identity") return form.name.trim() !== "";
    if (step === "sets") return canSubmitExerciseForm(form);
    return true;
};

/**
 * Valide l'étape avec les étapes précédentes (les suivantes sont ignorées).
 * `null` si on peut avancer, sinon le message d'erreur.
 */
export const validateExerciseStep = (step: ExerciseStep, form: ExerciseFormState): string | null => {
    const steps = getExerciseSteps(form.type, form.libraryExerciseId !== null);
    const later = steps.slice(steps.indexOf(step) + 1);
    const partial = later.reduce<ExerciseFormState>((f, s) => ({ ...f, ...skipExerciseStep(s) }), form);

    if (step === "identity") {
        const name = form.name.trim();
        if (!name) return "Veuillez entrer un nom d'exercice";
        if (name.length > 100) return "Le nom de l'exercice doit faire 100 caractères maximum";
        return null;
    }
    return buildExercisePayload(partial).error ?? null;
};
